(() => {
  const STORAGE_KEY = 'theme';
  const DEFAULT_THEME = 'system';
  const translations = {
    ru: { title: '🎨 Тема оформления', label: 'Цветовая тема', system: 'Как в системе', light: 'Светлая', dark: 'Тёмная', help: 'По умолчанию используется тема операционной системы.' },
    en: { title: '🎨 Appearance', label: 'Color theme', system: 'Use system setting', light: 'Light', dark: 'Dark', help: 'Follows your operating system by default.' },
    de: { title: '🎨 Erscheinungsbild', label: 'Farbschema', system: 'Wie im System', light: 'Hell', dark: 'Dunkel', help: 'Standardmäßig wird die Systemeinstellung verwendet.' },
    fr: { title: '🎨 Apparence', label: 'Thème de couleur', system: 'Comme le système', light: 'Clair', dark: 'Sombre', help: 'Utilise le thème du système par défaut.' },
    es: { title: '🎨 Apariencia', label: 'Tema de color', system: 'Como el sistema', light: 'Claro', dark: 'Oscuro', help: 'De forma predeterminada sigue el tema del sistema.' },
    ja: { title: '🎨 外観', label: 'カラーテーマ', system: 'システムに合わせる', light: 'ライト', dark: 'ダーク', help: 'デフォルトではシステムのテーマに合わせます。' },
    zh: { title: '🎨 外观', label: '颜色主题', system: '跟随系统', light: '浅色', dark: '深色', help: '默认跟随操作系统的主题。' },
    ko: { title: '🎨 모양', label: '색상 테마', system: '시스템 설정 사용', light: '라이트', dark: '다크', help: '기본적으로 운영 체제 테마를 따릅니다.' },
    pl: { title: '🎨 Wygląd', label: 'Motyw kolorystyczny', system: 'Jak w systemie', light: 'Jasny', dark: 'Ciemny', help: 'Domyślnie używany jest motyw systemu.' },
    pt: { title: '🎨 Aparência', label: 'Tema de cores', system: 'Como no sistema', light: 'Claro', dark: 'Escuro', help: 'Por padrão, segue o tema do sistema.' }
  };

  const darkCss = [
    'html.ud-theme-dark { color-scheme: dark !important; }',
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
  }

  function addSettingsControl(language) {
    const settingsView = document.getElementById('settingsView');
    if (!settingsView || document.getElementById('udThemeSettings')) return;
    const section = document.createElement('div');
    section.className = 'settings-section';
    section.id = 'udThemeSettings';
    section.innerHTML = '<h3></h3><label for="udThemeSelect"></label><select id="udThemeSelect"><option value="system"></option><option value="light"></option><option value="dark"></option></select><div class="settings-help"></div>';
    const firstSection = settingsView.querySelector('.settings-section');
    settingsView.insertBefore(section, firstSection || settingsView.firstChild);
    const select = section.querySelector('#udThemeSelect');
    select.addEventListener('change', () => {
      applyTheme(select.value);
      chrome.storage.local.set({ [STORAGE_KEY]: selectedTheme });
    });
    renderLabels(language);
  }

  chrome.storage.local.get({ theme: DEFAULT_THEME, language: 'auto' }, result => {
    applyTheme(result.theme);
    addSettingsControl(result.language);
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
    });
  }
})();