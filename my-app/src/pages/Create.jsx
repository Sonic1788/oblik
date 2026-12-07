// src/pages/Create.jsx
import React, { useEffect, useRef, useState } from 'react';
import imgJapan from '../assets/first.png';
import imgMinimal from '../assets/second.png';
import imgModern from '../assets/third.png';
import imgScandi from '../assets/forth.png';

// 3D-модель комнаты строит функция room-model в Supabase: GLB по типу помещения, стилю и размерам.
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || 'https://lzxydkrzoyvfefspomtg.supabase.co').replace(/\/+$/, '');
const ROOM_MODEL_URL = SUPABASE_URL + '/functions/v1/room-model';

// Просмотрщик 3D (<model-viewer> от Google) подключается по требованию, второй адрес — запасной.
const MODEL_VIEWER_SRC = [
  'https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js',
  'https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js',
];

const STYLE_SLUG = {
  'Джапанди': 'japandi',
  'Минимализм': 'minimalism',
  'Современный': 'contemporary',
  'Скандинавский': 'scandinavian',
};
const ROOM_SLUG = {
  'Гостиная': 'living_room',
  'Спальня': 'bedroom',
  'Кухня': 'kitchen',
  'Кабинет': 'office',
  'Ванная': 'bathroom',
};

// Допустимые размеры — те же, что в room-model
const DIMS = [
  { key: 'w', label: 'Ширина', min: 1.5, max: 12 },
  { key: 'l', label: 'Длина', min: 1.5, max: 12 },
  { key: 'h', label: 'Высота', min: 2.2, max: 4.5 },
];

let modelViewerPromise = null;
function loadModelViewer() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.customElements && window.customElements.get('model-viewer')) return Promise.resolve(true);
  if (modelViewerPromise) return modelViewerPromise;
  modelViewerPromise = new Promise((resolve) => {
    const tryLoad = (i) => {
      if (i >= MODEL_VIEWER_SRC.length) {
        modelViewerPromise = null;
        resolve(false);
        return;
      }
      const script = document.createElement('script');
      script.type = 'module';
      script.src = MODEL_VIEWER_SRC[i];
      script.onload = () => window.customElements.whenDefined('model-viewer').then(() => resolve(true));
      script.onerror = () => {
        script.remove();
        tryLoad(i + 1);
      };
      document.head.appendChild(script);
    };
    tryLoad(0);
  });
  return modelViewerPromise;
}

const parseDim = (value) => {
  const s = String(value).trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};

const fmt = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

