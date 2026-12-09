document.addEventListener('DOMContentLoaded', () => {
  let keepAlivePort = chrome.runtime.connect({ name: 'keepAlive' });
  setInterval(() => {
    try {
      keepAlivePort.postMessage({ ping: true });
    } catch (e) {
      keepAlivePort = chrome.runtime.connect({ name: 'keepAlive' });
    }
  }, 20000);	
	
	
  const boardDisplay = document.getElementById('boardDisplay');
  const boardStats = document.getElementById('boardStats');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const selectAllBtn = document.getElementById('selectAllBtn');
  const unselectAllBtn = document.getElementById('unselectAllBtn');
  const selectNewBtn = document.getElementById('selectNewBtn');
  const unselectVideosBtn = document.getElementById('unselectVideosBtn');
  const unselectImagesBtn = document.getElementById('unselectImagesBtn');
  const imageFormatSelect = document.getElementById('imageFormat');
  const imageQualityInput = document.getElementById('imageQuality');
  const imageQualityLabel = document.getElementById('imageQualityLabel');
  const maxImageWidthInput = document.getElementById('maxImageWidth');
  const maxImageHeightInput = document.getElementById('maxImageHeight');
  const maxImageFileSizeInput = document.getElementById('maxImageFileSize');
  const disableImageLimitsInput = document.getElementById('disableImageLimits');
  const videoFormatSelect=document.getElementById('videoFormat'),videoQualityInput=document.getElementById('videoQuality'),videoQualityLabel=document.getElementById('videoQualityLabel'),maxVideoWidthInput=document.getElementById('maxVideoWidth'),maxVideoHeightInput=document.getElementById('maxVideoHeight'),maxVideoFileSizeInput=document.getElementById('maxVideoFileSize'),disableVideoLimitsInput=document.getElementById('disableVideoLimits');
  const settingsBtn = document.getElementById('settingsBtn');
  const managerBtn = document.getElementById('managerBtn');
  const queueSelectedBtn = document.getElementById('queueSelectedBtn');
  const backFromSettingsBtn = document.getElementById('backFromSettingsBtn');
  const mainView = document.getElementById('mainView');
  const welcomeView = document.getElementById('welcomeView');
  const settingsView = document.getElementById('settingsView');
  const previewColumnsSelect = document.getElementById('previewColumns');
  const filenamePatternSelect = document.getElementById('filenamePattern');
  const customFilenamePatternInput = document.getElementById('customFilenamePattern');
  const languageSelect = document.getElementById('languageSelect');
  const filenameBuilder = document.getElementById('filenameBuilder');
  const filenameSeparator = document.getElementById('filenameSeparator');
  const filenameBuilderPreview = document.getElementById('filenameBuilderPreview');
  const filenameBuilderExample = document.getElementById('filenameBuilderExample');
  const resetFilenameTemplateBtn = document.getElementById('resetFilenameTemplateBtn');
  const previewColumnsValue = document.getElementById('previewColumnsValue');
  const clearCurrentHistoryBtn = document.getElementById('clearCurrentHistoryBtn');
  const clearAllHistoryBtn = document.getElementById('clearAllHistoryBtn');
  const clearHistoryStatus = document.getElementById('clearHistoryStatus');
  const downloadBtn = document.getElementById('fetchBtn');
  const stopBtn = document.getElementById('stopBtn');
  const retryBtn = document.getElementById('retryBtn');
  const statusDiv = document.getElementById('status');
  const progressFill = document.getElementById('progressFill');
  const logDiv = document.getElementById('log');
  const saveFolderBtn = document.getElementById('saveFolderBtn');
  const saveZipBtn = document.getElementById('saveZipBtn');
  const folderNameInput = document.getElementById('folderName');
  const gallery = document.getElementById('gallery');
  const selectionInfo = document.getElementById('selectionInfo');
  const profileView = document.getElementById('profileView');
  const profileDisplay = document.getElementById('profileDisplay');
  const profileSelectionInfo = document.getElementById('profileSelectionInfo');
  const profileBoardList = document.getElementById('profileBoardList');
  const profileSelectAllBtn = document.getElementById('profileSelectAllBtn');
  const profileUnselectAllBtn = document.getElementById('profileUnselectAllBtn');
  const profileAnalyzeBtn = document.getElementById('profileAnalyzeBtn');
  const profileRefreshBtn = document.getElementById('profileRefreshBtn');
  const profileStatus = document.getElementById('profileStatus');

  let currentJob = null;
  let lastFailedPins = [];
  let lastFolderName = '';
  let lastSaveMode = 'folder';
  let currentSaveMode = 'folder';
  let allPins = [];
  let analysisStats = null;
  let downloadHistory = []; 
  let analyzedTabId = null;
  let analysisInProgress = false;
  let analysisStartedAt = 0;
  let analysisTimer = null;
  let analysisCancelRequested = false;
  let resumeDownloadPins = [];
  let resumeAction = null;
  let resumeDownloadRequested = false;
  let currentPageMode = 'board';
  let profileBoards = [];
  let currentProfile = null;
  let profileStage = 'boards';

  const pageStateCache = new Map();
  let currentContextKey = null;
  let currentPageUrl = '';

  const LOCALES = {
    ru: {queueSelected:'➕ Добавить выбранное в очередь',queueAdded:'Добавлено: {count}; пропущено дублей: {duplicates}',managerTooltip:"Очередь загрузок",
      appTitle:'📥 Universal Downloader',settings:'Настройки',readyTitle:'Готово к работе',welcomeText:'Откройте поддерживаемую страницу и нажмите «Сканировать».<br>Переходы по сайту не запускают анализ автоматически.',scan:'🔍 Сканировать',boardLabel:'Доска: ',profileLabel:'Профиль: ',detecting:'Определяем...',analyzingBoard:'⏳ Анализируем доску...',selectAll:'Выбрать все',clearSelection:'Снять выбор',onlyNew:'Только новые',removeVideos:'Снять видео',removeImages:'Снять картинки',refresh:'↻ Обновить',media:'Медиа',selectedZero:'Выбрано: 0 / 0',saveAs:'Сохранить как:',folder:'📁 Папка',zip:'📦 ZIP',folderArchiveName:'Имя папки / архива:',autoBoardName:'авто (имя доски)',downloadSelected:'⬇ Скачать выбранное',stop:'⏹ Стоп',retryFailed:'↻ Повторить неудачные',profileBoards:'Доски профиля',analyzeSelectedBoards:'📥 Загрузить выбранные доски',profileHint:'Выберите одну или несколько досок. После анализа медиа из них появятся в общей галерее, где можно снять отдельные элементы перед скачиванием.',back:'← Назад',imageDownload:'Скачивание изображений',imageFormatLabel:'Формат изображений (видео всегда MP4)',original:'Оригинал',filenameLabel:'Имя файла',nameNumber:'00001',nameNumberTitle:'00001 — Название',nameTitleNumber:'Название — 00001',nameTitle:'Название',nameId:'ID',nameCustom:'Настроить вручную',customTemplatePlaceholder:'Например: {n} — {title}',customHelp:'В поле «Шаблон» можно писать любой свой текст. Например, добавить слово <b>помидор</b> — оно будет в имени каждого файла. Можно использовать: <b>{n}</b> — номер, <b>{title}</b> — название, <b>{id}</b> — ID пина, <b>{ext}</b> — расширение. Всё остальное останется в имени каждого файла.',boardSections:'Разделы доски',sectionHelp:'Каждый раздел сохраняется в отдельную папку внутри доски. Пины без раздела остаются в корне доски.',language:'🌐 Язык',languageLabel:'Язык интерфейса',languageAuto:'Автоматически',languageHelp:'«Автоматически» использует язык браузера. Если перевод недоступен, используется English.',gallery:'Галерея',previewColumns:'Превью в ряд: ',downloadHistory:'История скачиваний',clearBoardHistory:'🗑️ Очистить историю этой доски',clearAllHistory:'💣 Очистить историю всех досок',historyHelp:'Очистка истории не удаляет уже скачанные файлы с диска.', booruDepth: '🔍 Ограничение медиа при сканировании', booruLimitLabel: 'Максимум медиа для анализа', booruLimit200: '200 медиа', booruLimit500: '500 медиа (Оптимально)', booruLimit1000: '1000 медиа', booruLimit5000: '5000 медиа (Глубокий поиск)', booruLimitUnlimited: 'Без лимита (⚠️ ест много RAM!)', booruHelp: 'Применяется к Pinterest и Booru-сайтам. Ограничивает количество медиа, собираемых при сканировании.', joyreactorDepth:'🔍 Ограничение сканирования JoyReactor', joyreactorLimitLabel:'Максимум медиа для анализа', joyreactorHelp:'Отдельная настройка, не влияет на Pinterest и Booru. По умолчанию сканирование идёт до конца доступной ленты Реактора.', rule34ApiTitle: '🔑 Rule34 API', rule34ApiKeyLabel: 'API Key', rule34UserIdLabel: 'User ID', rule34ApiHelp: 'Необязательно. Укажите ключ и ID из настроек аккаунта Rule34. Данные хранятся локально в расширении. С API сканирование до 1000 постов выполняется одним запросом; без ключа остаётся медленный HTML-режим.',
      namesStructure:'📁 Имена и структура',builderHelp:'Соберите имя из готовых элементов:',tokenNumber:'Номер',tokenTitle:'Название',tokenPinId:'ID пина',separatorLabel:'Разделитель',separatorSpace:'Пробел',separatorNone:'Без разделителя',templateLabel:'Шаблон:',exampleLabel:'Пример:',resetTemplate:'↺ Сбросить шаблон',templateCodeLabel:'Код:',mainHint:'Статистика и галерея загружаются автоматически при открытии панели. История хранится локально; неудачные и остановленные загрузки можно повторить.',profileLoadError:'Не удалось получить список досок профиля.',
      analysisElapsed:'⏱️ Анализ: {time}',stoppingAnalysis:'⏹ Останавливаем анализ...',analysisStopped:'⏹ Анализ остановлен. Нажмите «Продолжить», чтобы запустить его снова.',profileAnalyzing:'🔍 Анализируем {done}/{total} досок...',foundMedia:'Найдено медиа: {count}',imagesCount:'Картинок: {count}',videosCount:'Видео: {count}',downloadedTotal:'Скачано всего: {count}',selectedSummary:'Выбрано: {selected} / {total}',analysisDone:'✅ Анализ завершён за {time}. Выбрано {selected} из {total}',historyFormatHelp:'Скачивание одного и того же медиа в разных форматах считается отдельными загрузками в истории.',profileRefreshing:'🔍 Обновляем список досок...',profileLoading:'⏳ Загружаем доски...',profileFound:'Найдено досок: {count}. Выберите нужные и нажмите «Загрузить выбранные доски».',profileListLoading:'Загрузка списка досок…',profilePinCount:'{count} пинов',profileNoPinCount:'Количество пинов неизвестно',profileHeader:'Профиль: {name} · {count} досок',profileDone:'✅ Анализ профиля завершён за {time}. Выбрано {selected} из {total}',profileReady:'✅ Готово: {count} досок, {media} уникальных медиа.',selectBoardWarning:'⚠️ Выберите хотя бы одну доску.',selectMediaWarning:'⚠️ Выберите хотя бы одно медиа.',stopButton:'⏹ Стоп',continueButton:'▶ Продолжить',stopLoading:'⏳ Остановка...',starting:'⏳ Запуск...',secondUnit:'с',minuteUnit:'мин',restoredBoard:'↩️ Восстановлен результат анализа. Выбрано {selected} из {total}',restoredProfile:'↩️ Восстановлен результат анализа профиля. Выбрано {selected} из {total}',
      downloadingZip: '⬇ Загрузка медиа {completed}/{total}',
      downloadedZip: '⬇ Загружено {completed}/{total}',
      creatingZip: '📦 Создание ZIP ({count} файлов)...',
      downloadingFolder: '⬇ Скачивание {completed}/{total}',
      downloadSuccess: '✅ Готово! Успешно {successful}/{total}',
      downloadFailedSuffix: ' · ❌ Не удалось: {failed}',
      stoppedRemaining: '⏹ Остановлено. Осталось: {remaining}. Нажмите «Продолжить».',
      stoppedAllSaved: '⏹ Остановлено. Все выбранные медиа уже сохранены.',
      retryProgress: '↻ Повторяем {count} неудачных...',
      retryDonePartial: '⚠️ Повтор завершён: {successful}/{total}',
      retryDoneSuccess: '✅ Повтор завершён: {successful}/{total}',
      stoppingDownloads: '⏹ Останавливаем текущие загрузки...',
      resumeDownload: '▶ Продолжаем скачивание: {count} медиа...',
      startDownload: '⏳ Скачивание {count} медиа...',
      retryLog: '↻ Повтор {attempt}/{max}',
      noDownloadsError: 'Chrome не вернул ID загрузки.',
      downloadInterrupted: 'загрузка прервана',
      downloadTimeout: 'таймаут загрузки {time} с',
      lostDownload: 'Chrome потерял загрузку.'
    },
    en: {queueSelected:'➕ Add selected to queue',queueAdded:'Added: {count}; duplicates skipped: {duplicates}',managerTooltip:"Download Queue",
      appTitle:'📥 Universal Downloader',settings:'Settings',readyTitle:'Ready to go',welcomeText:'Open a supported page and click “Scan”.<br>Browsing the site does not start analysis automatically.',scan:'🔍 Scan',boardLabel:'Board: ',profileLabel:'Profile: ',detecting:'Detecting...',analyzingBoard:'⏳ Analyzing board...',selectAll:'Select all',clearSelection:'Clear selection',onlyNew:'New only',removeVideos:'Remove videos',removeImages:'Remove images',refresh:'↻ Refresh',media:'Media',selectedZero:'Selected: 0 / 0',saveAs:'Save as:',folder:'📁 Folder',zip:'📦 ZIP',folderArchiveName:'Folder / archive name:',autoBoardName:'auto (board name)',downloadSelected:'⬇ Download selected',stop:'⏹ Stop',retryFailed:'↻ Retry failed',profileBoards:'Profile boards',analyzeSelectedBoards:'📥 Download selected boards',profileHint:'Select one or more boards. After analysis, their media will appear in the gallery for individual selection.',back:'← Back',imageDownload:'Image downloads',imageFormatLabel:'Image format (video is always MP4)',original:'Original',filenameLabel:'File name',nameNumber:'00001',nameNumberTitle:'00001 — Title',nameTitleNumber:'Title — 00001',nameTitle:'Title',nameId:'ID',nameCustom:'Customize manually',customTemplatePlaceholder:'For example: {n} — {title}',customHelp:'In the “Template” field, you can write any text you want. For example, add <b>tomato</b> and it will appear in every file name. You can use: <b>{n}</b> — number, <b>{title}</b> — title, <b>{id}</b> — pin ID, <b>{ext}</b> — extension. Any other text stays in every file name.',boardSections:'Board sections',sectionHelp:'Each section is saved in its own folder inside the board. Pins without a section stay in the board root.',language:'🌐 Language',languageLabel:'Interface language',languageAuto:'Automatic',languageHelp:'“Automatic” uses your browser language. English is used if a translation is unavailable.',gallery:'Gallery',previewColumns:'Previews per row: ',downloadHistory:'Download history',clearBoardHistory:'🗑️ Clear this board’s history',clearAllHistory:'💣 Clear all history',historyHelp:'Clearing history does not delete files already saved to disk.', booruDepth: '🔍 Scan media limit', booruLimitLabel: 'Maximum media to scan', booruLimit200: '200 media', booruLimit500: '500 media (Optimal)', booruLimit1000: '1000 media', booruLimit5000: '5000 media (Deep search)', booruLimitUnlimited: 'Unlimited (⚠️ uses high RAM!)', booruHelp: 'Applies to Pinterest and Booru sites. Limits how many media items are collected during a scan.', joyreactorDepth:'🔍 JoyReactor scan limit', joyreactorLimitLabel:'Maximum media to scan', joyreactorHelp:'Independent from Pinterest and Booru. By default, scanning continues until the available JoyReactor feed ends.', rule34ApiTitle: '🔑 Rule34 API', rule34ApiKeyLabel: 'API Key', rule34UserIdLabel: 'User ID', rule34ApiHelp: 'Optional. Enter the key and ID from your Rule34 account settings. They are stored locally in the extension. With the API, up to 1000 posts are scanned in one request; without credentials, the slower HTML mode is used.',
      namesStructure:'📁 Names and structure',builderHelp:'Build a name from ready-made elements:',tokenNumber:'Number',tokenTitle:'Title',tokenPinId:'Pin ID',separatorLabel:'Separator',separatorSpace:'Space',separatorNone:'No separator',templateLabel:'Template:',exampleLabel:'Example:',resetTemplate:'↺ Reset template',templateCodeLabel:'Code:',mainHint:'Statistics and the gallery load automatically when the panel opens. History is stored locally; failed and stopped downloads can be retried.',profileLoadError:'Could not get the profile board list.',
      analysisElapsed:'⏱️ Analysis: {time}',stoppingAnalysis:'⏹ Stopping analysis...',analysisStopped:'⏹ Analysis stopped. Click “Continue” to run it again.',profileAnalyzing:'🔍 Analyzing {done}/{total} boards...',foundMedia:'Media found: {count}',imagesCount:'Images: {count}',videosCount:'Videos: {count}',downloadedTotal:'Downloaded: {count}',selectedSummary:'Selected: {selected} / {total}',analysisDone:'✅ Analysis completed in {time}. Selected {selected} of {total}',historyFormatHelp:'Downloading the same media in different formats is recorded as separate downloads in history.',profileRefreshing:'🔍 Refreshing board list...',profileLoading:'⏳ Loading boards...',profileFound:'Boards found: {count}. Select the ones you need and click “Download selected boards”.',profileListLoading:'Loading board list…',profilePinCount:'{count} pins',profileNoPinCount:'Pin count unknown',profileHeader:'Profile: {name} · {count} boards',profileDone:'✅ Profile analysis completed in {time}. Selected {selected} of {total}',profileReady:'✅ Ready: {count} boards, {media} unique media.',selectBoardWarning:'⚠️ Select at least one board.',selectMediaWarning:'⚠️ Select at least one media item.',stopButton:'⏹ Stop',continueButton:'▶ Continue',stopLoading:'⏳ Stopping...',starting:'⏳ Starting...',secondUnit:'s',minuteUnit:'min',restoredBoard:'↩️ Analysis result restored. Selected {selected} of {total}',restoredProfile:'↩️ Profile analysis result restored. Selected {selected} of {total}',
      downloadingZip: '⬇ Downloading media {completed}/{total}',
      downloadedZip: '⬇ Downloaded {completed}/{total}',
      creatingZip: '📦 Creating ZIP ({count} files)...',
      downloadingFolder: '⬇ Downloading {completed}/{total}',
      downloadSuccess: '✅ Done! Success {successful}/{total}',
      downloadFailedSuffix: ' · ❌ Failed: {failed}',
      stoppedRemaining: '⏹ Stopped. Remaining: {remaining}. Click “Continue”.',
      stoppedAllSaved: '⏹ Stopped. All selected media already saved.',
      retryProgress: '↻ Retrying {count} failed...',
      retryDonePartial: '⚠️ Retry complete: {successful}/{total}',
      retryDoneSuccess: '✅ Retry complete: {successful}/{total}',
      stoppingDownloads: '⏹ Stopping current downloads...',
      resumeDownload: '▶ Resuming download: {count} media...',
      startDownload: '⏳ Downloading {count} media...',
      retryLog: '↻ Retry {attempt}/{max}',
      noDownloadsError: 'Chrome did not return a download ID.',
      downloadInterrupted: 'download interrupted',
      downloadTimeout: 'download timeout {time} s',
      lostDownload: 'Chrome lost the download.'
    },
    de: {queueSelected:'➕ Auswahl zur Warteschlange hinzufügen',queueAdded:'Hinzugefügt: {count}; Duplikate übersprungen: {duplicates}',managerTooltip:"Download-Warteschlange",
      appTitle:'📌 Universal Downloader',settings:'Einstellungen',readyTitle:'Bereit',welcomeText:'Öffne eine Seite und klicke auf „Scannen“.',scan:'🔍 Scannen',boardLabel:'Board: ',profileLabel:'Profil: ',detecting:'Erkennen…',analyzingBoard:'⏳ Board wird analysiert…',selectAll:'Alle auswählen',clearSelection:'Auswahl aufheben',onlyNew:'Nur neue',removeVideos:'Videos abwählen',removeImages:'Bilder abwählen',refresh:'↻ Aktualisieren',media:'Medien',selectedZero:'Ausgewählt: 0 / 0',saveAs:'Speichern als:',folder:'📁 Ordner',zip:'📦 ZIP',folderArchiveName:'Ordner-/Archivname:',autoBoardName:'automatisch (Boardname)',downloadSelected:'⬇ Auswahl herunterladen',stop:'⏹ Stopp',retryFailed:'↻ Fehlgeschlagene wiederholen',profileBoards:'Profil-Boards',analyzeSelectedBoards:'📥 Ausgewählte Boards laden',profileHint:'Wähle ein oder mehrere Boards aus. Die gefundenen Medien erscheinen anschließend in der Galerie.',back:'← Zurück',imageDownload:'Bild-Downloads',imageFormatLabel:'Bildformat (Videos immer MP4)',original:'Original',filenameLabel:'Dateiname',nameNumber:'00001',nameNumberTitle:'00001 — Titel',nameTitleNumber:'Titel — 00001',nameTitle:'Titel',nameId:'ID',nameCustom:'Benutzerdefiniert',customTemplatePlaceholder:'Zum Beispiel: {n} — {title}',boardSections:'Board-Abschnitte',sectionHelp:'Jeder Abschnitt wird in einem eigenen Ordner gespeichert.',language:'🌐 Sprache',languageLabel:'Oberflächensprache',languageAuto:'Automatisch',languageHelp:'Automatisch verwendet die Browsersprache. Nicht verfügbare Übersetzungen werden auf Englisch angezeigt.',gallery:'Galerie',previewColumns:'Vorschaubilder pro Zeile: ',downloadHistory:'Download-Verlauf',clearBoardHistory:'🗑️ Verlauf dieses Boards löschen',clearAllHistory:'💣 Gesamten Verlauf löschen',historyHelp:'Das Löschen des Verlaufs entfernt keine bereits gespeicherten Dateien.',booruDepth:'🔍 Booru-Suchtiefe',booruLimitLabel:'Maximale Anzahl Dateien',booruLimit200:'200 Medien',booruLimit500:'500 Medien (empfohlen)',booruLimit1000:'1000 Medien',booruLimit5000:'5000 Medien (Tiefensuche)',booruLimitUnlimited:'Unbegrenzt (⚠️ hoher RAM-Verbrauch)',namesStructure:'📁 Namen und Struktur',builderHelp:'Dateinamen aus Bausteinen erstellen:',tokenNumber:'Nummer',tokenTitle:'Titel',tokenPinId:'Pin-ID',separatorLabel:'Trennzeichen',separatorSpace:'Leerzeichen',separatorNone:'Kein Trennzeichen',templateLabel:'Vorlage:',exampleLabel:'Beispiel:',resetTemplate:'↺ Vorlage zurücksetzen',mainHint:'Der Verlauf wird lokal gespeichert. Fehlgeschlagene und angehaltene Downloads können fortgesetzt werden.',profileLoadError:'Profil-Boards konnten nicht geladen werden.',analysisElapsed:'⏱️ Analyse: {time}',stoppingAnalysis:'⏹ Analyse wird angehalten…',analysisStopped:'⏹ Analyse angehalten. Klicke auf „Fortsetzen“, um erneut zu starten.',profileAnalyzing:'🔍 Analysiere {done}/{total} Boards…',foundMedia:'Gefundene Medien: {count}',imagesCount:'Bilder: {count}',videosCount:'Videos: {count}',downloadedTotal:'Insgesamt heruntergeladen: {count}',selectedSummary:'Ausgewählt: {selected} / {total}',analysisDone:'✅ Analyse in {time} abgeschlossen. {selected} von {total} ausgewählt',profileLoading:'⏳ Boards werden geladen…',profileFound:'Boards gefunden: {count}. Wähle die gewünschten Boards aus.',profilePinCount:'{count} Pins',profileNoPinCount:'Pin-Anzahl unbekannt',profileHeader:'Profil: {name} · {count} Boards',selectBoardWarning:'⚠️ Wähle mindestens ein Board aus.',selectMediaWarning:'⚠️ Wähle mindestens ein Medium aus.',stopButton:'⏹ Stopp',continueButton:'▶ Fortsetzen',secondUnit:'s',minuteUnit:'Min.',downloadSuccess:'✅ Fertig! Erfolgreich: {successful}/{total}',retryProgress:'↻ Wiederhole {count} fehlgeschlagene Downloads…'
    },
    fr: {queueSelected:'➕ Ajouter la sélection à la file',queueAdded:'Ajoutés : {count} ; doublons ignorés : {duplicates}',managerTooltip:"File de téléchargements",
      appTitle:'📌 Universal Downloader',settings:'Paramètres',readyTitle:'Prêt',welcomeText:'Ouvrez une page et cliquez sur « Analyser ».',scan:'🔍 Analyser',boardLabel:'Tableau : ',profileLabel:'Profil : ',detecting:'Détection…',analyzingBoard:'⏳ Analyse du tableau…',selectAll:'Tout sélectionner',clearSelection:'Tout désélectionner',onlyNew:'Nouveaux uniquement',removeVideos:'Désélectionner les vidéos',removeImages:'Désélectionner les images',refresh:'↻ Actualiser',media:'Médias',selectedZero:'Sélectionnés : 0 / 0',saveAs:'Enregistrer sous :',folder:'📁 Dossier',zip:'📦 ZIP',folderArchiveName:'Nom du dossier / archive :',autoBoardName:'auto (nom du tableau)',downloadSelected:'⬇ Télécharger la sélection',stop:'⏹ Arrêter',retryFailed:'↻ Réessayer les échecs',profileBoards:'Tableaux du profil',analyzeSelectedBoards:'📥 Télécharger les tableaux sélectionnés',profileHint:'Sélectionnez un ou plusieurs tableaux. Les médias trouvés apparaîtront ensuite dans la galerie.',back:'← Retour',imageDownload:'Téléchargement des images',imageFormatLabel:'Format des images (vidéos toujours en MP4)',original:'Original',filenameLabel:'Nom du fichier',nameNumber:'00001',nameNumberTitle:'00001 — Titre',nameTitleNumber:'Titre — 00001',nameTitle:'Titre',nameId:'ID',nameCustom:'Personnalisé',customTemplatePlaceholder:'Par exemple : {n} — {title}',boardSections:'Sections du tableau',sectionHelp:'Chaque section est enregistrée dans son propre dossier.',language:'🌐 Langue',languageLabel:'Langue de l’interface',languageAuto:'Automatique',languageHelp:'Le mode automatique utilise la langue du navigateur. Les traductions indisponibles utilisent l’anglais.',gallery:'Galerie',previewColumns:'Aperçus par ligne : ',downloadHistory:'Historique des téléchargements',clearBoardHistory:'🗑️ Effacer l’historique de ce tableau',clearAllHistory:'💣 Effacer tout l’historique',historyHelp:'Effacer l’historique ne supprime pas les fichiers déjà enregistrés.',booruDepth:'🔍 Profondeur de recherche Booru',booruLimitLabel:'Nombre maximal de fichiers',booruLimit200:'200 médias',booruLimit500:'500 médias (optimal)',booruLimit1000:'1000 médias',booruLimit5000:'5000 médias (recherche approfondie)',booruLimitUnlimited:'Illimité (⚠️ forte utilisation de RAM)',namesStructure:'📁 Noms et structure',builderHelp:'Composez un nom avec les éléments disponibles :',tokenNumber:'Numéro',tokenTitle:'Titre',tokenPinId:'ID du Pin',separatorLabel:'Séparateur',separatorSpace:'Espace',separatorNone:'Aucun séparateur',templateLabel:'Modèle :',exampleLabel:'Exemple :',resetTemplate:'↺ Réinitialiser le modèle',mainHint:'L’historique est stocké localement. Les téléchargements échoués ou interrompus peuvent être relancés.',profileLoadError:'Impossible de récupérer les tableaux du profil.',analysisElapsed:'⏱️ Analyse : {time}',stoppingAnalysis:'⏹ Arrêt de l’analyse…',analysisStopped:'⏹ Analyse arrêtée. Cliquez sur « Continuer » pour reprendre.',profileAnalyzing:'🔍 Analyse de {done}/{total} tableaux…',foundMedia:'Médias trouvés : {count}',imagesCount:'Images : {count}',videosCount:'Vidéos : {count}',downloadedTotal:'Total téléchargé : {count}',selectedSummary:'Sélectionnés : {selected} / {total}',analysisDone:'✅ Analyse terminée en {time}. {selected} sur {total} sélectionnés',profileLoading:'⏳ Chargement des tableaux…',profileFound:'Tableaux trouvés : {count}. Sélectionnez ceux souhaités.',profilePinCount:'{count} épingles',profileNoPinCount:'Nombre d’épingles inconnu',profileHeader:'Profil : {name} · {count} tableaux',selectBoardWarning:'⚠️ Sélectionnez au moins un tableau.',selectMediaWarning:'⚠️ Sélectionnez au moins un média.',stopButton:'⏹ Arrêter',continueButton:'▶ Continuer',secondUnit:'s',minuteUnit:'min',downloadSuccess:'✅ Terminé ! Réussis : {successful}/{total}',retryProgress:'↻ Nouvelle tentative pour {count} échecs…'
    },
    es: {queueSelected:'➕ Añadir selección a la cola',queueAdded:'Añadidos: {count}; duplicados omitidos: {duplicates}',managerTooltip:"Cola de descargas",
      appTitle:'📌 Universal Downloader',settings:'Ajustes',readyTitle:'Listo',welcomeText:'Abre una página y pulsa «Escanear».',scan:'🔍 Escanear',boardLabel:'Tablero: ',profileLabel:'Perfil: ',detecting:'Detectando…',analyzingBoard:'⏳ Analizando tablero…',selectAll:'Seleccionar todo',clearSelection:'Quitar selección',onlyNew:'Solo nuevos',removeVideos:'Deseleccionar vídeos',removeImages:'Deseleccionar imágenes',refresh:'↻ Actualizar',media:'Multimedia',selectedZero:'Seleccionados: 0 / 0',saveAs:'Guardar como:',folder:'📁 Carpeta',zip:'📦 ZIP',folderArchiveName:'Nombre de carpeta / archivo:',autoBoardName:'auto (nombre del tablero)',downloadSelected:'⬇ Descargar selección',stop:'⏹ Detener',retryFailed:'↻ Reintentar fallidos',profileBoards:'Tableros del perfil',analyzeSelectedBoards:'📥 Descargar tableros seleccionados',profileHint:'Selecciona uno o varios tableros. Los archivos encontrados aparecerán después en la galería.',back:'← Atrás',imageDownload:'Descarga de imágenes',imageFormatLabel:'Formato de imagen (vídeo siempre MP4)',original:'Original',filenameLabel:'Nombre del archivo',nameNumber:'00001',nameNumberTitle:'00001 — Título',nameTitleNumber:'Título — 00001',nameTitle:'Título',nameId:'ID',nameCustom:'Personalizado',customTemplatePlaceholder:'Por ejemplo: {n} — {title}',boardSections:'Secciones del tablero',sectionHelp:'Cada sección se guarda en su propia carpeta.',language:'🌐 Idioma',languageLabel:'Idioma de la interfaz',languageAuto:'Automático',languageHelp:'El modo automático usa el idioma del navegador. Si falta una traducción, se usa inglés.',gallery:'Galería',previewColumns:'Vistas previas por fila: ',downloadHistory:'Historial de descargas',clearBoardHistory:'🗑️ Borrar el historial de este tablero',clearAllHistory:'💣 Borrar todo el historial',historyHelp:'Borrar el historial no elimina los archivos guardados.',booruDepth:'🔍 Profundidad de búsqueda Booru',booruLimitLabel:'Máximo de archivos',booruLimit200:'200 archivos',booruLimit500:'500 archivos (óptimo)',booruLimit1000:'1000 archivos',booruLimit5000:'5000 archivos (búsqueda profunda)',booruLimitUnlimited:'Sin límite (⚠️ usa mucha RAM)',namesStructure:'📁 Nombres y estructura',builderHelp:'Crea un nombre con estos elementos:',tokenNumber:'Número',tokenTitle:'Título',tokenPinId:'ID del Pin',separatorLabel:'Separador',separatorSpace:'Espacio',separatorNone:'Sin separador',templateLabel:'Plantilla:',exampleLabel:'Ejemplo:',resetTemplate:'↺ Restablecer plantilla',mainHint:'El historial se guarda localmente. Puedes reintentar las descargas fallidas o detenidas.',profileLoadError:'No se pudo obtener la lista de tableros del perfil.',analysisElapsed:'⏱️ Análisis: {time}',stoppingAnalysis:'⏹ Deteniendo análisis…',analysisStopped:'⏹ Análisis detenido. Pulsa «Continuar» para reanudar.',profileAnalyzing:'🔍 Analizando {done}/{total} tableros…',foundMedia:'Archivos encontrados: {count}',imagesCount:'Imágenes: {count}',videosCount:'Vídeos: {count}',downloadedTotal:'Descargados en total: {count}',selectedSummary:'Seleccionados: {selected} / {total}',analysisDone:'✅ Análisis terminado en {time}. Seleccionados {selected} de {total}',profileLoading:'⏳ Cargando tableros…',profileFound:'Tableros encontrados: {count}. Selecciona los que necesites.',profilePinCount:'{count} pines',profileNoPinCount:'Número de pines desconocido',profileHeader:'Perfil: {name} · {count} tableros',selectBoardWarning:'⚠️ Selecciona al menos un tablero.',selectMediaWarning:'⚠️ Selecciona al menos un archivo.',stopButton:'⏹ Detener',continueButton:'▶ Continuar',secondUnit:'s',minuteUnit:'min',downloadSuccess:'✅ ¡Listo! Correctos: {successful}/{total}',retryProgress:'↻ Reintentando {count} fallidos…'
    },
    ja: {queueSelected:'➕ 選択項目をキューに追加',queueAdded:'追加: {count}、重複をスキップ: {duplicates}',managerTooltip:"ダウンロードキュー",
      appTitle:'📌 Universal Downloader',settings:'設定',readyTitle:'準備完了',welcomeText:'ページを開いて「スキャン」をクリックしてください。',scan:'🔍 スキャン',boardLabel:'ボード: ',profileLabel:'プロフィール: ',detecting:'確認中…',analyzingBoard:'⏳ ボードを解析中…',selectAll:'すべて選択',clearSelection:'選択を解除',onlyNew:'新規のみ',removeVideos:'動画の選択を解除',removeImages:'画像の選択を解除',refresh:'↻ 更新',media:'メディア',selectedZero:'選択済み: 0 / 0',saveAs:'保存形式:',folder:'📁 フォルダー',zip:'📦 ZIP',folderArchiveName:'フォルダー / アーカイブ名:',autoBoardName:'自動（ボード名）',downloadSelected:'⬇ 選択項目をダウンロード',stop:'⏹ 停止',retryFailed:'↻ 失敗分を再試行',profileBoards:'プロフィールのボード',analyzeSelectedBoards:'📥 選択したボードを取得',profileHint:'ボードを選択してください。検出されたメディアはギャラリーに表示されます。',back:'← 戻る',imageDownload:'画像のダウンロード',imageFormatLabel:'画像形式（動画は常に MP4）',original:'オリジナル',filenameLabel:'ファイル名',nameNumber:'00001',nameNumberTitle:'00001 — タイトル',nameTitleNumber:'タイトル — 00001',nameTitle:'タイトル',nameId:'ID',nameCustom:'カスタム',customTemplatePlaceholder:'例: {n} — {title}',boardSections:'ボードのセクション',sectionHelp:'各セクションは個別のフォルダーに保存されます。',language:'🌐 言語',languageLabel:'インターフェース言語',languageAuto:'自動',languageHelp:'自動ではブラウザーの言語を使用します。翻訳がない場合は英語になります。',gallery:'ギャラリー',previewColumns:'1行あたりのプレビュー数: ',downloadHistory:'ダウンロード履歴',clearBoardHistory:'🗑️ このボードの履歴を削除',clearAllHistory:'💣 すべての履歴を削除',historyHelp:'履歴を消去しても保存済みファイルは削除されません。',booruDepth:'🔍 Booru検索範囲',booruLimitLabel:'読み込むファイルの最大数',booruLimit200:'メディア 200 件',booruLimit500:'メディア 500 件（推奨）',booruLimit1000:'メディア 1000 件',booruLimit5000:'メディア 5000 件（詳細検索）',booruLimitUnlimited:'無制限（⚠️ RAMを大量に使用）',namesStructure:'📁 名前と構成',builderHelp:'要素を組み合わせて名前を作成:',tokenNumber:'番号',tokenTitle:'タイトル',tokenPinId:'Pin ID',separatorLabel:'区切り文字',separatorSpace:'スペース',separatorNone:'区切りなし',templateLabel:'テンプレート:',exampleLabel:'例:',resetTemplate:'↺ テンプレートをリセット',mainHint:'履歴はローカルに保存されます。失敗または停止したダウンロードは再試行できます。',profileLoadError:'プロフィールのボード一覧を取得できませんでした。',analysisElapsed:'⏱️ 解析時間: {time}',stoppingAnalysis:'⏹ 解析を停止中…',analysisStopped:'⏹ 解析を停止しました。「続行」をクリックすると再開します。',profileAnalyzing:'🔍 {done}/{total} 件のボードを解析中…',foundMedia:'検出したメディア: {count}',imagesCount:'画像: {count}',videosCount:'動画: {count}',downloadedTotal:'ダウンロード合計: {count}',selectedSummary:'選択済み: {selected} / {total}',analysisDone:'✅ {time} で解析完了。{total} 件中 {selected} 件を選択',profileLoading:'⏳ ボードを読み込み中…',profileFound:'ボードが {count} 件見つかりました。選択してください。',profilePinCount:'ピン {count} 件',profileNoPinCount:'ピン数不明',profileHeader:'プロフィール: {name} · ボード {count} 件',selectBoardWarning:'⚠️ ボードを1つ以上選択してください。',selectMediaWarning:'⚠️ メディアを1つ以上選択してください。',stopButton:'⏹ 停止',continueButton:'▶ 続行',secondUnit:'秒',minuteUnit:'分',downloadSuccess:'✅ 完了！成功: {successful}/{total}',retryProgress:'↻ 失敗した {count} 件を再試行中…'
    },
    zh: {queueSelected:'➕ 将所选项目加入队列',queueAdded:'已添加：{count}；跳过重复项：{duplicates}',managerTooltip:"下载队列",
      appTitle:'📌 Universal Downloader',settings:'设置',readyTitle:'准备就绪',welcomeText:'打开页面并点击“扫描”。',scan:'🔍 扫描',boardLabel:'画板：',profileLabel:'个人主页：',detecting:'正在识别…',analyzingBoard:'⏳ 正在分析画板…',selectAll:'全选',clearSelection:'取消选择',onlyNew:'仅新内容',removeVideos:'取消选择视频',removeImages:'取消选择图片',refresh:'↻ 刷新',media:'媒体',selectedZero:'已选择：0 / 0',saveAs:'保存为：',folder:'📁 文件夹',zip:'📦 ZIP',folderArchiveName:'文件夹 / 压缩包名称：',autoBoardName:'自动（画板名称）',downloadSelected:'⬇ 下载所选内容',stop:'⏹ 停止',retryFailed:'↻ 重试失败项',profileBoards:'主页画板',analyzeSelectedBoards:'📥 下载所选画板',profileHint:'选择一个或多个画板。扫描到的媒体随后会显示在图库中。',back:'← 返回',imageDownload:'图片下载',imageFormatLabel:'图片格式（视频始终为 MP4）',original:'原始格式',filenameLabel:'文件名',nameNumber:'00001',nameNumberTitle:'00001 — 标题',nameTitleNumber:'标题 — 00001',nameTitle:'标题',nameId:'ID',nameCustom:'自定义',customTemplatePlaceholder:'例如：{n} — {title}',boardSections:'画板分区',sectionHelp:'每个分区都会保存到单独的文件夹。',language:'🌐 语言',languageLabel:'界面语言',languageAuto:'自动',languageHelp:'自动模式使用浏览器语言。没有对应翻译时将使用英语。',gallery:'图库',previewColumns:'每行预览数：',downloadHistory:'下载历史',clearBoardHistory:'🗑️ 清除此画板的历史',clearAllHistory:'💣 清除全部历史',historyHelp:'清除历史不会删除已保存到磁盘的文件。',booruDepth:'🔍 Booru 搜索深度',booruLimitLabel:'最大加载文件数',booruLimit200:'200 个媒体',booruLimit500:'500 个媒体（推荐）',booruLimit1000:'1000 个媒体',booruLimit5000:'5000 个媒体（深度搜索）',booruLimitUnlimited:'不限（⚠️ 占用大量内存）',namesStructure:'📁 文件名与结构',builderHelp:'使用以下元素组合文件名：',tokenNumber:'编号',tokenTitle:'标题',tokenPinId:'Pin ID',separatorLabel:'分隔符',separatorSpace:'空格',separatorNone:'无分隔符',templateLabel:'模板：',exampleLabel:'示例：',resetTemplate:'↺ 重置模板',mainHint:'历史记录保存在本地。失败或已停止的下载可以重试。',profileLoadError:'无法获取主页画板列表。',analysisElapsed:'⏱️ 分析用时：{time}',stoppingAnalysis:'⏹ 正在停止分析…',analysisStopped:'⏹ 分析已停止。点击“继续”可重新开始。',profileAnalyzing:'🔍 正在分析画板 {done}/{total}…',foundMedia:'找到媒体：{count}',imagesCount:'图片：{count}',videosCount:'视频：{count}',downloadedTotal:'累计下载：{count}',selectedSummary:'已选择：{selected} / {total}',analysisDone:'✅ 分析完成，用时 {time}。已选择 {selected}/{total}',profileLoading:'⏳ 正在加载画板…',profileFound:'找到 {count} 个画板。请选择需要的画板。',profilePinCount:'{count} 个 Pin',profileNoPinCount:'Pin 数量未知',profileHeader:'主页：{name} · {count} 个画板',selectBoardWarning:'⚠️ 请至少选择一个画板。',selectMediaWarning:'⚠️ 请至少选择一项媒体。',stopButton:'⏹ 停止',continueButton:'▶ 继续',secondUnit:'秒',minuteUnit:'分钟',downloadSuccess:'✅ 完成！成功 {successful}/{total}',retryProgress:'↻ 正在重试 {count} 个失败项…'
    },
    ko: {queueSelected:'➕ 선택 항목을 대기열에 추가',queueAdded:'추가됨: {count}; 중복 건너뜀: {duplicates}',managerTooltip:"다운로드 대기열",
      appTitle:'📌 Universal Downloader',settings:'설정',readyTitle:'준비 완료',welcomeText:'페이지를 열고 “스캔”을 클릭하세요.',scan:'🔍 스캔',boardLabel:'보드: ',profileLabel:'프로필: ',detecting:'확인 중…',analyzingBoard:'⏳ 보드 분석 중…',selectAll:'모두 선택',clearSelection:'선택 해제',onlyNew:'새 항목만',removeVideos:'동영상 선택 해제',removeImages:'이미지 선택 해제',refresh:'↻ 새로고침',media:'미디어',selectedZero:'선택됨: 0 / 0',saveAs:'저장 형식:',folder:'📁 폴더',zip:'📦 ZIP',folderArchiveName:'폴더 / 압축 파일 이름:',autoBoardName:'자동 (보드 이름)',downloadSelected:'⬇ 선택 항목 다운로드',stop:'⏹ 중지',retryFailed:'↻ 실패 항목 재시도',profileBoards:'프로필 보드',analyzeSelectedBoards:'📥 선택한 보드 다운로드',profileHint:'하나 이상의 보드를 선택하세요. 검색된 미디어는 갤러리에 표시됩니다.',back:'← 뒤로',imageDownload:'이미지 다운로드',imageFormatLabel:'이미지 형식 (동영상은 항상 MP4)',original:'원본',filenameLabel:'파일 이름',nameNumber:'00001',nameNumberTitle:'00001 — 제목',nameTitleNumber:'제목 — 00001',nameTitle:'제목',nameId:'ID',nameCustom:'사용자 지정',customTemplatePlaceholder:'예: {n} — {title}',boardSections:'보드 섹션',sectionHelp:'각 섹션은 별도의 폴더에 저장됩니다.',language:'🌐 언어',languageLabel:'인터페이스 언어',languageAuto:'자동',languageHelp:'자동 모드는 브라우저 언어를 사용합니다. 번역이 없으면 영어가 표시됩니다.',gallery:'갤러리',previewColumns:'한 줄당 미리보기: ',downloadHistory:'다운로드 기록',clearBoardHistory:'🗑️ 이 보드의 기록 삭제',clearAllHistory:'💣 모든 기록 삭제',historyHelp:'기록을 지워도 이미 저장된 파일은 삭제되지 않습니다.',booruDepth:'🔍 Booru 검색 범위',booruLimitLabel:'최대 파일 수',booruLimit200:'미디어 200개',booruLimit500:'미디어 500개 (권장)',booruLimit1000:'미디어 1000개',booruLimit5000:'미디어 5000개 (심층 검색)',booruLimitUnlimited:'무제한 (⚠️ RAM 많이 사용)',namesStructure:'📁 이름 및 구조',builderHelp:'요소를 조합해 파일 이름 만들기:',tokenNumber:'번호',tokenTitle:'제목',tokenPinId:'Pin ID',separatorLabel:'구분자',separatorSpace:'공백',separatorNone:'구분자 없음',templateLabel:'템플릿:',exampleLabel:'예시:',resetTemplate:'↺ 템플릿 초기화',mainHint:'기록은 로컬에 저장됩니다. 실패하거나 중지된 다운로드를 다시 시도할 수 있습니다.',profileLoadError:'프로필 보드 목록을 가져오지 못했습니다.',analysisElapsed:'⏱️ 분석: {time}',stoppingAnalysis:'⏹ 분석 중지 중…',analysisStopped:'⏹ 분석이 중지되었습니다. “계속”을 눌러 다시 시작하세요.',profileAnalyzing:'🔍 보드 분석 중 {done}/{total}…',foundMedia:'찾은 미디어: {count}',imagesCount:'이미지: {count}',videosCount:'동영상: {count}',downloadedTotal:'총 다운로드: {count}',selectedSummary:'선택됨: {selected} / {total}',analysisDone:'✅ {time} 만에 분석 완료. {total}개 중 {selected}개 선택',profileLoading:'⏳ 보드 불러오는 중…',profileFound:'보드 {count}개를 찾았습니다. 필요한 항목을 선택하세요.',profilePinCount:'핀 {count}개',profileNoPinCount:'핀 개수 알 수 없음',profileHeader:'프로필: {name} · 보드 {count}개',selectBoardWarning:'⚠️ 보드를 하나 이상 선택하세요.',selectMediaWarning:'⚠️ 미디어를 하나 이상 선택하세요.',stopButton:'⏹ 중지',continueButton:'▶ 계속',secondUnit:'초',minuteUnit:'분',downloadSuccess:'✅ 완료! 성공 {successful}/{total}',retryProgress:'↻ 실패한 {count}개 재시도 중…'
    },
    pl: {queueSelected:'➕ Dodaj wybrane do kolejki',queueAdded:'Dodano: {count}; pominięte duplikaty: {duplicates}',managerTooltip:"Kolejka pobierania",
      appTitle:'📌 Universal Downloader',settings:'Ustawienia',readyTitle:'Gotowe',welcomeText:'Otwórz stronę i kliknij „Skanuj”.',scan:'🔍 Skanuj',boardLabel:'Tablica: ',profileLabel:'Profil: ',detecting:'Wykrywanie…',analyzingBoard:'⏳ Analizowanie tablicy…',selectAll:'Zaznacz wszystko',clearSelection:'Wyczyść zaznaczenie',onlyNew:'Tylko nowe',removeVideos:'Odznacz filmy',removeImages:'Odznacz obrazy',refresh:'↻ Odśwież',media:'Media',selectedZero:'Wybrano: 0 / 0',saveAs:'Zapisz jako:',folder:'📁 Folder',zip:'📦 ZIP',folderArchiveName:'Nazwa folderu / archiwum:',autoBoardName:'auto (nazwa tablicy)',downloadSelected:'⬇ Pobierz zaznaczone',stop:'⏹ Zatrzymaj',retryFailed:'↻ Ponów nieudane',profileBoards:'Tablice profilu',analyzeSelectedBoards:'📥 Pobierz wybrane tablice',profileHint:'Wybierz jedną lub więcej tablic. Znalezione multimedia pojawią się w galerii.',back:'← Wstecz',imageDownload:'Pobieranie obrazów',imageFormatLabel:'Format obrazów (wideo zawsze MP4)',original:'Oryginał',filenameLabel:'Nazwa pliku',nameNumber:'00001',nameNumberTitle:'00001 — Tytuł',nameTitleNumber:'Tytuł — 00001',nameTitle:'Tytuł',nameId:'ID',nameCustom:'Własny',customTemplatePlaceholder:'Na przykład: {n} — {title}',boardSections:'Sekcje tablicy',sectionHelp:'Każda sekcja jest zapisywana we własnym folderze.',language:'🌐 Język',languageLabel:'Język interfejsu',languageAuto:'Automatycznie',languageHelp:'Tryb automatyczny używa języka przeglądarki. Brakujące tłumaczenia są wyświetlane po angielsku.',gallery:'Galeria',previewColumns:'Podglądy w wierszu: ',downloadHistory:'Historia pobierania',clearBoardHistory:'🗑️ Wyczyść historię tej tablicy',clearAllHistory:'💣 Wyczyść całą historię',historyHelp:'Wyczyszczenie historii nie usuwa zapisanych plików.',booruDepth:'🔍 Głębokość wyszukiwania Booru',booruLimitLabel:'Maksymalna liczba plików',booruLimit200:'200 multimediów',booruLimit500:'500 multimediów (optymalnie)',booruLimit1000:'1000 multimediów',booruLimit5000:'5000 multimediów (głębokie wyszukiwanie)',booruLimitUnlimited:'Bez limitu (⚠️ duże zużycie RAM)',namesStructure:'📁 Nazwy i struktura',builderHelp:'Zbuduj nazwę z gotowych elementów:',tokenNumber:'Numer',tokenTitle:'Tytuł',tokenPinId:'ID Pina',separatorLabel:'Separator',separatorSpace:'Spacja',separatorNone:'Bez separatora',templateLabel:'Szablon:',exampleLabel:'Przykład:',resetTemplate:'↺ Resetuj szablon',mainHint:'Historia jest przechowywana lokalnie. Nieudane i zatrzymane pobieranie można ponowić.',profileLoadError:'Nie udało się pobrać listy tablic profilu.',analysisElapsed:'⏱️ Analiza: {time}',stoppingAnalysis:'⏹ Zatrzymywanie analizy…',analysisStopped:'⏹ Analiza zatrzymana. Kliknij „Kontynuuj”, aby wznowić.',profileAnalyzing:'🔍 Analizowanie {done}/{total} tablic…',foundMedia:'Znalezione multimedia: {count}',imagesCount:'Obrazy: {count}',videosCount:'Filmy: {count}',downloadedTotal:'Pobrano łącznie: {count}',selectedSummary:'Wybrano: {selected} / {total}',analysisDone:'✅ Analiza zakończona w {time}. Wybrano {selected} z {total}',profileLoading:'⏳ Ładowanie tablic…',profileFound:'Znaleziono tablice: {count}. Wybierz potrzebne.',profilePinCount:'{count} Pinów',profileNoPinCount:'Liczba Pinów nieznana',profileHeader:'Profil: {name} · tablice: {count}',selectBoardWarning:'⚠️ Wybierz co najmniej jedną tablicę.',selectMediaWarning:'⚠️ Wybierz co najmniej jedno medium.',stopButton:'⏹ Zatrzymaj',continueButton:'▶ Kontynuuj',secondUnit:'s',minuteUnit:'min',downloadSuccess:'✅ Gotowe! Sukces: {successful}/{total}',retryProgress:'↻ Ponawianie {count} nieudanych…'
    },
    pt: {queueSelected:'➕ Adicionar seleção à fila',queueAdded:'Adicionados: {count}; duplicados ignorados: {duplicates}',managerTooltip:"Fila de downloads",
      appTitle:'📌 Universal Downloader',settings:'Configurações',readyTitle:'Pronto',welcomeText:'Abra uma página e clique em “Digitalizar”.',scan:'🔍 Digitalizar',boardLabel:'Pasta: ',profileLabel:'Perfil: ',detecting:'Identificando…',analyzingBoard:'⏳ Analisando pasta…',selectAll:'Selecionar tudo',clearSelection:'Limpar seleção',onlyNew:'Somente novos',removeVideos:'Desmarcar vídeos',removeImages:'Desmarcar imagens',refresh:'↻ Atualizar',media:'Mídia',selectedZero:'Selecionados: 0 / 0',saveAs:'Salvar como:',folder:'📁 Pasta',zip:'📦 ZIP',folderArchiveName:'Nome da pasta / arquivo:',autoBoardName:'automático (nome da pasta)',downloadSelected:'⬇ Baixar selecionados',stop:'⏹ Parar',retryFailed:'↻ Tentar novamente os que falharam',profileBoards:'Pastas do perfil',analyzeSelectedBoards:'📥 Baixar pastas selecionadas',profileHint:'Selecione uma ou mais pastas. As mídias encontradas aparecerão na galeria.',back:'← Voltar',imageDownload:'Downloads de imagens',imageFormatLabel:'Formato das imagens (vídeo sempre MP4)',original:'Original',filenameLabel:'Nome do arquivo',nameNumber:'00001',nameNumberTitle:'00001 — Título',nameTitleNumber:'Título — 00001',nameTitle:'Título',nameId:'ID',nameCustom:'Personalizado',customTemplatePlaceholder:'Por exemplo: {n} — {title}',boardSections:'Seções da pasta',sectionHelp:'Cada seção é salva em sua própria pasta.',language:'🌐 Idioma',languageLabel:'Idioma da interface',languageAuto:'Automático',languageHelp:'O modo automático usa o idioma do navegador. Traduções indisponíveis aparecem em inglês.',gallery:'Galeria',previewColumns:'Pré-visualizações por linha: ',downloadHistory:'Histórico de downloads',clearBoardHistory:'🗑️ Limpar histórico desta pasta',clearAllHistory:'💣 Limpar todo o histórico',historyHelp:'Limpar o histórico não remove arquivos já salvos.',booruDepth:'🔍 Profundidade da busca Booru',booruLimitLabel:'Número máximo de arquivos',booruLimit200:'200 mídias',booruLimit500:'500 mídias (ideal)',booruLimit1000:'1000 mídias',booruLimit5000:'5000 mídias (busca profunda)',booruLimitUnlimited:'Sem limite (⚠️ alto uso de RAM)',namesStructure:'📁 Nomes e estrutura',builderHelp:'Monte um nome usando os elementos:',tokenNumber:'Número',tokenTitle:'Título',tokenPinId:'ID do Pin',separatorLabel:'Separador',separatorSpace:'Espaço',separatorNone:'Sem separador',templateLabel:'Modelo:',exampleLabel:'Exemplo:',resetTemplate:'↺ Redefinir modelo',mainHint:'O histórico é armazenado localmente. Downloads com falha ou interrompidos podem ser repetidos.',profileLoadError:'Não foi possível obter a lista de pastas do perfil.',analysisElapsed:'⏱️ Análise: {time}',stoppingAnalysis:'⏹ Parando análise…',analysisStopped:'⏹ Análise parada. Clique em “Continuar” para retomar.',profileAnalyzing:'🔍 Analisando {done}/{total} pastas…',foundMedia:'Mídias encontradas: {count}',imagesCount:'Imagens: {count}',videosCount:'Vídeos: {count}',downloadedTotal:'Total baixado: {count}',selectedSummary:'Selecionados: {selected} / {total}',analysisDone:'✅ Análise concluída em {time}. Selecionados {selected} de {total}',profileLoading:'⏳ Carregando pastas…',profileFound:'Pastas encontradas: {count}. Selecione as desejadas.',profilePinCount:'{count} Pins',profileNoPinCount:'Quantidade de Pins desconhecida',profileHeader:'Perfil: {name} · {count} pastas',selectBoardWarning:'⚠️ Selecione pelo menos uma pasta.',selectMediaWarning:'⚠️ Selecione pelo menos uma mídia.',stopButton:'⏹ Parar',continueButton:'▶ Continuar',secondUnit:'s',minuteUnit:'min',downloadSuccess:'✅ Concluído! Sucesso: {successful}/{total}',retryProgress:'↻ Tentando novamente {count} falhas…'

    }
  };
  // Complete translations for all supported languages.
  Object.assign(LOCALES.de, {"customHelp":"Im Feld „Vorlage“ kannst du beliebigen Text eingeben. Füge zum Beispiel <b>Tomate</b> hinzu, damit dieses Wort in jedem Dateinamen erscheint. Verfügbar sind: <b>{n}</b> — Nummer, <b>{title}</b> — Titel, <b>{id}</b> — Pin-ID, <b>{ext}</b> — Dateiendung. Anderer Text bleibt ebenfalls im Dateinamen stehen.","booruHelp":"Gilt bei der Tagsuche auf unterstützten Booru-Websites.","rule34ApiTitle":"🔑 Rule34-API","rule34ApiKeyLabel":"API-Schlüssel","rule34UserIdLabel":"Benutzer-ID","rule34ApiHelp":"Optional. Gib Schlüssel und ID aus deinen Rule34-Kontoeinstellungen ein. Sie werden lokal in der Erweiterung gespeichert. Mit der API werden bis zu 1000 Beiträge pro Anfrage gefunden; ohne Zugangsdaten wird der langsamere HTML-Modus verwendet.","templateCodeLabel":"Vorlage:","historyFormatHelp":"Dieselben Medien in unterschiedlichen Formaten werden in der Downloadhistorie als separate Downloads gezählt.","profileRefreshing":"🔍 Boardliste wird aktualisiert...","profileListLoading":"Boardliste wird geladen…","profileDone":"✅ Profilanalyse abgeschlossen in {time}. Ausgewählt: {selected} von {total}","profileReady":"✅ Bereit: {count} Boards, {media} einzigartige Medien.","stopLoading":"⏳ Wird angehalten...","starting":"⏳ Wird gestartet...","restoredBoard":"↩️ Analyseergebnis wiederhergestellt. Ausgewählt: {selected} von {total}","restoredProfile":"↩️ Profilergebnis wiederhergestellt. Ausgewählt: {selected} von {total}","downloadingZip":"⬇ Medien werden heruntergeladen: {completed}/{total}","downloadedZip":"⬇ Heruntergeladen: {completed}/{total}","creatingZip":"📦 ZIP wird erstellt ({count} Dateien)...","downloadingFolder":"⬇ Wird heruntergeladen: {completed}/{total}","downloadFailedSuffix":" · ❌ Fehlgeschlagen: {failed}","stoppedRemaining":"⏹ Angehalten. Verbleibend: {remaining}. Klicke auf „Fortsetzen“.","stoppedAllSaved":"⏹ Angehalten. Alle ausgewählten Medien wurden bereits gespeichert.","retryDonePartial":"⚠️ Erneuter Versuch abgeschlossen: {successful}/{total}","retryDoneSuccess":"✅ Erneuter Versuch abgeschlossen: {successful}/{total}","stoppingDownloads":"⏹ Laufende Downloads werden angehalten...","resumeDownload":"▶ Download wird fortgesetzt: {count} Medien...","startDownload":"⏳ {count} Medien werden heruntergeladen...","retryLog":"↻ Wiederholung {attempt}/{max}","noDownloadsError":"Chrome hat keine Download-ID zurückgegeben.","downloadInterrupted":"Download unterbrochen","downloadTimeout":"Zeitüberschreitung beim Download nach {time} s","lostDownload":"Chrome hat den Download verloren."});
  Object.assign(LOCALES.fr, {"customHelp":"Dans le champ « Modèle », vous pouvez saisir le texte de votre choix. Par exemple, ajoutez <b>tomate</b> pour l’inclure dans chaque nom de fichier. Éléments disponibles : <b>{n}</b> — numéro, <b>{title}</b> — titre, <b>{id}</b> — ID de l’épingle, <b>{ext}</b> — extension. Tout autre texte sera également conservé dans le nom.","booruHelp":"S’applique aux recherches par tags sur les sites Booru pris en charge.","rule34ApiTitle":"🔑 API Rule34","rule34ApiKeyLabel":"Clé API","rule34UserIdLabel":"ID utilisateur","rule34ApiHelp":"Facultatif. Saisissez la clé et l’ID depuis les paramètres de votre compte Rule34. Ils sont stockés localement dans l’extension. L’API permet de récupérer jusqu’à 1000 publications par requête ; sans identifiants, le mode HTML plus lent est utilisé.","templateCodeLabel":"Modèle :","historyFormatHelp":"Le téléchargement d’un même média dans plusieurs formats est enregistré comme plusieurs téléchargements distincts dans l’historique.","profileRefreshing":"🔍 Actualisation de la liste des tableaux...","profileListLoading":"Chargement de la liste des tableaux…","profileDone":"✅ Analyse du profil terminée en {time}. Sélectionnés : {selected} sur {total}","profileReady":"✅ Prêt : {count} tableaux, {media} médias uniques.","stopLoading":"⏳ Arrêt en cours...","starting":"⏳ Démarrage...","restoredBoard":"↩️ Résultat de l’analyse restauré. Sélectionnés : {selected} sur {total}","restoredProfile":"↩️ Résultat de l’analyse du profil restauré. Sélectionnés : {selected} sur {total}","downloadingZip":"⬇ Téléchargement des médias : {completed}/{total}","downloadedZip":"⬇ Téléchargés : {completed}/{total}","creatingZip":"📦 Création du ZIP ({count} fichiers)...","downloadingFolder":"⬇ Téléchargement : {completed}/{total}","downloadFailedSuffix":" · ❌ Échecs : {failed}","stoppedRemaining":"⏹ Arrêté. Restants : {remaining}. Cliquez sur « Reprendre ».","stoppedAllSaved":"⏹ Arrêté. Tous les médias sélectionnés sont déjà enregistrés.","retryDonePartial":"⚠️ Nouvelle tentative terminée : {successful}/{total}","retryDoneSuccess":"✅ Nouvelle tentative terminée : {successful}/{total}","stoppingDownloads":"⏹ Arrêt des téléchargements en cours...","resumeDownload":"▶ Reprise du téléchargement : {count} médias...","startDownload":"⏳ Téléchargement de {count} médias...","retryLog":"↻ Nouvelle tentative {attempt}/{max}","noDownloadsError":"Chrome n’a pas renvoyé d’identifiant de téléchargement.","downloadInterrupted":"téléchargement interrompu","downloadTimeout":"délai de téléchargement dépassé ({time} s)","lostDownload":"Chrome a perdu le téléchargement."});
  Object.assign(LOCALES.es, {"customHelp":"En el campo «Plantilla» puedes escribir cualquier texto. Por ejemplo, añade <b>tomate</b> para incluirlo en todos los nombres de archivo. Puedes usar: <b>{n}</b> — número, <b>{title}</b> — título, <b>{id}</b> — ID del pin, <b>{ext}</b> — extensión. El resto del texto también se conservará en el nombre.","booruHelp":"Se aplica a las búsquedas por etiquetas en los sitios Booru compatibles.","rule34ApiTitle":"🔑 API de Rule34","rule34ApiKeyLabel":"Clave API","rule34UserIdLabel":"ID de usuario","rule34ApiHelp":"Opcional. Introduce la clave y el ID de la configuración de tu cuenta de Rule34. Se guardan localmente en la extensión. La API permite obtener hasta 1000 publicaciones por solicitud; sin credenciales se utiliza el modo HTML, más lento.","templateCodeLabel":"Plantilla:","historyFormatHelp":"La descarga del mismo contenido en distintos formatos se registra como descargas separadas en el historial.","profileRefreshing":"🔍 Actualizando la lista de tableros...","profileListLoading":"Cargando la lista de tableros…","profileDone":"✅ Análisis del perfil completado en {time}. Seleccionados: {selected} de {total}","profileReady":"✅ Listo: {count} tableros, {media} archivos únicos.","stopLoading":"⏳ Deteniendo...","starting":"⏳ Iniciando...","restoredBoard":"↩️ Resultado del análisis restaurado. Seleccionados: {selected} de {total}","restoredProfile":"↩️ Resultado del análisis del perfil restaurado. Seleccionados: {selected} de {total}","downloadingZip":"⬇ Descargando archivos: {completed}/{total}","downloadedZip":"⬇ Descargados: {completed}/{total}","creatingZip":"📦 Creando ZIP ({count} archivos)...","downloadingFolder":"⬇ Descargando: {completed}/{total}","downloadFailedSuffix":" · ❌ Errores: {failed}","stoppedRemaining":"⏹ Detenido. Pendientes: {remaining}. Pulsa «Continuar».","stoppedAllSaved":"⏹ Detenido. Todos los archivos seleccionados ya están guardados.","retryDonePartial":"⚠️ Reintento completado: {successful}/{total}","retryDoneSuccess":"✅ Reintento completado: {successful}/{total}","stoppingDownloads":"⏹ Deteniendo las descargas actuales...","resumeDownload":"▶ Reanudando descarga: {count} archivos...","startDownload":"⏳ Descargando {count} archivos...","retryLog":"↻ Reintento {attempt}/{max}","noDownloadsError":"Chrome no devolvió un ID de descarga.","downloadInterrupted":"descarga interrumpida","downloadTimeout":"tiempo de descarga agotado ({time} s)","lostDownload":"Chrome perdió la descarga."});
  Object.assign(LOCALES.ja, {"customHelp":"「テンプレート」欄には自由な文字列を入力できます。たとえば <b>トマト</b> を追加すると、すべてのファイル名に含まれます。使用できる項目：<b>{n}</b> — 番号、<b>{title}</b> — タイトル、<b>{id}</b> — ピンID、<b>{ext}</b> — 拡張子。その他の文字列もファイル名にそのまま残ります。","booruHelp":"対応しているBooruサイトでタグ検索を行う際に適用されます。","rule34ApiTitle":"🔑 Rule34 API","rule34ApiKeyLabel":"APIキー","rule34UserIdLabel":"ユーザーID","rule34ApiHelp":"任意。Rule34アカウント設定にあるキーとIDを入力してください。情報は拡張機能内にローカル保存されます。APIでは1回のリクエストで最大1000件を取得できます。認証情報がない場合は、低速なHTMLモードを使用します。","templateCodeLabel":"テンプレート：","historyFormatHelp":"同じメディアを異なる形式でダウンロードした場合、履歴では別々のダウンロードとして記録されます。","profileRefreshing":"🔍 ボード一覧を更新中...","profileListLoading":"ボード一覧を読み込み中…","profileDone":"✅ プロフィールの解析が {time} で完了しました。選択数：{selected}/{total}","profileReady":"✅ 準備完了：ボード {count} 件、重複のないメディア {media} 件。","stopLoading":"⏳ 停止中...","starting":"⏳ 開始中...","restoredBoard":"↩️ 解析結果を復元しました。選択数：{selected}/{total}","restoredProfile":"↩️ プロフィールの解析結果を復元しました。選択数：{selected}/{total}","downloadingZip":"⬇ メディアをダウンロード中：{completed}/{total}","downloadedZip":"⬇ ダウンロード済み：{completed}/{total}","creatingZip":"📦 ZIPを作成中（{count}ファイル）...","downloadingFolder":"⬇ ダウンロード中：{completed}/{total}","downloadFailedSuffix":" · ❌ 失敗：{failed}件","stoppedRemaining":"⏹ 停止しました。残り：{remaining}件。「続行」をクリックしてください。","stoppedAllSaved":"⏹ 停止しました。選択したメディアはすべて保存済みです。","retryDonePartial":"⚠️ 再試行完了：{successful}/{total}","retryDoneSuccess":"✅ 再試行完了：{successful}/{total}","stoppingDownloads":"⏹ 実行中のダウンロードを停止しています...","resumeDownload":"▶ ダウンロードを再開：{count}件...","startDownload":"⏳ {count}件のメディアをダウンロード中...","retryLog":"↻ 再試行 {attempt}/{max}","noDownloadsError":"ChromeからダウンロードIDが返されませんでした。","downloadInterrupted":"ダウンロードが中断されました","downloadTimeout":"ダウンロードがタイムアウトしました（{time}秒）","lostDownload":"Chromeがダウンロード情報を見失いました。"});
  Object.assign(LOCALES.zh, {"customHelp":"你可以在“模板”栏中输入任意文本。例如，添加 <b>番茄</b>，它就会出现在每个文件名中。可用变量：<b>{n}</b> — 编号，<b>{title}</b> — 标题，<b>{id}</b> — Pin ID，<b>{ext}</b> — 扩展名。其他文本也会保留在文件名中。","booruHelp":"适用于受支持的 Booru 网站上的标签搜索。","rule34ApiTitle":"🔑 Rule34 API","rule34ApiKeyLabel":"API 密钥","rule34UserIdLabel":"用户 ID","rule34ApiHelp":"可选。填写 Rule34 账户设置中的密钥和 ID。它们仅保存在扩展程序本地。使用 API 时每次请求最多获取 1000 条内容；未填写凭据时会使用较慢的 HTML 模式。","templateCodeLabel":"模板：","historyFormatHelp":"同一媒体以不同格式下载时，会在下载历史中分别记录。","profileRefreshing":"🔍 正在刷新画板列表...","profileListLoading":"正在加载画板列表…","profileDone":"✅ 个人主页分析完成，用时 {time}。已选择 {selected}/{total}","profileReady":"✅ 已就绪：{count} 个画板，{media} 个不重复媒体。","stopLoading":"⏳ 正在停止...","starting":"⏳ 正在启动...","restoredBoard":"↩️ 已恢复分析结果。已选择 {selected}/{total}","restoredProfile":"↩️ 已恢复个人主页分析结果。已选择 {selected}/{total}","downloadingZip":"⬇ 正在下载媒体：{completed}/{total}","downloadedZip":"⬇ 已下载：{completed}/{total}","creatingZip":"📦 正在创建 ZIP（{count} 个文件）...","downloadingFolder":"⬇ 正在下载：{completed}/{total}","downloadFailedSuffix":" · ❌ 失败：{failed}","stoppedRemaining":"⏹ 已停止。剩余：{remaining}。点击“继续”。","stoppedAllSaved":"⏹ 已停止。所选媒体均已保存。","retryDonePartial":"⚠️ 重试完成：{successful}/{total}","retryDoneSuccess":"✅ 重试完成：{successful}/{total}","stoppingDownloads":"⏹ 正在停止当前下载...","resumeDownload":"▶ 正在继续下载：{count} 个媒体...","startDownload":"⏳ 正在下载 {count} 个媒体...","retryLog":"↻ 重试 {attempt}/{max}","noDownloadsError":"Chrome 未返回下载 ID。","downloadInterrupted":"下载已中断","downloadTimeout":"下载超时（{time} 秒）","lostDownload":"Chrome 丢失了下载任务。"});
  Object.assign(LOCALES.ko, {"customHelp":"‘템플릿’ 입력란에는 원하는 문구를 입력할 수 있습니다. 예를 들어 <b>토마토</b>를 추가하면 모든 파일 이름에 포함됩니다. 사용 가능한 항목: <b>{n}</b> — 번호, <b>{title}</b> — 제목, <b>{id}</b> — 핀 ID, <b>{ext}</b> — 확장자. 그 밖의 텍스트도 파일 이름에 그대로 유지됩니다.","booruHelp":"지원되는 Booru 사이트에서 태그 검색을 수행할 때 적용됩니다.","rule34ApiTitle":"🔑 Rule34 API","rule34ApiKeyLabel":"API 키","rule34UserIdLabel":"사용자 ID","rule34ApiHelp":"선택 사항입니다. Rule34 계정 설정의 키와 ID를 입력하세요. 정보는 확장 프로그램에 로컬로 저장됩니다. API를 사용하면 요청당 최대 1000개 게시물을 가져오며, 인증 정보가 없으면 더 느린 HTML 모드를 사용합니다.","templateCodeLabel":"템플릿:","historyFormatHelp":"같은 미디어를 서로 다른 형식으로 다운로드하면 기록에 별도의 다운로드로 저장됩니다.","profileRefreshing":"🔍 보드 목록 새로 고치는 중...","profileListLoading":"보드 목록 불러오는 중…","profileDone":"✅ 프로필 분석 완료: {time}. 선택됨 {selected}/{total}","profileReady":"✅ 준비 완료: 보드 {count}개, 중복 없는 미디어 {media}개.","stopLoading":"⏳ 중지하는 중...","starting":"⏳ 시작하는 중...","restoredBoard":"↩️ 분석 결과를 복원했습니다. 선택됨 {selected}/{total}","restoredProfile":"↩️ 프로필 분석 결과를 복원했습니다. 선택됨 {selected}/{total}","downloadingZip":"⬇ 미디어 다운로드 중: {completed}/{total}","downloadedZip":"⬇ 다운로드 완료: {completed}/{total}","creatingZip":"📦 ZIP 생성 중 ({count}개 파일)...","downloadingFolder":"⬇ 다운로드 중: {completed}/{total}","downloadFailedSuffix":" · ❌ 실패: {failed}","stoppedRemaining":"⏹ 중지됨. 남은 항목: {remaining}. ‘계속’을 누르세요.","stoppedAllSaved":"⏹ 중지됨. 선택한 미디어가 모두 이미 저장되었습니다.","retryDonePartial":"⚠️ 재시도 완료: {successful}/{total}","retryDoneSuccess":"✅ 재시도 완료: {successful}/{total}","stoppingDownloads":"⏹ 현재 다운로드를 중지하는 중...","resumeDownload":"▶ 다운로드 재개: 미디어 {count}개...","startDownload":"⏳ 미디어 {count}개 다운로드 중...","retryLog":"↻ 재시도 {attempt}/{max}","noDownloadsError":"Chrome에서 다운로드 ID를 반환하지 않았습니다.","downloadInterrupted":"다운로드가 중단되었습니다","downloadTimeout":"다운로드 시간 초과 ({time}초)","lostDownload":"Chrome에서 다운로드 작업을 찾을 수 없습니다."});
  Object.assign(LOCALES.pl, {"customHelp":"W polu „Szablon” możesz wpisać dowolny tekst. Na przykład dodaj <b>pomidor</b>, aby pojawiał się w każdej nazwie pliku. Dostępne znaczniki: <b>{n}</b> — numer, <b>{title}</b> — tytuł, <b>{id}</b> — ID pina, <b>{ext}</b> — rozszerzenie. Pozostały tekst również pozostanie w nazwie pliku.","booruHelp":"Dotyczy wyszukiwania tagów w obsługiwanych serwisach Booru.","rule34ApiTitle":"🔑 API Rule34","rule34ApiKeyLabel":"Klucz API","rule34UserIdLabel":"ID użytkownika","rule34ApiHelp":"Opcjonalne. Wpisz klucz i ID z ustawień konta Rule34. Są przechowywane lokalnie w rozszerzeniu. API pobiera do 1000 postów w jednym żądaniu; bez danych logowania używany jest wolniejszy tryb HTML.","templateCodeLabel":"Szablon:","historyFormatHelp":"Pobranie tych samych mediów w różnych formatach jest zapisywane w historii jako osobne pobrania.","profileRefreshing":"🔍 Odświeżanie listy tablic...","profileListLoading":"Wczytywanie listy tablic…","profileDone":"✅ Analiza profilu zakończona w {time}. Wybrano {selected} z {total}","profileReady":"✅ Gotowe: {count} tablic, {media} unikalnych mediów.","stopLoading":"⏳ Zatrzymywanie...","starting":"⏳ Uruchamianie...","restoredBoard":"↩️ Przywrócono wynik analizy. Wybrano {selected} z {total}","restoredProfile":"↩️ Przywrócono wynik analizy profilu. Wybrano {selected} z {total}","downloadingZip":"⬇ Pobieranie mediów: {completed}/{total}","downloadedZip":"⬇ Pobrano: {completed}/{total}","creatingZip":"📦 Tworzenie ZIP ({count} plików)...","downloadingFolder":"⬇ Pobieranie: {completed}/{total}","downloadFailedSuffix":" · ❌ Błędy: {failed}","stoppedRemaining":"⏹ Zatrzymano. Pozostało: {remaining}. Kliknij „Wznów”.","stoppedAllSaved":"⏹ Zatrzymano. Wszystkie wybrane media są już zapisane.","retryDonePartial":"⚠️ Ponowna próba zakończona: {successful}/{total}","retryDoneSuccess":"✅ Ponowna próba zakończona: {successful}/{total}","stoppingDownloads":"⏹ Zatrzymywanie bieżących pobrań...","resumeDownload":"▶ Wznawianie pobierania: {count} mediów...","startDownload":"⏳ Pobieranie {count} mediów...","retryLog":"↻ Ponowna próba {attempt}/{max}","noDownloadsError":"Chrome nie zwrócił identyfikatora pobierania.","downloadInterrupted":"pobieranie przerwane","downloadTimeout":"przekroczono limit czasu pobierania ({time} s)","lostDownload":"Chrome utracił zadanie pobierania."});
  Object.assign(LOCALES.pt, {"customHelp":"No campo «Modelo», pode escrever qualquer texto. Por exemplo, adicione <b>tomate</b> para o incluir em todos os nomes de ficheiro. Pode usar: <b>{n}</b> — número, <b>{title}</b> — título, <b>{id}</b> — ID do pin, <b>{ext}</b> — extensão. Qualquer outro texto também permanece no nome do ficheiro.","booruHelp":"Aplica-se às pesquisas por etiquetas nos sites Booru suportados.","rule34ApiTitle":"🔑 API do Rule34","rule34ApiKeyLabel":"Chave API","rule34UserIdLabel":"ID de utilizador","rule34ApiHelp":"Opcional. Introduza a chave e o ID das definições da sua conta Rule34. São guardados localmente na extensão. A API obtém até 1000 publicações por pedido; sem credenciais, é utilizado o modo HTML, mais lento.","templateCodeLabel":"Modelo:","historyFormatHelp":"O mesmo conteúdo descarregado em formatos diferentes é registado como transferências separadas no histórico.","profileRefreshing":"🔍 A atualizar a lista de pastas...","profileListLoading":"A carregar a lista de pastas…","profileDone":"✅ Análise do perfil concluída em {time}. Selecionados: {selected} de {total}","profileReady":"✅ Pronto: {count} pastas, {media} ficheiros únicos.","stopLoading":"⏳ A parar...","starting":"⏳ A iniciar...","restoredBoard":"↩️ Resultado da análise restaurado. Selecionados: {selected} de {total}","restoredProfile":"↩️ Resultado da análise do perfil restaurado. Selecionados: {selected} de {total}","downloadingZip":"⬇ A transferir conteúdos: {completed}/{total}","downloadedZip":"⬇ Transferidos: {completed}/{total}","creatingZip":"📦 A criar ZIP ({count} ficheiros)...","downloadingFolder":"⬇ A transferir: {completed}/{total}","downloadFailedSuffix":" · ❌ Falhas: {failed}","stoppedRemaining":"⏹ Parado. Restantes: {remaining}. Clique em «Continuar».","stoppedAllSaved":"⏹ Parado. Todos os conteúdos selecionados já foram guardados.","retryDonePartial":"⚠️ Nova tentativa concluída: {successful}/{total}","retryDoneSuccess":"✅ Nova tentativa concluída: {successful}/{total}","stoppingDownloads":"⏹ A parar as transferências atuais...","resumeDownload":"▶ A retomar a transferência: {count} ficheiros...","startDownload":"⏳ A transferir {count} ficheiros...","retryLog":"↻ Nova tentativa {attempt}/{max}","noDownloadsError":"O Chrome não devolveu um ID de transferência.","downloadInterrupted":"transferência interrompida","downloadTimeout":"tempo limite da transferência excedido ({time} s)","lostDownload":"O Chrome perdeu a transferência."});

  const SCAN_ERROR_LABELS = {
    ru: { scanNoResponse: 'Сайт не ответил на запрос сканирования.', scanAdapterMissing: 'Адаптер этого сайта не загрузился. Обновите страницу и попробуйте снова.' },
    en: { scanNoResponse: 'The site did not respond to the scan request.', scanAdapterMissing: 'This site adapter did not load. Refresh the page and try again.' },
    de: { scanNoResponse: 'Die Website hat nicht auf die Scan-Anfrage geantwortet.', scanAdapterMissing: 'Der Adapter für diese Website wurde nicht geladen. Aktualisiere die Seite und versuche es erneut.' },
    fr: { scanNoResponse: 'Le site n’a pas répondu à la demande d’analyse.', scanAdapterMissing: 'L’adaptateur de ce site n’a pas été chargé. Actualisez la page et réessayez.' },
    es: { scanNoResponse: 'El sitio no respondió a la solicitud de análisis.', scanAdapterMissing: 'No se ha cargado el adaptador de este sitio. Actualiza la página e inténtalo de nuevo.' },
    ja: { scanNoResponse: 'サイトからスキャン要求への応答がありませんでした。', scanAdapterMissing: 'このサイトのアダプターが読み込まれていません。ページを再読み込みして、もう一度お試しください。' },
    zh: { scanNoResponse: '网站未响应扫描请求。', scanAdapterMissing: '此网站适配器未能加载。请刷新页面后重试。' },
    ko: { scanNoResponse: '사이트가 스캔 요청에 응답하지 않았습니다.', scanAdapterMissing: '이 사이트 어댑터가 로드되지 않았습니다. 페이지를 새로고침한 후 다시 시도하세요.' },
    pl: { scanNoResponse: 'Witryna nie odpowiedziała na żądanie skanowania.', scanAdapterMissing: 'Adapter tej witryny nie został załadowany. Odśwież stronę i spróbuj ponownie.' },
    pt: { scanNoResponse: 'O site não respondeu ao pedido de análise.', scanAdapterMissing: 'O adaptador deste site não foi carregado. Atualize a página e tente novamente.' }
  };
  Object.entries(SCAN_ERROR_LABELS).forEach(([language, labels]) => Object.assign(LOCALES[language], labels));

  const HISTORY_ACTION_LABELS = {
    ru: { clearBoardUnavailable: 'Очистка истории текущей доски доступна только на странице доски.', noBoardData: 'Нет данных текущей доски.', confirmBoard: 'Очистить историю скачивания медиа с текущей доски? Файлы на диске удалены не будут.', confirmAll: 'Очистить историю скачивания ВСЕХ досок? Файлы на диске удалены не будут.', cleared: '🗑️ Очищено записей: {count}', errorPrefix: '❌ ', historyCleared: 'История очищена' },
    en: { clearBoardUnavailable: 'You can clear the current board’s history only while viewing a board page.', noBoardData: 'There is no data for the current board.', confirmBoard: 'Clear the download history for this board? Files already saved to disk will not be deleted.', confirmAll: 'Clear download history for ALL boards? Files already saved to disk will not be deleted.', cleared: '🗑️ Records cleared: {count}', errorPrefix: '❌ ', historyCleared: 'History cleared' },
    de: { clearBoardUnavailable: 'Der Verlauf kann nur auf einer Board-Seite für das aktuelle Board gelöscht werden.', noBoardData: 'Keine Daten für dieses Board vorhanden.', confirmBoard: 'Download-Verlauf dieses Boards löschen? Bereits gespeicherte Dateien bleiben erhalten.', confirmAll: 'Download-Verlauf ALLER Boards löschen? Bereits gespeicherte Dateien bleiben erhalten.', cleared: '🗑️ Gelöschte Einträge: {count}', errorPrefix: '❌ ', historyCleared: 'Verlauf gelöscht' },
    fr: { clearBoardUnavailable: 'L’historique du tableau actuel ne peut être effacé que depuis sa page.', noBoardData: 'Aucune donnée pour ce tableau.', confirmBoard: 'Effacer l’historique de téléchargement de ce tableau ? Les fichiers déjà enregistrés ne seront pas supprimés.', confirmAll: 'Effacer l’historique de téléchargement de TOUS les tableaux ? Les fichiers déjà enregistrés ne seront pas supprimés.', cleared: '🗑️ Entrées effacées : {count}', errorPrefix: '❌ ', historyCleared: 'Historique effacé' },
    es: { clearBoardUnavailable: 'El historial del tablero actual solo se puede borrar desde la página de un tablero.', noBoardData: 'No hay datos del tablero actual.', confirmBoard: '¿Borrar el historial de descargas de este tablero? Los archivos guardados en el disco no se eliminarán.', confirmAll: '¿Borrar el historial de descargas de TODOS los tableros? Los archivos guardados en el disco no se eliminarán.', cleared: '🗑️ Registros borrados: {count}', errorPrefix: '❌ ', historyCleared: 'Historial borrado' },
    ja: { clearBoardUnavailable: '現在のボードの履歴を削除するには、ボードページを開いてください。', noBoardData: '現在のボードのデータがありません。', confirmBoard: 'このボードのダウンロード履歴を削除しますか？ディスクに保存済みのファイルは削除されません。', confirmAll: 'すべてのボードのダウンロード履歴を削除しますか？ディスクに保存済みのファイルは削除されません。', cleared: '🗑️ 削除した記録：{count}', errorPrefix: '❌ ', historyCleared: '履歴を消去しました' },
    zh: { clearBoardUnavailable: '请在画板页面中清除当前画板的历史记录。', noBoardData: '当前画板没有数据。', confirmBoard: '清除这个画板的下载历史吗？磁盘上已保存的文件不会被删除。', confirmAll: '清除所有画板的下载历史吗？磁盘上已保存的文件不会被删除。', cleared: '🗑️ 已清除记录：{count}', errorPrefix: '❌ ', historyCleared: '历史记录已清除' },
    ko: { clearBoardUnavailable: '현재 보드의 기록은 보드 페이지에서만 삭제할 수 있습니다.', noBoardData: '현재 보드 데이터가 없습니다.', confirmBoard: '이 보드의 다운로드 기록을 삭제할까요? 디스크에 저장된 파일은 삭제되지 않습니다.', confirmAll: '모든 보드의 다운로드 기록을 삭제할까요? 디스크에 저장된 파일은 삭제되지 않습니다.', cleared: '🗑️ 삭제된 기록: {count}', errorPrefix: '❌ ', historyCleared: '기록이 삭제되었습니다' },
    pl: { clearBoardUnavailable: 'Historię bieżącej tablicy można wyczyścić tylko na stronie tej tablicy.', noBoardData: 'Brak danych bieżącej tablicy.', confirmBoard: 'Wyczyścić historię pobierania tej tablicy? Pliki zapisane na dysku nie zostaną usunięte.', confirmAll: 'Wyczyścić historię pobierania WSZYSTKICH tablic? Pliki zapisane na dysku nie zostaną usunięte.', cleared: '🗑️ Usunięte wpisy: {count}', errorPrefix: '❌ ', historyCleared: 'Historia została wyczyszczona' },
    pt: { clearBoardUnavailable: 'O histórico da pasta atual só pode ser limpo na página dessa pasta.', noBoardData: 'Não existem dados da pasta atual.', confirmBoard: 'Limpar o histórico de transferências desta pasta? Os ficheiros já guardados no disco não serão eliminados.', confirmAll: 'Limpar o histórico de transferências de TODAS as pastas? Os ficheiros já guardados no disco não serão eliminados.', cleared: '🗑️ Registos removidos: {count}', errorPrefix: '❌ ', historyCleared: 'Histórico limpo' }
  };
  Object.entries(HISTORY_ACTION_LABELS).forEach(([language, labels]) => Object.assign(LOCALES[language], labels));

  const IMAGE_PROCESSING_LABELS = {
    ru: { imageDisableLimits: 'Не изменять медиа',videoDownload:'Скачивание видео',videoFormatLabel:'Формат видео',videoQualityLabel:'Качество видео: {value}%',gifQualityLabel:'Плавность GIF: {value}%',videoMaxWidth:'Макс. ширина (0 — без лимита)',videoMaxHeight:'Макс. высота (0 — без лимита)',videoMaxFileSize:'Макс. размер видео в МБ (0 — без лимита)',videoDisableLimits:'Не изменять медиа',videoProcessingHelp:'Original сохраняет контейнер. Видео ↔ GIF работает через браузерный декодер; звук теряется только при выводе в GIF. Ограничение веса — целевой битрейт и может быть превышено. MP4 зависит от браузера.', imageQualityLabel: 'Качество JPEG/WebP: {value}%', imageMaxWidth: 'Макс. ширина (0 — без лимита)', imageMaxHeight: 'Макс. высота (0 — без лимита)', imageMaxFileSize: 'Макс. размер файла в МБ (0 — без лимита)', imageFileSizeHelp: 'Целевой вес: для PNG и Original при необходимости уменьшается разрешение.', imageProcessingHelp: 'При включённой галочке качество, сжатие и изменение размеров отключаются. Выполняется только выбранное преобразование формата.' },
    en: { imageDisableLimits: 'Do not alter media',videoDownload:'Video downloads',videoFormatLabel:'Video format',videoQualityLabel:'Video quality: {value}%',gifQualityLabel:'GIF smoothness: {value}%',videoMaxWidth:'Max width (0 = unlimited)',videoMaxHeight:'Max height (0 = unlimited)',videoMaxFileSize:'Max video size in MB (0 = unlimited)',videoDisableLimits:'Do not alter media',videoProcessingHelp:'Original keeps the source container. Video ↔ GIF uses the browser decoder; audio is lost only when outputting GIF. File size is an estimated bitrate target and may be exceeded. MP4 depends on browser support.', imageQualityLabel: 'JPEG/WebP quality: {value}%', imageMaxWidth: 'Max width (0 = unlimited)', imageMaxHeight: 'Max height (0 = unlimited)', imageMaxFileSize: 'Max file size in MB (0 = unlimited)', imageFileSizeHelp: 'Target size: PNG and Original may be resized when necessary.', imageProcessingHelp: 'When checked, quality changes, compression and resizing are bypassed. Only the selected format conversion is applied.' },
    de: { imageDisableLimits: 'Beschränkungen deaktivieren', imageQualityLabel: 'JPEG/WebP-Qualität: {value}%', imageMaxWidth: 'Max. Breite (0 = unbegrenzt)', imageMaxHeight: 'Max. Höhe (0 = unbegrenzt)', imageMaxFileSize: 'Max. Dateigröße in MB (0 = unbegrenzt)', imageFileSizeHelp: 'Zielgröße für JPG/WebP. Nicht für Original oder PNG.', imageProcessingHelp: 'Grenzen gelten nur bei der Konvertierung. Das Seitenverhältnis bleibt erhalten; das Original bleibt unverändert. Die Dateigröße ist ein Zielwert für JPG/WebP.' },
    fr: { imageDisableLimits: 'Désactiver les limites', imageQualityLabel: 'Qualité JPEG/WebP : {value}%', imageMaxWidth: 'Largeur max. (0 = illimitée)', imageMaxHeight: 'Hauteur max. (0 = illimitée)', imageMaxFileSize: 'Taille max. en Mo (0 = illimitée)', imageFileSizeHelp: 'Taille cible pour JPG/WebP. Non utilisée avec Original ou PNG.', imageProcessingHelp: 'Les limites ne s’appliquent qu’à la conversion. Les proportions sont conservées ; l’original reste intact. La taille est une cible pour JPG/WebP.' },
    es: { imageDisableLimits: 'Desactivar límites', imageQualityLabel: 'Calidad JPEG/WebP: {value}%', imageMaxWidth: 'Ancho máximo (0 = sin límite)', imageMaxHeight: 'Alto máximo (0 = sin límite)', imageMaxFileSize: 'Tamaño máximo en MB (0 = sin límite)', imageFileSizeHelp: 'Tamaño objetivo para JPG/WebP. No se usa con Original o PNG.', imageProcessingHelp: 'Los límites solo se aplican al convertir. Se conserva la proporción; el original no se modifica. El tamaño es un objetivo para JPG/WebP.' },
    ja: { imageDisableLimits: '制限を無効にする', imageQualityLabel: 'JPEG/WebP 品質：{value}%', imageMaxWidth: '最大幅（0 = 無制限）', imageMaxHeight: '最大高さ（0 = 無制限）', imageMaxFileSize: '最大ファイルサイズ MB（0 = 無制限）', imageFileSizeHelp: 'JPG/WebP の目標サイズ。Original と PNG では使用されません。', imageProcessingHelp: '制限は変換時のみ適用されます。縦横比を維持し、元のファイルは変更しません。ファイルサイズは JPG/WebP の目標値です。' },
    zh: { imageDisableLimits: '关闭限制', imageQualityLabel: 'JPEG/WebP 质量：{value}%', imageMaxWidth: '最大宽度（0 = 不限）', imageMaxHeight: '最大高度（0 = 不限）', imageMaxFileSize: '最大文件大小 MB（0 = 不限）', imageFileSizeHelp: 'JPG/WebP 的目标大小。Original 和 PNG 不使用此设置。', imageProcessingHelp: '限制仅在转换时生效。保持宽高比，不会修改原始文件。文件大小是 JPG/WebP 的目标值。' },
    ko: { imageDisableLimits: '제한 사용 안 함', imageQualityLabel: 'JPEG/WebP 품질: {value}%', imageMaxWidth: '최대 너비 (0 = 제한 없음)', imageMaxHeight: '최대 높이 (0 = 제한 없음)', imageMaxFileSize: '최대 파일 크기 MB (0 = 제한 없음)', imageFileSizeHelp: 'JPG/WebP 목표 크기입니다. Original 및 PNG에는 적용되지 않습니다.', imageProcessingHelp: '제한은 변환할 때만 적용됩니다. 가로세로 비율을 유지하며 원본은 변경하지 않습니다. 파일 크기는 JPG/WebP 목표값입니다.' },
    pl: { imageDisableLimits: 'Wyłącz ograniczenia', imageQualityLabel: 'Jakość JPEG/WebP: {value}%', imageMaxWidth: 'Maks. szerokość (0 = bez limitu)', imageMaxHeight: 'Maks. wysokość (0 = bez limitu)', imageMaxFileSize: 'Maks. rozmiar pliku w MB (0 = bez limitu)', imageFileSizeHelp: 'Docelowy rozmiar dla JPG/WebP. Nie dotyczy Original ani PNG.', imageProcessingHelp: 'Limity dotyczą tylko konwersji. Proporcje są zachowane; oryginał pozostaje bez zmian. Rozmiar pliku to cel dla JPG/WebP.' },
    pt: { imageDisableLimits: 'Desativar limites', imageQualityLabel: 'Qualidade JPEG/WebP: {value}%', imageMaxWidth: 'Largura máx. (0 = sem limite)', imageMaxHeight: 'Altura máx. (0 = sem limite)', imageMaxFileSize: 'Tamanho máx. do ficheiro em MB (0 = sem limite)', imageFileSizeHelp: 'Tamanho pretendido para JPG/WebP. Não se aplica a Original ou PNG.', imageProcessingHelp: 'Os limites só se aplicam à conversão. A proporção é mantida; o original não é alterado. O tamanho é um objetivo para JPG/WebP.' }
  };
  Object.entries(IMAGE_PROCESSING_LABELS).forEach(([language, labels]) => Object.assign(LOCALES[language], labels));

  const RETRY_WAITING_LABELS = {
    ru: 'Ожидание {delay} мс...',
    en: 'Waiting {delay} ms...',
    de: 'Warte {delay} ms...',
    fr: 'Attente de {delay} ms...',
    es: 'Esperando {delay} ms...',
    ja: '{delay} ms 待機中...',
    zh: '等待 {delay} 毫秒...',
    ko: '{delay}ms 대기 중...',
    pl: 'Oczekiwanie {delay} ms...',
    pt: 'A aguardar {delay} ms...'
  };
  Object.entries(RETRY_WAITING_LABELS).forEach(([language, value]) => {
    LOCALES[language].retryWaiting = value;
  });

  const SUPPORTED_LANGS = Object.keys(LOCALES);
  
  function detectBrowserLanguage() {
    const raw = (chrome.i18n?.getUILanguage?.() || navigator.language || 'en').replace('-', '_');
    if (LOCALES[raw]) return raw;
    const base = raw.split('_')[0];
    if (base === 'pt') return 'pt';
    return LOCALES[base] ? base : 'en';
  }
  
  let currentLanguage = 'ru';
  function t(key, vars = {}) {
    const dict = LOCALES[currentLanguage] || LOCALES.en;
    let value = dict[key] ?? LOCALES.en[key] ?? key;
    return String(value).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? `{${k}}`);
  }
  
  const NAME_PRESET_LABELS = {
    ru: { number:'Номер (0001)', title:'Название (кот_на_арбузе)', number_title:'Номер + название (00001_кот_на_арбузе)', id:'ID (123456789)', custom:'Свой вариант', sampleTitle:'кот_на_арбузе' },
    en: { number:'Number (0001)', title:'Title (cat_on_watermelon)', number_title:'Number + title (00001_cat_on_watermelon)', id:'ID (123456789)', custom:'Custom', sampleTitle:'cat_on_watermelon' },
    de: { number:'Nummer (0001)', title:'Titel (katze_auf_wassermelone)', number_title:'Nummer + Titel', id:'ID (123456789)', custom:'Benutzerdefiniert', sampleTitle:'katze_auf_wassermelone' },
    fr: { number:'Numéro (0001)', title:'Titre (chat_sur_pasteque)', number_title:'Numéro + titre', id:'ID (123456789)', custom:'Personnalisé', sampleTitle:'chat_sur_pasteque' },
    es: { number:'Número (0001)', title:'Título (gato_sobre_sandía)', number_title:'Número + título', id:'ID (123456789)', custom:'Personalizado', sampleTitle:'gato_sobre_sandia' },
    ja: { number:'番号 (0001)', title:'タイトル', number_title:'番号 + タイトル', id:'ID (123456789)', custom:'カスタム', sampleTitle:'neko_suika' },
    zh: { number:'编号 (0001)', title:'标题', number_title:'编号 + 标题', id:'ID (123456789)', custom:'自定义', sampleTitle:'cat_watermelon' },
    ko: { number:'번호 (0001)', title:'제목', number_title:'번호 + 제목', id:'ID (123456789)', custom:'사용자 지정', sampleTitle:'cat_watermelon' },
    pl: { number:'Numer (0001)', title:'Tytuł (kot_na_arbuzie)', number_title:'Numer + tytuł', id:'ID (123456789)', custom:'Własny', sampleTitle:'kot_na_arbuzie' },
    pt: { number:'Número (0001)', title:'Título (gato_na_melancia)', number_title:'Número + título', id:'ID (123456789)', custom:'Personalizado', sampleTitle:'gato_na_melancia' }
  };
  
  function applyNamePresetLabels() {
    const labels = NAME_PRESET_LABELS[currentLanguage] || NAME_PRESET_LABELS.en;
    Object.entries({number:'nameNumber',title:'nameTitle',number_title:'nameNumberTitle',id:'nameId',custom:'nameCustom'}).forEach(([value,key]) => {
      const option = filenamePatternSelect?.querySelector(`option[value="${value}"]`);
      if (option) option.textContent = labels[value];
    });
  }
  
  function applyLocalization() {
    document.documentElement.lang = currentLanguage;
    document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    document.querySelectorAll('[data-i18n-aria-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel)); });
    applyNamePresetLabels();
    updateFilenameBuilderPreview();
    updateImageProcessingControls();
    updateVideoProcessingControls();
  }
  
  async function loadLanguageSetting() {
    return new Promise(resolve => chrome.storage.local.get({ language: 'auto' }, result => {
      const chosen = result.language === 'auto' ? detectBrowserLanguage() : (LOCALES[result.language] ? result.language : 'en');
      currentLanguage = chosen;
      if (languageSelect) languageSelect.value = result.language === 'auto' ? 'auto' : (LOCALES[result.language] ? result.language : 'auto');
      applyLocalization();
      resolve();
    }));
  }

  loadSettings().finally(() => {
    applyPreviewColumns();
    showWelcomeView();
  });

  chrome.tabs.onActivated.addListener(() => scheduleBoardRefresh());
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
    if (changeInfo.url || changeInfo.status === 'complete') {
      scheduleBoardRefresh();
    }
  });

  let boardRefreshTimer = null;
  function scheduleBoardRefresh() {
    clearTimeout(boardRefreshTimer);
    boardRefreshTimer = setTimeout(() => {
      handleNavigationContextChange();
    }, 250);
  }

  analyzeBtn?.addEventListener('click', () => refreshContextAndAnalyze(true));
  document.getElementById('welcomeScanBtn')?.addEventListener('click', () => {
    if (settingsView) settingsView.hidden = true;
    refreshContextAndAnalyze(true);
  });
  
  selectAllBtn?.addEventListener('click', () => setAllSelected(true));
  unselectAllBtn?.addEventListener('click', () => setAllSelected(false));
  selectNewBtn?.addEventListener('click', () => setOnlyNewSelected());
  unselectVideosBtn?.addEventListener('click', () => setTypeSelected('video', false));
  unselectImagesBtn?.addEventListener('click', () => setTypeSelected('image', false));
  
  imageFormatSelect?.addEventListener('change', async () => {
    await saveSetting('imageFormat', imageFormatSelect.value);
    updateImageProcessingControls();
    updateGalleryDownloadedState();
    updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
  });
  imageQualityInput?.addEventListener('input', updateImageProcessingControls);
  videoQualityInput?.addEventListener('input',updateVideoProcessingControls);
  videoFormatSelect?.addEventListener('change',async()=>{await saveSetting('videoFormat',videoFormatSelect.value);updateVideoProcessingControls();updateGalleryDownloadedState();});
  disableVideoLimitsInput?.addEventListener('change',async()=>{await saveSetting('disableVideoLimits',disableVideoLimitsInput.checked);updateVideoProcessingControls();updateGalleryDownloadedState();});
  for(const [el,key] of [[maxVideoWidthInput,'maxVideoWidth'],[maxVideoHeightInput,'maxVideoHeight'],[maxVideoFileSizeInput,'maxVideoFileSizeMB'],[videoQualityInput,'videoQuality']])el?.addEventListener('change',async()=>{const s=getVideoProcessingSettings();const v=key==='maxVideoWidth'?s.maxWidth:key==='maxVideoHeight'?s.maxHeight:key==='maxVideoFileSizeMB'?s.maxFileSizeMB:s.quality;el.value=String(v);await saveSetting(key,v);updateVideoProcessingControls();updateGalleryDownloadedState();});
  disableImageLimitsInput?.addEventListener('change', async () => {
    await saveSetting('disableImageLimits', disableImageLimitsInput.checked);
    updateImageProcessingControls();
    updateGalleryDownloadedState();
  });
  maxImageFileSizeInput?.addEventListener('change', async () => {
    const settings = getImageProcessingSettings();
    maxImageFileSizeInput.value = String(settings.maxFileSizeMB);
    await saveSetting('maxImageFileSizeMB', settings.maxFileSizeMB);
    updateImageProcessingControls();
    updateGalleryDownloadedState();
  });
  imageQualityInput?.addEventListener('change', async () => {
    const settings = getImageProcessingSettings();
    imageQualityInput.value = String(settings.quality);
    await saveSetting('imageQuality', settings.quality);
    updateImageProcessingControls();
    updateGalleryDownloadedState();
  });
  maxImageWidthInput?.addEventListener('change', async () => {
    const settings = getImageProcessingSettings();
    maxImageWidthInput.value = String(settings.maxWidth);
    await saveSetting('maxImageWidth', settings.maxWidth);
    updateGalleryDownloadedState();
  });
  maxImageHeightInput?.addEventListener('change', async () => {
    const settings = getImageProcessingSettings();
    maxImageHeightInput.value = String(settings.maxHeight);
    await saveSetting('maxImageHeight', settings.maxHeight);
    updateGalleryDownloadedState();
  });
  
  filenamePatternSelect?.addEventListener('change', async () => {
    await saveSetting('filenamePattern', filenamePatternSelect.value);
    updateFilenamePatternUI();
  });
  customFilenamePatternInput?.addEventListener('input', () => {
    saveSetting('customFilenamePattern', customFilenamePatternInput.value);
    updateFilenameBuilderPreview();
  });
  document.querySelectorAll('.filename-token').forEach(btn => btn.addEventListener('click', () => appendFilenameToken(btn.dataset.token)));
  filenameSeparator?.addEventListener('change', async () => { await saveSetting('filenameSeparator', filenameSeparator.value); updateFilenameBuilderPreview(); });
  resetFilenameTemplateBtn?.addEventListener('click', resetFilenameTemplate);
  
  languageSelect?.addEventListener('change', async () => {
    const selected = languageSelect.value;
    await saveSetting('language', selected);
    currentLanguage = selected === 'auto' ? detectBrowserLanguage() : (LOCALES[selected] ? selected : 'en');
    applyLocalization();
    updateFilenamePatternUI();
    if (profileBoards.length) {
      const selectedKeys = new Set(getSelectedProfileBoards().map(getProfileBoardKey));
      renderProfileBoards(selectedKeys);
      if (profileStage === 'boards' && profileStatus) {
        profileStatus.textContent = t('profileFound', {count: profileBoards.length});
      } else if (allPins.length && !analysisInProgress && profileStatus) {
        profileStatus.textContent = t('profileReady', {count: selectedKeys.size, media: allPins.length});
      }
    }
    if (currentPageMode === 'profile' && profileStage === 'media' && allPins.length) {
      if (boardDisplay) boardDisplay.textContent = t('profileHeader', {name: currentProfile?.username || 'profile', count: getSelectedProfileBoards().length || 0});
      if (statusDiv) statusDiv.textContent = t('analysisDone', {time: formatElapsed(getAnalysisElapsed()), selected: getSelectedPins().length, total: allPins.length});
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      updateSelectionInfo();
    } else if (currentPageMode === 'board' && allPins.length) {
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      updateSelectionInfo();
    }
    refreshLocalizedDynamicUI();
    if (stopBtn) {
        if (analysisInProgress) stopBtn.textContent = t('stopButton');
        else if (resumeAction === 'analysis' || resumeAction === 'download') stopBtn.textContent = t('continueButton');
        else stopBtn.textContent = t('stopButton');
    }
  });

  profileSelectAllBtn?.addEventListener('click', () => setAllProfileBoardsSelected(true));
  profileUnselectAllBtn?.addEventListener('click', () => setAllProfileBoardsSelected(false));
  profileBoardList?.addEventListener('change', (event) => {
    if (!event.target.matches('input[data-board-index]')) return;
    updateProfileSelectionInfo();
    saveCurrentPageState();
  });
  profileAnalyzeBtn?.addEventListener('click', () => analyzeSelectedProfileBoards());
  profileRefreshBtn?.addEventListener('click', () => {
    if (currentProfile) loadProfileBoards(currentProfile, true);
  });

  saveFolderBtn?.addEventListener('click', () => setSaveMode('folder'));
  saveZipBtn?.addEventListener('click', () => setSaveMode('zip'));
  previewColumnsSelect?.addEventListener('input', () => {
    updatePreviewColumnsLabel();
    applyPreviewColumns();
  });
  previewColumnsSelect?.addEventListener('change', async () => {
    await saveSetting('previewColumns', previewColumnsSelect.value);
    applyPreviewColumns();
  });

  async function openQueuePage() {
    const managerUrl = chrome.runtime.getURL('queue.html');
    try {
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [managerUrl] });
      const existingTab = contexts.find(context => Number.isInteger(context.tabId));
      if (existingTab) {
        await chrome.tabs.update(existingTab.tabId, { active: true });
        if (Number.isInteger(existingTab.windowId)) await chrome.windows.update(existingTab.windowId, { focused: true });
      } else {
        await chrome.tabs.create({ url: managerUrl });
      }
    } catch (error) {
      console.error('[Universal] Could not open Download Manager:', error);
      chrome.tabs.create({ url: managerUrl });
    }
  }

  managerBtn?.addEventListener('click', openQueuePage);

  queueSelectedBtn?.addEventListener('click', async () => {
    if (currentJob || analysisInProgress) return;
    const selectedPins = getSelectedPins();
    if (!selectedPins.length) {
      if (statusDiv) { statusDiv.className = 'status error'; statusDiv.textContent = t('selectMediaWarning') || 'Select media first.'; }
      return;
    }
    queueSelectedBtn.disabled = true;
    try {
      const imageSettings = getImageProcessingSettings();
      const rootName = getSafeFolderName();
      const filenamePattern = getFilenamePattern();
      const saveMode = currentSaveMode;
      const batchId = `queue-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const folderIndices = new Map();
      const startingNumbers = new Map();
      const items = [];
      for (const pin of selectedPins) {
        const folderPath = getMediaFolderPath(rootName, pin).split('/').filter(Boolean).join('/');
        const numberingPath = saveMode === 'zip' ? getMediaFolderPath('', pin).split('/').filter(Boolean).join('/') : folderPath;
        if (!startingNumbers.has(numberingPath)) startingNumbers.set(numberingPath, await getStartingNumber(numberingPath));
        const folderIndex = folderIndices.get(folderPath) || 0;
        folderIndices.set(folderPath, folderIndex + 1);
        const number = startingNumbers.get(numberingPath) + folderIndex;
        const extension = getExtensionForDownload(pin, imageSettings);
        const filename = `${folderPath}/${buildFilenameStem(pin, number)}.${extension}`;
        let sourceSite = '';
        try { sourceSite = new URL(pin.url).hostname; } catch {}
        const media = {
          url: pin.url, previewUrl: pin.previewUrl || '', type: pin.type || 'image',
          title: pin.title || '', pinId: pin.pinId || '', id: pin.id || '',
          boardName: pin.boardName || '', sectionName: pin.sectionName || '',
          mediaKind: pin.mediaKind || '', ugoiraZipUrl: pin.ugoiraZipUrl || '',
          ugoiraFrames: Array.isArray(pin.ugoiraFrames) ? pin.ugoiraFrames : []
        };
        items.push({
          url: pin.url, filename, title: pin.title || '', type: pin.type || 'other', sourceSite,
          saveMode, rootName, batchId, media,
          settingsSnapshot: { image: imageSettings, video: getVideoProcessingSettings(), filenamePattern, saveMode, rootName, pageMode: currentPageMode, pageUrl: currentPageUrl }
        });
      }
      const response = await chrome.runtime.sendMessage({ action: 'addDownloadQueueItems', items });
      if (!response?.success) throw new Error(response?.error || 'Could not add tasks to the queue.');
      if (statusDiv) { statusDiv.className = 'status success'; statusDiv.textContent = t('queueAdded', { count: response.items?.length || 0, duplicates: response.duplicateCount || 0 }); }
      saveCurrentPageState();
    } catch (error) {
      console.error('[Universal] Could not add selected media to queue:', error);
      if (statusDiv) { statusDiv.className = 'status error'; statusDiv.textContent = '❌ ' + (error?.message || String(error)); }
    } finally {
      updateSelectionInfo();
    }
  });

  settingsBtn?.addEventListener('click', () => {
    saveCurrentPageState();
    if (welcomeView) welcomeView.hidden = true;
    if (mainView) mainView.hidden = true;
    if (profileView) profileView.hidden = true;
    if (settingsView) settingsView.hidden = false;
  });

  backFromSettingsBtn?.addEventListener('click', () => {
    if (settingsView) settingsView.hidden = true;
    showCurrentPageView();
  });

  clearCurrentHistoryBtn?.addEventListener('click', async () => {
    if (currentPageMode !== 'board') {
      showClearHistoryStatus(t('clearBoardUnavailable'));
      return;
    }
    if (!allPins.length) {
      showClearHistoryStatus(t('noBoardData'));
      return;
    }
    if (!confirm(t('confirmBoard'))) return;

    clearCurrentHistoryBtn.disabled = true;
    try {
      const pinIds = [...new Set(allPins.map((pin) => pin?.pinId).filter(Boolean).map(String))];
      const result = await clearHistory({ pinIds });
      downloadHistory = await getDownloadHistory();
      renderGallery();
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      setOnlyNewSelected(false);
      showClearHistoryStatus(Number.isFinite(Number(result.deleted)) ? t('cleared', { count: result.deleted }) : t('historyCleared'));
    } catch (err) {
      showClearHistoryStatus(t('errorPrefix') + (err.message || String(err)), true);
    } finally {
      clearCurrentHistoryBtn.disabled = false;
    }
  });

  clearAllHistoryBtn?.addEventListener('click', async () => {
    if (!confirm(t('confirmAll'))) return;

    clearAllHistoryBtn.disabled = true;
    try {
      const result = await clearHistory({ all: true });
      downloadHistory = [];
      renderGallery();
      updateBoardStats(analysisStats, allPins.length, allPins.length, false);
      setOnlyNewSelected(false);
      showClearHistoryStatus(Number.isFinite(Number(result.deleted)) ? t('cleared', { count: result.deleted }) : t('historyCleared'));
    } catch (err) {
      showClearHistoryStatus(t('errorPrefix') + (err.message || String(err)), true);
    } finally {
      clearAllHistoryBtn.disabled = false;
    }
  });

  gallery?.addEventListener('change', (event) => {
    if (!event.target.matches('input[data-pin-index]')) return;
    invalidateDownloadResume();
    updateSelectionInfo();
    saveCurrentPageState();
  });

  downloadBtn?.addEventListener('click', async () => {
    if (currentJob || analysisInProgress) return;

    // A normal Download click always uses the current selection and settings.
    // Only the explicit Continue button is allowed to consume a saved batch.
    const isResume = resumeDownloadRequested && resumeAction === 'download' && resumeDownloadPins.length > 0;
    resumeDownloadRequested = false;
    const selectedPins = isResume ? [...resumeDownloadPins] : getSelectedPins();
    const saveModeForBatch = isResume ? lastSaveMode : currentSaveMode;
    const folderNameForBatch = isResume ? lastFolderName : getSafeFolderName();
    resumeDownloadPins = [];
    resumeAction = null;
    if (!selectedPins.length) {
      if (statusDiv) {
          statusDiv.className = 'status error';
          statusDiv.textContent = t('selectMediaWarning') || '⚠️ Выберите хотя бы одно медиа.';
      }
      return;
    }

    downloadBtn.disabled = true;
    if (analyzeBtn) analyzeBtn.disabled = true;
    if (selectAllBtn) selectAllBtn.disabled = true;
    if (unselectAllBtn) unselectAllBtn.disabled = true;
    if (selectNewBtn) selectNewBtn.disabled = true;
    if (unselectVideosBtn) unselectVideosBtn.disabled = true;
    if (unselectImagesBtn) unselectImagesBtn.disabled = true;
    if (stopBtn) stopBtn.disabled = false;
    if (retryBtn) retryBtn.hidden = true;
    lastFailedPins = [];
    if (statusDiv) {
        statusDiv.className = 'status';
        statusDiv.textContent = isResume
          ? t('resumeDownload', {count: selectedPins.length})
          : t('startDownload', {count: selectedPins.length});
    }
    if (progressFill) progressFill.style.width = '0%';
    if (logDiv) logDiv.innerHTML = '';
    currentJob = createJob();
    updateSelectionInfo();

    try {
      downloadHistory = await getDownloadHistory();
      const folderName = folderNameForBatch;
      lastFolderName = folderName;
      lastSaveMode = saveModeForBatch;

      let successfulPins;
      if (saveModeForBatch === 'zip') {
        successfulPins = await downloadAsZip(selectedPins, folderName, currentJob);
      } else {
        successfulPins = await downloadToFolder(selectedPins, folderName, currentJob);
      }

      const batchImageSettings = currentJob?.mediaSettings?.image;
      const successfulKeys = new Set(successfulPins.map(pin => downloadHistoryKey(pin, batchImageSettings)));
      const failed = selectedPins.filter((pin) => !successfulKeys.has(downloadHistoryKey(pin, batchImageSettings))).length;
      lastFailedPins = selectedPins.filter((pin) => !successfulKeys.has(downloadHistoryKey(pin, batchImageSettings)));
      downloadHistory = await getDownloadHistory();

      if (statusDiv) {
          statusDiv.className = failed === 0 ? 'status success' : 'status';
          statusDiv.textContent =
            t('downloadSuccess', {successful: successfulPins.length, total: selectedPins.length}) +
            (failed ? t('downloadFailedSuffix', {failed}) : '');
      }
      if (retryBtn) retryBtn.hidden = failed === 0;
      updateSelectionInfo();
    } catch (err) {
      console.error('[PBD]', err);
      if (err && err.name === 'PBD_CANCELLED') {
        downloadHistory = await getDownloadHistory();
        const historyMap = new Map(downloadHistory.map((record) => [record.key, record]));
        resumeDownloadPins = saveModeForBatch === 'zip'
          ? [...selectedPins]
          : selectedPins.filter((pin) => !findSuccessfulHistoryForCurrentFormat(pin, historyMap));
        resumeAction = resumeDownloadPins.length ? 'download' : null;
        if (statusDiv) {
            statusDiv.className = 'status';
            statusDiv.textContent = resumeDownloadPins.length
              ? t('stoppedRemaining', {remaining: resumeDownloadPins.length})
              : t('stoppedAllSaved');
        }
        if (retryBtn) retryBtn.hidden = true;
        updateSelectionInfo();
      } else {
        if (statusDiv) {
            statusDiv.className = 'status error';
            statusDiv.textContent = '❌ ' + (err && err.message ? err.message : String(err));
        }
      }
    } finally {
      currentJob = null;
      updateSelectionInfo();
      downloadBtn.disabled = allPins.length === 0;
      if (analyzeBtn) analyzeBtn.disabled = false;
      if (selectAllBtn) selectAllBtn.disabled = false;
      if (unselectAllBtn) unselectAllBtn.disabled = false;
      if (selectNewBtn) selectNewBtn.disabled = false;
      if (unselectVideosBtn) unselectVideosBtn.disabled = false;
      if (unselectImagesBtn) unselectImagesBtn.disabled = false;
      if (stopBtn) {
          if (resumeAction === 'download' && resumeDownloadPins.length) {
            stopBtn.disabled = false;
            stopBtn.textContent = t('continueButton') || '▶ Продолжить';
          } else {
            stopBtn.disabled = true;
            stopBtn.textContent = t('stopButton') || '⏹ Стоп';
          }
      }
    }
  });

  stopBtn?.addEventListener('click', async () => {
    if (currentJob) {
      currentJob.cancelled = true;
      stopBtn.disabled = true;
      stopBtn.textContent = t('stopLoading') || '⏳ Остановка...';
      if (statusDiv) {
          statusDiv.className = 'status';
          statusDiv.textContent = t('stoppingDownloads');
      }
      for (const id of currentJob.downloadIds) {
        try { chrome.downloads.cancel(id); } catch {}
      }
      for (const controller of currentJob.controllers) {
        try { controller.abort(); } catch {}
      }
      return;
    }

    if (resumeAction === 'download' && resumeDownloadPins.length && !analysisInProgress) {
      stopBtn.disabled = true;
      stopBtn.textContent = t('starting') || '⏳ Запуск...';
      resumeDownloadRequested = true;
      downloadBtn.click();
      return;
    }

    if (resumeAction === 'analysis') {
      resumeAction = null;
      stopBtn.disabled = false;
      stopBtn.textContent = t('stopButton') || '⏹ Стоп';
      refreshContextAndAnalyze(true);
      return;
    }

    if (analysisInProgress) {
      analysisCancelRequested = true;
      stopBtn.disabled = true;
      if (statusDiv) {
          statusDiv.className = 'status';
          statusDiv.textContent = t('stoppingAnalysis') || '⏹ Останавливаем анализ...';
      }
      if (analyzedTabId) {
        try {
          await chrome.tabs.sendMessage(analyzedTabId, { action: 'cancelScan' });
        } catch {}
      }
    }
  });

  retryBtn?.addEventListener('click', async () => {
    if (!lastFailedPins.length || currentJob) return;

    const retryPins = [...lastFailedPins];
    lastFailedPins = [];
    retryBtn.hidden = true;
    downloadBtn.disabled = true;
    if (analyzeBtn) analyzeBtn.disabled = true;
    if (selectAllBtn) selectAllBtn.disabled = true;
    if (unselectAllBtn) unselectAllBtn.disabled = true;
    if (selectNewBtn) selectNewBtn.disabled = true;
    if (unselectVideosBtn) unselectVideosBtn.disabled = true;
    if (unselectImagesBtn) unselectImagesBtn.disabled = true;
    if (stopBtn) {
        stopBtn.disabled = false;
        stopBtn.textContent = t('stopButton') || '⏹ Стоп';
    }
    if (logDiv) logDiv.innerHTML = '';
    if (progressFill) progressFill.style.width = '0%';
    currentJob = createJob();
    updateSelectionInfo();

    try {
      if (statusDiv) {
          statusDiv.className = 'status';
          statusDiv.textContent = t('retryProgress', {count: retryPins.length});
      }
      const successfulPins = lastSaveMode === 'zip'
        ? await downloadAsZip(retryPins, lastFolderName, currentJob)
        : await downloadToFolder(retryPins, lastFolderName, currentJob);

      const batchImageSettings = currentJob?.mediaSettings?.image;
      const successfulKeys = new Set(successfulPins.map(pin => downloadHistoryKey(pin, batchImageSettings)));
      const failedPins = retryPins.filter((pin) => !successfulKeys.has(downloadHistoryKey(pin, batchImageSettings)));
      lastFailedPins = failedPins;
      downloadHistory = await getDownloadHistory();

      if (statusDiv) {
          statusDiv.className = failedPins.length ? 'status' : 'status success';
          statusDiv.textContent = failedPins.length
            ? t('retryDonePartial', {successful: successfulPins.length, total: retryPins.length})
            : t('retryDoneSuccess', {successful: successfulPins.length, total: retryPins.length});
      }
      retryBtn.hidden = failedPins.length === 0;
    } catch (err) {
      if (err && err.name === 'PBD_CANCELLED') {
        downloadHistory = await getDownloadHistory();
        const historyMap = new Map(downloadHistory.map((record) => [record.key, record]));
        resumeDownloadPins = lastSaveMode === 'zip'
          ? [...retryPins]
          : retryPins.filter((pin) => !findSuccessfulHistoryForCurrentFormat(pin, historyMap));
        resumeAction = resumeDownloadPins.length ? 'download' : null;
        if (statusDiv) {
            statusDiv.textContent = resumeDownloadPins.length
              ? t('stoppedRemaining', {remaining: resumeDownloadPins.length})
              : t('stoppedAllSaved');
        }
        updateSelectionInfo();
      } else {
        if (statusDiv) {
            statusDiv.className = 'status error';
            statusDiv.textContent = '❌ ' + (err.message || String(err));
        }
      }
      retryBtn.hidden = lastFailedPins.length === 0;
    } finally {
      currentJob = null;
      updateSelectionInfo();
      downloadBtn.disabled = allPins.length === 0;
      if (analyzeBtn) analyzeBtn.disabled = false;
      if (selectAllBtn) selectAllBtn.disabled = false;
      if (unselectAllBtn) unselectAllBtn.disabled = false;
      if (selectNewBtn) selectNewBtn.disabled = false;
      if (unselectVideosBtn) unselectVideosBtn.disabled = false;
      if (unselectImagesBtn) unselectImagesBtn.disabled = false;
      if (stopBtn) {
          if (resumeAction === 'download' && resumeDownloadPins.length) {
            stopBtn.disabled = false;
            stopBtn.textContent = t('continueButton') || '▶ Продолжить';
          } else {
            stopBtn.disabled = true;
            stopBtn.textContent = t('stopButton') || '⏹ Стоп';
          }
      }
    }
  });

  async function analyzeCurrentBoard(manual = false) {
    if (analysisInProgress || currentJob) return;
    invalidateDownloadResume();

    analysisInProgress = true;
    analysisCancelRequested = false;
    analysisStartedAt = performance.now();
    startAnalysisTimer();
    showMainView();
    refreshBoardInfoFromActiveTab();
    if (analyzeBtn) analyzeBtn.disabled = true;
    if (downloadBtn) downloadBtn.disabled = true;
    if (selectAllBtn) selectAllBtn.disabled = true;
    if (unselectAllBtn) unselectAllBtn.disabled = true;
    if (selectNewBtn) selectNewBtn.disabled = true;
    if (unselectVideosBtn) unselectVideosBtn.disabled = true;
    if (unselectImagesBtn) unselectImagesBtn.disabled = true;
    if (stopBtn) { stopBtn.disabled = false; stopBtn.textContent = t('stopButton') || '⏹ Стоп'; }
    if (statusDiv) { statusDiv.className = 'status'; statusDiv.textContent = t('analyzingBoard') || '⏳ Анализируем...'; }
    if (boardStats) boardStats.textContent = t('analysisElapsed', {time: '0.0 с'});
    if (gallery) gallery.innerHTML = '';
    if (selectionInfo) selectionInfo.textContent = t('selectedSummary', { selected: 0, total: allPins.length });

    try {
      const tab = await getActiveTab();
      analyzedTabId = tab.id;
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'fetchBoardPins' });
      if (analysisCancelRequested || response?.error === 'PBD_CANCELLED') {
        const cancelError = new Error('Анализ остановлен пользователем.');
        cancelError.name = 'PBD_CANCELLED';
        throw cancelError;
      }

      if (!response || !response.success) {
        if (response?.errorCode === 'NO_ADAPTER') {
          throw new Error(t('scanAdapterMissing'));
        }
        throw new Error(response && response.error ? response.error : t('scanNoResponse'));
      }

      const pins = globalThis.UDMedia.normalizeList(Array.isArray(response.data) ? response.data : []);
      const validPins = pins.filter((pin) => pin && typeof pin.url === 'string' && /^https?:\/\//i.test(pin.url));
      if (!validPins.length) throw new Error('На доске не найдено медиа.');

      analysisStats = response.stats || pins.stats || null;
      downloadHistory = await getDownloadHistory();
      allPins = validPins.map((pin) => ({ ...pin }));
      currentPageMode = 'board';
      currentContextKey = getContextKey(tab.url);
      currentPageUrl = tab.url || '';

      renderGallery();
      updateBoardStats(analysisStats, validPins.length, validPins.length, downloadHistory.length > 0);
      setOnlyNewSelected(false);
      saveCurrentPageState();

      if (statusDiv) {
          statusDiv.className = 'status success';
          const elapsed = getAnalysisElapsed();
          statusDiv.textContent = t('analysisDone', { time: formatElapsed(elapsed), selected: getSelectedPins().length, total: allPins.length });
      }
      if (downloadBtn) downloadBtn.disabled = false;
      if (selectAllBtn) selectAllBtn.disabled = false;
      if (unselectAllBtn) unselectAllBtn.disabled = false;
      if (selectNewBtn) selectNewBtn.disabled = false;
      if (unselectVideosBtn) unselectVideosBtn.disabled = false;
      if (unselectImagesBtn) unselectImagesBtn.disabled = false;
    } catch (err) {
      console.error('[PBD] Analysis error:', err);
      allPins = [];
      if (err?.name === 'PBD_CANCELLED' || analysisCancelRequested) {
        if (statusDiv) {
            statusDiv.className = 'status';
            statusDiv.textContent = t('analysisStopped');
        }
        resumeAction = 'analysis';
      } else {
        if (statusDiv) {
            statusDiv.className = 'status error';
            statusDiv.textContent = '❌ ' + (err && err.message ? err.message : String(err));
        }
      }
    } finally {
      analysisInProgress = false;
      stopAnalysisTimer();
      if (analyzeBtn) analyzeBtn.disabled = false;
      if (stopBtn) {
          if (resumeAction === 'analysis') {
            stopBtn.disabled = false;
            stopBtn.textContent = t('continueButton') || '▶ Продолжить';
          } else {
            stopBtn.disabled = true;
            stopBtn.textContent = t('stopButton') || '⏹ Стоп';
          }
      }
      if (!allPins.length) {
        if (downloadBtn) downloadBtn.disabled = true;
        if (selectAllBtn) selectAllBtn.disabled = true;
        if (unselectAllBtn) unselectAllBtn.disabled = true;
        if (selectNewBtn) selectNewBtn.disabled = true;
        if (unselectVideosBtn) unselectVideosBtn.disabled = true;
        if (unselectImagesBtn) unselectImagesBtn.disabled = true;
      }
      updateSelectionInfo();
    }
  }

  async function analyzeSelectedProfileBoards() {
    if (analysisInProgress || currentJob) return;
    const selected = getSelectedProfileBoards();
    if (!selected.length) {
      if (profileStatus) {
          profileStatus.className = 'status error';
          profileStatus.textContent = t('selectBoardWarning');
      }
      return;
    }

    analysisInProgress = true;
    analysisCancelRequested = false;
    analysisStartedAt = performance.now();
    startAnalysisTimer();
    if (profileAnalyzeBtn) profileAnalyzeBtn.disabled = true;
    if (profileSelectAllBtn) profileSelectAllBtn.disabled = true;
    if (profileUnselectAllBtn) profileUnselectAllBtn.disabled = true;
    if (profileStatus) {
        profileStatus.className = 'status';
        profileStatus.textContent = t('profileAnalyzing', {done: 0, total: selected.length});
    }
    if (stopBtn) {
        stopBtn.disabled = false;
        stopBtn.textContent = t('stopButton');
    }
    showMainView();
    profileStage = 'media';
    if (boardDisplay) boardDisplay.textContent = t('profileHeader', {name: currentProfile?.username || 'profile', count: selected.length});
    if (folderNameInput) folderNameInput.placeholder = currentProfile?.username || 'pinterest_profile';
    if (boardStats) boardStats.textContent = t('analysisElapsed', {time: '0.0 с'});
    if (gallery) gallery.innerHTML = '';
    if (selectionInfo) selectionInfo.textContent = t('selectedSummary', { selected: 0, total: allPins.length });

    try {
      const tab = await getActiveTab();
      analyzedTabId = tab.id;
      const response = await chrome.tabs.sendMessage(tab.id, {
        action: 'fetchSelectedBoards',
        boards: selected
      });
      if (analysisCancelRequested || response?.error === 'PBD_CANCELLED') {
        const cancelError = new Error('Анализ остановлен пользователем.');
        cancelError.name = 'PBD_CANCELLED';
        throw cancelError;
      }
      if (!response || !response.success) {
        throw new Error(response?.error || 'Не удалось получить медиа выбранных досок.');
      }

      const media = Array.isArray(response.media) ? response.media : [];
      const validPins = media.filter((pin) => pin && typeof pin.url === 'string' && /^https?:\/\//i.test(pin.url));
      if (!validPins.length) throw new Error('В выбранных досках не найдено медиа.');

      analysisStats = response.stats || media.stats || null;
      downloadHistory = await getDownloadHistory();
      allPins = validPins.map((pin) => ({ ...pin }));
      currentPageMode = 'profile';
      currentContextKey = getContextKey(tab.url);
      currentPageUrl = tab.url || '';
      renderGallery();
      updateBoardStats(analysisStats, validPins.length, validPins.length, downloadHistory.length > 0);
      setOnlyNewSelected(false);
      saveCurrentPageState();

      if (statusDiv) {
          statusDiv.className = 'status success';
          statusDiv.textContent = t('profileDone', {time: formatElapsed(getAnalysisElapsed()), selected: getSelectedPins().length, total: allPins.length});
      }
      if (profileStatus) {
          profileStatus.className = 'status success';
          profileStatus.textContent = t('profileReady', {count: selected.length, media: validPins.length});
      }
      if (downloadBtn) downloadBtn.disabled = false;
      if (selectAllBtn) selectAllBtn.disabled = false;
      if (unselectAllBtn) unselectAllBtn.disabled = false;
      if (selectNewBtn) selectNewBtn.disabled = false;
      if (unselectVideosBtn) unselectVideosBtn.disabled = false;
      if (unselectImagesBtn) unselectImagesBtn.disabled = false;
    } catch (err) {
      console.error('[PBD] Profile analysis error:', err);
      allPins = [];
      profileStage = 'boards';
      if (err?.name === 'PBD_CANCELLED' || analysisCancelRequested) {
        resumeAction = 'analysis';
        if (profileStatus) {
            profileStatus.className = 'status';
            profileStatus.textContent = t('analysisStopped');
        }
        if (statusDiv) {
            statusDiv.className = 'status';
            statusDiv.textContent = t('analysisStopped');
        }
      } else {
        if (profileStatus) {
            profileStatus.className = 'status error';
            profileStatus.textContent = '❌ ' + (err?.message || String(err));
        }
        if (statusDiv) {
            statusDiv.className = 'status error';
            statusDiv.textContent = '❌ ' + (err?.message || String(err));
        }
      }
    } finally {
      analysisInProgress = false;
      stopAnalysisTimer();
      if (profileAnalyzeBtn) profileAnalyzeBtn.disabled = false;
      if (profileSelectAllBtn) profileSelectAllBtn.disabled = false;
      if (profileUnselectAllBtn) profileUnselectAllBtn.disabled = false;
      if (stopBtn) {
          if (resumeAction === 'analysis') {
            stopBtn.disabled = false;
            stopBtn.textContent = t('continueButton') || '▶ Продолжить';
          } else {
            stopBtn.disabled = true;
            stopBtn.textContent = t('stopButton') || '⏹ Стоп';
          }
      }
      updateSelectionInfo();
    }
  }

  // ============== FIX FOR THUMBNAILS =================
  window.galleryBlobUrls = window.galleryBlobUrls || [];

  function renderGallery() {
    if (!gallery) return;
    
    // Revoke old blobs to prevent memory leak
    window.galleryBlobUrls.forEach(url => URL.revokeObjectURL(url));
    window.galleryBlobUrls = [];

    gallery.innerHTML = '';
    const historyMap = new Map(downloadHistory.map((record) => [record.key, record]));

    allPins.forEach((pin, index) => {
      const card = document.createElement('label');
      card.className = 'pin-card';
      card.title = pin.pinUrl || pin.url;

      let preview;
      const targetUrl = pin.previewUrl || pin.url;
      const isPixivUrl = targetUrl && targetUrl.includes('pximg.net');

      if (pin.type === 'video') {
        preview = document.createElement('video');
        preview.muted = true;
        preview.playsInline = true;
        preview.preload = 'metadata';
        preview.src = pin.url;
        
        if (targetUrl) {
          if (isPixivUrl) {
             fetchMediaBlobWithRetry(targetUrl, 'image', 2, null).then(b => {
                const objUrl = URL.createObjectURL(b);
                window.galleryBlobUrls.push(objUrl);
                preview.poster = objUrl;
             }).catch(() => card.classList.add('image-error'));
          } else {
             preview.poster = targetUrl;
          }
        }
        preview.addEventListener('error', () => card.classList.add('image-error'));
      } else {
        preview = document.createElement('img');
        preview.loading = 'lazy';
        preview.alt = pin.isCarousel
          ? `Карусель ${pin.pinId || ''}, изображение ${pin.mediaIndex + 1}`
          : `Пин ${index + 1}`;

        if (isPixivUrl) {
           fetchMediaBlobWithRetry(targetUrl, 'image', 2, null).then(b => {
              const objUrl = URL.createObjectURL(b);
              window.galleryBlobUrls.push(objUrl);
              preview.src = objUrl;
           }).catch(() => card.classList.add('image-error'));
        } else {
           preview.src = targetUrl;
        }
        preview.addEventListener('error', () => card.classList.add('image-error'));
      }

      const footer = document.createElement('div');
      footer.className = 'pin-footer';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.pinIndex = String(index);
      const record = findSuccessfulHistoryForCurrentFormat(pin, historyMap);
      const isDownloaded = Boolean(record);
      checkbox.checked = !isDownloaded;

      const number = document.createElement('span');
      number.textContent = String(index + 1).padStart(3, '0');

      if (isDownloaded) card.classList.add('old-pin');
      if (pin.type === 'video') card.classList.add('video-pin');
      if (pin.isCarousel) {
        card.classList.add('carousel-pin');
        card.title = `${pin.pinUrl || pin.url} · Карусель: ${pin.mediaIndex + 1}/${pin.mediaCount}`;
      }

      const failedRecord = historyMap.get(downloadHistoryKey(pin));
      if (failedRecord?.status === 'failed') {
        card.classList.add('failed-pin');
        card.title += ` · Последняя ошибка: ${failedRecord.lastError || 'неизвестно'}`;
      }

      footer.appendChild(checkbox);
      footer.appendChild(number);
      if (pin.type === 'video') {
        const badge = document.createElement('span');
        badge.textContent = '🎬 VIDEO';
        badge.className = 'video-badge';
        footer.appendChild(badge);
      }
      if (pin.isCarousel) {
        const badge = document.createElement('span');
        badge.textContent = `↔ ${pin.mediaIndex + 1}/${pin.mediaCount}`;
        badge.className = 'carousel-badge';
        footer.appendChild(badge);
      }
      card.appendChild(preview);
      card.appendChild(footer);
      gallery.appendChild(card);
    });

    updateSelectionInfo();
  }

  function setAllSelected(selected) {
    gallery?.querySelectorAll('input[data-pin-index]').forEach((input) => {
      input.checked = selected;
    });
    updateSelectionInfo();
  }

  function getAnalysisElapsed() {
    return analysisStartedAt ? Math.max(0, performance.now() - analysisStartedAt) : 0;
  }

  function formatElapsed(ms) {
    const seconds = ms / 1000;
    const dict = LOCALES[currentLanguage] || LOCALES.en;
    const sec = dict.secondUnit || LOCALES.en.secondUnit || 's';
    const min = dict.minuteUnit || LOCALES.en.minuteUnit || 'min';
    if (seconds < 60) return `${seconds.toFixed(1)} ${sec}`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes} ${min} ${Math.floor(seconds % 60)} ${sec}`;
  }

  function startAnalysisTimer() {
    stopAnalysisTimer();
    const tick = () => {
      if (!analysisInProgress) return;
      if (boardStats) boardStats.textContent = t('analysisElapsed', {time: formatElapsed(getAnalysisElapsed())});
      analysisTimer = setTimeout(tick, 100);
    };
    tick();
  }

  function stopAnalysisTimer() {
    if (analysisTimer) clearTimeout(analysisTimer);
    analysisTimer = null;
  }

  function setOnlyNewSelected(showStatus = true) {
    const historyMap = new Map(downloadHistory.map((record) => [record.key, record]));
    gallery?.querySelectorAll('input[data-pin-index]').forEach((input) => {
      const pin = allPins[Number(input.dataset.pinIndex)];
      const record = pin ? findSuccessfulHistoryForCurrentFormat(pin, historyMap) : null;
      input.checked = !(record && record.status === 'success');
    });
    updateSelectionInfo();
    if (showStatus && statusDiv) statusDiv.textContent = `🆕 Выбраны новые: ${getSelectedPins().length}`;
  }

  function setTypeSelected(type, selected) {
    gallery?.querySelectorAll('input[data-pin-index]').forEach((input) => {
      const pin = allPins[Number(input.dataset.pinIndex)];
      if (pin?.type === type) input.checked = selected;
    });
    updateSelectionInfo();
  }

  function updateGalleryDownloadedState() {
    const historyMap = new Map(downloadHistory.map((record) => [record.key, record]));
    gallery?.querySelectorAll('input[data-pin-index]').forEach((input) => {
      const pin = allPins[Number(input.dataset.pinIndex)];
      const card = input.closest('.pin-card');
      const isDownloaded = pin ? Boolean(findSuccessfulHistoryForCurrentFormat(pin, historyMap)) : false;
      input.disabled = false;
      if (card) card.classList.toggle('old-pin', isDownloaded);
    });
  }

  function getSelectedPins() {
    const result = [];
    gallery?.querySelectorAll('input[data-pin-index]:checked').forEach((input) => {
      const pin = allPins[Number(input.dataset.pinIndex)];
      if (pin) result.push(pin);
    });
    return result;
  }

  function updateSelectionInfo() {
    const selectedCount = getSelectedPins().length;
    if (selectionInfo) selectionInfo.textContent = t('selectedSummary', { selected: selectedCount, total: allPins.length });
    if (queueSelectedBtn) queueSelectedBtn.disabled = selectedCount === 0 || Boolean(currentJob) || analysisInProgress;
  }

  function updateBoardStats(stats, validCount, downloadCount, hasHistory) {
    if (!boardStats) return;

    const accessiblePins = stats && Number.isFinite(stats.rawFeedPinCount)
      ? stats.rawFeedPinCount
      : (stats && Number.isFinite(stats.boardPinCount) ? stats.boardPinCount : validCount);
    const imageCount = stats && Number.isFinite(stats.uniqueImages)
      ? stats.uniqueImages
      : allPins.filter((pin) => pin.type === 'image').length;
    const videoCount = stats && Number.isFinite(stats.uniqueVideos)
      ? stats.uniqueVideos
      : allPins.filter((pin) => pin.type === 'video').length;
    const totalMedia = imageCount + videoCount;
    const downloadedImages = countDownloadedOnBoardByType('image');
    const downloadedVideos = countDownloadedOnBoardByType('video');
    const downloadedTotal = downloadedImages + downloadedVideos;

    const pinterestCount = stats && Number.isFinite(stats.boardPinCount)
      ? stats.boardPinCount
      : null;
    const hiddenOrDeleted = pinterestCount !== null
      ? Math.max(0, pinterestCount - accessiblePins)
      : 0;

    const lines = [
      `<strong>${t('foundMedia', {count: totalMedia})}</strong><br>🖼️ ${t('imagesCount', {count: imageCount})} · 🎬 ${t('videosCount', {count: videoCount})}`,
      `<strong>${t('downloadedTotal', {count: downloadedTotal})}</strong><br>🖼️ ${t('imagesCount', {count: downloadedImages})} · 🎬 ${t('videosCount', {count: downloadedVideos})}`
    ];

    if (pinterestCount !== null && hiddenOrDeleted > 0) {
      lines.push(`👻 Скрыто/удалено: ${hiddenOrDeleted}`);
    }

    boardStats.innerHTML = lines.join('<div class="stats-spacer"></div>');
    boardStats.className = 'board-stats';
  }

  function countDownloadedOnBoardByType(type) {
    const successful = new Set();
    for (const record of downloadHistory) {
      if (record.status !== 'success' || !record.url || (record.type || 'image') !== type) continue;
      try {
        const u = new URL(record.url);
        u.hash = '';
        u.search = '';
        successful.add(`${type}|${u.href}`);
      } catch {
        successful.add(`${type}|${record.url}`);
      }
    }
    return allPins.filter((pin) => pin.type === type && successful.has(canonicalSourceKey(pin))).length;
  }

  function countDownloadedOnBoard() {
    const successful = new Set();
    for (const record of downloadHistory) {
      if (record.status !== 'success' || !record.url) continue;
      try {
        const u = new URL(record.url);
        u.hash = '';
        u.search = '';
        successful.add(`${record.type || 'image'}|${u.href}`);
      } catch {
        successful.add(`${record.type || 'image'}|${record.url}`);
      }
    }

    return allPins.filter((pin) => {
      const key = canonicalSourceKey(pin);
      return successful.has(key);
    }).length;
  }

  function canonicalSourceKey(media) {
    try {
      const u = new URL(media.url);
      u.hash = '';
      u.search = '';
      return `${media.type || 'image'}|${u.href}`;
    } catch {
      return `${media.type || 'image'}|${media.url}`;
    }
  }

  function getContextKey(urlString) {
	try {
      const url = new URL(urlString);
      if (/^(www\.)?pixiv\.net$/i.test(url.hostname)) {
		return `pixiv:${url.pathname.toLowerCase()}`;
	  }
      if (/(donmai\.us|gelbooru\.com|rule34\.xxx|yande\.re|safebooru\.org|konachan\.(com|net)|xbooru\.com|realbooru\.com|tbib\.org|hypnohub\.net)$/i.test(url.hostname)) {
        return `booru:${url.hostname}${url.pathname}${url.search}`;
      }
      if (/(joyreactor\.(cc|com)|reactor\.cc|safereactor\.cc)$/i.test(url.hostname)) {
        return `joyreactor:${url.hostname}${url.pathname}${url.search}`;
      }
    } catch {}
    const board = parseBoardUrl(urlString);
    if (board) return `board:${board.username.toLowerCase()}/${board.slug.toLowerCase()}`;
    const profile = parseProfileUrl(urlString);
    if (profile) return `profile:${profile.username.toLowerCase()}`;
    return `other:${urlString || ''}`;
  }

  function cloneStatePins(pins) {
    return Array.isArray(pins) ? pins.map((pin) => ({ ...pin })) : [];
  }

  function getSelectedPinKeys() {
    return [...(gallery?.querySelectorAll('input[data-pin-index]:checked') || [])]
      .map((input) => allPins[Number(input.dataset.pinIndex)])
      .filter(Boolean)
      .map(canonicalSourceKey);
  }

  function saveCurrentPageState() {
    if (!currentContextKey) return;

    const state = {
      mode: currentPageMode,
      url: currentPageUrl,
      allPins: cloneStatePins(allPins),
      analysisStats: analysisStats ? { ...analysisStats } : null,
      selectedPinKeys: getSelectedPinKeys(),
      profile: currentProfile ? { ...currentProfile } : null,
      profileBoards: Array.isArray(profileBoards) ? profileBoards.map((board) => ({ ...board })) : [],
      profileStage,
      selectedProfileBoardKeys: getSelectedProfileBoardKeysFromDom(),
      lastFolderName,
      savedAt: Date.now()
    };

    pageStateCache.set(currentContextKey, state);
    if (pageStateCache.size > 30) {
      const oldest = [...pageStateCache.entries()]
        .sort((a, b) => (a[1].savedAt || 0) - (b[1].savedAt || 0))[0];
      if (oldest) pageStateCache.delete(oldest[0]);
    }
  }

  function getSelectedProfileBoardKeysFromDom() {
    return [...(profileBoardList?.querySelectorAll('input[data-board-index]:checked') || [])]
      .map((input) => profileBoards[Number(input.dataset.boardIndex)])
      .filter(Boolean)
      .map(getProfileBoardKey);
  }

  async function restoreCachedPageState(contextKey, tab) {
    const state = pageStateCache.get(contextKey);
    if (!state) return false;

    currentContextKey = contextKey;
    currentPageUrl = tab.url || state.url || '';
    currentPageMode = state.mode || (parseProfileUrl(tab.url) ? 'profile' : 'board');
    currentProfile = state.profile || currentProfile;
    profileBoards = Array.isArray(state.profileBoards) ? state.profileBoards.map((board) => ({ ...board })) : [];
    profileStage = state.profileStage || 'boards';
    allPins = cloneStatePins(state.allPins);
    analysisStats = state.analysisStats ? { ...state.analysisStats } : null;
    lastFolderName = state.lastFolderName || '';
    if (lastFolderName && folderNameInput) folderNameInput.value = lastFolderName;
    downloadHistory = await getDownloadHistory();

    if (currentPageMode === 'profile' && profileStage === 'media' && allPins.length) {
      showMainView();
      if (boardDisplay) boardDisplay.textContent = t('profileHeader', {name: currentProfile?.username || 'profile', count: getSelectedBoardCountFromState(state)});
      if (folderNameInput) folderNameInput.placeholder = currentProfile?.username || 'pinterest_profile';
      renderGallery();
      applySelectedPinKeys(state.selectedPinKeys || []);
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      if (statusDiv) {
          statusDiv.className = 'status success';
          statusDiv.textContent = t('restoredProfile', {selected: getSelectedPins().length, total: allPins.length});
      }
      enableMediaControls();
      return true;
    }

    if (currentPageMode === 'board' && allPins.length) {
      showMainView();
      refreshBoardInfoFromActiveTab();
      renderGallery();
      applySelectedPinKeys(state.selectedPinKeys || []);
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      if (statusDiv) {
          statusDiv.className = 'status success';
          statusDiv.textContent = t('restoredBoard', {selected: getSelectedPins().length, total: allPins.length});
      }
      enableMediaControls();
      return true;
    }

    if (currentPageMode === 'profile' && profileBoards.length) {
      showProfileView();
      if (profileDisplay) profileDisplay.textContent = currentProfile?.username || parseProfileUrl(tab.url)?.username || '';
      renderProfileBoards(new Set(state.selectedProfileBoardKeys || []));
      if (profileStatus) {
          profileStatus.className = 'status';
          profileStatus.textContent = t('profileFound', { count: profileBoards.length });
      }
      return true;
    }

    return false;
  }

  function getSelectedBoardCountFromState(state) {
    return Array.isArray(state.selectedProfileBoardKeys) ? state.selectedProfileBoardKeys.length : 0;
  }

  function applySelectedPinKeys(keys) {
    const selected = new Set(keys || []);
    gallery?.querySelectorAll('input[data-pin-index]').forEach((input) => {
      const pin = allPins[Number(input.dataset.pinIndex)];
      input.checked = Boolean(pin && selected.has(canonicalSourceKey(pin)));
    });
    updateSelectionInfo();
  }

  function enableMediaControls() {
    const hasMedia = allPins.length > 0;
    if (downloadBtn) downloadBtn.disabled = !hasMedia;
    if (selectAllBtn) selectAllBtn.disabled = !hasMedia;
    if (unselectAllBtn) unselectAllBtn.disabled = !hasMedia;
    if (selectNewBtn) selectNewBtn.disabled = !hasMedia;
    if (unselectVideosBtn) unselectVideosBtn.disabled = !hasMedia;
    if (unselectImagesBtn) unselectImagesBtn.disabled = !hasMedia;
    if (analyzeBtn) analyzeBtn.disabled = false;
  }

  function showWelcomeView() {
    if (settingsView) settingsView.hidden = true;
    if (mainView) mainView.hidden = true;
    if (profileView) profileView.hidden = true;
    if (welcomeView) welcomeView.hidden = false;
    if (statusDiv) {
        statusDiv.className = 'status';
        statusDiv.textContent = '';
    }
  }

  function resetTransientPageState() {
    allPins = [];
    analysisStats = null;
    profileBoards = [];
    currentProfile = null;
    profileStage = 'boards';
    lastFailedPins = [];
    lastFolderName = '';
  }

  function handleNavigationContextChange() {
    if (analysisInProgress || currentJob || (settingsView && !settingsView.hidden)) return;
    getActiveTab().then(async (tab) => {
      const nextKey = getContextKey(tab.url);
      if (nextKey === currentContextKey) {
        currentPageUrl = tab.url || currentPageUrl;
        return;
      }

      saveCurrentPageState();
      currentContextKey = nextKey;
      currentPageUrl = tab.url || '';
      resetTransientPageState();
      const restored = await restoreCachedPageState(nextKey, tab);
      if (!restored) showWelcomeView();
    }).catch(() => {});
  }

  function refreshContextAndAnalyze(manual = false) {
    getActiveTab().then(async (tab) => {
      const board = parseBoardUrl(tab.url);
      const profile = parseProfileUrl(tab.url);
      const nextKey = getContextKey(tab.url);

      if (!manual) {
        const restored = await restoreCachedPageState(nextKey, tab);
        if (!restored) showWelcomeView();
        return;
      }

      currentContextKey = nextKey;
      currentPageUrl = tab.url || '';
      if (board) {
        currentPageMode = 'board';
        showMainView();
        refreshBoardInfoFromActiveTab();
        analyzeCurrentBoard(true);
      } else if (profile) {
        currentPageMode = 'profile';
        profileStage = 'boards';
        showProfileView();
        loadProfileBoards(profile, true);
      } else {
        currentPageMode = 'other';
        showWelcomeView();
      }
    }).catch(() => {});
  }

  function refreshLocalizedDynamicUI() {
    if (currentPageMode === 'profile' && profileStage === 'media' && allPins.length) {
      if (boardDisplay) boardDisplay.textContent = t('profileHeader', {name: currentProfile?.username || 'profile', count: getSelectedProfileBoards().length || getSelectedBoardCountFromState({selectedProfileBoardKeys: getSelectedProfileBoardKeysFromDom()}) || 0});
      if (folderNameInput) folderNameInput.placeholder = currentProfile?.username || 'pinterest_profile';
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      updateSelectionInfo();
      if (!analysisInProgress && statusDiv) {
        statusDiv.className = 'status success';
        statusDiv.textContent = t('analysisDone', {time: formatElapsed(getAnalysisElapsed()), selected: getSelectedPins().length, total: allPins.length});
      }
      return;
    }
    if (currentPageMode === 'board' && allPins.length) {
      const info = parseBoardUrl(currentPageUrl);
      if (info) {
        if (boardDisplay) {
            boardDisplay.textContent = info.boardName;
            boardDisplay.style.color = '#111';
        }
        if (folderNameInput) folderNameInput.placeholder = info.boardName;
      }
      updateBoardStats(analysisStats, allPins.length, allPins.length, downloadHistory.length > 0);
      updateSelectionInfo();
      if (!analysisInProgress && statusDiv) {
        statusDiv.className = 'status success';
        statusDiv.textContent = t('analysisDone', {time: formatElapsed(getAnalysisElapsed()), selected: getSelectedPins().length, total: allPins.length});
      }
      return;
    }
    if (currentPageMode === 'profile' && profileBoards.length) {
      if (profileStatus) profileStatus.textContent = t('profileFound', {count: profileBoards.length});
      renderProfileBoards(new Set(getSelectedProfileBoardKeysFromDom()));
    }
  }

  function showCurrentPageView() {
    if (settingsView) settingsView.hidden = true;
    if (currentPageMode === 'profile' && profileStage === 'media' && allPins.length) {
      showMainView();
    } else if (currentPageMode === 'profile' && profileBoards.length) {
      showProfileView();
    } else if (currentPageMode === 'board' && allPins.length) {
      showMainView();
    } else {
      showWelcomeView();
    }
    refreshLocalizedDynamicUI();
  }

  function showMainView() {
    if (settingsView) settingsView.hidden = true;
    if (welcomeView) welcomeView.hidden = true;
    if (mainView) mainView.hidden = false;
    if (profileView) profileView.hidden = true;
  }

  function showProfileView() {
    if (settingsView) settingsView.hidden = true;
    if (welcomeView) welcomeView.hidden = true;
    if (mainView) mainView.hidden = true;
    if (profileView) profileView.hidden = false;
  }

  function refreshBoardInfoFromActiveTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (boardDisplay) boardDisplay.style.color = '#111';
      if (!tab || !tab.url) {
        if (boardDisplay) boardDisplay.textContent = 'Не определена';
        return;
      }
      const info = parseBoardUrl(tab.url);
      if (!info) {
        if (boardDisplay) {
            boardDisplay.textContent = 'Не удалось определить';
            boardDisplay.style.color = '#999';
        }
        return;
      }
      if (boardDisplay) boardDisplay.textContent = info.boardName;
      if (folderNameInput) folderNameInput.placeholder = info.boardName;
    });
  }

  async function loadProfileBoards(profile, manual = false) {
    if (analysisInProgress || currentJob) return;

    const previousSelectedKeys = new Set(getSelectedProfileBoards().map(getProfileBoardKey));
    allPins = [];
    analysisStats = null;
    profileStage = 'boards';
    currentProfile = profile;
    if (profileDisplay) profileDisplay.textContent = profile.username;
    if (profileStatus) {
        profileStatus.className = 'status';
        profileStatus.textContent = manual ? t('profileRefreshing') : t('profileLoading');
    }
    if (profileBoardList) profileBoardList.innerHTML = `<div class="hint">${t('profileListLoading')}</div>`;
    if (profileAnalyzeBtn) profileAnalyzeBtn.disabled = true;
    if (profileRefreshBtn) profileRefreshBtn.disabled = true;
    try {
      const tab = await getActiveTab();
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'fetchProfileBoards' });
      if (!response?.success) throw new Error(response?.error || t('profileLoadError'));
      profileBoards = Array.isArray(response.boards) ? response.boards : [];
      currentProfile = response.profile || profile;
      renderProfileBoards(previousSelectedKeys);
      if (profileStatus) profileStatus.textContent = t('profileFound', { count: profileBoards.length });

      saveCurrentPageState();
    } catch (err) {
      profileBoards = [];
      if (profileBoardList) profileBoardList.innerHTML = '';
      if (profileStatus) {
          profileStatus.className = 'status error';
          profileStatus.textContent = '❌ ' + (err?.message || String(err));
      }
    }
    if (profileRefreshBtn) profileRefreshBtn.disabled = false;
  }

  function getProfileBoardKey(board) {
    return String(board?.id || board?.boardId || board?.url || board?.canonicalUrl || board?.name || '');
  }

  function renderProfileBoards(selectedKeys = new Set()) {
    if (!profileBoardList) return;
    profileBoardList.innerHTML = '';
    profileBoards.forEach((board, index) => {
      const label = document.createElement('label');
      label.className = 'board-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.boardIndex = String(index);
      checkbox.checked = selectedKeys.has(getProfileBoardKey(board));
      const img = document.createElement('img');
      img.className = 'board-cover';
      img.loading = 'lazy';
      img.src = board.cover || '';
      img.alt = '';
      img.onerror = () => { img.style.visibility = 'hidden'; };
      const info = document.createElement('div');
      info.className = 'board-option-info';
      const name = document.createElement('div');
      name.className = 'board-option-name';
      name.textContent = board.name;
      const meta = document.createElement('div');
      meta.className = 'board-option-meta';
      meta.textContent = board.pinCount === null ? t('profileNoPinCount') : t('profilePinCount', {count: board.pinCount});
      info.appendChild(name);
      info.appendChild(meta);
      label.appendChild(checkbox);
      label.appendChild(img);
      label.appendChild(info);
      profileBoardList.appendChild(label);
    });
    updateProfileSelectionInfo();
  }

  function getSelectedProfileBoards() {
    return [...(profileBoardList?.querySelectorAll('input[data-board-index]:checked') || [])]
      .map((input) => profileBoards[Number(input.dataset.boardIndex)])
      .filter(Boolean);
  }

  function setAllProfileBoardsSelected(selected) {
    profileBoardList?.querySelectorAll('input[data-board-index]').forEach((input) => { input.checked = selected; });
    updateProfileSelectionInfo();
  }

  function updateProfileSelectionInfo() {
    const count = getSelectedProfileBoards().length;
    if (profileSelectionInfo) profileSelectionInfo.textContent = t('selectedSummary', { selected: count, total: profileBoards.length });
    if (profileAnalyzeBtn) profileAnalyzeBtn.disabled = count === 0 || analysisInProgress || currentJob;
    if (!analysisInProgress && !currentJob) saveCurrentPageState();
  }

  function parseProfileUrl(urlString) {
    try {
      const url = new URL(urlString);
      if (!/(^|\.)pinterest\.[^/]+$/i.test(url.hostname)) return null;
      const parts = url.pathname.split('/').filter(Boolean);
      if (!(parts.length === 1 || (parts.length >= 2 && ['_saved', '_created'].includes(parts[1].toLowerCase())))) return null;
      const username = decodeURIComponent(parts[0]);
      if (!username || ['pin', 'settings', 'search', 'ideas', 'categories'].includes(username.toLowerCase())) return null;
      return { username };
    } catch {
      return null;
    }
  }

  function parseBoardUrl(urlString) {
    try {
      const url = new URL(urlString);

      if (/(donmai\.us|gelbooru\.com|rule34\.xxx|yande\.re|safebooru\.org|konachan\.(com|net)|xbooru\.com|realbooru\.com|tbib\.org|hypnohub\.net)$/i.test(url.hostname)) {
        const params = new URLSearchParams(url.search);
        const tags = params.get('tags') || 'all';
        return {
          username: 'booru',
          slug: url.hostname,
          boardName: `${url.hostname} (${tags})`
        };
      }

      if (/(joyreactor\.(cc|com)|reactor\.cc|safereactor\.cc)$/i.test(url.hostname)) {
        let boardName = url.hostname;
        let slug = url.hostname;
        const path = url.pathname.toLowerCase();
        const postMatch = path.match(/^\/post\/(\d+)(?:\/|$)/);
        if (postMatch) {
          const postId = postMatch[1];
          boardName = `JoyReactor пост #${postId}`;
          slug = `post-${postId}`;
        } else if (path.startsWith('/tag/')) {
          const tag = decodeURIComponent(url.pathname.split('/')[2] || '');
          boardName = `JoyReactor: ${tag}`;
        } else if (path.startsWith('/search')) {
          const params = new URLSearchParams(url.search);
          const q = params.get('q') || '';
          boardName = `JoyReactor Поиск: ${q}`;
        } else {
          return null;
        }
        return {
          username: 'joyreactor',
          slug,
          boardName
        };
      }

      if (/^(www\.)?pixiv\.net$/i.test(url.hostname)) {
        const parts = url.pathname.split('/').filter(Boolean);
        const artworkIndex = parts.findIndex((part) => part.toLowerCase() === 'artworks');
        const userIndex = parts.findIndex((part) => part.toLowerCase() === 'users');
        if (artworkIndex >= 0 && parts[artworkIndex + 1]) {
          const id = parts[artworkIndex + 1];
          return {
            username: 'pixiv',
            slug: `artwork-${id}`,
            boardName: `Pixiv artwork ${id}`
          };
        }
        if (userIndex >= 0 && parts[userIndex + 1]) {
          const id = parts[userIndex + 1];
          const bookmarks = parts.some((part) => part.toLowerCase() === 'bookmarks');
          return {
            username: id,
            slug: bookmarks ? 'bookmarks' : 'works',
            boardName: bookmarks ? `Pixiv ${id} bookmarks` : `Pixiv ${id}`
          };
        }
        return null;
      }

      if (!/pinterest\.[^/]+$/i.test(url.hostname)) return null;
      const parts = url.pathname.split('/').filter(Boolean);
      const tabBoardId = url.searchParams.get('tabId');
      if (tabBoardId && /^\d+$/.test(tabBoardId) && parts.length === 0) {
        return {
          username: 'pinterest',
          slug: `board-${tabBoardId}`,
          boardName: `Pinterest board ${tabBoardId}`
        };
      }
      if (parts.length < 2) return null;
      if (parts[0].toLowerCase() === 'pin') return null;
      if (parts[1].startsWith('_') || ['followers', 'following'].includes(parts[1].toLowerCase())) return null;
      return {
        username: decodeURIComponent(parts[0]),
        slug: decodeURIComponent(parts[1]),
        boardName: decodeURIComponent(parts[1]).replace(/-/g, ' ').trim()
      };
    } catch {
      return null;
    }
  }

  function sanitizeFolderPart(value) {
    return String(value || 'board').replace(/[^a-zA-Z0-9а-яА-ЯёЁ_\- ]/g, '_').replace(/\s+/g, '_').replace(/^_+|_+$/g, '') || 'board';
  }

  function getSafeFolderName() {
    const value =
      (folderNameInput && folderNameInput.value.trim()) ||
      (folderNameInput && folderNameInput.placeholder) ||
      'pinterest_board';

    return value
      .replace(/[^a-zA-Z0-9а-яА-ЯёЁ_\- ]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/^_+|_+$/g, '') ||
      'pinterest_board';
  }

  function getActiveTab() {
    return new Promise((resolve, reject) => {
      chrome.tabs.query(
        { active: true, currentWindow: true },
        (tabs) => {
          if (tabs && tabs.length) {
            resolve(tabs[0]);
          } else {
            reject(new Error('Нет активной вкладки.'));
          }
        }
      );
    });
  }

  async function loadSettings() {
    const defaults = { videoFormat:'original',videoQuality:85,maxVideoWidth:0,maxVideoHeight:0,maxVideoFileSizeMB:0,disableVideoLimits:false,imageFormat: 'original', imageQuality: 92, maxImageWidth: 0, maxImageHeight: 0, maxImageFileSizeMB: 0, disableImageLimits: false, saveMode: 'folder', previewColumns: '3', filenamePattern: 'number', customFilenamePattern: '{n}', filenameSeparator: '_', language: 'auto', booruLimit: '500', joyreactorLimit: 'unlimited' };
    return new Promise((resolve) => {
      chrome.storage.local.get(defaults, async (result) => {
        currentLanguage = result.language === 'auto' ? detectBrowserLanguage() : (LOCALES[result.language] ? result.language : 'en');
        
        const booruLimitInput = document.getElementById('booruLimit');
        const booruLimitRange = document.getElementById('booruLimitRange');
        const booruLimitUnlimitedToggle = document.getElementById('booruLimitUnlimitedToggle');
        const maxScanMediaLimit = 100000;
        const sliderToScanLimit = position => Math.max(1, Math.round(Math.exp(Math.log(maxScanMediaLimit) * Number(position) / 1000)));
        const scanLimitToSlider = value => Math.round(Math.log(Math.max(1, Number(value)))/Math.log(maxScanMediaLimit)*1000);
        const initialScanLimit = Number(result.booruLimit);
        const scanLimitIsUnlimited = String(result.booruLimit) === 'unlimited';
        const normalizedScanLimit = Number.isFinite(initialScanLimit) && initialScanLimit > 0
          ? Math.min(maxScanMediaLimit, Math.floor(initialScanLimit))
          : Number(defaults.booruLimit);
        if (booruLimitInput && booruLimitRange && booruLimitUnlimitedToggle) {
          booruLimitInput.value = String(normalizedScanLimit);
          booruLimitRange.value = String(scanLimitToSlider(normalizedScanLimit));
          booruLimitUnlimitedToggle.checked = scanLimitIsUnlimited;
          const updateScanLimitDisabledState = () => {
            booruLimitInput.disabled = booruLimitUnlimitedToggle.checked;
            booruLimitRange.disabled = booruLimitUnlimitedToggle.checked;
          };
          const saveScanLimit = async () => {
            const value = Math.max(1, Math.min(maxScanMediaLimit, Math.floor(Number(booruLimitInput.value) || normalizedScanLimit)));
            booruLimitInput.value = String(value);
            booruLimitRange.value = String(scanLimitToSlider(value));
            await saveSetting('booruLimit', booruLimitUnlimitedToggle.checked ? 'unlimited' : String(value));
          };
          booruLimitRange.addEventListener('input', () => {
            booruLimitInput.value = String(sliderToScanLimit(booruLimitRange.value));
          });
          booruLimitRange.addEventListener('change', saveScanLimit);
          booruLimitInput.addEventListener('input', () => {
            const value = Number(booruLimitInput.value);
            if (Number.isFinite(value) && value > 0) booruLimitRange.value = String(scanLimitToSlider(Math.min(maxScanMediaLimit, value)));
          });
          booruLimitInput.addEventListener('change', saveScanLimit);
          booruLimitUnlimitedToggle.addEventListener('change', async () => {
            updateScanLimitDisabledState();
            await saveSetting('booruLimit', booruLimitUnlimitedToggle.checked ? 'unlimited' : String(normalizedScanLimit));
          });
          updateScanLimitDisabledState();
        }

        // JoyReactor has a separate limit so changing the Pinterest+Booru cap cannot silently truncate Reactor feeds.
        const joyreactorLimitInput = document.getElementById('joyreactorLimit');
        const joyreactorLimitRange = document.getElementById('joyreactorLimitRange');
        const joyreactorLimitUnlimitedToggle = document.getElementById('joyreactorLimitUnlimitedToggle');
        const initialJoyreactorLimit = Number(result.joyreactorLimit);
        const joyreactorUnlimited = String(result.joyreactorLimit ?? 'unlimited') === 'unlimited';
        const normalizedJoyreactorLimit = Number.isFinite(initialJoyreactorLimit) && initialJoyreactorLimit > 0
          ? Math.min(maxScanMediaLimit, Math.floor(initialJoyreactorLimit))
          : 500;
        if (joyreactorLimitInput && joyreactorLimitRange && joyreactorLimitUnlimitedToggle) {
          joyreactorLimitInput.value = String(normalizedJoyreactorLimit);
          joyreactorLimitRange.value = String(scanLimitToSlider(normalizedJoyreactorLimit));
          joyreactorLimitUnlimitedToggle.checked = joyreactorUnlimited;
          const updateJoyreactorLimitDisabledState = () => {
            joyreactorLimitInput.disabled = joyreactorLimitUnlimitedToggle.checked;
            joyreactorLimitRange.disabled = joyreactorLimitUnlimitedToggle.checked;
          };
          const saveJoyreactorLimit = async () => {
            const value = Math.max(1, Math.min(maxScanMediaLimit, Math.floor(Number(joyreactorLimitInput.value) || normalizedJoyreactorLimit)));
            joyreactorLimitInput.value = String(value);
            joyreactorLimitRange.value = String(scanLimitToSlider(value));
            await saveSetting('joyreactorLimit', joyreactorLimitUnlimitedToggle.checked ? 'unlimited' : String(value));
          };
          joyreactorLimitRange.addEventListener('input', () => {
            joyreactorLimitInput.value = String(sliderToScanLimit(joyreactorLimitRange.value));
          });
          joyreactorLimitRange.addEventListener('change', saveJoyreactorLimit);
          joyreactorLimitInput.addEventListener('input', () => {
            const value = Number(joyreactorLimitInput.value);
            if (Number.isFinite(value) && value > 0) joyreactorLimitRange.value = String(scanLimitToSlider(Math.min(maxScanMediaLimit, value)));
          });
          joyreactorLimitInput.addEventListener('change', saveJoyreactorLimit);
          joyreactorLimitUnlimitedToggle.addEventListener('change', async () => {
            updateJoyreactorLimitDisabledState();
            await saveSetting('joyreactorLimit', joyreactorLimitUnlimitedToggle.checked ? 'unlimited' : String(normalizedJoyreactorLimit));
          });
          updateJoyreactorLimitDisabledState();
        }

        const rule34ApiKeyInput = document.getElementById('rule34ApiKey');
        const rule34UserIdInput = document.getElementById('rule34UserId');
        if (rule34ApiKeyInput) {
          rule34ApiKeyInput.value = String(result.rule34ApiKey || '');
          rule34ApiKeyInput.addEventListener('change', async () => {
            await saveSetting('rule34ApiKey', rule34ApiKeyInput.value.trim());
          });
        }
        if (rule34UserIdInput) {
          rule34UserIdInput.value = String(result.rule34UserId || '');
          rule34UserIdInput.addEventListener('change', async () => {
            await saveSetting('rule34UserId', rule34UserIdInput.value.trim());
          });
        }

        if (languageSelect) languageSelect.value = result.language === 'auto' ? 'auto' : (LOCALES[result.language] ? result.language : 'auto');
        applyLocalization();
        if (imageFormatSelect) imageFormatSelect.value = ['original', 'jpg', 'png', 'webp'].includes(result.imageFormat) ? result.imageFormat : defaults.imageFormat;
        const imageSettings = UDMediaProcessing.normalizeImageSettings({ format: result.imageFormat, quality: result.imageQuality, maxWidth: result.maxImageWidth, maxHeight: result.maxImageHeight, maxFileSizeMB: result.maxImageFileSizeMB, disableLimits: result.disableImageLimits === true });
        if (imageQualityInput) imageQualityInput.value = String(imageSettings.quality);
        if (maxImageWidthInput) maxImageWidthInput.value = String(imageSettings.maxWidth);
        if (maxImageHeightInput) maxImageHeightInput.value = String(imageSettings.maxHeight);
        if (maxImageFileSizeInput) maxImageFileSizeInput.value = String(imageSettings.maxFileSizeMB);
        if (disableImageLimitsInput) disableImageLimitsInput.checked = imageSettings.disableLimits;
        updateImageProcessingControls();
        const vs=UDVideoProcessing.normalizeVideoSettings({format:result.videoFormat,quality:result.videoQuality,maxWidth:result.maxVideoWidth,maxHeight:result.maxVideoHeight,maxFileSizeMB:result.maxVideoFileSizeMB,disableLimits:result.disableVideoLimits===true});if(videoFormatSelect)videoFormatSelect.value=vs.format;if(videoQualityInput)videoQualityInput.value=vs.quality;if(maxVideoWidthInput)maxVideoWidthInput.value=vs.maxWidth;if(maxVideoHeightInput)maxVideoHeightInput.value=vs.maxHeight;if(maxVideoFileSizeInput)maxVideoFileSizeInput.value=vs.maxFileSizeMB;if(disableVideoLimitsInput)disableVideoLimitsInput.checked=vs.disableLimits;updateVideoProcessingControls();
        currentSaveMode = ['folder', 'zip'].includes(result.saveMode) ? result.saveMode : defaults.saveMode;
        updateSaveModeButtons();
        if (previewColumnsSelect) previewColumnsSelect.value = ['1', '2', '3', '4'].includes(String(result.previewColumns)) ? String(result.previewColumns) : defaults.previewColumns;
        updatePreviewColumnsLabel();
        if (filenamePatternSelect) filenamePatternSelect.value = ['number', 'title', 'number_title', 'id', 'custom'].includes(result.filenamePattern) ? result.filenamePattern : (result.filenamePattern === 'title_number' ? 'custom' : defaults.filenamePattern);
        if (customFilenamePatternInput) customFilenamePatternInput.value = typeof result.customFilenamePattern === 'string' && result.customFilenamePattern.trim() ? result.customFilenamePattern : defaults.customFilenamePattern;
        if (result.filenamePattern === 'title_number' && (!result.customFilenamePattern || !String(result.customFilenamePattern).trim())) {
             if (customFilenamePatternInput) customFilenamePatternInput.value = '{title}_{n}';
        }
        if (filenameSeparator) filenameSeparator.value = ['_', ' - ', ' ', ''].includes(result.filenameSeparator) ? result.filenameSeparator : defaults.filenameSeparator;
        updateFilenamePatternUI();
        resolve();
      });
    });
  }

  function saveSetting(key, value) {
    return new Promise((resolve) => chrome.storage.local.set({ [key]: value }, resolve));
  }

  async function setSaveMode(mode) {
    if (!['folder', 'zip'].includes(mode)) return;
    if (mode !== currentSaveMode) invalidateDownloadResume();
    currentSaveMode = mode;
    await saveSetting('saveMode', mode);
    updateSaveModeButtons();
  }

  function updateSaveModeButtons() {
    if (!saveFolderBtn || !saveZipBtn) return;
    saveFolderBtn.classList.toggle('active', currentSaveMode === 'folder');
    saveZipBtn.classList.toggle('active', currentSaveMode === 'zip');
  }

  function applyPreviewColumns() {
    const columns = Math.min(4, Math.max(1, Number(previewColumnsSelect?.value || 3)));
    if (gallery) gallery.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    updatePreviewColumnsLabel();
  }

  function updatePreviewColumnsLabel() {
    if (previewColumnsValue) previewColumnsValue.textContent = String(previewColumnsSelect?.value || 3);
  }

  function clearHistory(payload) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: 'clearHistory', ...payload }, (response) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!response || response.success === false) return reject(new Error(response?.error || 'Не удалось очистить историю.'));
        resolve(response);
      });
    });
  }

  function showClearHistoryStatus(text, error = false) {
    if (clearHistoryStatus) {
        clearHistoryStatus.textContent = text;
        clearHistoryStatus.className = error ? 'settings-status error' : 'settings-status';
    }
  }

  function getDownloadHistory() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'getHistory' }, (response) => {
        if (chrome.runtime.lastError || !response || response.success === false) {
          console.warn('[PBD] History read failed:', chrome.runtime.lastError?.message || response?.error);
          resolve([]);
          return;
        }
        resolve(Array.isArray(response.records) ? response.records : []);
      });
    });
  }

  function markHistoryAttempt(media) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: 'markHistoryAttempt', media }, (response) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!response || response.success === false) return reject(new Error(response?.error || 'Не удалось записать попытку.'));
        resolve();
      });
    });
  }

  function markHistoryResult(media, success, extra = {}) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({
        action: 'markHistoryResult', media, success, ...extra
      }, (response) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!response || response.success === false) return reject(new Error(response?.error || 'Не удалось обновить историю.'));
        resolve();
      });
    });
  }

  function markHistoryCancelled(media) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage({ action: 'markHistoryCancelled', media }, (response) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!response || response.success === false) return reject(new Error(response?.error || 'Не удалось пометить загрузку отменённой.'));
        resolve();
      });
    });
  }

  function historyKey(media) {
    const type = media?.type || 'image';
    const variant = media?.variant || 'original';
    try {
      const u = new URL(media.url);
      u.hash = '';
      u.search = '';
      return `${type}|${variant}|${u.href}`;
    } catch {
      return `${type}|${variant}|${media.url}`;
    }
  }

  function getVideoProcessingSettings(){return UDVideoProcessing.normalizeVideoSettings({format:videoFormatSelect?.value,quality:videoQualityInput?.value,maxWidth:maxVideoWidthInput?.value,maxHeight:maxVideoHeightInput?.value,maxFileSizeMB:maxVideoFileSizeInput?.value,disableLimits:disableVideoLimitsInput?.checked===true});}
  function updateVideoProcessingControls(){
    const mp4=videoFormatSelect?.querySelector('option[value="mp4"]');
    const webm=videoFormatSelect?.querySelector('option[value="webm"]');
    if(mp4){mp4.disabled=!UDVideoProcessing.supportedMime('mp4');mp4.title=mp4.disabled?'MP4 encoding is unavailable in this browser':'';}
    if(webm){webm.disabled=!UDVideoProcessing.supportedMime('webm');webm.title=webm.disabled?'WebM encoding is unavailable in this browser':'';}
    if(videoFormatSelect?.selectedOptions?.[0]?.disabled)videoFormatSelect.value='original';
    const s=getVideoProcessingSettings();
    if(videoQualityLabel)videoQualityLabel.textContent=t(s.format==='gif'?'gifQualityLabel':'videoQualityLabel',{value:s.quality});
    for(const e of [videoQualityInput,maxVideoWidthInput,maxVideoHeightInput,maxVideoFileSizeInput])if(e)e.disabled=s.disableLimits;
  }
  function getImageFormat() {
    return imageFormatSelect?.value || 'original';
  }

  function getImageProcessingSettings() {
    return UDMediaProcessing.normalizeImageSettings({
      format: getImageFormat(),
      quality: imageQualityInput?.value,
      maxWidth: maxImageWidthInput?.value,
      maxHeight: maxImageHeightInput?.value,
      maxFileSizeMB: maxImageFileSizeInput?.value,
      disableLimits: disableImageLimitsInput?.checked === true
    });
  }

  function updateImageProcessingControls() {
    const settings = getImageProcessingSettings();
    if (imageQualityLabel) imageQualityLabel.textContent = t('imageQualityLabel', { value: settings.quality });
    const limitsDisabled = settings.disableLimits;
    const qualityDisabled = limitsDisabled || settings.format === 'png';
    if (imageQualityInput) imageQualityInput.disabled = qualityDisabled;
    if (maxImageWidthInput) maxImageWidthInput.disabled = limitsDisabled;
    if (maxImageHeightInput) maxImageHeightInput.disabled = limitsDisabled;
    if (maxImageFileSizeInput) maxImageFileSizeInput.disabled = limitsDisabled;
  }

  function getDownloadMedia(pin, imageSettings = null, videoSettings = null) {
    if (pin?.mediaKind === 'ugoira') {
      return { ...pin, variant: 'webm' };
    }
    if (getExtension(pin?.url, pin?.type) === 'gif') {
      const v=UDVideoProcessing.normalizeVideoSettings(videoSettings||getVideoProcessingSettings());
      const hasGifProcessing=(v.format!=='original'&&v.format!=='gif')||(!v.disableLimits&&(v.maxWidth>0||v.maxHeight>0||v.maxFileSizeMB>0||v.quality!==85));
      const gifOutputFormat=v.format==='gif'&&!hasGifProcessing?'original':v.format;
      const variant=[gifOutputFormat,hasGifProcessing&&v.quality!==85?'q'+v.quality:'',v.maxWidth?'w'+v.maxWidth:'',v.maxHeight?'h'+v.maxHeight:'',v.maxFileSizeMB?'s'+v.maxFileSizeMB+'mb':''].filter(Boolean).join('_')||'original';
      return {...pin,variant};
    }
    if (pin.type === 'video') {
      const v=UDVideoProcessing.normalizeVideoSettings(videoSettings||getVideoProcessingSettings());
      const hasVideoProcessing=v.format!=='original'||(!v.disableLimits&&(v.maxWidth>0||v.maxHeight>0||v.maxFileSizeMB>0||v.quality!==85));
      const variant=[v.format,hasVideoProcessing&&v.quality!==85?'q'+v.quality:'',v.maxWidth?'w'+v.maxWidth:'',v.maxHeight?'h'+v.maxHeight:'',v.maxFileSizeMB?'s'+v.maxFileSizeMB+'mb':''].filter(Boolean).join('_')||'original';
      return {...pin,variant};
    }

    const settings = UDMediaProcessing.normalizeImageSettings(imageSettings || getImageProcessingSettings());
    let variant = settings.format;
    const customQuality = !settings.disableLimits && settings.format !== 'png' && settings.quality !== 92;
    if (customQuality || settings.maxWidth > 0 || settings.maxHeight > 0 || settings.maxFileSizeMB > 0) {
      variant = [settings.format, customQuality ? `q${settings.quality}` : '', settings.maxWidth ? `w${settings.maxWidth}` : '', settings.maxHeight ? `h${settings.maxHeight}` : '', settings.maxFileSizeMB > 0 && settings.format !== 'png' ? `s${settings.maxFileSizeMB}mb` : ''].filter(Boolean).join('_');
    }
    return { ...pin, variant };
  }

  function downloadHistoryKey(pin, imageSettings = null) {
    return historyKey(getDownloadMedia(pin, imageSettings));
  }

  function findSuccessfulHistoryForCurrentFormat(pin, historyMap) {
    const record = historyMap.get(downloadHistoryKey(pin));
    return record?.status === 'success' ? record : null;
  }

  function getFilenameBuilderParts(pattern) {
    const matches = String(pattern || '').match(/\{n\}|\{title\}|\{id\}|\{pin_id\}|\{ext\}/g);
    return matches || [];
  }

  function renderFilenameExample(pattern) {
    const sample = {
      '{n}': '00001',
      '{title}': (NAME_PRESET_LABELS[currentLanguage] || NAME_PRESET_LABELS.en).sampleTitle,
      '{id}': '123456789',
      '{pin_id}': '123456789',
      '{ext}': '.jpg'
    };
    return String(pattern || '{n}')
      .replace(/\{n\}|\{title\}|\{id\}|\{pin_id\}|\{ext\}/g, token => sample[token] ?? token);
  }

  function updateFilenameBuilderPreview() {
    if (!filenameBuilderPreview) return;
    const pattern = (customFilenamePatternInput?.value || '{n}').trim() || '{n}';
    filenameBuilderPreview.textContent = pattern;
    if (filenameBuilderExample) filenameBuilderExample.textContent = renderFilenameExample(pattern);
  }

  function appendFilenameToken(token) {
    let current = (customFilenamePatternInput?.value || '').trim();
    const sep = filenameSeparator?.value ?? ' - ';
    const normalizedToken = token === '{pin_id}' ? '{id}' : token;

    if (normalizedToken === '{ext}') {
      current = current.replace(/(?:[._ -]+)?\{ext\}$/g, '');
      if (customFilenamePatternInput) customFilenamePatternInput.value = `${current}{ext}`;
    } else {
      const hasMeaningfulToken = /\{n\}|\{title\}|\{id\}|\{pin_id\}/.test(current);
      if (customFilenamePatternInput) customFilenamePatternInput.value = hasMeaningfulToken ? `${current}${sep}${normalizedToken}` : normalizedToken;
    }
    saveSetting('customFilenamePattern', customFilenamePatternInput?.value);
    updateFilenameBuilderPreview();
  }

  function resetFilenameTemplate() {
    if (customFilenamePatternInput) customFilenamePatternInput.value = '{n}';
    if (filenameSeparator) filenameSeparator.value = '_';
    saveSetting('customFilenamePattern', '{n}');
    saveSetting('filenameSeparator', '_');
    updateFilenameBuilderPreview();
  }

  function updateFilenamePatternUI() {
    if (!filenamePatternSelect || !customFilenamePatternInput) return;
    const custom = filenamePatternSelect.value === 'custom';
    customFilenamePatternInput.hidden = !custom;
    if (filenameBuilder) filenameBuilder.hidden = !custom;
    updateFilenameBuilderPreview();
  }

  function getFilenamePattern() {
    const mode = filenamePatternSelect?.value || 'number';
    if (mode === 'number') return '{n}';
    if (mode === 'number_title') return '{n}_{title}';
    if (mode === 'title_number') return '{title}_{n}';
    if (mode === 'title') return '{title}';
    if (mode === 'id') return '{id}';
    return (customFilenamePatternInput?.value || '{n}').trim() || '{n}';
  }

  function sanitizeFilenamePart(value, fallback = 'pin') {
    const cleaned = String(value || '')
      .replace(/[\/:*?"<>|]/g, '_')
      .replace(/[ - ]/g, '_')
      .replace(/\s+/g, '_')
      .replace(/^\.+|\.+$/g, '')
      .replace(/^_+|_+$/g, '');
    return cleaned || fallback;
  }

  function getPinTitle(pin) {
    return sanitizeFilenamePart(pin?.title || '', 'pin');
  }

  function buildFilenameStem(pin, number) {
    const pattern = getFilenamePattern();
    const title = getPinTitle(pin);
    const pinId = sanitizeFilenamePart(pin?.pinId || pin?.id || '', 'pin');
    const replacements = {
      '{n}': String(number).padStart(5, '0'),
      '{title}': title,
      '{id}': pinId,
      '{pin_id}': pinId,
      '{ext}': ''
    };
    let stem = pattern.replace(/\{n\}|\{title\}|\{id\}|\{pin_id\}|\{ext\}/g, (token) => replacements[token] ?? token);
    stem = stem.replace(/([._\-\s]*)$/, '').trim();
    stem = stem.replace(/[\/:*?"<>|]/g, '_').replace(/[ - ]/g, '_').replace(/\s+/g, '_').replace(/^\.+|\.+$/g, '');
    return stem || String(number).padStart(5, '0');
  }

  function getMediaFolderPath(rootName, pin) {
    const parts = [rootName];
    if (currentPageMode === 'profile') parts.push(sanitizeFolderPart(pin?.boardName || 'board'));
    if (pin?.sectionName) parts.push(sanitizeFolderPart(pin.sectionName));
    return parts.join('/');
  }

  function makeUniqueFilename(folderPath, stem, ext, usedNames) {
    const normalizedExt = ext ? `.${ext}` : '';
    let filename = `${folderPath}/${stem}${normalizedExt}`;
    let counter = 2;
    while (usedNames.has(filename)) {
      filename = `${folderPath}/${stem} (${counter})${normalizedExt}`;
      counter++;
    }
    usedNames.add(filename);
    return filename;
  }

  function getExtensionForDownload(pin, imageSettings = null, videoSettings = null) {
    if (pin?.mediaKind === 'ugoira') return 'webm';
    if (getExtension(pin?.url, pin?.type) === 'gif') {
      const v=UDVideoProcessing.normalizeVideoSettings(videoSettings||getVideoProcessingSettings());
      return v.format==='original'?'gif':v.format;
    }
    if (pin.type === 'video') {const v=UDVideoProcessing.normalizeVideoSettings(videoSettings||getVideoProcessingSettings());return v.format==='original'?getExtension(pin.url,'video'):v.format;}
    const format = UDMediaProcessing.normalizeImageSettings(imageSettings || getImageProcessingSettings()).format;
    if (format === 'jpg' || format === 'png' || format === 'webp') return format;
    return getExtension(pin.url, pin.type);
  }

  async function getStartingNumber(folderName) {
    let maxNumber = 0;
    const prefix = folderName ? `${folderName}/` : '';
    for (const record of downloadHistory) {
      if (record.status !== 'success' || typeof record.filename !== 'string') continue;
      if (prefix && !record.filename.startsWith(prefix)) continue;
      const relative = prefix ? record.filename.slice(prefix.length) : record.filename;
      if (relative.includes('/')) continue;
      const match = relative.match(/^(\d+)(?:[_-]|\s|$)/);
      if (!match) continue;
      maxNumber = Math.max(maxNumber, Number(match[1]));
    }
    return maxNumber + 1;
  }

  async function prepareMediaBlob(pin, job) {
    if (pin?.mediaKind === 'ugoira') {
      return renderUgoiraToWebM(pin, job);
    }
    const videoSettings=job?.mediaSettings?.video||getVideoProcessingSettings();
    if(getExtension(pin?.url,pin?.type)==='gif'){const source=await fetchMediaBlobWithRetry(pin.url,'image',3,job);return UDVideoProcessing.convertGifBlob(source,videoSettings,{shouldCancel:()=>Boolean(job?.cancelled)});}
    if(pin.type==='video'){const source=await fetchMediaBlobWithRetry(pin.url,'video',3,job);return UDVideoProcessing.convertVideoBlob(source,videoSettings,{shouldCancel:()=>Boolean(job?.cancelled)});}
    const imageSettings = job?.mediaSettings?.image || getImageProcessingSettings();
    if (imageSettings.format === 'original' && imageSettings.disableLimits) {
      return fetchMediaBlobWithRetry(pin.url, pin.type, 3, job);
    }
    const source = await fetchMediaBlobWithRetry(pin.url, 'image', 3, job);
    return UDMediaProcessing.convertImageBlob(source, imageSettings, { shouldCancel: () => Boolean(job?.cancelled) });
  }


  // ===================== Pixiv Ugoira -> WebM =====================
  // Pixiv supplies Ugoira as a ZIP of JPEG frames plus per-frame delays.
  // The ZIP is unpacked locally with the browser's native DEFLATE support;
  // no executable library is loaded from a CDN at runtime.
  async function renderUgoiraToWebM(pin, job) {
    if (!pin?.ugoiraZipUrl || !Array.isArray(pin.ugoiraFrames) || !pin.ugoiraFrames.length) {
      throw new Error('У Ugoira отсутствуют ZIP или список кадров.');
    }
    if (!window.MediaRecorder) {
      throw new Error('Этот браузер не поддерживает MediaRecorder.');
    }
    if (!window.DecompressionStream) {
      throw new Error('Этот браузер не поддерживает DecompressionStream.');
    }

    const zipBlob = await fetchMediaBlobWithRetry(pin.ugoiraZipUrl, 'video', 3, job);
    if (job?.cancelled) throw cancelledError();

    const entries = await parseUgoiraZip(zipBlob, job);
    const frames = [];
    for (const meta of pin.ugoiraFrames) {
      const entry = entries.get(meta.file);
      if (!entry) throw new Error(`В Ugoira ZIP не найден кадр ${meta.file}.`);
      frames.push({
        blob: entry,
        delay: Math.max(1, Number(meta.delay || 0))
      });
    }

    if (!frames.length) throw new Error('Ugoira ZIP не содержит кадров.');

    const firstBitmap = await createImageBitmap(frames[0].blob);
    const width = firstBitmap.width;
    const height = firstBitmap.height;
    firstBitmap.close();

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Не удалось создать canvas для Ugoira.');

    const mime = pickWebmMimeType();
    if (!mime) throw new Error('Браузер не поддерживает запись WebM.');

    const stream = canvas.captureStream(60);
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: Math.min(16_000_000, Math.max(6_000_000, width * height * 4))
    });

    const chunks = [];
    const resultPromise = new Promise((resolve, reject) => {
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => reject(recorder.error || new Error('MediaRecorder завершился с ошибкой.'));
      recorder.onstop = () => {
        const type = recorder.mimeType || mime;
        if (!chunks.length) reject(new Error('MediaRecorder не записал ни одного кадра.'));
        else resolve(new Blob(chunks, { type }));
      };
    });

    let stopped = false;
    const stopRecorder = () => {
      if (stopped) return;
      stopped = true;
      try { recorder.stop(); } catch {}
    };

    try {
      recorder.start(250);

      for (let i = 0; i < frames.length; i++) {
        if (job?.cancelled) {
          stopRecorder();
          throw cancelledError();
        }

        const bitmap = await createImageBitmap(frames[i].blob);
        try {
          ctx.drawImage(bitmap, 0, 0, width, height);
        } finally {
          bitmap.close();
        }

        await waitUgoiraDelay(frames[i].delay, job);
      }

      stopRecorder();
      const webm = await resultPromise;
      if (!webm.size) throw new Error('Получился пустой WebM.');
      return webm;
    } catch (error) {
      stopRecorder();
      try { await resultPromise; } catch {}
      if (error?.name === 'PBD_CANCELLED') throw error;
      throw error;
    } finally {
      try { stream.getTracks().forEach(track => track.stop()); } catch {}
      try { canvas.width = 1; canvas.height = 1; } catch {}
    }
  }

  function pickWebmMimeType() {
    const candidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    return candidates.find(type => MediaRecorder.isTypeSupported(type)) || '';
  }

  async function waitUgoiraDelay(ms, job) {
    let left = Math.max(1, Number(ms || 0));
    while (left > 0) {
      if (job?.cancelled) throw cancelledError();
      const step = Math.min(100, left);
      await sleep(step);
      left -= step;
    }
  }

  async function parseUgoiraZip(blob, job) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    const minOffset = Math.max(0, bytes.length - 65_557);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error('Ugoira ZIP: не найден конец архива.');

    const entryCount = view.getUint16(eocd + 10, true);
    const centralSize = view.getUint32(eocd + 12, true);
    const centralOffset = view.getUint32(eocd + 16, true);
    if (centralOffset + centralSize > bytes.length) {
      throw new Error('Ugoira ZIP: повреждён каталог.');
    }

    const decoder = new TextDecoder('utf-8');
    const entries = new Map();
    let pos = centralOffset;

    for (let i = 0; i < entryCount; i++) {
      if (job?.cancelled) throw cancelledError();
      if (view.getUint32(pos, true) !== 0x02014b50) {
        throw new Error('Ugoira ZIP: некорректная запись каталога.');
      }

      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const compressedSize = view.getUint32(pos + 20, true);
      const nameLength = view.getUint16(pos + 28, true);
      const extraLength = view.getUint16(pos + 30, true);
      const commentLength = view.getUint16(pos + 32, true);
      const localOffset = view.getUint32(pos + 42, true);

      if (flags & 0x1) throw new Error('Ugoira ZIP использует шифрование, это не поддерживается.');

      const nameBytes = bytes.slice(pos + 46, pos + 46 + nameLength);
      const name = decoder.decode(nameBytes);

      const local = localOffset;
      if (view.getUint32(local, true) !== 0x04034b50) {
        throw new Error(`Ugoira ZIP: повреждён кадр ${name}.`);
      }
      const localNameLength = view.getUint16(local + 26, true);
      const localExtraLength = view.getUint16(local + 28, true);
      const dataStart = local + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length) throw new Error(`Ugoira ZIP: кадр ${name} обрезан.`);

      const compressed = bytes.slice(dataStart, dataEnd);
      let frameBlob;

      if (method === 0) {
        frameBlob = new Blob([compressed], { type: 'image/jpeg' });
      } else if (method === 8) {
        frameBlob = await inflateRawBlob(compressed, job);
      } else {
        throw new Error(`Ugoira ZIP: неизвестный метод сжатия ${method}.`);
      }

      entries.set(name, frameBlob);
      pos += 46 + nameLength + extraLength + commentLength;
    }

    return entries;
  }

  async function inflateRawBlob(bytes, job) {
    if (job?.cancelled) throw cancelledError();
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const result = await new Response(stream).blob();
    if (job?.cancelled) throw cancelledError();
    return result;
  }

  async function downloadToFolder(pins, folderName, job) {
    const successful = [];
    const total = pins.length;
    let completed = 0;
    const startingNumbers = new Map();
    const folderIndices = new Map();
    const usedNames = new Set();

    pins.forEach((pin) => {
      const folderPath = getMediaFolderPath(folderName, pin);
      const next = folderIndices.get(folderPath) || 0;
      pin.__downloadIndex = next;
      folderIndices.set(folderPath, next + 1);
    });

    await runWithConcurrency(
      pins,
      4,
      async (pin, index) => {
        if (job.cancelled) throw cancelledError();

        const outputMedia = getDownloadMedia(pin, job?.mediaSettings?.image, job?.mediaSettings?.video);
        const ext = getExtensionForDownload(pin, job?.mediaSettings?.image, job?.mediaSettings?.video);
        const folderPath = getMediaFolderPath(folderName, pin);
        if (!startingNumbers.has(folderPath)) startingNumbers.set(folderPath, await getStartingNumber(folderPath));
        const number = startingNumbers.get(folderPath) + (pin.__downloadIndex ?? index);
        const stem = buildFilenameStem(pin, number);
        const filename = makeUniqueFilename(folderPath, stem, ext, usedNames);

        let managerTask = null;
        try {
          managerTask = await registerManagerTask({ url: outputMedia.url || pin.url, filename, title: outputMedia.title || pin.title || '', type: outputMedia.type || pin.type || 'other', sourceSite: outputMedia.sourceSite || pin.sourceSite || '' });
          await updateManagerTask(managerTask, { status: 'processing', progress: 0 });
          await markHistoryAttempt(outputMedia);
          
          const isPixiv = pin.url && pin.url.includes('pximg.net');
          const videoSettings=job?.mediaSettings?.video||getVideoProcessingSettings();
          const directOriginalVideo=pin.type==='video'&&getExtension(pin?.url,pin?.type)!=='gif'&&pin.mediaKind!=='ugoira'&&videoSettings.format==='original'&&videoSettings.quality===85&&(videoSettings.disableLimits||(!videoSettings.maxWidth&&!videoSettings.maxHeight&&!videoSettings.maxFileSizeMB));
          const isGif=getExtension(pin?.url,pin?.type)==='gif';
          const directOriginalGif=isGif&&(videoSettings.format==='original'||videoSettings.format==='gif')&&videoSettings.quality===85&&(videoSettings.disableLimits||(!videoSettings.maxWidth&&!videoSettings.maxHeight&&!videoSettings.maxFileSizeMB));
          const activeImageSettings=job?.mediaSettings?.image||getImageProcessingSettings();
          const directOriginalImage=pin.type!=='video'&&!isGif&&activeImageSettings.format==='original'&&activeImageSettings.quality===92&&(activeImageSettings.disableLimits||(!activeImageSettings.maxWidth&&!activeImageSettings.maxHeight&&!activeImageSettings.maxFileSizeMB));
          if (!isPixiv && (directOriginalVideo||directOriginalGif||directOriginalImage)) {
            await downloadFileWithRetry(pin.url, filename, 3, job, managerTask);
          } else {
            const blob = await prepareMediaBlob(pin, job);
            const objectUrl = URL.createObjectURL(blob);
            try {
              await requestBrowserDownloadAndWait(objectUrl, filename, 60000, job, { ...outputMedia, queueItem: managerTask });
            } finally {
              URL.revokeObjectURL(objectUrl);
            }
          }

          await markHistoryResult(outputMedia, true, { filename });
          successful.push(pin);
          addLog(`✅ ${filename}`);
        } catch (err) {
          await updateManagerTask(managerTask, { status: err?.name === 'PBD_CANCELLED' ? 'cancelled' : 'failed', error: String(err?.message || err) });
          if (err && err.name === 'PBD_CANCELLED') {
            try { await markHistoryCancelled(outputMedia); } catch (historyErr) { console.warn(historyErr); }
            throw err;
          }
          try { await markHistoryResult(outputMedia, false, { error: err.message }); } catch (historyErr) {}
          lastFailedPins.push(pin);
          addLog(`❌ ${filename} — ${err.message}`);
          if (isRateLimitError(err)) throw err;
        } finally {
          completed++;
          updateProgress(completed, total, t('downloadingFolder', {completed, total}));
        }
      },
      job
    );

    return successful;
  }

  
  async function downloadAsZip(pins, zipName, job) {
    if (!window.showSaveFilePicker) {
      // Fallback for browsers without File System Access API
      return await downloadAsZipLegacy(pins, zipName, job);
    }

    const zipFilename = `${zipName}.zip`;
    const managerTask = await registerManagerTask({ filename: zipFilename, title: zipFilename, type: 'other', sourceSite: 'archive' });
    await updateManagerTask(managerTask, { status: 'processing', progress: 0 });
    const successful = [];
    const successfulHistory = [];
    let completed = 0;
    const startingNumbers = new Map();
    const folderIndices = new Map();
    const usedNames = new Set();

    pins.forEach((pin) => {
      const folderPath = getMediaFolderPath('', pin).replace(/^\/+/, '').replace(/\/+/g, '/');
      const key = folderPath || '__root__';
      const next = folderIndices.get(key) || 0;
      pin.__zipDownloadIndex = next;
      folderIndices.set(key, next + 1);
    });

    updateProgress(0, pins.length, t('downloadingZip', {completed: 0, total: pins.length}));

    let fileHandle;
    try {
      fileHandle = await window.showSaveFilePicker({
        suggestedName: zipFilename,
        types: [{
          description: 'ZIP Archive',
          accept: { 'application/zip': ['.zip'] }
        }]
      });
    } catch (err) {
      await updateManagerTask(managerTask, { status: err.name === 'AbortError' ? 'cancelled' : 'failed', error: String(err?.message || err) });
      if (err.name === 'AbortError') throw cancelledError();
      throw new Error('Не удалось получить доступ к файловой системе для сохранения ZIP.');
    }

    // Do not create/truncate the destination file until the first media blob is ready.
    // Cancelling during fetch/CRC must not leave an empty ZIP behind.
    let writable = null;
    
    // AsyncZipWriter implementation for streaming to disk
    const zipWriter = {
      writer: null,
      async ensureWritable() {
        if (job.cancelled) throw cancelledError();
        if (!this.writer) {
          const candidate = await (stagingFile ? stagingFile.handle : fileHandle).createWritable();
          if (job.cancelled) {
            try { await candidate.abort(); } catch {}
            throw cancelledError();
          }
          writable = candidate;
          this.writer = candidate;
        }
        return this.writer;
      },
      offset: 0,
      centralParts: [],
      encoder: new TextEncoder(),
      async writeBytes(data) {
        await this.writer.write(data);
        this.offset += data.byteLength;
      },
      async addFile(name, blob) {
        if (job.cancelled) throw cancelledError();
        const nameBytes = this.encoder.encode(name);
        const dataLength = blob.size;
        const unicodePathExtra = buildUnicodePathExtra(nameBytes);
        const crc = await calculateCrc32Async(blob);
        if (job.cancelled) throw cancelledError();
        await this.ensureWritable();
        if (job.cancelled) throw cancelledError();
        
        const now = new Date();
        const dosTime = toDosTime(now);
        const dosDate = toDosDate(now);

        const localOffset = this.offset;
        const needsZip64 = localOffset >= 0xFFFFFFFF;
        const versionNeeded = needsZip64 ? 45 : 20;

        const localHeader = new ArrayBuffer(30);
        const localView = new DataView(localHeader);
        localView.setUint32(0, 0x04034b50, true);
        localView.setUint16(4, versionNeeded, true);
        localView.setUint16(6, 0x0800, true);
        localView.setUint16(8, 0, true);
        localView.setUint16(10, dosTime, true);
        localView.setUint16(12, dosDate, true);
        localView.setUint32(14, crc, true);
        localView.setUint32(18, dataLength, true);
        localView.setUint32(22, dataLength, true);
        localView.setUint16(26, nameBytes.length, true);
        localView.setUint16(28, unicodePathExtra.length, true);

        await this.writeBytes(new Uint8Array(localHeader));
        await this.writeBytes(nameBytes);
        await this.writeBytes(unicodePathExtra);

        const stream = blob.stream();
        const reader = stream.getReader();
        while (true) {
          if (job.cancelled) throw cancelledError();
          const { done, value } = await reader.read();
          if (done) break;
          await this.writeBytes(value);
        }

        let zip64Extra = new Uint8Array(0);
        if (needsZip64) {
          zip64Extra = new Uint8Array(12);
          const z64View = new DataView(zip64Extra.buffer);
          z64View.setUint16(0, 0x0001, true); 
          z64View.setUint16(2, 8, true);      
          z64View.setBigUint64(4, BigInt(localOffset), true);
        }

        const centralHeader = new ArrayBuffer(46);
        const centralView = new DataView(centralHeader);
        centralView.setUint32(0, 0x02014b50, true);
        centralView.setUint16(4, 45, true); 
        centralView.setUint16(6, versionNeeded, true); 
        centralView.setUint16(8, 0x0800, true);
        centralView.setUint16(10, 0, true);
        centralView.setUint16(12, dosTime, true);
        centralView.setUint16(14, dosDate, true);
        centralView.setUint32(16, crc, true);
        centralView.setUint32(20, dataLength, true);
        centralView.setUint32(24, dataLength, true);
        centralView.setUint16(28, nameBytes.length, true);
        centralView.setUint16(30, unicodePathExtra.length + zip64Extra.length, true);
        centralView.setUint16(32, 0, true);
        centralView.setUint16(34, 0, true);
        centralView.setUint16(36, 0, true);
        centralView.setUint32(38, 0, true);
        centralView.setUint32(42, needsZip64 ? 0xFFFFFFFF : localOffset, true);
        
        this.centralParts.push({ centralHeader: new Uint8Array(centralHeader), nameBytes, unicodePathExtra, zip64Extra });
      },
      async finalize() {
        if (job.cancelled) throw cancelledError();
        const centralOffset = this.offset;
        let centralSize = 0;
        for (const part of this.centralParts) {
          if (job.cancelled) throw cancelledError();
          await this.writeBytes(part.centralHeader);
          await this.writeBytes(part.nameBytes);
          await this.writeBytes(part.unicodePathExtra);
          if (part.zip64Extra && part.zip64Extra.length > 0) {
            await this.writeBytes(part.zip64Extra);
          }
          centralSize += part.centralHeader.length + part.nameBytes.length + part.unicodePathExtra.length + (part.zip64Extra ? part.zip64Extra.length : 0);
        }

        const zip64EocdOffset = this.offset;
        const totalEntries = this.centralParts.length;
        const needsZip64 = centralOffset >= 0xFFFFFFFF || centralSize >= 0xFFFFFFFF || totalEntries >= 0xFFFF;

        if (needsZip64) {
            const z64Eocd = new ArrayBuffer(56);
            const zEocdView = new DataView(z64Eocd);
            zEocdView.setUint32(0, 0x06064b50, true);
            zEocdView.setBigUint64(4, BigInt(44), true);
            zEocdView.setUint16(12, 45, true); 
            zEocdView.setUint16(14, 45, true); 
            zEocdView.setUint32(16, 0, true); 
            zEocdView.setUint32(20, 0, true); 
            zEocdView.setBigUint64(24, BigInt(totalEntries), true);
            zEocdView.setBigUint64(32, BigInt(totalEntries), true);
            zEocdView.setBigUint64(40, BigInt(centralSize), true);
            zEocdView.setBigUint64(48, BigInt(centralOffset), true);
            await this.writeBytes(new Uint8Array(z64Eocd));

            const z64Loc = new ArrayBuffer(20);
            const zLocView = new DataView(z64Loc);
            zLocView.setUint32(0, 0x07064b50, true);
            zLocView.setUint32(4, 0, true);
            zLocView.setBigUint64(8, BigInt(zip64EocdOffset), true);
            zLocView.setUint32(16, 1, true);
            await this.writeBytes(new Uint8Array(z64Loc));
        }

        const end = new ArrayBuffer(22);
        const endView = new DataView(end);
        endView.setUint32(0, 0x06054b50, true);
        endView.setUint16(4, 0, true);
        endView.setUint16(6, 0, true);
        endView.setUint16(8, totalEntries >= 0xFFFF ? 0xFFFF : totalEntries, true);
        endView.setUint16(10, totalEntries >= 0xFFFF ? 0xFFFF : totalEntries, true);
        endView.setUint32(12, centralSize >= 0xFFFFFFFF ? 0xFFFFFFFF : centralSize, true);
        endView.setUint32(16, centralOffset >= 0xFFFFFFFF ? 0xFFFFFFFF : centralOffset, true);
        endView.setUint16(20, 0, true);

        if (job.cancelled) throw cancelledError();
        await this.writeBytes(new Uint8Array(end));
        await this.writer.close();
      }
    };

    let writePromise = Promise.resolve();
    let stagingFile = null;

    try {
      stagingFile = await createZipStagingFile();
      await runWithConcurrency(
        pins,
        3, // Lower concurrency to prevent memory spikes while streaming
        async (pin, index) => {
          const outputMedia = getDownloadMedia(pin, job?.mediaSettings?.image);
          let blob = null;
          try {
            if (job.cancelled) throw cancelledError();
            await markHistoryAttempt(outputMedia);

            // Rate limiting for Booru
            if (pin.url && !pin.url.includes('pximg.net') && !pin.url.includes('pinimg.com')) {
              await sleep(250); 
            }

            blob = await prepareMediaBlob(pin, job);
            const relativeFolder = getMediaFolderPath('', pin).replace(/^\/+/, '').replace(/\/+/g, '/');
            const folderKey = relativeFolder || '__root__';
            if (!startingNumbers.has(folderKey)) {
              startingNumbers.set(folderKey, await getStartingNumber(relativeFolder));
            }
            const number = startingNumbers.get(folderKey) + (pin.__zipDownloadIndex ?? index);
            const stem = buildFilenameStem(pin, number);
            const name = makeUniqueFilename(relativeFolder || '.', stem, getExtensionForDownload(pin, job?.mediaSettings?.image), usedNames)
              .replace(/^\.\//, '');

            // Synchronize writes to the ZIP stream
            await new Promise((resolveWrite, rejectWrite) => {
              writePromise = writePromise
                .then(() => {
                   if (job.cancelled) throw cancelledError();
                   return zipWriter.addFile(name, blob);
                })
                .then(resolveWrite)
                .catch(rejectWrite);
            });

            successful.push(pin);
            successfulHistory.push({ media: outputMedia, filename: name });
            addLog(`📦 ${name}`);

          } catch (err) {
            if (err && err.name === 'PBD_CANCELLED') {
              try { await markHistoryCancelled(outputMedia); } catch (hErr) {}
              throw err;
            }
            try { await markHistoryResult(outputMedia, false, { error: err.message }); } catch (hErr) {}
            lastFailedPins.push(pin);
            const folder = getMediaFolderPath('', pin).replace(/^\/+/, '').replace(/\/+/g, '/');
            addLog(`❌ ${folder ? folder + '/' : ''}${pin.pinId || 'media'} — ${err.message}`);
            if (isRateLimitError(err)) throw err;
          } finally {
            blob = null; // Free memory immediately
            completed++;
            updateProgress(completed, pins.length, t('downloadedZip', {completed, total: pins.length}));
          }
        },
      job
      );
      
      if (job.cancelled) throw cancelledError();
      if (statusDiv) statusDiv.textContent = '📦 Завершение записи ZIP...';
      await writePromise; // wait for all pending writes
      if (job.cancelled) throw cancelledError();
      if (!successful.length) throw new Error('Не удалось загрузить ни одного медиа.');
      await zipWriter.finalize();
      if (job.cancelled) throw cancelledError();
      if (stagingFile) await commitStagedZip(stagingFile.handle, fileHandle);

    } catch (err) {
      const historyError = String(err?.message || err);
      for (const entry of successfulHistory) {
        try {
          if (job.cancelled || err?.name === 'PBD_CANCELLED') await markHistoryCancelled(entry.media);
          else await markHistoryResult(entry.media, false, { error: historyError });
        } catch (historyErr) { console.warn('[Universal] Could not roll back ZIP history:', historyErr); }
      }
      await updateManagerTask(managerTask, { status: job.cancelled ? 'cancelled' : 'failed', error: historyError });
      if (writable) try { await writable.abort(); } catch {} // Roll back the uncommitted staging archive
      if (stagingFile) await removeZipStagingFile(stagingFile);
      throw err;
    }

    if (stagingFile) await removeZipStagingFile(stagingFile);

    // A media item is downloaded only after the complete ZIP has been committed.
    for (const entry of successfulHistory) {
      try { await markHistoryResult(entry.media, true, { filename: entry.filename }); }
      catch (historyErr) { console.warn('[Universal] Could not finalize ZIP history:', historyErr); }
    }
    await updateManagerTask(managerTask, { status: 'completed', progress: 100, error: null });
    return successful;
  }

  async function createZipStagingFile() {
    if (!navigator.storage?.getDirectory) throw new Error('Безопасное создание ZIP недоступно: браузер не поддерживает временное хранилище OPFS.');
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle('universal-downloader-staging', { create: true });
    const name = `archive-${crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`}.zip`;
    const handle = await directory.getFileHandle(name, { create: true });
    return { directory, name, handle };
  }

  async function removeZipStagingFile(stagingFile) {
    try { await stagingFile.directory.removeEntry(stagingFile.name); }
    catch (error) { console.warn('[Universal] Could not remove temporary ZIP:', error); }
  }

  async function commitStagedZip(stagingHandle, destinationHandle) {
    const sourceFile = await stagingHandle.getFile();
    const reader = sourceFile.stream().getReader();
    const destination = await destinationHandle.createWritable();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        await destination.write(value);
      }
      await destination.close();
    } catch (error) {
      try { await reader.cancel(); } catch {}
      try { await destination.abort(); } catch {}
      throw error;
    }
  }

  async function calculateCrc32Async(blob) {
    const stream = blob.stream();
    const reader = stream.getReader();
    let crc = 0xffffffff;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      for (let i = 0; i < value.length; i++) {
        crc ^= value[i];
        for (let j = 0; j < 8; j++) {
          crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
        }
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  async function registerManagerTask(metadata) {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'addDownloadQueueItems',
        items: [{ url: metadata.url || null, filename: metadata.filename || 'download',
          title: metadata.title || '', type: metadata.type || 'other', sourceSite: metadata.sourceSite || '' }]
      });
      return response?.success ? (response.items?.[0] || null) : null;
    } catch (error) {
      console.warn('[Universal] Could not register task in Download Manager:', error);
      return null;
    }
  }

  async function updateManagerTask(item, patch) {
    if (!item?.id) return;
    try { await chrome.runtime.sendMessage({ action: 'updateDownloadQueueItem', id: item.id, patch }); }
    catch (error) { console.warn('[Universal] Could not update Download Manager task:', error); }
  }

  async function downloadAsZipLegacy(pins, zipName, job) {

    const zipFilename = `${zipName}.zip`;
    const managerTask = await registerManagerTask({ filename: zipFilename, title: zipFilename, type: 'other', sourceSite: 'archive' });
    await updateManagerTask(managerTask, { status: 'processing', progress: 0 });
    const files = new Array(pins.length);
    const successful = [];
    let completed = 0;
    const startingNumbers = new Map();
    const folderIndices = new Map();
    const usedNames = new Set();

    pins.forEach((pin) => {
      const folderPath = getMediaFolderPath('', pin).replace(/^\/+/, '').replace(/\/+/g, '/');
      const key = folderPath || '__root__';
      const next = folderIndices.get(key) || 0;
      pin.__zipDownloadIndex = next;
      folderIndices.set(key, next + 1);
    });

    updateProgress(0, pins.length, t('downloadingZip', {completed: 0, total: pins.length}));

    try {
      await runWithConcurrency(
        pins,
        5,
      async (pin, index) => {
        const outputMedia = getDownloadMedia(pin, job?.mediaSettings?.image);
        try {
          if (job.cancelled) throw cancelledError();
          await markHistoryAttempt(outputMedia);

          const blob = await prepareMediaBlob(pin, job);
          const relativeFolder = getMediaFolderPath('', pin).replace(/^\/+/, '').replace(/\/+/g, '/');
          const folderKey = relativeFolder || '__root__';
          if (!startingNumbers.has(folderKey)) {
            startingNumbers.set(folderKey, await getStartingNumber(relativeFolder));
          }
          const number = startingNumbers.get(folderKey) + (pin.__zipDownloadIndex ?? index);
          const stem = buildFilenameStem(pin, number);
          const name = makeUniqueFilename(relativeFolder || '.', stem, getExtensionForDownload(pin, job?.mediaSettings?.image), usedNames)
            .replace(/^\.\//, '');

          files[index] = { name, blob, pin, outputMedia };
          successful.push(pin);
          addLog(`📦 ${name}`);
        } catch (err) {
          if (err && err.name === 'PBD_CANCELLED') {
            try { await markHistoryCancelled(outputMedia); } catch (hErr) {}
            throw err;
          }
          try { await markHistoryResult(outputMedia, false, { error: err.message }); } catch (hErr) {}
          lastFailedPins.push(pin);
          const folder = getMediaFolderPath('', pin).replace(/^\/+/, '').replace(/\/+/g, '/');
          addLog(`❌ ${folder ? folder + '/' : ''}${pin.pinId || 'media'} — ${err.message}`);
        } finally {
          completed++;
          updateProgress(completed, pins.length, t('downloadedZip', {completed, total: pins.length}));
        }
        },
        job
      );
    } catch (err) {
      await updateManagerTask(managerTask, { status: job.cancelled ? 'cancelled' : 'failed', error: String(err?.message || err) });
      throw err;
    }

    if (!successful.length) {
      await updateManagerTask(managerTask, { status: 'failed', error: 'Не удалось загрузить ни одного медиа.' });
      throw new Error('Не удалось загрузить ни одного медиа.');
    }

    if (job.cancelled) {
      await updateManagerTask(managerTask, { status: 'cancelled', error: 'Операция остановлена.' });
      throw cancelledError();
    }
    if (statusDiv) statusDiv.textContent = t('creatingZip', {count: successful.length});
    if (job.cancelled) throw cancelledError();

    try {
      const zipBlob = await buildStoreZip(files.filter(Boolean), job);
      const zipObjectUrl = URL.createObjectURL(zipBlob);
      try {
        await requestBrowserDownloadAndWait(zipObjectUrl, zipFilename, 120000, job, { filename: zipFilename, title: zipFilename, type: 'other', sourceSite: 'archive', queueItem: managerTask });
      } finally {
        URL.revokeObjectURL(zipObjectUrl);
      }
    } catch (err) {
      await updateManagerTask(managerTask, { status: job.cancelled ? 'cancelled' : 'failed', error: String(err?.message || err) });
      for (const pin of successful) {
        const file = files.find((item) => item?.pin === pin);
        const outputMedia = file?.outputMedia || getDownloadMedia(pin, job?.mediaSettings?.image);
        try { await markHistoryResult(outputMedia, false, { error: err.message || 'ZIP не был сохранён' }); } catch (hErr) {}
      }
      throw err;
    }

    for (const pin of successful) {
      try {
        const file = files.find((item) => item?.pin === pin);
        const outputMedia = file?.outputMedia || getDownloadMedia(pin, job?.mediaSettings?.image, job?.mediaSettings?.video);
        await markHistoryResult(outputMedia, true, { filename: file?.name || null });
      } catch (hErr) {}
    }

    return successful;
  }

  async function fetchMediaBlobWithRetry(url, type, attempts, job) {
    let lastError = null;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        if (job && job.cancelled) throw cancelledError();
        return await fetchMediaBlob(url, type, job);
      } catch (err) {
        lastError = err;
        if (attempt === attempts) break;
        
        // Экспоненциальная задержка + Jitter (Случайный разброс от 0.8x до 1.3x)
        const jitter = Math.random() * 0.5 + 0.8;
        const delay = Math.floor(700 * Math.pow(2, attempt - 1) * jitter);
        
        addLog(`${t('retryLog', {attempt, max: attempts - 1})}: ${t('retryWaiting', {delay})}`);
        await sleep(delay);
      }
    }
    throw lastError || new Error('Не удалось получить медиа.');
  }


  async function fetchMediaBlob(url, type, job) {
    if (job && job.cancelled) throw cancelledError();
    const controller = new AbortController();
    if (job) job.controllers.add(controller);
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
      let response = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: controller.signal });
      
      if (!response.ok && (response.status === 403 || response.status === 404) && url.includes('pximg.net/img-original/')) {
        const ext = url.endsWith('.jpg') ? '.png' : (url.endsWith('.png') ? '.jpg' : null);
        if (ext) {
          const altUrl = url.replace(/\.[a-z]+$/i, ext);
          response = await fetch(altUrl, { credentials: 'omit', cache: 'no-store', signal: controller.signal });
        }
      }
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.size) throw new Error('пустой файл');
      return blob;
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('таймаут 30 с');
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (job) job.controllers.delete(controller);
    }
  }

  async function downloadFileWithRetry(url, filename, attempts, job, queueItem = null) {
    let lastError = null;
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        if (job && job.cancelled) throw cancelledError();
        const result = await requestBrowserDownloadAndWait(url, filename, 60000, job, { url, filename, type: 'other', queueItem });
        return result;
      } catch (err) {
        lastError = err;
        if (attempt === attempts) break;
        const delay = 700 * Math.pow(2, attempt - 1);
        addLog(`${t('retryLog', {attempt, max: attempts - 1})}: ${err.message}`);
        await sleep(delay);
      }
    }
    throw lastError || new Error('Не удалось скачать файл.');
  }

  async function buildStoreZip(files, job = null) {
    const encoder = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    const now = new Date();
    const dosTime = toDosTime(now);
    const dosDate = toDosDate(now);

    for (const file of files) {
      if (job?.cancelled) throw cancelledError();
      const nameBytes = encoder.encode(file.name);
      const data = new Uint8Array(await file.blob.arrayBuffer());
      if (job?.cancelled) throw cancelledError();
      const crc = crc32(data);
      const unicodePathExtra = buildUnicodePathExtra(nameBytes);
      const generalPurposeFlags = 0x0800; 

      const localHeader = new ArrayBuffer(30);
      const localView = new DataView(localHeader);
      localView.setUint32(0, 0x04034b50, true);
      localView.setUint16(4, 20, true);
      localView.setUint16(6, generalPurposeFlags, true);
      localView.setUint16(8, 0, true);
      localView.setUint16(10, dosTime, true);
      localView.setUint16(12, dosDate, true);
      localView.setUint32(14, crc, true);
      localView.setUint32(18, data.length, true);
      localView.setUint32(22, data.length, true);
      localView.setUint16(26, nameBytes.length, true);
      localView.setUint16(28, unicodePathExtra.length, true);
      localParts.push(new Uint8Array(localHeader), nameBytes, unicodePathExtra, data);

      const centralHeader = new ArrayBuffer(46);
      const centralView = new DataView(centralHeader);
      centralView.setUint32(0, 0x02014b50, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, generalPurposeFlags, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, dosTime, true);
      centralView.setUint16(14, dosDate, true);
      centralView.setUint32(16, crc, true);
      centralView.setUint32(20, data.length, true);
      centralView.setUint32(24, data.length, true);
      centralView.setUint16(28, nameBytes.length, true);
      centralView.setUint16(30, unicodePathExtra.length, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      centralParts.push(new Uint8Array(centralHeader), nameBytes, unicodePathExtra);

      offset += 30 + nameBytes.length + unicodePathExtra.length + data.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const part of centralParts) centralSize += part.length;

    const end = new ArrayBuffer(22);
    const endView = new DataView(end);
    endView.setUint32(0, 0x06054b50, true);
    endView.setUint16(4, 0, true);
    endView.setUint16(6, 0, true);
    endView.setUint16(8, files.length, true);
    endView.setUint16(10, files.length, true);
    endView.setUint32(12, centralSize, true);
    endView.setUint32(16, centralOffset, true);
    endView.setUint16(20, 0, true);

    return new Blob([...localParts, ...centralParts, new Uint8Array(end)], { type: 'application/zip' });
  }

  function buildUnicodePathExtra(nameBytes) {
    const extra = new Uint8Array(9 + nameBytes.length);
    const view = new DataView(extra.buffer);
    view.setUint16(0, 0x7075, true);
    view.setUint16(2, 5 + nameBytes.length, true);
    extra[4] = 1;
    view.setUint32(5, crc32(nameBytes), true);
    extra.set(nameBytes, 9);
    return extra;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function toDosTime(date) { return (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2); }
  function toDosDate(date) { return ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(); }

  function requestBrowserDownload(url, filename) {
    return new Promise((resolve, reject) => {
      if (typeof chrome.downloads !== 'undefined' && chrome.downloads.download) {
        chrome.downloads.download(
          {
            url: url,
            filename: filename,
            saveAs: false,
            conflictAction: 'uniquify'
          },
          (downloadId) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else if (!downloadId) {
              reject(new Error(t('noDownloadsError')));
            } else {
              resolve({ success: true, downloadId });
            }
          }
        );
      } else {
        chrome.runtime.sendMessage(
          { action: 'download', url, filename },
          (response) => {
            if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
            if (!response || response.success === false) return reject(new Error(response?.error || 'Chrome не принял загрузку.'));
            resolve(response);
          }
        );
      }
    });
  }

  async function requestBrowserDownloadAndWait(url, filename, timeoutMs, job, queueMetadata = null) {
    let queueItem = queueMetadata?.queueItem || null;
    if (!queueItem && queueMetadata && (queueMetadata.url || queueMetadata.filename)) {
      queueItem = await registerManagerTask({
        url: queueMetadata.url, filename: filename || queueMetadata.filename,
        title: queueMetadata.title || queueMetadata.titleText || '',
        type: queueMetadata.type || 'other', sourceSite: queueMetadata.sourceSite || ''
      });
    }
    const updateQueue = patch => updateManagerTask(queueItem, patch);

    let downloadId = null;
    try {
      const response = await requestBrowserDownload(url, filename);
      downloadId = response.downloadId;
      if (job) job.downloadIds.add(downloadId);
      if (!Number.isInteger(downloadId)) throw new Error(t('noDownloadsError'));
      await updateQueue({ status: 'processing', downloadId, attempts: 1, progress: 0 });

      const startedAt = Date.now();
      while (Date.now() - startedAt < timeoutMs) {
        if (job && job.cancelled) {
          try { await chrome.downloads.cancel(downloadId); } catch {}
          throw cancelledError();
        }
        const item = await getDownloadItem(downloadId);
        if (!item) throw new Error(t('lostDownload'));
        if (item.state === 'complete') {
          if (job) job.downloadIds.delete(downloadId);
          await updateQueue({ status: 'completed', progress: 100, error: null });
          return item;
        }
        if (item.state === 'interrupted') {
          if (job) job.downloadIds.delete(downloadId);
          throw new Error(`${t('downloadInterrupted')}${item.error ? `: ${item.error}` : ''}`);
        }
        await sleep(350);
      }
      try { await chrome.downloads.cancel(downloadId); } catch {}
      throw new Error(t('downloadTimeout', {time: Math.round(timeoutMs / 1000)}));
    } catch (error) {
      const cancelled = error?.name === 'PBD_CANCELLED' || error?.code === 'CANCELLED';
      await updateQueue({ status: cancelled ? 'cancelled' : 'failed', error: String(error?.message || error) });
      if (Number.isInteger(downloadId) && job) job.downloadIds.delete(downloadId);
      throw error;
    }
  }

  function getDownloadItem(downloadId) {
    return new Promise((resolve) => {
      chrome.downloads.search({ id: downloadId }, (items) => {
          if (chrome.runtime.lastError) return resolve(null);
          resolve(items && items[0] ? items[0] : null);
      });
    });
  }

  function isRateLimitError(error) {
    return /(?:429|403|too many|rate.?limit)/i.test(String(error?.message || error || ''));
  }

  async function runWithConcurrency(items, maxLimit, worker, job) {
    const summary = await globalThis.UDQueue.run(items, maxLimit, worker, {
      // Bind cancellation to this exact batch. Never consult the mutable global
      // currentJob: another popup/side panel can start a different batch.
      shouldStop: () => Boolean(job?.cancelled),
      onThrottle: () => addLog('⚠️ Сервер ограничивает запросы. Временно оставляем 1 поток.')
    });

    // The queue settles active workers instead of rejecting on cancellation.
    if (summary.stopped || summary.cancelled > 0 || job?.cancelled) {
      throw cancelledError();
    }
    return summary;
  }

  function invalidateDownloadResume() {
    if (resumeAction !== 'download') return;
    resumeDownloadPins = [];
    resumeAction = null;
    resumeDownloadRequested = false;
    if (stopBtn) {
      stopBtn.disabled = true;
      stopBtn.textContent = t('stopButton') || '⏹ Стоп';
    }
  }

  function createJob() { return { cancelled: false, downloadIds: new Set(), controllers: new Set(), mediaSettings: { image: getImageProcessingSettings(), video: getVideoProcessingSettings() } }; }
  function cancelledError() { const err = new Error('Операция остановлена.'); err.name = 'PBD_CANCELLED'; return err; }
  
  function updateProgress(completed, total, text) {
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    if (progressFill) progressFill.style.width = `${percent}%`;
    if (statusDiv) statusDiv.textContent = text;
  }
  
  function addLog(text) {
    if (!logDiv) return;
    const row = document.createElement('div');
    row.textContent = text;
    logDiv.appendChild(row);
    logDiv.scrollTop = logDiv.scrollHeight;
  }

  function getExtension(url, type = 'image') {
    try {
      const pathname = new URL(url).pathname;
      const match = pathname.match(/\.([a-z0-9]{2,5})$/i);
      if (match) {
        const ext = match[1].toLowerCase();
        if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext)) return ext === 'jpeg' ? 'jpg' : ext;
        if (type === 'video' && ['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return ext === 'm4v' ? 'mp4' : ext;
      }
    } catch {}
    return type === 'video' ? 'mp4' : 'jpg';
  }
});
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
