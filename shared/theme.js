(() => {
  const STORAGE_KEY = 'theme';
  const DEFAULT_THEME = 'system';
  const translations = {
    ru: { title: '🎨 Тема оформления', label: 'Цветовая тема', system: 'Как в системе', light: 'Светлая', dark: 'Тёмная', help: 'По умолчанию используется тема операционной системы.', accent: 'Цвет акцента', compact: 'Компактный режим', compactHelp: 'Уменьшает отступы и высоту элементов интерфейса.', red: 'Красный (по умолчанию)', blue: 'Синий', purple: 'Фиолетовый', green: 'Зелёный' },
    en: { title: '🎨 Appearance', label: 'Color theme', system: 'Use system setting', light: 'Light', dark: 'Dark', help: 'Follows your operating system by default.', accent: 'Accent color', compact: 'Compact mode', compactHelp: 'Reduces spacing and control height throughout the interface.', red: 'Red (default)', blue: 'Blue', purple: 'Purple', green: 'Green' },
    de: { title: '🎨 Erscheinungsbild', label: 'Farbschema', system: 'Wie im System', light: 'Hell', dark: 'Dunkel', help: 'Standardmäßig wird die Systemeinstellung verwendet.' , accent: 'Akzentfarbe', compact: 'Kompaktmodus', compactHelp: 'Verringert Abstände und Elementhöhen in der Oberfläche.', red: 'Rot (Standard)', blue: 'Blau', purple: 'Lila', green: 'Grün' },
    fr: { title: '🎨 Apparence', label: 'Thème de couleur', system: 'Comme le système', light: 'Clair', dark: 'Sombre', help: 'Utilise le thème du système par défaut.' , accent: 'Couleur d’accentuation', compact: 'Mode compact', compactHelp: 'Réduit les espacements et la hauteur des éléments de l’interface.', red: 'Rouge (par défaut)', blue: 'Bleu', purple: 'Violet', green: 'Vert' },
    es: { title: '🎨 Apariencia', label: 'Tema de color', system: 'Como el sistema', light: 'Claro', dark: 'Oscuro', help: 'De forma predeterminada sigue el tema del sistema.' , accent: 'Color de acento', compact: 'Modo compacto', compactHelp: 'Reduce los espacios y la altura de los controles de la interfaz.', red: 'Rojo (predeterminado)', blue: 'Azul', purple: 'Morado', green: 'Verde' },
    ja: { title: '🎨 外観', label: 'カラーテーマ', system: 'システムに合わせる', light: 'ライト', dark: 'ダーク', help: 'デフォルトではシステムのテーマに合わせます。' , accent: 'アクセントカラー', compact: 'コンパクトモード', compactHelp: '画面全体の余白とコントロールの高さを小さくします。', red: '赤（デフォルト）', blue: '青', purple: '紫', green: '緑' },
    zh: { title: '🎨 外观', label: '颜色主题', system: '跟随系统', light: '浅色', dark: '深色', help: '默认跟随操作系统的主题。' , accent: '强调色', compact: '紧凑模式', compactHelp: '缩小界面元素之间的间距和控件高度。', red: '红色（默认）', blue: '蓝色', purple: '紫色', green: '绿色' },
    ko: { title: '🎨 모양', label: '색상 테마', system: '시스템 설정 사용', light: '라이트', dark: '다크', help: '기본적으로 운영 체제 테마를 따릅니다.' , accent: '강조 색상', compact: '컴팩트 모드', compactHelp: '인터페이스의 간격과 컨트롤 높이를 줄입니다.', red: '빨강(기본값)', blue: '파랑', purple: '보라', green: '초록' },
    pl: { title: '🎨 Wygląd', label: 'Motyw kolorystyczny', system: 'Jak w systemie', light: 'Jasny', dark: 'Ciemny', help: 'Domyślnie używany jest motyw systemu.' , accent: 'Kolor akcentu', compact: 'Tryb kompaktowy', compactHelp: 'Zmniejsza odstępy i wysokość elementów interfejsu.', red: 'Czerwony (domyślny)', blue: 'Niebieski', purple: 'Fioletowy', green: 'Zielony' },
    pt: { title: '🎨 Aparência', label: 'Tema de cores', system: 'Como no sistema', light: 'Claro', dark: 'Escuro', help: 'Por padrão, segue o tema do sistema.', accent: 'Cor de destaque', compact: 'Modo compacto', compactHelp: 'Reduz os espaçamentos e a altura dos controlos da interface.', red: 'Vermelho (predefinição)', blue: 'Azul', purple: 'Roxo', green: 'Verde' }
  };

  const accentColors = { red: '#e60023', blue: '#2563eb', purple: '#8b5cf6', green: '#16a34a' };

  const darkCss = [
    'html.ud-theme-dark { color-scheme: dark !important; }',
    'html.ud-compact body { font-size: 13px !important; }',
    'html.ud-compact button { padding-top: 6px !important; padding-bottom: 6px !important; }',
    'html.ud-compact .settings-section,html.ud-compact .board-info,html.ud-compact .board-stats,html.ud-compact .gallery,html.ud-compact .board-list,html.ud-compact .panel,html.ud-compact .overall-progress { padding-top: 8px !important; padding-bottom: 8px !important; }',
    'html.ud-compact .pin-card,html.ud-compact .board-option,html.ud-compact .item { padding: 7px !important; }',
    'html.ud-compact .settings-section { margin-bottom: 8px !important; }',
    'html[style*="--ud-accent"] button:not(.light):not(.secondary),html[style*="--ud-accent"] .progress-fill,html[style*="--ud-accent"] .progress-bar,html[style*="--ud-accent"] .save-mode-btn.active { background-color:var(--ud-accent) !important; border-color:var(--ud-accent) !important; }',
    'html[style*="--ud-accent"] .status.success,html[style*="--ud-accent"] .settings-status { }',
    'html.ud-theme-dark body { background:#17191d !important; color:#e5e7eb !important; }',
    'html.ud-theme-dark h2,html.ud-theme-dark h3,html.ud-theme-dark .board-name,html.ud-theme-dark .board-stats strong { color:#f3f4f6 !important; }',
    'html.ud-theme-dark .settings-section,html.ud-theme-dark .board-info,html.ud-theme-dark .board-stats,html.ud-theme-dark .gallery,html.ud-theme-dark .board-list,html.ud-theme-dark .progress-bar { background:#24272d !important; color:#e5e7eb !important; }',
    'html.ud-theme-dark .pin-card,html.ud-theme-dark .board-option,html.ud-theme-dark .filename-example,html.ud-theme-dark .settings-choice button { background:#2b2f36 !important; color:#e5e7eb !important; border-color:#454b55 !important; }',
    'html.ud-theme-dark .board-option:hover,html.ud-theme-dark .settings-choice button:hover { background:#363b44 !important; }',
    'html.ud-theme-dark .welcome-text,html.ud-theme-dark .selection-info,html.ud-theme-dark .profile-selection,html.ud-theme-dark .settings-help,html.ud-theme-dark .hint,html.ud-theme-dark .filename-example-label,html.ud-theme-dark .range-labels,html.ud-theme-dark .muted { color:#aeb5c0 !important; }',
    'html.ud-theme-dark .board-stats,html.ud-theme-dark .status,html.ud-theme-dark #log { color:#c3c9d2 !important; }',
    'html.ud-theme-dark .board-stats.has-duplicates { background:#473a20 !important; }',
    'html.ud-theme-dark .progress-bar { background:#363b44 !important; }',
    'html.ud-theme-dark #log { border-color:#3a4049 !important; }',
    'html.ud-theme-dark #log div { border-color:#30353d !important; }',
    'html.ud-theme-dark code { background:#363b44 !important; color:#f3f4f6 !important; }',
    'html.ud-theme-dark input,html.ud-theme-dark select,html.ud-theme-dark textarea,html.ud-theme-dark .settings-input { background:#202329 !important; color:#f3f4f6 !important; border-color:#4a515c !important; }',
    'html.ud-theme-dark button.light,html.ud-theme-dark button.secondary,html.ud-theme-dark .save-mode-btn { background:#383d46 !important; color:#e5e7eb !important; border-color:#505762 !important; }',
    'html.ud-theme-dark #settingsBtn { background:#383d46 !important; color:#e5e7eb !important; }',
    'html.ud-theme-dark button.light:hover,html.ud-theme-dark button.secondary:hover,html.ud-theme-dark .save-mode-btn:hover { background:#484f5a !important; }',
    'html.ud-theme-dark .save-mode-btn.active { background:#e60023 !important; color:#fff !important; border-color:#e60023 !important; }',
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

  function renderLabels(language) {
    const words = translations[getLanguage(language)] || translations.en;
    const section = document.getElementById('udThemeSettings');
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
    section.querySelector('.ud-compact-row span').textContent = words.compact;
    section.querySelector('.ud-compact-help').textContent = words.compactHelp;
  }

  function addSettingsControl(language) {
    const settingsView = document.getElementById('settingsView');
    if (!settingsView || document.getElementById('udThemeSettings')) return;
    const section = document.createElement('div');
    section.className = 'settings-section';
    section.id = 'udThemeSettings';
    section.innerHTML = '<h3></h3><label for="udThemeSelect"></label><select id="udThemeSelect"><option value="system"></option><option value="light"></option><option value="dark"></option></select><div class="settings-help"></div><label for="udAccentSelect" class="ud-appearance-label"></label><select id="udAccentSelect"><option value="red"></option><option value="blue"></option><option value="purple"></option><option value="green"></option></select><label class="ud-compact-row" style="display:flex;align-items:center;gap:7px;margin-top:10px"><input id="udCompactToggle" type="checkbox" style="width:auto;margin:0"><span></span></label><div class="settings-help ud-compact-help"></div>';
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
      if (changes.language) renderLabels(changes.language.newValue || 'auto');
      if (changes.accentColor) applyAccent(changes.accentColor.newValue || 'red');
      if (changes.compactMode) applyCompact(changes.compactMode.newValue);
    });
  }
})();