export default function Create() {
  const [selectedStyle, setSelectedStyle] = useState('Джапанди');
  const [selectedRoom, setSelectedRoom] = useState('Гостиная');
  const [uploadedImage, setUploadedImage] = useState(null);
  const [dims, setDims] = useState({ w: '', l: '', h: '' });
  const [formError, setFormError] = useState('');
  const [result, setResult] = useState(null); // { url, room, style, photo, createdAt, size }
  const [viewerState, setViewerState] = useState('idle'); // loading | ready | error
  const [progress, setProgress] = useState(0);
  const [viewerLib, setViewerLib] = useState('loading'); // loading | ok | failed
  const resultRef = useRef(null);
  const viewerRef = useRef(null);
  const rooms = ['Гостиная', 'Спальня', 'Кухня', 'Кабинет', 'Ванная'];

  const styles = [
    { id: 'Джапанди', desc: 'Дерево, лен и мягкий свет', img: imgJapan },
    { id: 'Минимализм', desc: 'Простые формы, ничего лишнего', img: imgMinimal },
    { id: 'Современный', desc: 'Чистые линии, выразительные детали', img: imgModern },
    { id: 'Скандинавский', desc: 'Светлые тона, уютные фактуры', img: imgScandi }
  ];

  // Просмотрщик 3D загружаем заранее, чтобы модель появилась сразу после нажатия кнопки
  useEffect(() => {
    let alive = true;
    loadModelViewer().then((ok) => {
      if (alive) setViewerLib(ok ? 'ok' : 'failed');
    });
    return () => {
      alive = false;
    };
  }, []);

  // События просмотрщика: прогресс, готово, ошибка
  useEffect(() => {
    const el = viewerRef.current;
    if (!el || !result) return undefined;
    const onProgress = (e) => setProgress(Math.round(((e.detail && e.detail.totalProgress) || 0) * 100));
    const onLoad = () => setViewerState('ready');
    const onError = () => setViewerState('error');
    el.addEventListener('progress', onProgress);
    el.addEventListener('load', onLoad);
    el.addEventListener('error', onError);
    return () => {
      el.removeEventListener('progress', onProgress);
      el.removeEventListener('load', onLoad);
      el.removeEventListener('error', onError);
    };
  }, [result, viewerLib]);

  // Итоговые размеры комнаты (с учётом типовых, если поля пустые)
  useEffect(() => {
    if (!result || result.size) return undefined;
    let alive = true;
    fetch(result.url + '&info=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((meta) => {
        if (!alive || !meta || !meta.width_m) return;
        const size = fmt(meta.width_m) + ' × ' + fmt(meta.length_m) + ' × ' + fmt(meta.height_m) + ' м';
        setResult((prev) => (prev && prev.url === result.url ? { ...prev, size } : prev));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [result]);

  const handleCreate = () => {
    setFormError('');
    if (!uploadedImage) {
      setFormError('Сначала добавьте фото комнаты');
      return;
    }
    const params = new URLSearchParams({ style: STYLE_SLUG[selectedStyle], room: ROOM_SLUG[selectedRoom] });
    for (const d of DIMS) {
      const n = parseDim(dims[d.key]);
      if (n === null) continue;
      if (Number.isNaN(n) || n < d.min || n > d.max) {
        setFormError(d.label + ': от ' + fmt(d.min) + ' до ' + fmt(d.max) + ' м');
        return;
      }
      params.set(d.key, String(n));
    }
    setResult({
      url: ROOM_MODEL_URL + '?' + params.toString(),
      room: selectedRoom,
      style: selectedStyle,
      photo: uploadedImage,
      createdAt: Date.now(),
      size: null,
    });
    setProgress(0);
    setViewerState('loading');
    // Прокручиваем к результату, когда блок появится
    setTimeout(() => {
      if (resultRef.current) resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleRetry = () => {
    setResult((prev) => (prev ? { ...prev, createdAt: Date.now() } : prev));
    setProgress(0);
    setViewerState('loading');
  };

  // Функция для загрузки фото
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Создаем временную ссылку на файл для предпросмотра
      const imageUrl = URL.createObjectURL(file);
      setUploadedImage(imageUrl);
      setFormError('');
    }
  };

  const dimInputStyle = { flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: '14px', fontFamily: 'inherit', color: '#302419', padding: 0 };
  const overlayStyle = { position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', textAlign: 'center', padding: '20px', backgroundColor: 'rgba(248, 245, 242, 0.92)', color: '#302419', fontSize: '14px' };
  const secondaryBtn = { display: 'inline-flex', justifyContent: 'center', alignItems: 'center', gap: '8px', padding: '12px 18px', borderRadius: '8px', border: '1px solid #E5DED5', backgroundColor: '#fff', color: '#302419', fontSize: '14px', cursor: 'pointer', textDecoration: 'none', fontFamily: 'inherit' };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '40px 20px', fontFamily: 'inherit', color: '#302419' }}>

      {/* Заголовок */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '40px', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <div style={{ fontSize: '12px', color: '#701D22', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '10px' }}>Начните здесь</div>
          <h1 style={{ fontSize: '48px', margin: 0, fontWeight: 'normal' }}>Придайте комнате новый облик</h1>
        </div>
        <p style={{ maxWidth: '300px', fontSize: '14px', color: '#666', margin: 0, textAlign: 'right' }}>
          Фото и размеры задают пространство. Выбранный стиль — настроение будущей 3D-модели.
        </p>
      </div>

      <div style={{ display: 'flex', gap: '30px', flexWrap: 'wrap' }}>

        {/* ЛЕВАЯ КОЛОНКА (Фото и размеры) */}
        <div style={{ flex: '1 1 350px', backgroundColor: '#fff', padding: '30px', borderRadius: '16px', border: '1px solid #E5DED5' }}>
          <h3 style={{ fontSize: '20px', margin: '0 0 20px 0', fontWeight: 'normal', display: 'flex', gap: '10px' }}>
            <span style={{ color: '#701D22' }}>01</span> Ваша комната
          </h3>

                    <div style={{ border: '1px dashed #A89377', borderRadius: '12px', padding: '40px 20px', textAlign: 'center', backgroundColor: '#F8F5F2', marginBottom: '30px' }}>

             {/* Если фото загружено — показываем его. Если нет — показываем иконку и текст */}
             {uploadedImage ? (
                <div>
                  <img src={uploadedImage} alt="Загруженное фото" style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px', objectFit: 'contain', marginBottom: '15px' }} />
                  <div style={{ fontSize: '13px', color: '#701D22', fontWeight: '500' }}>Фото успешно загружено ✓</div>
                  <button onClick={() => setUploadedImage(null)} style={{ marginTop: '10px', background: 'none', border: 'none', color: '#888', textDecoration: 'underline', cursor: 'pointer', fontSize: '12px' }}>Удалить фото</button>
                </div>
             ) : (
                <>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#701D22" strokeWidth="1.5" style={{ marginBottom: '15px' }}><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
                  <div style={{ fontWeight: '500', marginBottom: '5px' }}>Добавьте фото своей комнаты</div>
                  <div style={{ fontSize: '13px', color: '#666', marginBottom: '20px' }}>Перетащите фотографию сюда или выберите её на устройстве</div>

                  {/* Скрытый input для выбора файла */}
                  <input
                    type="file"
                    id="file-upload"
                    accept="image/*"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                  />

                  {/* Кнопка, которая открывает выбор файла */}
                  <label
                    htmlFor="file-upload"
                    style={{ display: 'inline-block', padding: '10px 20px', borderRadius: '8px', border: '1px solid #E5DED5', backgroundColor: '#fff', cursor: 'pointer', fontSize: '14px' }}
                  >
                    Выбрать фото
                  </label>

                  <div style={{ fontSize: '12px', color: '#701D22', marginTop: '15px' }}>Фото обязательно для создания модели</div>
                </>
             )}
          </div>

          <div style={{ marginBottom: '30px' }}>
            <h4 style={{ fontSize: '14px', margin: '0 0 15px 0' }}>Тип помещения</h4>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {rooms.map(room => (
                <button key={room} onClick={() => setSelectedRoom(room)} style={{ padding: '8px 16px', borderRadius: '6px', border: selectedRoom === room ? '1px solid #701D22' : '1px solid #E5DED5', backgroundColor: '#fff', color: selectedRoom === room ? '#701D22' : '#302419', cursor: 'pointer', fontSize: '13px' }}>
                  {room}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h4 style={{ fontSize: '14px', margin: '0 0 15px 0' }}>Размеры комнаты</h4>
            <div style={{ display: 'flex', gap: '15px' }}>
              {DIMS.map(d => (
                <div key={d.key} style={{ flex: 1, minWidth: 0 }}>
                  <label htmlFor={'dim-' + d.key} style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '5px' }}>{d.label}</label>
                  <div style={{ border: '1px solid #E5DED5', borderRadius: '6px', padding: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <input
                      id={'dim-' + d.key}
                      type="text"
                      inputMode="decimal"
                      placeholder="—"
                      value={dims[d.key]}
                      onChange={(e) => {
                        const v = e.target.value;
                        setDims(prev => ({ ...prev, [d.key]: v }));
                        setFormError('');
                      }}
                      style={dimInputStyle}
                    />
                    <span style={{ color: '#999' }}>м</span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: '12px', color: '#888', marginTop: '10px' }}>Укажите реальные замеры в метрах. Размеры задаёте вы — фотография их не заменяет. Пустые поля — типовые размеры.</div>
          </div>
        </div>

        {/* ПРАВАЯ КОЛОНКА (Выбор стиля) */}
        <div style={{ flex: '2 1 500px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '20px', margin: 0, fontWeight: 'normal', display: 'flex', gap: '10px' }}>
              <span style={{ color: '#701D22' }}>02</span> Выберите стиль
            </h3>
            <span style={{ fontSize: '13px', color: '#888' }}>4 направления</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
            {styles.map(style => (
              <div
                key={style.id}
                onClick={() => setSelectedStyle(style.id)}
                style={{ backgroundColor: '#fff', borderRadius: '12px', border: selectedStyle === style.id ? '2px solid #701D22' : '1px solid #E5DED5', overflow: 'hidden', cursor: 'pointer' }}
              >
                <div style={{ height: '150px', position: 'relative' }}>
                  <img src={style.img} alt={style.id} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  {selectedStyle === style.id && (
                    <div style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: '#701D22', color: '#fff', width: '24px', height: '24px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </div>
                  )}
                </div>
                <div style={{ padding: '15px' }}>
                  <div style={{ fontSize: '16px', fontWeight: '500', marginBottom: '5px' }}>{style.id}</div>
                  <div style={{ fontSize: '13px', color: '#666' }}>{style.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* НИЖНЯЯ ПАНЕЛЬ */}
      <div style={{ marginTop: '40px', backgroundColor: '#F8F5F2', padding: '20px 30px', borderRadius: '12px', border: '1px solid #E5DED5', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
        <div>
          <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase', marginBottom: '5px' }}>Выбранный стиль</div>
          <div style={{ fontSize: '20px', fontWeight: '500' }}>{selectedRoom} · {selectedStyle}</div>
        </div>
        <div style={{ flex: 1, textAlign: 'center', fontSize: '14px', color: '#666' }}>
          {formError ? (
            <span role="alert" style={{ color: '#701D22', fontWeight: '500' }}>{formError}</span>
          ) : uploadedImage ? (
            <>
              Всё готово для создания<br />
              <span style={{ fontSize: '12px' }}>Модель появится в области ниже.</span>
            </>
          ) : (
            <>
              Добавьте фото и заполните размеры<br />
              <span style={{ fontSize: '12px' }}>После создания модель появится в области ниже.</span>
            </>
          )}
        </div>
        <button onClick={handleCreate} style={{ padding: '15px 30px', backgroundColor: '#701D22', color: '#fff', border: 'none', borderRadius: '8px', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
          {result ? 'Обновить 3D-модель' : 'Создать 3D-модель'}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="7" y1="17" x2="17" y2="7"></line><polyline points="7 7 17 7 17 17"></polyline></svg>
        </button>
      </div>

      {/* РЕЗУЛЬТАТ: 3D-МОДЕЛЬ */}
      {result && (
        <div ref={resultRef} style={{ marginTop: '30px', backgroundColor: '#fff', padding: '30px', borderRadius: '16px', border: '1px solid #E5DED5', scrollMarginTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '20px' }}>
            <h3 style={{ fontSize: '20px', margin: 0, fontWeight: 'normal', display: 'flex', gap: '10px' }}>
              <span style={{ color: '#701D22' }}>03</span> Ваша 3D-модель
            </h3>
            <span style={{ fontSize: '13px', color: '#888' }}>
              {result.room} · {result.style}{result.size ? ' · ' + result.size : ''}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
            <div style={{ flex: '3 1 480px', position: 'relative', height: '480px', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#F8F5F2', border: '1px solid #E5DED5' }}>
              {viewerLib !== 'failed' && (
                <model-viewer
                  key={result.createdAt}
                  ref={viewerRef}
                  src={result.url}
                  alt={'3D-модель: ' + result.room + ', стиль ' + result.style}
                  camera-controls="true"
                  auto-rotate="true"
                  auto-rotate-delay="1500"
                  rotation-per-second="20deg"
                  touch-action="pan-y"
                  interaction-prompt="none"
                  shadow-intensity="1"
                  exposure="1"
                  style={{ width: '100%', height: '100%', display: 'block', backgroundColor: '#F8F5F2' }}
                />
              )}

              {viewerLib === 'failed' ? (
                <div style={overlayStyle}>
                  <div style={{ fontWeight: '500' }}>Не удалось загрузить 3D-просмотрщик</div>
                  <div style={{ fontSize: '13px', color: '#666' }}>Проверьте подключение к интернету и обновите страницу. Модель можно скачать кнопкой справа.</div>
                </div>
              ) : viewerState === 'error' ? (
                <div style={overlayStyle}>
                  <div style={{ fontWeight: '500' }}>Не удалось построить 3D-модель</div>
                  <button onClick={handleRetry} style={secondaryBtn}>Попробовать ещё раз</button>
                </div>
              ) : viewerState !== 'ready' ? (
                <div style={overlayStyle} aria-live="polite">
                  <div style={{ fontWeight: '500' }}>Строим 3D-модель…</div>
                  <div style={{ width: '200px', height: '4px', borderRadius: '2px', backgroundColor: '#E5DED5', overflow: 'hidden' }}>
                    <div style={{ width: Math.max(progress, 5) + '%', height: '100%', backgroundColor: '#701D22', transition: 'width 0.2s' }} />
                  </div>
                </div>
              ) : null}
            </div>

            <div style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
              {result.photo && (
                <div>
                  <div style={{ fontSize: '11px', color: '#888', textTransform: 'uppercase', marginBottom: '8px' }}>Исходное фото</div>
                  <img src={result.photo} alt="Исходное фото комнаты" style={{ width: '100%', maxHeight: '180px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #E5DED5' }} />
                </div>
              )}
              <div style={{ fontSize: '13px', color: '#666', lineHeight: 1.5 }}>
                Вращайте модель мышью или пальцем, колесо мыши или щипок — приближение.
              </div>
              <a href={result.url} download style={{ ...secondaryBtn, backgroundColor: '#701D22', color: '#fff', border: 'none' }}>
                Скачать модель (GLB)
              </a>
              <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} style={secondaryBtn}>
                Изменить параметры
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
