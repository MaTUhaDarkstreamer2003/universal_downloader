(() => {
  const STORAGE_KEY = 'theme';
  const DEFAULT_THEME = 'system';
  const translations = {
    ru: { title: '🎨 Тема оформления', label: 'Цветовая тема', system: 'Как в системе', light: 'Светлая', dark: 'Тёмная', help: 'По умолчанию используется тема операционной системы.', accent: 'Цвет акцента', compact: 'Компактный режим', compactHelp: 'Уменьшает отступы, элементы управления и размеры изображений в предпросмотре.', red: 'Красный (по умолчанию)', blue: 'Синий', purple: 'Фиолетовый', green: 'Зелёный', orange: 'Оранжевый', teal: 'Бирюзовый', pink: 'Розовый', cyan: 'Голубой', amber: 'Янтарный', graphite: 'Графитовый', yellow: 'Жёлтый', indigo: 'Индиго', brown: 'Коричневый' },
    en: { title: '🎨 Appearance', label: 'Color theme', system: 'Use system setting', light: 'Light', dark: 'Dark', help: 'Follows your operating system by default.', accent: 'Accent color', compact: 'Compact mode', compactHelp: 'Reduces spacing, control height and preview image sizes throughout the interface.', red: 'Red (default)', blue: 'Blue', purple: 'Purple', green: 'Green', orange: 'Orange', teal: 'Teal', pink: 'Pink', cyan: 'Cyan', amber: 'Amber', graphite: 'Graphite', yellow: 'Yellow', indigo: 'Indigo', brown: 'Brown' },
    de: { title: '🎨 Erscheinungsbild', label: 'Farbschema', system: 'Wie im System', light: 'Hell', dark: 'Dunkel', help: 'Standardmäßig wird die Systemeinstellung verwendet.' , accent: 'Akzentfarbe', compact: 'Kompaktmodus', compactHelp: 'Verringert Abstände, Elementhöhen und Vorschaubildgrößen in der gesamten Oberfläche.', red: 'Rot (Standard)', blue: 'Blau', purple: 'Lila', green: 'Grün', orange: 'Orange', teal: 'Türkis', pink: 'Rosa', cyan: 'Cyan', amber: 'Bernstein', graphite: 'Graphit', yellow: 'Gelb', indigo: 'Indigo', brown: 'Braun' },
    fr: { title: '🎨 Apparence', label: 'Thème de couleur', system: 'Comme le système', light: 'Clair', dark: 'Sombre', help: 'Utilise le thème du système par défaut.' , accent: 'Couleur d’accentuation', compact: 'Mode compact', compactHelp: 'Réduit les espacements, la hauteur des éléments et la taille des aperçus dans toute l’interface.', red: 'Rouge (par défaut)', blue: 'Bleu', purple: 'Violet', green: 'Vert', orange: 'Orange', teal: 'Turquoise', pink: 'Rose', cyan: 'Cyan', amber: 'Ambre', graphite: 'Graphite', yellow: 'Jaune', indigo: 'Indigo', brown: 'Marron' },
    es: { title: '🎨 Apariencia', label: 'Tema de color', system: 'Como el sistema', light: 'Claro', dark: 'Oscuro', help: 'De forma predeterminada sigue el tema del sistema.' , accent: 'Color de acento', compact: 'Modo compacto', compactHelp: 'Reduce los espacios, la altura de los controles y el tamaño de las imágenes de vista previa.', red: 'Rojo (predeterminado)', blue: 'Azul', purple: 'Morado', green: 'Verde', orange: 'Naranja', teal: 'Verde azulado', pink: 'Rosa', cyan: 'Cian', amber: 'Ámbar', graphite: 'Grafito', yellow: 'Amarillo', indigo: 'Índigo', brown: 'Marrón' },
    ja: { title: '🎨 外観', label: 'カラーテーマ', system: 'システムに合わせる', light: 'ライト', dark: 'ダーク', help: 'デフォルトではシステムのテーマに合わせます。' , accent: 'アクセントカラー', compact: 'コンパクトモード', compactHelp: '画面全体の余白、コントロールの高さ、プレビュー画像のサイズを小さくします。', red: '赤（デフォルト）', blue: '青', purple: '紫', green: '緑', orange: 'オレンジ', teal: 'ティール', pink: 'ピンク', cyan: 'シアン', amber: 'アンバー', graphite: 'グラファイト', yellow: '黄色', indigo: 'インディゴ', brown: '茶色' },
    zh: { title: '🎨 外观', label: '颜色主题', system: '跟随系统', light: '浅色', dark: '深色', help: '默认跟随操作系统的主题。' , accent: '强调色', compact: '紧凑模式', compactHelp: '缩小整个界面中的间距、控件高度和预览图片尺寸。', red: '红色（默认）', blue: '蓝色', purple: '紫色', green: '绿色', orange: '橙色', teal: '蓝绿色', pink: '粉色', cyan: '青色', amber: '琥珀色', graphite: '石墨色', yellow: '黄色', indigo: '靛蓝', brown: '棕色' },
    ko: { title: '🎨 모양', label: '색상 테마', system: '시스템 설정 사용', light: '라이트', dark: '다크', help: '기본적으로 운영 체제 테마를 따릅니다.' , accent: '강조 색상', compact: '컴팩트 모드', compactHelp: '인터페이스 전체의 간격, 컨트롤 높이 및 미리보기 이미지 크기를 줄입니다.', red: '빨강(기본값)', blue: '파랑', purple: '보라', green: '초록', orange: '주황', teal: '청록', pink: '분홍', cyan: '시안', amber: '호박색', graphite: '흑연색', yellow: '노란색', indigo: '남색', brown: '갈색' },
    pl: { title: '🎨 Wygląd', label: 'Motyw kolorystyczny', system: 'Jak w systemie', light: 'Jasny', dark: 'Ciemny', help: 'Domyślnie używany jest motyw systemu.' , accent: 'Kolor akcentu', compact: 'Tryb kompaktowy', compactHelp: 'Zmniejsza odstępy, wysokość elementów i rozmiar podglądanych obrazów w całym interfejsie.', red: 'Czerwony (domyślny)', blue: 'Niebieski', purple: 'Fioletowy', green: 'Zielony', orange: 'Pomarańczowy', teal: 'Morski', pink: 'Różowy', cyan: 'Cyjan', amber: 'Bursztynowy', graphite: 'Grafitowy', yellow: 'Żółty', indigo: 'Indygo', brown: 'Brązowy' },
    pt: { title: '🎨 Aparência', label: 'Tema de cores', system: 'Como no sistema', light: 'Claro', dark: 'Escuro', help: 'Por padrão, segue o tema do sistema.', accent: 'Cor de destaque', compact: 'Modo compacto', compactHelp: 'Reduz os espaçamentos, a altura dos controlos e o tamanho das imagens de pré-visualização.', red: 'Vermelho (predefinição)', blue: 'Azul', purple: 'Roxo', green: 'Verde', orange: 'Laranja', teal: 'Verde-azulado', pink: 'Rosa', cyan: 'Ciano', amber: 'Âmbar', graphite: 'Grafite', yellow: 'Amarelo', indigo: 'Índigo', brown: 'Castanho' }
  };

  const accentColors = { red: '#e60023', blue: '#2563eb', purple: '#8b5cf6', green: '#16a34a', orange: '#ea580c', teal: '#0d9488', pink: '#db2777', cyan: '#0891b2', amber: '#d97706', yellow: '#eab308', indigo: '#4f46e5', brown: '#92400e', graphite: '#475569' };

  const darkCss = [
    'html.ud-theme-dark { color-scheme: dark !important; }',
    'html.ud-compact body { font-size: 13px !important; }',
    'html.ud-compact button { padding-top: 6px !important; padding-bottom: 6px !important; }',
    'html.ud-compact .settings-section,html.ud-compact .board-info,html.ud-compact .board-stats,html.ud-compact .gallery,html.ud-compact .board-list,html.ud-compact .panel,html.ud-compact .overall-progress { padding-top: 8px !important; padding-bottom: 8px !important; }',
    'html.ud-compact .pin-card,html.ud-compact .board-option,html.ud-compact .item { padding: 7px !important; }',
    'html.ud-compact .settings-section { margin-bottom: 8px !important; }',
    'html.ud-compact .gallery { gap:2px !important; max-height:18vh !important; min-height:0 !important; padding:0 !important; }',
    'html.ud-compact .board-stats { display:none !important; }',
    'html.ud-compact .board-info { padding:5px 7px !important; }',
    'html.ud-compact .selection-row { margin:4px 0 !important; }',
    'html.ud-compact .pin-card { border-radius:4px !important; padding:0 !important; }',
    'html.ud-compact .pin-card img,html.ud-compact .pin-card video { height:54px !important; }',
    'html.ud-compact .board-cover { width:42px !important; height:42px !important; }',
    'html.ud-compact .pin-footer { padding:2px 4px !important; font-size:10px !important; }',
    'html.ud-compact .stat { min-width:100px !important; padding:8px 11px !important; }',
    'html.ud-compact .item { gap:7px 10px !important; padding:9px 12px !important; }',
    'html.ud-compact body { padding:6px !important; }',
    'html.ud-compact .summary { gap:7px !important; margin:14px 0 !important; }',
    'html.ud-compact .overall-progress { padding:10px 12px !important; margin-bottom:10px !important; }',
    'html.ud-compact .notice { margin-top:10px !important; padding:8px 10px !important; }',
    'html.ud-accent-on button:not(.light):not(.secondary):not(.ud-appearance-toggle),html.ud-accent-on .progress-fill,html.ud-accent-on .save-mode-btn.active,html.ud-accent-on .ud-appearance-toggle { background-color:var(--ud-accent) !important; border-color:var(--ud-accent) !important; }',
    'html.ud-accent-on .progress-bar,html.ud-accent-on .item-progress-bar { background:linear-gradient(90deg,color-mix(in srgb,var(--ud-accent) 68%,white),var(--ud-accent)) !important; box-shadow:0 0 8px color-mix(in srgb,var(--ud-accent) 42%,transparent) !important; }',
    'html.ud-accent-on h1,html.ud-accent-on h2,html.ud-accent-on .board-name,html.ud-accent-on .status.processing { color:var(--ud-accent) !important; }',
    'html.ud-accent-on .actions button.secondary,html.ud-accent-on .item-actions button:not(:disabled) { background:color-mix(in srgb,var(--ud-accent) 10%,white) !important; color:var(--ud-accent) !important; border:1px solid color-mix(in srgb,var(--ud-accent) 35%,white) !important; }',
    'html.ud-accent-on .actions button.secondary:hover,html.ud-accent-on .item-actions button:not(:disabled):hover { background:color-mix(in srgb,var(--ud-accent) 17%,white) !important; }',
    'html.ud-theme-dark.ud-accent-on .actions button.secondary,html.ud-theme-dark.ud-accent-on .item-actions button:not(:disabled) { background:color-mix(in srgb,var(--ud-accent) 22%,#24272d) !important; color:#f3f4f6 !important; border-color:color-mix(in srgb,var(--ud-accent) 55%,#454b55) !important; }',
    'html.ud-accent-on input[type=range] { accent-color:var(--ud-accent) !important; }',
    
    'html.ud-accent-on button.light:hover,html.ud-accent-on button.secondary:hover,html.ud-accent-on .item-actions button:not(:disabled):hover { border-color:var(--ud-accent) !important; color:var(--ud-accent) !important; }',
    'html.ud-accent-on .save-mode-btn.active { color:#fff !important; }',
    'html.ud-accent-on button:not(.light):not(.secondary):hover,html.ud-accent-on .save-mode-btn.active:hover { filter:brightness(.9) !important; }',
    'html.ud-accent-on button:focus-visible,html.ud-accent-on select:focus-visible,html.ud-accent-on input:focus-visible { outline:2px solid var(--ud-accent) !important; outline-offset:2px !important; }',
    '.ud-manager-appearance { margin:12px 0 0; padding:14px 16px; border:1px solid #e3e5e9; border-radius:12px; background:#fff; max-width:430px; }',
    '.ud-manager-appearance[hidden] { display:none !important; }',
    '.ud-manager-appearance h3 { margin:0 0 10px; font-size:15px; }',
    '.ud-manager-appearance label { display:block; margin:8px 0 5px; font-weight:600; font-size:12px; }',
    '.ud-manager-appearance select { width:100%; padding:8px 9px; border:1px solid #cbd0d8; border-radius:7px; background:#fff; color:#222; }',
    '.ud-manager-appearance .settings-help { margin-top:5px; font-size:11px; color:#737780; }',
    '.ud-manager-appearance .ud-compact-row { display:flex; align-items:center; gap:8px; margin-top:12px; }',
    '.ud-manager-appearance .ud-compact-row input { width:auto; margin:0; }',
    'html.ud-theme-dark .ud-manager-appearance { background:#24272d; border-color:#3b414b; color:#e5e7eb; }',
    'html.ud-theme-dark .ud-manager-appearance select { background:#202329; color:#f3f4f6; border-color:#4a515c; }',
    'html.ud-theme-dark .ud-manager-appearance .settings-help { color:#aeb5c0; }',
    'html.ud-theme-dark body { background:#17191d !important; color:#e5e7eb !important; }',
    'html.ud-theme-dark h2,html.ud-theme-dark h3,html.ud-theme-dark .board-name,html.ud-theme-dark .board-stats strong { color:#f3f4f6 !important; }',
    'html.ud-theme-dark .settings-section,html.ud-theme-dark .board-info,html.ud-theme-dark .board-stats,html.ud-theme-dark .gallery,html.ud-theme-dark .board-list { background:#24272d !important; color:#e5e7eb !important; }',
    'html.ud-theme-dark .pin-card,html.ud-theme-dark .board-option,html.ud-theme-dark .filename-example,html.ud-theme-dark .settings-choice button { background:#2b2f36 !important; color:#e5e7eb !important; border-color:#454b55 !important; }',
    'html.ud-theme-dark .board-option:hover,html.ud-theme-dark .settings-choice button:hover { background:#363b44 !important; }',
    'html.ud-theme-dark .welcome-text,html.ud-theme-dark .selection-info,html.ud-theme-dark .profile-selection,html.ud-theme-dark .settings-help,html.ud-theme-dark .hint,html.ud-theme-dark .filename-example-label,html.ud-theme-dark .range-labels,html.ud-theme-dark .muted { color:#aeb5c0 !important; }',
    'html.ud-theme-dark .board-stats,html.ud-theme-dark .status,html.ud-theme-dark #log { color:#c3c9d2 !important; }',
    'html.ud-theme-dark .board-stats.has-duplicates { background:#473a20 !important; }',
    'html.ud-theme-dark .progress-bar:not(.overall-progress .progress-bar) { background:#363b44 !important; }',
    'html.ud-theme-dark #log { border-color:#3a4049 !important; }',
    'html.ud-theme-dark #log div { border-color:#30353d !important; }',
    'html.ud-theme-dark code { background:#363b44 !important; color:#f3f4f6 !important; }',
    'html.ud-theme-dark input,html.ud-theme-dark select,html.ud-theme-dark textarea,html.ud-theme-dark .settings-input { background:#202329 !important; color:#f3f4f6 !important; border-color:#4a515c !important; }',
    'html.ud-theme-dark button.light,html.ud-theme-dark button.secondary,html.ud-theme-dark .save-mode-btn { background:#383d46 !important; color:#e5e7eb !important; border-color:#505762 !important; }',
    'html.ud-theme-dark #settingsBtn { background:#383d46 !important; color:#e5e7eb !important; }',
    'html.ud-theme-dark button.light:hover,html.ud-theme-dark button.secondary:hover,html.ud-theme-dark .save-mode-btn:hover { background:#484f5a !important; }',
    'html.ud-theme-dark .save-mode-btn.active { background:var(--ud-accent,#e60023) !important; color:#fff !important; border-color:var(--ud-accent,#e60023) !important; }',
    'html.ud-theme-dark .settings-status { color:#81c995 !important; }',
    'html.ud-theme-dark .settings-status.error,html.ud-theme-dark .status.error { color:#ff8585 !important; }',
    'html.ud-theme-dark .status.success { color:#81c995 !important; }',
    'html.ud-theme-dark .pin-card img,html.ud-theme-dark .pin-card video { background:#111 !important; }',
    'html.ud-theme-dark .stat,html.ud-theme-dark .overall-progress,html.ud-theme-dark .panel,html.ud-theme-dark .item { background:#24272d !important; color:#e5e7eb !important; border-color:#3b414b !important; }',
    'html.ud-theme-dark .meta,html.ud-theme-dark .empty { color:#aeb5c0 !important; }',
    'html.ud-theme-dark .progress-track { background:#383d46 !important; }',
    'html.ud-theme-dark .notice { background:#473a20 !important; color:#f1d99b !important; }',
    'html.ud-theme-dark button.secondary { background:#383d46 !important; color:#e5e7eb !important; }',
    '@media (prefers-color-scheme:dark) { html:not(.ud-theme-light) { color-scheme:dark; } }'
  ].join('\n');

  const style = document.createElement('style');
  style.id = 'ud-theme-styles';
  style.textContent = darkCss;
  document.head.appendChild(style);

  const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let selectedTheme = DEFAULT_THEME;

  function applyTheme(theme) {
    selectedTheme = ['system', 'light', 'dark'].includes(theme) ? theme : DEFAULT_THEME;
    const dark = selectedTheme === 'dark' || (selectedTheme === 'system' && !!media?.matches);
    document.documentElement.classList.toggle('ud-theme-dark', dark);
    document.documentElement.classList.toggle('ud-theme-light', !dark);
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    const select = document.getElementById('udThemeSelect');
    if (select && select.value !== selectedTheme) select.value = selectedTheme;
  }

  function getLanguage(language) {
    if (language && language !== 'auto' && translations[language]) return language;
    const browserLanguage = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return translations[browserLanguage] ? browserLanguage : 'en';
  }

  function renderLabels(language, targetSection = null) {
    const words = translations[getLanguage(language)] || translations.en;
    const section = targetSection || document.getElementById('udThemeSettings') || document.getElementById('udManagerAppearance');
    if (!section) return;
    section.querySelector('h3').textContent = words.title;
    section.querySelector('label').textContent = words.label;
    section.querySelector('option[value="system"]').textContent = words.system;
    section.querySelector('option[value="light"]').textContent = words.light;
    section.querySelector('option[value="dark"]').textContent = words.dark;
    section.querySelector('.settings-help').textContent = words.help;
    section.querySelector('label[for="udAccentSelect"]').textContent = words.accent;
    section.querySelector('option[value="red"]').textContent = words.red;
    section.querySelector('option[value="blue"]').textContent = words.blue;
    section.querySelector('option[value="purple"]').textContent = words.purple;
    section.querySelector('option[value="green"]').textContent = words.green;
    for (const color of ['orange','teal','pink','cyan','amber','yellow','indigo','brown','graphite']) section.querySelector(`option[value="${color}"]`).textContent = words[color];
    section.querySelector('.ud-compact-row span').textContent = words.compact;
    section.querySelector('.ud-compact-help').textContent = words.compactHelp;
    const appearanceToggle = document.getElementById('udManagerAppearanceToggle');
    if (appearanceToggle) { appearanceToggle.title = words.title; appearanceToggle.setAttribute('aria-label', words.title); }
  }

  function addManagerAppearanceControl(language) {
    if (document.getElementById('settingsView') || !document.querySelector('main .top')) return;
    if (document.getElementById('udManagerAppearance')) return;
    const top = document.querySelector('main .top');
    const actions = top.querySelector('.actions');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'udManagerAppearanceToggle';
    toggle.className = 'secondary ud-appearance-toggle';
    toggle.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3Z"/></svg>';
    toggle.title = 'Appearance settings';
    toggle.setAttribute('aria-label', 'Appearance settings');
    actions?.appendChild(toggle);
    const section = document.createElement('section');
    section.id = 'udManagerAppearance';
    section.className = 'ud-manager-appearance';
    section.hidden = true;
    section.innerHTML = '<h3></h3><label for="udThemeSelect"></label><select id="udThemeSelect"><option value="system"></option><option value="light"></option><option value="dark"></option></select><div class="settings-help"></div><label for="udAccentSelect" class="ud-appearance-label"></label><select id="udAccentSelect"><option value="red"></option><option value="blue"></option><option value="purple"></option><option value="green"></option><option value="orange"></option><option value="teal"></option><option value="pink"></option><option value="cyan"></option><option value="amber"></option><option value="yellow"></option><option value="indigo"></option><option value="brown"></option><option value="graphite"></option></select><label class="ud-compact-row"><input id="udCompactToggle" type="checkbox"><span></span></label><div class="settings-help ud-compact-help"></div>';
    top.insertAdjacentElement('afterend', section);
    toggle.addEventListener('click', () => { section.hidden = !section.hidden; });
    section.querySelector('#udThemeSelect').addEventListener('change', event => {
      applyTheme(event.target.value);
      chrome.storage.local.set({ [STORAGE_KEY]: selectedTheme });
    });
    section.querySelector('#udAccentSelect').addEventListener('change', event => applyAccent(event.target.value, true));
    section.querySelector('#udCompactToggle').addEventListener('change', event => applyCompact(event.target.checked, true));
    renderLabels(language, section);
  }

  function addSettingsControl(language) {
    const settingsView = document.getElementById('settingsView');
    if (!settingsView || document.getElementById('udThemeSettings')) return;
    const section = document.createElement('div');
    section.className = 'settings-section';
    section.id = 'udThemeSettings';
    section.innerHTML = '<h3></h3><label for="udThemeSelect"></label><select id="udThemeSelect"><option value="system"></option><option value="light"></option><option value="dark"></option></select><div class="settings-help"></div><label for="udAccentSelect" class="ud-appearance-label"></label><select id="udAccentSelect"><option value="red"></option><option value="blue"></option><option value="purple"></option><option value="green"></option><option value="orange"></option><option value="teal"></option><option value="pink"></option><option value="cyan"></option><option value="amber"></option><option value="yellow"></option><option value="indigo"></option><option value="brown"></option><option value="graphite"></option></select><label class="ud-compact-row" style="display:flex;align-items:center;gap:7px;margin-top:10px"><input id="udCompactToggle" type="checkbox" style="width:auto;margin:0"><span></span></label><div class="settings-help ud-compact-help"></div>';
    const firstSection = settingsView.querySelector('.settings-section');
    settingsView.insertBefore(section, firstSection || settingsView.firstChild);
    const select = section.querySelector('#udThemeSelect');
    select.addEventListener('change', () => {
      applyTheme(select.value);
      chrome.storage.local.set({ [STORAGE_KEY]: selectedTheme });
    });
    const accentSelect = section.querySelector('#udAccentSelect');
    accentSelect.addEventListener('change', () => applyAccent(accentSelect.value, true));
    const compactToggle = section.querySelector('#udCompactToggle');
    compactToggle.addEventListener('change', () => applyCompact(compactToggle.checked, true));
    renderLabels(language);
  }

  function applyAccent(color, persist = false) {
    const selected = accentColors[color] ? color : 'red';
    document.documentElement.style.setProperty('--ud-accent', accentColors[selected]);
    document.documentElement.classList.add('ud-accent-on');
    const control = document.getElementById('udAccentSelect');
    if (control) control.value = selected;
    if (persist) chrome.storage.local.set({ accentColor: selected });
  }

  function applyCompact(enabled, persist = false) {
    const compact = !!enabled;
    document.documentElement.classList.toggle('ud-compact', compact);
    const control = document.getElementById('udCompactToggle');
    if (control) control.checked = compact;
    if (persist) chrome.storage.local.set({ compactMode: compact });
  }

  chrome.storage.local.get({ theme: DEFAULT_THEME, language: 'auto', accentColor: 'red', compactMode: false }, result => {
    applyTheme(result.theme);
    applyAccent(result.accentColor);
    applyCompact(result.compactMode);
    addSettingsControl(result.language);
    addManagerAppearanceControl(result.language);
    applyAccent(result.accentColor);
    applyCompact(result.compactMode);
  });

  if (media) {
    const onSystemThemeChange = () => {
      if (selectedTheme === 'system') applyTheme('system');
    };
    if (media.addEventListener) media.addEventListener('change', onSystemThemeChange);
    else if (media.addListener) media.addListener(onSystemThemeChange);
  }

  if (chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      if (changes.theme) applyTheme(changes.theme.newValue || DEFAULT_THEME);
      if (changes.language) {
        const lang = changes.language.newValue || 'auto';
        renderLabels(lang);
        const managerPanel = document.getElementById('udManagerAppearance');
        if (managerPanel) renderLabels(lang, managerPanel);
      }
      if (changes.accentColor) applyAccent(changes.accentColor.newValue || 'red');
      if (changes.compactMode) applyCompact(changes.compactMode.newValue);
    });
  }
})();