(() => {
  const $ = id => document.getElementById(id);
  const queueUiLabels = {
    ru:{start:'▶ Запустить очередь',stop:'⏹ Остановить',running:'Очередь выполняется…',idle:'Нет ожидающих задач.',zipName:'Загрузка_из_очереди',cancelled:'Задача отменена',unsupportedUgoira:'Ugoira пока нельзя запускать из очереди. Запустите её обычной загрузкой из панели.'},
    en:{start:'▶ Start queue',stop:'⏹ Stop queue',running:'Queue is running…',idle:'No queued tasks.',zipName:'queued_media',cancelled:'Task cancelled',unsupportedUgoira:'Ugoira tasks cannot run from the queue yet. Download them from the extension panel.'},
    de:{start:'▶ Warteschlange starten',stop:'⏹ Stoppen',running:'Warteschlange läuft…',idle:'Keine wartenden Aufgaben.',zipName:'warteschlange',cancelled:'Aufgabe abgebrochen',unsupportedUgoira:'Ugoira-Aufgaben können noch nicht aus der Warteschlange gestartet werden. Bitte über das Erweiterungsfenster herunterladen.'},
    fr:{start:'▶ Démarrer la file',stop:'⏹ Arrêter',running:'File en cours…',idle:'Aucune tâche en attente.',zipName:'medias_en_attente',cancelled:'Tâche annulée',unsupportedUgoira:'Les tâches Ugoira ne peuvent pas encore être lancées depuis la file. Téléchargez-les depuis le panneau.'},
    es:{start:'▶ Iniciar cola',stop:'⏹ Detener',running:'Cola en ejecución…',idle:'No hay tareas pendientes.',zipName:'medios_en_cola',cancelled:'Tarea cancelada',unsupportedUgoira:'Las tareas Ugoira aún no se pueden iniciar desde la cola. Descárgalas desde el panel.'},
    ja:{start:'▶ キューを開始',stop:'⏹ 停止',running:'キューを実行中…',idle:'待機中のタスクはありません。',zipName:'queued_media',cancelled:'タスクをキャンセルしました',unsupportedUgoira:'Ugoiraタスクはまだキューから実行できません。拡張機能パネルからダウンロードしてください。'},
    zh:{start:'▶ 开始队列',stop:'⏹ 停止',running:'队列正在运行…',idle:'没有等待中的任务。',zipName:'queued_media',cancelled:'任务已取消',unsupportedUgoira:'队列暂不支持启动 Ugoira 任务。请从扩展程序面板下载。'},
    ko:{start:'▶ 대기열 시작',stop:'⏹ 중지',running:'대기열 실행 중…',idle:'대기 중인 작업이 없습니다.',zipName:'queued_media',cancelled:'작업이 취소되었습니다',unsupportedUgoira:'아직 대기열에서 Ugoira 작업을 시작할 수 없습니다. 확장 프로그램 패널에서 다운로드하세요.'},
    pl:{start:'▶ Uruchom kolejkę',stop:'⏹ Zatrzymaj',running:'Kolejka działa…',idle:'Brak oczekujących zadań.',zipName:'media_z_kolejki',cancelled:'Zadanie anulowane',unsupportedUgoira:'Zadań Ugoira nie można jeszcze uruchamiać z kolejki. Pobierz je z panelu rozszerzenia.'},
    pt:{start:'▶ Iniciar fila',stop:'⏹ Parar',running:'Fila em execução…',idle:'Não há tarefas pendentes.',zipName:'midias_na_fila',cancelled:'Tarefa cancelada',unsupportedUgoira:'As tarefas Ugoira ainda não podem ser iniciadas pela fila. Baixe-as pelo painel da extensão.'}
  };
  let queueCache = [];
  let queueLoaded = false;
  let runnerActive = false;
  let runnerStopRequested = false;
  let activeRunnerIds = new Set();
  const activeControllers = new Map();
  let activeZipJob = null;
  const activeZipWritingIds = new Set();
  const zipCrcCache = new WeakMap();
  let queueRefreshTimer = null;
  let queueRefreshInFlight = false;
  let refreshInFlight = false;
  let refreshPending = false;
  let lastRenderedQueueStructure = null;
  const notices = {
    ru:"Задачи хранятся локально. Нажмите «Запустить очередь»: обычные файлы сохраняются в папки, а задания ZIP собираются в один архив. Очередь работает, пока открыта эта вкладка.",
    en:"Tasks are stored locally. Click “Start queue”: regular files are saved into folders, and ZIP tasks are collected into one archive. Keep this tab open while the queue runs.",
    de:"Aufgaben werden lokal gespeichert. Klicken Sie auf „Warteschlange starten“: normale Dateien werden in Ordner gespeichert, ZIP-Aufgaben in einem Archiv gesammelt. Lassen Sie diesen Tab geöffnet.",
    fr:"Les tâches sont stockées localement. Cliquez sur « Démarrer la file » : les fichiers classiques sont enregistrés dans des dossiers et les tâches ZIP regroupées dans une archive. Gardez cet onglet ouvert.",
    es:"Las tareas se guardan localmente. Pulsa «Iniciar cola»: los archivos normales se guardan en carpetas y las tareas ZIP se reúnen en un archivo. Mantén esta pestaña abierta.",
    ja:"タスクはローカルに保存されます。「キューを開始」を押すと、通常ファイルはフォルダーに保存され、ZIPタスクは1つのアーカイブにまとめられます。実行中はこのタブを開いたままにしてください。",
    zh:"任务保存在本地。点击“开始队列”：普通文件保存到文件夹，ZIP 任务合并为一个压缩包。队列运行期间请保持此标签页打开。",
    ko:"작업은 로컬에 저장됩니다. ‘대기열 시작’을 누르면 일반 파일은 폴더에 저장되고 ZIP 작업은 하나의 압축 파일로 묶입니다. 대기열이 실행되는 동안 이 탭을 열어 두세요.",
    pl:"Zadania są przechowywane lokalnie. Kliknij „Uruchom kolejkę”: zwykłe pliki zostaną zapisane w folderach, a zadania ZIP połączone w jedno archiwum. Pozostaw tę kartę otwartą.",
    pt:"As tarefas são armazenadas localmente. Clique em “Iniciar fila”: arquivos normais serão salvos em pastas e tarefas ZIP serão reunidas em um único arquivo. Mantenha esta aba aberta."
  };;;
  const translations = {"ru":{"managerTooltip":"Очередь загрузок","title":"Очередь загрузок","subtitle":"Очередь и история задач","refresh":"Обновить","clear":"Очистить завершённые","total":"Всего","queued":"В очереди","processing":"Загружается","completed":"Завершено","errors":"Ошибки","empty":"Очередь пока пуста.","emptyHint":"Добавьте выбранные медиа в очередь из панели расширения — они появятся здесь.","loadError":"Не удалось получить очередь.","description":"Задачи появятся здесь после передачи файлов браузеру.","cancelled":"Отменено","paused":"Приостановлено","media":"Медиа","source":"Источник","overallProgress":"Общий прогресс","overallCount":"Завершено: {done} · сейчас загружается: {active} · всего: {total}","mixedErrors":"Загружается · ошибок: {count}"},"en":{"managerTooltip":"Download Queue","title":"Download Queue","subtitle":"Queue and task history","refresh":"Refresh","clear":"Clear finished","total":"Total","queued":"Queued","processing":"Downloading","completed":"Completed","errors":"Errors","empty":"The queue is empty.","emptyHint":"Add selected media from the extension panel to see it here.","loadError":"Could not load the queue.","description":"Tasks appear here after files are handed over to the browser.","cancelled":"Cancelled","paused":"Paused","media":"Media","source":"Source","overallProgress":"Overall progress","overallCount":"{done} completed · {active} in progress · {total} total","mixedErrors":"Downloading · {count} errors"},"de":{"managerTooltip":"Download-Warteschlange","title":"Download-Warteschlange","subtitle":"Warteschlange und Aufgabenverlauf","refresh":"Aktualisieren","clear":"Abgeschlossene löschen","total":"Gesamt","queued":"In Warteschlange","processing":"Wird heruntergeladen","completed":"Abgeschlossen","errors":"Fehler","empty":"Die Warteschlange ist leer.","emptyHint":"Füge Medien über das Erweiterungsfenster zur Warteschlange hinzu.","loadError":"Warteschlange konnte nicht geladen werden.","description":"Aufgaben erscheinen hier, sobald Dateien an den Browser übergeben werden.","cancelled":"Abgebrochen","paused":"Pausiert","media":"Medien","source":"Quelle","overallProgress":"Gesamtfortschritt","overallCount":"{done} abgeschlossen · {active} in Bearbeitung · {total} insgesamt","mixedErrors":"Wird heruntergeladen · {count} Fehler"},"fr":{"managerTooltip":"File de téléchargements","title":"File de téléchargements","subtitle":"File d’attente et historique","refresh":"Actualiser","clear":"Effacer les tâches terminées","total":"Total","queued":"En attente","processing":"Téléchargement","completed":"Terminé","errors":"Erreurs","empty":"La file d’attente est vide.","emptyHint":"Ajoutez des médias à la file depuis le panneau de l’extension.","loadError":"Impossible de charger la file d’attente.","description":"Les tâches apparaissent ici lorsque les fichiers sont transmis au navigateur.","cancelled":"Annulé","paused":"En pause","media":"Média","source":"Source","overallProgress":"Progression globale","overallCount":"{done} terminé(s) · {active} en cours · {total} au total","mixedErrors":"Téléchargement · {count} erreur(s)"},"es":{"managerTooltip":"Cola de descargas","title":"Cola de descargas","subtitle":"Cola e historial de tareas","refresh":"Actualizar","clear":"Borrar completadas","total":"Total","queued":"En cola","processing":"Descargando","completed":"Completadas","errors":"Errores","empty":"La cola está vacía.","emptyHint":"Añade medios a la cola desde el panel de la extensión.","loadError":"No se pudo cargar la cola.","description":"Las tareas aparecen aquí cuando los archivos se envían al navegador.","cancelled":"Cancelada","paused":"En pausa","media":"Medios","source":"Origen","overallProgress":"Progreso general","overallCount":"{done} completados · {active} en curso · {total} en total","mixedErrors":"Descargando · {count} errores"},"ja":{"managerTooltip":"ダウンロードキュー","title":"ダウンロードキュー","subtitle":"キューとタスク履歴","refresh":"更新","clear":"完了項目を削除","total":"合計","queued":"待機中","processing":"ダウンロード中","completed":"完了","errors":"エラー","empty":"キューは空です。","emptyHint":"拡張機能パネルからメディアをキューに追加すると、ここに表示されます。","loadError":"キューを読み込めませんでした。","description":"ファイルがブラウザーに渡されると、ここにタスクが表示されます。","cancelled":"キャンセル","paused":"一時停止","media":"メディア","source":"ソース","overallProgress":"全体の進捗","overallCount":"完了 {done} 件 · 進行中 {active} 件 · 合計 {total} 件","mixedErrors":"ダウンロード中 · エラー {count} 件"},"zh":{"managerTooltip":"下载队列","title":"下载队列","subtitle":"队列与任务历史","refresh":"刷新","clear":"清除已完成","total":"总计","queued":"排队中","processing":"正在下载","completed":"已完成","errors":"错误","empty":"队列为空。","emptyHint":"在扩展程序面板中将媒体加入队列后，它们会显示在这里。","loadError":"无法加载队列。","description":"文件交给浏览器后，相关任务会显示在这里。","cancelled":"已取消","paused":"已暂停","media":"媒体","source":"来源","overallProgress":"总体进度","overallCount":"已完成 {done} 个 · 进行中 {active} 个 · 共 {total} 个","mixedErrors":"正在下载 · {count} 个错误"},"ko":{"managerTooltip":"다운로드 대기열","title":"다운로드 대기열","subtitle":"대기열 및 작업 기록","refresh":"새로고침","clear":"완료 항목 지우기","total":"전체","queued":"대기 중","processing":"다운로드 중","completed":"완료","errors":"오류","empty":"대기열이 비어 있습니다.","emptyHint":"확장 프로그램 패널에서 미디어를 대기열에 추가하면 여기에 표시됩니다.","loadError":"대기열을 불러오지 못했습니다.","description":"파일이 브라우저로 전달되면 작업이 여기에 표시됩니다.","cancelled":"취소됨","paused":"일시중지","media":"미디어","source":"출처","overallProgress":"전체 진행률","overallCount":"완료 {done}개 · 진행 중 {active}개 · 전체 {total}개","mixedErrors":"다운로드 중 · 오류 {count}개"},"pl":{"managerTooltip":"Kolejka pobierania","title":"Kolejka pobierania","subtitle":"Kolejka i historia zadań","refresh":"Odśwież","clear":"Wyczyść ukończone","total":"Łącznie","queued":"W kolejce","processing":"Pobieranie","completed":"Ukończone","errors":"Błędy","empty":"Kolejka jest pusta.","emptyHint":"Dodaj multimedia do kolejki w panelu rozszerzenia, aby pojawiły się tutaj.","loadError":"Nie udało się wczytać kolejki.","description":"Zadania pojawią się tutaj po przekazaniu plików do przeglądarki.","cancelled":"Anulowano","paused":"Wstrzymano","media":"Media","source":"Źródło","overallProgress":"Postęp ogólny","overallCount":"Ukończono {done} · W toku {active} · Łącznie {total}","mixedErrors":"Pobieranie · błędy: {count}"},"pt":{"managerTooltip":"Fila de downloads","title":"Fila de downloads","subtitle":"Fila e histórico de tarefas","refresh":"Atualizar","clear":"Limpar concluídos","total":"Total","queued":"Na fila","processing":"Baixando","completed":"Concluídos","errors":"Erros","empty":"A fila está vazia.","emptyHint":"Adicione mídias à fila no painel da extensão para vê-las aqui.","loadError":"Não foi possível carregar a fila.","description":"As tarefas aparecem aqui quando os arquivos são enviados ao navegador.","cancelled":"Cancelado","paused":"Pausado","media":"Mídia","source":"Origem","overallProgress":"Progresso geral","overallCount":"{done} concluídas · {active} em andamento · {total} no total","mixedErrors":"Baixando · {count} erros"}};
  const actionLabels = {
    ru:{pause:'Пауза',resume:'Продолжить',retry:'Повторить',cancel:'Отменить',remove:'Убрать',waitForBrowser:'Станет доступно после передачи загрузки браузеру'},
    en:{pause:'Pause',resume:'Resume',retry:'Retry',cancel:'Cancel',remove:'Remove',waitForBrowser:'Available after the download is handed to the browser'},
    de:{pause:'Pausieren',resume:'Fortsetzen',retry:'Erneut versuchen',cancel:'Abbrechen',remove:'Entfernen',waitForBrowser:'Verfügbar, sobald der Download an den Browser übergeben wurde'},
    fr:{pause:'Pause',resume:'Reprendre',retry:'Réessayer',cancel:'Annuler',remove:'Supprimer',waitForBrowser:'Disponible après le transfert du téléchargement au navigateur'},
    es:{pause:'Pausar',resume:'Reanudar',retry:'Reintentar',cancel:'Cancelar',remove:'Eliminar',waitForBrowser:'Disponible cuando la descarga se transfiera al navegador'},
    ja:{pause:'一時停止',resume:'再開',retry:'再試行',cancel:'キャンセル',remove:'削除',waitForBrowser:'ダウンロードがブラウザーに渡されると利用できます'},
    zh:{pause:'暂停',resume:'继续',retry:'重试',cancel:'取消',remove:'移除',waitForBrowser:'下载交给浏览器后即可使用'},
    ko:{pause:'일시중지',resume:'재개',retry:'다시 시도',cancel:'취소',remove:'삭제',waitForBrowser:'다운로드가 브라우저로 전달된 후 사용할 수 있습니다'},
    pl:{pause:'Wstrzymaj',resume:'Wznów',retry:'Ponów',cancel:'Anuluj',remove:'Usuń',waitForBrowser:'Dostępne po przekazaniu pobierania do przeglądarki'},
    pt:{pause:'Pausar',resume:'Retomar',retry:'Tentar novamente',cancel:'Cancelar',remove:'Remover',waitForBrowser:'Disponível após o envio do download ao navegador'}
  };
  let language = 'en';
  const displayLabels = {
    ru:{folder:'Папка',countMedia:'медиа',actionFailed:'Не удалось выполнить действие',loading:'Загрузка…',progressLabel:'Общий прогресс очереди'},
    en:{folder:'Folder',countMedia:'media',actionFailed:'Action failed.',loading:'Loading…',progressLabel:'Overall queue progress'},
    de:{folder:'Ordner',countMedia:'Medien',actionFailed:'Aktion fehlgeschlagen.',loading:'Wird geladen…',progressLabel:'Gesamtfortschritt der Warteschlange'},
    fr:{folder:'Dossier',countMedia:'médias',actionFailed:'Échec de l’action.',loading:'Chargement…',progressLabel:'Progression globale de la file'},
    es:{folder:'Carpeta',countMedia:'medios',actionFailed:'La acción ha fallado.',loading:'Cargando…',progressLabel:'Progreso general de la cola'},
    ja:{folder:'フォルダー',countMedia:'件のメディア',actionFailed:'操作に失敗しました。',loading:'読み込み中…',progressLabel:'キュー全体の進捗'},
    zh:{folder:'文件夹',countMedia:'个媒体',actionFailed:'操作失败。',loading:'正在加载…',progressLabel:'队列总体进度'},
    ko:{folder:'폴더',countMedia:'개 미디어',actionFailed:'작업에 실패했습니다.',loading:'불러오는 중…',progressLabel:'대기열 전체 진행률'},
    pl:{folder:'Folder',countMedia:'multimediów',actionFailed:'Nie udało się wykonać działania.',loading:'Ładowanie…',progressLabel:'Ogólny postęp kolejki'},
    pt:{folder:'Pasta',countMedia:'mídias',actionFailed:'Falha ao executar a ação.',loading:'A carregar…',progressLabel:'Progresso geral da fila'}
  };
  function displayLabel(key) { return (displayLabels[language] || displayLabels.en)[key] || displayLabels.en[key] || key; }
  const languageAliases = { 'zh-CN':'zh', 'zh-TW':'zh', 'pt-BR':'pt', 'pt-PT':'pt' };
  function detectLanguage() {
    const raw = chrome.i18n?.getUILanguage?.() || navigator.language || 'en';
    return languageAliases[raw] || languageAliases[raw.replace('_','-')] || raw.split(/[-_]/)[0].toLowerCase();
  }
  function tr(key) { return (translations[language] || translations.en)[key] || translations.en[key] || key; }
  function applyLanguage() {
    lastRenderedQueueStructure = null;
    document.documentElement.lang = language;
    document.title = tr('title') + ' — Universal Downloader';
    $('pageTitle').textContent = tr('title');
    $('subtitle').textContent = tr('subtitle');
    $('overallProgressLabel').textContent = tr('overallProgress');
    $('overallProgressTrack').setAttribute('aria-label', displayLabel('progressLabel'));
    if (!queueLoaded) $('queueList').textContent = displayLabel('loading');
    $('refreshBtn').textContent = tr('refresh');
    $('clearBtn').textContent = tr('clear');
    $('totalLabel').textContent = tr('total');
    $('queuedLabel').textContent = tr('queued');
    $('doneLabel').textContent = tr('completed');
    $('failedLabel').textContent = tr('errors');
    $('managerNotice').textContent = notices[language] || notices.en;
    $('startQueueBtn').textContent = queueUiLabels[language]?.start || queueUiLabels.en.start;
    $('stopQueueBtn').textContent = queueUiLabels[language]?.stop || queueUiLabels.en.stop;
  }
  function send(message) {
    return new Promise(resolve => chrome.runtime.sendMessage(message, response => {
      const runtimeError = chrome.runtime.lastError;
      resolve(runtimeError ? {success:false,error:runtimeError.message} : (response || {success:false,error:'No response from background'}));
    }));
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function queueItemsNow() {
    const response = await send({action:'getDownloadQueue'});
    if (!response.success) throw new Error(response.error || tr('loadError'));
    queueCache = response.items || [];
    return queueCache;
  }
  async function patchTask(id, patch) {
    const response = await send({action:'updateDownloadQueueItem', id, patch});
    if (!response.success) throw new Error(response.error || 'Could not update queue task.');
    return response.item;
  }
  async function getTaskNow(id) {
    const items = await queueItemsNow();
    return items.find(item => item.id === id) || null;
  }
  function getFileExtension(url) {
    try { return new URL(url).pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1]?.toLowerCase() || ''; } catch { return ''; }
  }
  function historyMediaFor(item) {
    const media = item.media || {url:item.url,type:item.type || 'image'};
    const settings = mediaSettingsFor(item);
    let variant = 'original';
    if (media.mediaKind === 'ugoira') {
      variant = 'webm';
    } else if (getFileExtension(media.url) === 'gif') {
      const v=globalThis.UDVideoProcessing?.normalizeVideoSettings(item.settingsSnapshot?.video||{})||{format:'original',quality:85,maxWidth:0,maxHeight:0,maxFileSizeMB:0,disableLimits:false};
      const hasGifProcessing=(v.format!=='original'&&v.format!=='gif')||(!v.disableLimits&&(v.maxWidth>0||v.maxHeight>0||v.maxFileSizeMB>0||v.quality!==85));
      const gifOutputFormat=v.format==='gif'&&!hasGifProcessing?'original':v.format;
      variant=[gifOutputFormat,hasGifProcessing&&v.quality!==85?'q'+v.quality:'',v.maxWidth?'w'+v.maxWidth:'',v.maxHeight?'h'+v.maxHeight:'',v.maxFileSizeMB?'s'+v.maxFileSizeMB+'mb':''].filter(Boolean).join('_')||'original';
    } else if (media.type === 'video') {
      const v=globalThis.UDVideoProcessing?.normalizeVideoSettings(item.settingsSnapshot?.video||{})||{format:'original',quality:85,maxWidth:0,maxHeight:0,maxFileSizeMB:0,disableLimits:false};
      const hasVideoProcessing=v.format!=='original'||(!v.disableLimits&&(v.maxWidth>0||v.maxHeight>0||v.maxFileSizeMB>0||v.quality!==85));
      variant=[v.format,hasVideoProcessing&&v.quality!==85?'q'+v.quality:'',v.maxWidth?'w'+v.maxWidth:'',v.maxHeight?'h'+v.maxHeight:'',v.maxFileSizeMB?'s'+v.maxFileSizeMB+'mb':''].filter(Boolean).join('_')||'original';
    } else {
      variant = settings.format;
      const customQuality = !settings.disableLimits && settings.format !== 'png' && settings.quality !== 92;
      if (customQuality || settings.maxWidth > 0 || settings.maxHeight > 0 || (settings.maxFileSizeMB > 0 && settings.format !== 'png')) {
        variant = [settings.format, customQuality ? 'q' + settings.quality : '', settings.maxWidth ? 'w' + settings.maxWidth : '', settings.maxHeight ? 'h' + settings.maxHeight : '', settings.maxFileSizeMB > 0 && settings.format !== 'png' ? 's' + settings.maxFileSizeMB + 'mb' : ''].filter(Boolean).join('_');
      }
    }
    return {...media, sourceSite:item.sourceSite || media.sourceSite || '', variant};
  }
  function mediaSettingsFor(item) {
    const settings = item.settingsSnapshot?.image || {};
    return globalThis.UDMediaProcessing?.normalizeImageSettings
      ? globalThis.UDMediaProcessing.normalizeImageSettings(settings)
      : {format:settings.format || 'original',quality:Number(settings.quality) || 92,maxWidth:Number(settings.maxWidth) || 0,maxHeight:Number(settings.maxHeight) || 0,maxFileSizeMB:Number(settings.maxFileSizeMB) || 0};
  }
  async function historyAction(action, media, successOrExtra = {}, extra = {}) {
    const payload = typeof successOrExtra === 'boolean' ? {success:successOrExtra, ...extra} : successOrExtra;
    const response = await send({action, media, ...(payload || {})});
    if (!response.success) throw new Error(response.error || 'Could not update download history.');
  }
  function isPixivImageMedia(media) {
    if (!media || media.mediaKind === 'ugoira' || media.type === 'video') return false;
    try { return /(^|\.)pximg\.net$/i.test(new URL(media.url).hostname); }
    catch { return false; }
  }
  async function validatePixivImageBlob(blob, response) {
    const contentType = String(response?.headers?.get('content-type') || blob?.type || '').toLowerCase();
    if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
      throw new Error('Pixiv вернул HTML вместо изображения (возможно, отказ в доступе). Файл не будет сохранён.');
    }
    if (contentType.startsWith('image/')) return;
    const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
    const jpeg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    const png = b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    const gif = b.length >= 6 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46;
    const webp = b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50;
    const avif = b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && ['avif','avis'].includes(String.fromCharCode(...b.slice(8, 12)));
    if (!jpeg && !png && !gif && !webp && !avif) {
      throw new Error('Pixiv вернул неизвестный формат вместо изображения. Ответ не будет сохранён.');
    }
  }
  async function fetchQueueSourceBlob(media, signal, onProgress = null, calculateZipCrc = false) {
    let response = await fetch(media.url, {credentials:'omit',cache:'no-store',signal});
    if (!response.ok && (response.status === 403 || response.status === 404) && media.url.includes('pximg.net/img-original/')) {
      const alternate = media.url.endsWith('.jpg') ? '.png' : (media.url.endsWith('.png') ? '.jpg' : '');
      if (alternate) response = await fetch(media.url.replace(/\.[a-z]+$/i, alternate), {credentials:'omit',cache:'no-store',signal});
    }
    if (!response.ok) throw new Error('HTTP ' + response.status);
    let source;
    if (response.body?.getReader) {
      const total = Number(response.headers.get('content-length')) || 0;
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;
      let lastReported = 0;
      let crc = 0xffffffff;
      try {
        while (true) {
          if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
          const part = await reader.read();
          if (part.done) break;
          chunks.push(part.value);
          received += part.value.byteLength;
          if (calculateZipCrc) {
            for (let i=0;i<part.value.length;i++) crc=ZIP_CRC32_TABLE[(crc^part.value[i])&0xff]^(crc>>>8);
          }
          if (total > 0 && onProgress) {
            const fraction = Math.min(1, received / total);
            if (fraction >= lastReported + 0.05 || fraction >= 1) {
              lastReported = fraction;
              await onProgress(fraction);
            }
          }
        }
      } catch (error) {
        try { await reader.cancel(); } catch {}
        throw error;
      }
      source = new Blob(chunks, {type:response.headers.get('content-type') || ''});
      if (calculateZipCrc) zipCrcCache.set(source,(crc^0xffffffff)>>>0);
      if (onProgress) await onProgress(1);
    } else {
      source = await response.blob();
      if (onProgress) await onProgress(1);
    }
    if (!source.size) throw new Error('Empty media response.');
    if (isPixivImageMedia(media)) await validatePixivImageBlob(source, response);
    return source;
  }
  async function fetchTaskBlob(item, onFetchProgress = null, forZip = false) {
    const media = item.media || {url:item.url,type:item.type || 'image'};
    const settings = mediaSettingsFor(item);
    const ext = getFileExtension(media.url);
    const videoSettings=globalThis.UDVideoProcessing?.normalizeVideoSettings(item.settingsSnapshot?.video||{})||{format:'original',disableLimits:false,maxWidth:0,maxHeight:0,maxFileSizeMB:0};
    const isGif=ext==='gif'&&media.mediaKind!=='ugoira';
    const isVideo=media.type==='video'&&!isGif&&media.mediaKind!=='ugoira';
    const hasVideoLimits=!videoSettings.disableLimits&&(videoSettings.maxWidth>0||videoSettings.maxHeight>0||videoSettings.maxFileSizeMB>0);
    const shouldProcessVideo=isVideo&&(videoSettings.format!=='original'||(!videoSettings.disableLimits&&(hasVideoLimits||videoSettings.quality!==85)));
    const shouldProcessGif=isGif&&((videoSettings.format!=='original'&&videoSettings.format!=='gif')||(!videoSettings.disableLimits&&(hasVideoLimits||videoSettings.quality!==85)));
    const shouldConvert = shouldProcessVideo || shouldProcessGif || media.mediaKind === 'ugoira' || (media.type !== 'video' && ext !== 'gif' && (Boolean(media.cropBottomRatio) || settings.format !== 'original' || (!settings.disableLimits && (settings.quality !== 92 || settings.maxWidth > 0 || settings.maxHeight > 0 || settings.maxFileSizeMB > 0))));
    const fetchPixivOriginal = isPixivImageMedia(media);
    if (!shouldConvert && !fetchPixivOriginal) return null;
    const controller = new AbortController();
    activeControllers.set(item.id, controller);
    try {
      const source = await fetchQueueSourceBlob(media, controller.signal, onFetchProgress, forZip);
      if (!shouldConvert) return source;
      if(isVideo){if(!globalThis.UDVideoProcessing?.convertVideoBlob)throw new Error('Video processing module is not loaded.');return await globalThis.UDVideoProcessing.convertVideoBlob(source,videoSettings,{shouldCancel:()=>controller.signal.aborted,onProgress:f=>patchTask(item.id,{progress:Math.min(94,Math.floor(25+f*69))})});}
      if(isGif){if(!globalThis.UDVideoProcessing?.convertGifBlob)throw new Error('Animated GIF processing module is not loaded.');return await globalThis.UDVideoProcessing.convertGifBlob(source,videoSettings,{shouldCancel:()=>controller.signal.aborted,onProgress:f=>patchTask(item.id,{progress:Math.min(94,Math.floor(25+f*69))})});}
      if (media.mediaKind === 'ugoira') {
        if (!globalThis.UDUgoira?.renderToWebM) throw new Error('Ugoira processing module is not loaded.');
        let lastProgress = 0;
        return await globalThis.UDUgoira.renderToWebM(media, source, {
          shouldCancel:() => controller.signal.aborted,
          onProgress:async fraction => {
            const progress = Math.min(94, Math.floor(25 + Math.max(0, fraction) * 69));
            if (progress >= lastProgress + 5) {
              lastProgress = progress;
              await patchTask(item.id, {progress});
            }
          }
        });
      }
      const converted = await globalThis.UDMediaProcessing.convertImageBlob(source, settings, {shouldCancel:() => controller.signal.aborted, cropBottomRatio: media.cropBottomRatio});
      if(onFetchProgress)await onFetchProgress(1);
      await patchTask(item.id,{progress:90});
      return converted;
    } finally {
      activeControllers.delete(item.id);
    }
  }
  async function beginHistory(item) {
    try { await historyAction('markHistoryAttempt', historyMediaFor(item)); } catch (error) { console.warn('[Universal Queue] History attempt could not be recorded:', error); }
  }
  async function finishHistory(item, success, filename, error) {
    try {
      await historyAction('markHistoryResult', historyMediaFor(item), success, {filename:filename || null, error:error || null});
    } catch (historyError) { console.warn('[Universal Queue] History result could not be recorded:', historyError); }
  }
  async function cancelHistory(item) {
    try { await historyAction('markHistoryCancelled', historyMediaFor(item)); }
    catch (historyError) { console.warn('[Universal Queue] Cancelled history state could not be recorded:', historyError); }
  }
  function startBrowserDownload(url, filename, saveAs = false) {
    return new Promise((resolve, reject) => chrome.downloads.download({url,filename,saveAs,conflictAction:'uniquify'}, id => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else if (!Number.isInteger(id)) reject(new Error('Browser did not return a download ID.'));
      else resolve(id);
    }));
  }
  function getBrowserDownload(id) {
    return new Promise(resolve => chrome.downloads.search({id}, items => {
      if (chrome.runtime.lastError) return resolve(null);
      resolve(items?.[0] || null);
    }));
  }
  async function waitForBrowserDownload(id, taskId = null) {
    let lastProgress = -1;
    while (!runnerStopRequested) {
      const download = await getBrowserDownload(id);
      if (!download) throw new Error('Browser download disappeared.');
      if (download.totalBytes > 0 && taskId) {
        const progress = Math.max(0, Math.min(95, Math.floor(download.bytesReceived / download.totalBytes * 95)));
        if (progress >= lastProgress + 15 || (download.state === 'complete' && lastProgress < 100)) {
          lastProgress = progress;
          await patchTask(taskId,{progress:download.state === 'complete' ? 100 : progress});
        }
      }
      if (download.state === 'complete') return download;
      if (download.state === 'interrupted') throw new Error('Browser download interrupted: ' + (download.error || 'unknown error'));
      await wait(800);
    }
    return null;
  }
  async function processFolderTask(item) {
    activeRunnerIds.add(item.id);
    let objectUrl = null;
    let historyStarted = false;
    try {
      await patchTask(item.id,{status:'processing',progress:0,attempts:(item.attempts || 0)+1,error:null,downloadId:null});
      await beginHistory(item); historyStarted = true;
      const state = await getTaskNow(item.id);
      if (!state || state.status === 'paused') return;
      if (state.status === 'cancelled') {
        if (historyStarted) await cancelHistory(item);
        return;
      }
      const blob = await fetchTaskBlob(item, fraction => patchTask(item.id,{progress:Math.min(25,Math.floor(fraction*25))}));
      const latest = await getTaskNow(item.id);
      if (!latest || latest.status === 'paused') return;
      if (latest.status === 'cancelled') {
        if (historyStarted) await cancelHistory(item);
        return;
      }
      let url = item.url;
      if (blob) { objectUrl = URL.createObjectURL(blob); url = objectUrl; }
      const beforeHandoff = await getTaskNow(item.id);
      if (!beforeHandoff || beforeHandoff.status === 'paused') return;
      if (beforeHandoff.status === 'cancelled') {
        if (historyStarted) await cancelHistory(item);
        return;
      }
      const downloadId = await startBrowserDownload(url,item.filename,false);
      await patchTask(item.id,{status:'processing',downloadId,progress:0});
      const handedOff = await getTaskNow(item.id);
      if (handedOff?.status === 'paused') await send({action:'pauseDownloadQueueItem',id:item.id});
      if (handedOff?.status === 'cancelled') {
        await send({action:'cancelDownloadQueueItem',id:item.id});
        if (historyStarted) await cancelHistory(item);
        return;
      }
      const browserResult = await waitForBrowserDownload(downloadId,item.id);
      if (!browserResult) {
        const latest = await getTaskNow(item.id).catch(()=>null);
        if (runnerStopRequested && latest?.status === 'processing' && latest.downloadId === downloadId) {
          let browserState = await getBrowserDownload(downloadId);
          if (browserState?.state === 'complete') {
            await patchTask(item.id,{status:'completed',progress:100,error:null});
            if (historyStarted) await finishHistory(item,true,item.filename,null);
          } else {
            if (browserState?.state === 'in_progress') {
              try {
                await new Promise((resolve,reject) => chrome.downloads.cancel(downloadId,() => {
                  const error = chrome.runtime.lastError;
                  if (error) reject(new Error(error.message));
                  else resolve(true);
                }));
              } catch (error) {
                console.warn('[Universal Queue] Could not stop browser download:',error);
              }
            }
            browserState = await getBrowserDownload(downloadId);
            if (browserState?.state === 'complete') {
              await patchTask(item.id,{status:'completed',progress:100,error:null});
              if (historyStarted) await finishHistory(item,true,item.filename,null);
            } else if (browserState?.state === 'interrupted' || !browserState || browserState.state === 'in_progress') {
              const current = await getTaskNow(item.id).catch(()=>null);
              if (current?.status === 'processing' && current.downloadId === downloadId) {
                if (browserState?.state === 'in_progress') {
                  await patchTask(item.id,{status:'failed',progress:0,error:'Could not stop the browser download. Retry this task after checking Downloads.',downloadId});
                  if (historyStarted) await finishHistory(item,false,item.filename,'Could not stop the browser download.');
                } else {
                  await patchTask(item.id,{status:'queued',progress:0,downloadId:null,error:null});
                  if (historyStarted) await cancelHistory(item);
                }
              }
            }
          }
        } else if (historyStarted && latest?.status !== 'completed') {
          await cancelHistory(item);
        }
        return;
      }
      await patchTask(item.id,{status:'completed',progress:100,error:null});
      await finishHistory(item,true,item.filename,null);
    } catch (error) {
      const latest = await getTaskNow(item.id).catch(()=>null);
      if (latest?.status === 'cancelled' || latest?.status === 'paused') {
        if (latest.status === 'cancelled' && historyStarted) await finishHistory(item,false,item.filename,(queueUiLabels[language] || queueUiLabels.en).cancelled);
      } else if (runnerStopRequested || error?.name === 'AbortError') {
        if (historyStarted) await cancelHistory(item);
        if (latest?.status === 'processing') await patchTask(item.id,{status:'queued',progress:0,downloadId:null});
      } else {
        await patchTask(item.id,{status:'failed',error:String(error?.message || error),downloadId:null});
        if (historyStarted) await finishHistory(item,false,item.filename,String(error?.message || error));
      }
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      activeControllers.delete(item.id);
      activeRunnerIds.delete(item.id);
    }
  }
  async function createQueueZipStagingFile() {
    if(!navigator.storage?.getDirectory)throw new Error('Safe ZIP creation requires browser OPFS temporary storage.');
    const root=await navigator.storage.getDirectory();
    const directory=await root.getDirectoryHandle('universal-downloader-staging',{create:true});
    const name=`queue-${crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`}.zip`;
    const handle=await directory.getFileHandle(name,{create:true});
    return {directory,name,handle};
  }
  async function removeQueueZipStagingFile(stagingFile) {
    try{await stagingFile.directory.removeEntry(stagingFile.name);}catch(error){console.warn('[Universal Queue] Could not remove temporary ZIP:',error);}
  }
  async function commitQueueStagedZip(stagingHandle,destinationHandle) {
    const sourceFile=await stagingHandle.getFile();
    const reader=sourceFile.stream().getReader();
    const destination=await destinationHandle.createWritable();
    try{
      while(true){const part=await reader.read();if(part.done)break;await destination.write(part.value);}
      await destination.close();
    }catch(error){try{await reader.cancel();}catch{}try{await destination.abort();}catch{}throw error;}
  }
  function buildQueueZipWriter(createWritable, job) {
    const encoder = new TextEncoder();
    const writer = {
      writer:null,offset:0,centralParts:[],
      async ensureWritable() {
        if(job.cancelled)throw new Error('Queue stopped.');
        if(!this.writer){
          const candidate=await createWritable();
          if(job.cancelled){try{await candidate.abort();}catch{}throw new Error('Queue stopped.');}
          this.writer=candidate;
        }
        return this.writer;
      },
      async writeBytes(data) { await this.writer.write(data); this.offset += data.byteLength; },
      async addFile(name,blob,signal=null,onProgress=null) {
        if (job.cancelled || signal?.aborted) throw new Error('Queue stopped or item control requested.');
        const nameBytes=encoder.encode(name);
        const dataLength=blob.size;
        const extra=buildZipUnicodeExtra(nameBytes);
        const cachedCrc=zipCrcCache.get(blob);
        const crc=cachedCrc===undefined
          ? await calculateBlobCrc32(blob,signal,fraction=>onProgress?.(0.25*fraction))
          : cachedCrc;
        if(cachedCrc!==undefined&&onProgress)await onProgress(0.25);
        if(job.cancelled||signal?.aborted)throw new Error('Queue stopped or item control requested.');
        if(onProgress)await onProgress(0.25);
        await this.ensureWritable();
        if(job.cancelled||signal?.aborted)throw new Error('Queue stopped or item control requested.');
        const date=new Date();
        const time=(date.getHours()<<11)|(date.getMinutes()<<5)|Math.floor(date.getSeconds()/2);
        const dosDate=((date.getFullYear()-1980)<<9)|((date.getMonth()+1)<<5)|date.getDate();
        const localOffset=this.offset;
        const needsZip64=localOffset>=0xFFFFFFFF;
        const version=needsZip64?45:20;
        const header=new ArrayBuffer(30);const view=new DataView(header);
        view.setUint32(0,0x04034b50,true);view.setUint16(4,version,true);view.setUint16(6,0x0800,true);view.setUint16(8,0,true);
        view.setUint16(10,time,true);view.setUint16(12,dosDate,true);view.setUint32(14,crc,true);view.setUint32(18,dataLength,true);view.setUint32(22,dataLength,true);
        view.setUint16(26,nameBytes.length,true);view.setUint16(28,extra.length,true);
        try {
          await this.writeBytes(new Uint8Array(header));await this.writeBytes(nameBytes);await this.writeBytes(extra);
          const reader=blob.stream().getReader();
          let written=0;
          while(true){if(job.cancelled||signal?.aborted)throw new Error('Queue stopped or item control requested.');const part=await reader.read();if(part.done)break;await this.writeBytes(part.value);written+=part.value.byteLength;if(onProgress&&dataLength>0)await onProgress(0.25+0.7*Math.min(1,written/dataLength));}
        } catch(error) { error.queueZipWrite = true; throw error; }
        let zip64=new Uint8Array(0);
        if(needsZip64){zip64=new Uint8Array(12);const z=new DataView(zip64.buffer);z.setUint16(0,1,true);z.setUint16(2,8,true);z.setBigUint64(4,BigInt(localOffset),true);}
        const central=new ArrayBuffer(46);const c=new DataView(central);
        c.setUint32(0,0x02014b50,true);c.setUint16(4,45,true);c.setUint16(6,version,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);
        c.setUint16(12,time,true);c.setUint16(14,dosDate,true);c.setUint32(16,crc,true);c.setUint32(20,dataLength,true);c.setUint32(24,dataLength,true);
        c.setUint16(28,nameBytes.length,true);c.setUint16(30,extra.length+zip64.length,true);c.setUint16(32,0,true);c.setUint16(34,0,true);c.setUint16(36,0,true);
        c.setUint32(38,0,true);c.setUint32(42,needsZip64?0xFFFFFFFF:localOffset,true);
        this.centralParts.push({header:new Uint8Array(central),nameBytes,extra,zip64});
      },
      async finalize() {
        if(job.cancelled)throw new Error('Queue stopped.');
        const centralOffset=this.offset;let centralSize=0;
        for(const part of this.centralParts){await this.writeBytes(part.header);await this.writeBytes(part.nameBytes);await this.writeBytes(part.extra);if(part.zip64.length)await this.writeBytes(part.zip64);centralSize+=part.header.length+part.nameBytes.length+part.extra.length+part.zip64.length;}
        const count=this.centralParts.length;const zip64Needed=centralOffset>=0xFFFFFFFF||centralSize>=0xFFFFFFFF||count>=0xFFFF;
        if(zip64Needed){const e=new ArrayBuffer(56);const v=new DataView(e);v.setUint32(0,0x06064b50,true);v.setBigUint64(4,44n,true);v.setUint16(12,45,true);v.setUint16(14,45,true);v.setUint32(16,0,true);v.setUint32(20,0,true);v.setBigUint64(24,BigInt(count),true);v.setBigUint64(32,BigInt(count),true);v.setBigUint64(40,BigInt(centralSize),true);v.setBigUint64(48,BigInt(centralOffset),true);await this.writeBytes(new Uint8Array(e));const loc=new ArrayBuffer(20);const lv=new DataView(loc);lv.setUint32(0,0x07064b50,true);lv.setUint32(4,0,true);lv.setBigUint64(8,BigInt(this.offset-56),true);lv.setUint32(16,1,true);await this.writeBytes(new Uint8Array(loc));}
        const end=new ArrayBuffer(22);const v=new DataView(end);v.setUint32(0,0x06054b50,true);v.setUint16(4,0,true);v.setUint16(6,0,true);v.setUint16(8,count>=0xFFFF?0xFFFF:count,true);v.setUint16(10,count>=0xFFFF?0xFFFF:count,true);v.setUint32(12,centralSize>=0xFFFFFFFF?0xFFFFFFFF:centralSize,true);v.setUint32(16,centralOffset>=0xFFFFFFFF?0xFFFFFFFF:centralOffset,true);v.setUint16(20,0,true);
        await this.writeBytes(new Uint8Array(end));await this.writer.close();
      }
    };
    return writer;
  }
  function buildZipUnicodeExtra(nameBytes) {
    const extra=new Uint8Array(9+nameBytes.length);const view=new DataView(extra.buffer);
    view.setUint16(0,0x7075,true);view.setUint16(2,5+nameBytes.length,true);extra[4]=1;view.setUint32(5,crc32Bytes(nameBytes),true);extra.set(nameBytes,9);return extra;
  }
  const ZIP_CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let value = n;
      for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
      table[n] = value >>> 0;
    }
    return table;
  })();
  function crc32Bytes(bytes) {
    let crc=0xffffffff;
    for(let i=0;i<bytes.length;i++) crc=ZIP_CRC32_TABLE[(crc^bytes[i])&0xff]^(crc>>>8);
    return (crc^0xffffffff)>>>0;
  }
  async function calculateBlobCrc32(blob, signal = null, onProgress = null) {
    const reader=blob.stream().getReader();let crc=0xffffffff;let processed=0;let lastReported=0;
    try {
      while(true){
        if(signal?.aborted)throw new Error('Queue item was paused or cancelled.');
        const part=await reader.read();if(part.done)break;
        for(let i=0;i<part.value.length;i++) crc=ZIP_CRC32_TABLE[(crc^part.value[i])&0xff]^(crc>>>8);
        processed += part.value.length;
        if(onProgress && blob.size > 0) {
          const fraction=Math.min(1,processed/blob.size);
          if(fraction>=lastReported+0.05||fraction>=1){lastReported=fraction;await onProgress(fraction);}
        }
      }
    } finally { if(signal?.aborted)try{await reader.cancel();}catch{} }
    return (crc^0xffffffff)>>>0;
  }
  function zipEntryName(item, includeRoot) {
    let name=String(item.filename||'media');
    while(name.startsWith('/')) name=name.slice(1);
    const root=String(item.rootName||'').split('/').filter(Boolean).join('/');
    if(!includeRoot&&root&&name.startsWith(root+'/'))name=name.slice(root.length+1);
    return name||'media';
  }
  async function processZipTasks(tasks, pickerPromise) {
    if (!tasks.length) return;
    if (!pickerPromise) throw new Error('ZIP saving is unavailable in this browser.');
    const includeRoot=new Set(tasks.map(item=>item.rootName||'')).size>1;
    const pickerResult=await pickerPromise;
    if(pickerResult?.error)throw pickerResult.error;
    const handle=pickerResult?.handle || pickerResult;
    let zipWriter=null;
    let stagingFile=null;
    const job={cancelled:false};activeZipJob=job;
    const successful=[];
    const historyStartedIds=new Set();
    const usedZipNames=new Set();
    const pending=new Map();
    let nextIndex=0;
    const prefetchLimit=3;

    async function prepareZipItem(item) {
      activeRunnerIds.add(item.id);
      let historyStarted=false;
      try {
        const latest=await getTaskNow(item.id);
        if(!latest||latest.status!=='queued')return {item,skip:true};
        await patchTask(item.id,{status:'processing',progress:0,attempts:(latest.attempts||0)+1,error:null,downloadId:null});
        await beginHistory(item);historyStarted=true;historyStartedIds.add(item.id);
        const blob=await fetchTaskBlob(item,fraction=>patchTask(item.id,{progress:Math.min(25,Math.floor(fraction*25))}),true);
        let sourceBlob=blob;
        if(!sourceBlob){
          const controller=new AbortController();activeControllers.set(item.id,controller);
          try{sourceBlob=await fetchQueueSourceBlob(item.media||{url:item.url,type:item.type||'image'},controller.signal,fraction=>patchTask(item.id,{progress:Math.min(25,Math.floor(fraction*25))}),true);}
          finally{activeControllers.delete(item.id);}
        }
        if(!sourceBlob?.size)throw new Error('Empty media response.');
        const state=await getTaskNow(item.id);
        if(!state||state.status==='cancelled'||state.status==='paused'){
          if(state?.status==='cancelled'&&historyStarted)await cancelHistory(item);
          activeRunnerIds.delete(item.id);
          return {item,skip:true};
        }
        if(runnerStopRequested||job.cancelled){
          if(state.status==='processing')await patchTask(item.id,{status:'queued',progress:0,downloadId:null});
          if(historyStarted)await cancelHistory(item);
          activeRunnerIds.delete(item.id);
          return {item,skip:true,stopped:true};
        }
        return {item,blob:sourceBlob,historyStarted};
      } catch(error) {
        const latest=await getTaskNow(item.id).catch(()=>null);
        if(latest?.status==='cancelled'||latest?.status==='paused'){
          if(latest.status==='cancelled'&&historyStarted)await cancelHistory(item);
        } else if(runnerStopRequested||error?.name==='AbortError'){
          if(latest?.status==='processing')await patchTask(item.id,{status:'queued',progress:0,downloadId:null});
        } else {
          await patchTask(item.id,{status:'failed',error:String(error?.message||error),downloadId:null});
          if(historyStarted)await finishHistory(item,false,zipEntryName(item,includeRoot),String(error?.message||error));
        }
        activeRunnerIds.delete(item.id);
        return {item,skip:true,error};
      }
    }

    function schedulePrefetch() {
      while(!runnerStopRequested&&!job.cancelled&&pending.size<prefetchLimit&&nextIndex<tasks.length){
        const item=tasks[nextIndex++];
        pending.set(item.id,prepareZipItem(item));
      }
    }

    try {
      schedulePrefetch();
      for(const item of tasks){
        if(runnerStopRequested||job.cancelled)break;
        const taskPromise=pending.get(item.id);
        if(!taskPromise)break;
        const prepared=await taskPromise;
        pending.delete(item.id);
        schedulePrefetch();
        if(prepared.skip)continue;
        const latest=await getTaskNow(item.id);
        if(!latest||latest.status==='cancelled'||latest.status==='paused'){
          if(latest?.status==='cancelled'&&prepared.historyStarted)await cancelHistory(item);
          activeRunnerIds.delete(item.id);
          continue;
        }
        if(runnerStopRequested||job.cancelled){
          if(latest.status==='processing')await patchTask(item.id,{status:'queued',progress:0,downloadId:null});
          activeRunnerIds.delete(item.id);
          break;
        }
        if(!zipWriter){
          stagingFile=await createQueueZipStagingFile();
          zipWriter=buildQueueZipWriter(()=>(stagingFile?.handle||handle).createWritable(),job);
        }
        let name=zipEntryName(item,includeRoot);
        if(usedZipNames.has(name)){
          const slash=name.lastIndexOf('/');const folder=slash>=0?name.slice(0,slash+1):'';const leaf=slash>=0?name.slice(slash+1):name;
          const dot=leaf.lastIndexOf('.');const stem=dot>0?leaf.slice(0,dot):leaf;const ext=dot>0?leaf.slice(dot):'';
          let suffix=2;let candidate=folder+stem+' ('+suffix+')'+ext;
          while(usedZipNames.has(candidate)){suffix++;candidate=folder+stem+' ('+suffix+')'+ext;}
          name=candidate;
        }
        usedZipNames.add(name);
        let lastWriteProgress=0;
        activeZipWritingIds.add(item.id);
        try {
          await zipWriter.addFile(name,prepared.blob,null,async fraction=>{
            const progress=Math.min(95,Math.floor(25+fraction*70));
            if(progress>=lastWriteProgress+5||progress===95){lastWriteProgress=progress;await patchTask(item.id,{progress});}
          });
        } catch(error) {
          if(error?.queueZipWrite){
            const state=await getTaskNow(item.id).catch(()=>null);
            if(state?.status==='cancelled'){
              if(prepared.historyStarted)await finishHistory(item,false,name,(queueUiLabels[language]||queueUiLabels.en).cancelled);
              error.queueZipControl=true;
            } else if(state?.status==='paused') error.queueZipControl=true;
            else if(state?.status==='processing'){
              await patchTask(item.id,{status:runnerStopRequested?'queued':'failed',progress:0,downloadId:null,error:runnerStopRequested?null:String(error?.message||error)});
              if(prepared.historyStarted&&!runnerStopRequested)await finishHistory(item,false,name,String(error?.message||error));
            }
          }
          throw error;
        } finally { activeZipWritingIds.delete(item.id); }
        await patchTask(item.id,{progress:95});
        successful.push({item,historyStarted:prepared.historyStarted,entryName:name});
      }
      if(pending.size)await Promise.allSettled(Array.from(pending.values()));
      if(!zipWriter){
        if(runnerStopRequested||job.cancelled)for(const item of tasks)if(historyStartedIds.has(item.id))await cancelHistory(item);
        return;
      }
      if(!successful.length||runnerStopRequested||job.cancelled)throw new Error('ZIP creation was stopped or no files could be added.');
      await zipWriter.finalize();
      if(runnerStopRequested||job.cancelled)throw new Error('ZIP creation was stopped before saving.');
      if(stagingFile)await commitQueueStagedZip(stagingFile.handle,handle);
      for(const entry of successful){
        const state=await getTaskNow(entry.item.id);
        if(state?.status==='cancelled'){
          if(entry.historyStarted)await finishHistory(entry.item,false,entry.entryName,(queueUiLabels[language]||queueUiLabels.en).cancelled);
        } else {
          await patchTask(entry.item.id,{status:'completed',progress:100,error:null});
          if(entry.historyStarted)await finishHistory(entry.item,true,entry.entryName,null);
        }
        activeRunnerIds.delete(entry.item.id);
      }
    } catch(error) {
      job.cancelled=true;
      for(const controller of activeControllers.values())controller.abort();
      if(pending.size)await Promise.allSettled(Array.from(pending.values()));
      if(zipWriter?.writer)try{await zipWriter.writer.abort();}catch{}
      for(const entry of successful){
        const latest=await getTaskNow(entry.item.id).catch(()=>null);
        if(latest?.status==='processing')await patchTask(entry.item.id,{status:'queued',progress:0,downloadId:null});
        activeRunnerIds.delete(entry.item.id);
      }
      for(const item of tasks) {
        if(!historyStartedIds.has(item.id))continue;
        if(runnerStopRequested||job.cancelled)await cancelHistory(item);
        else await finishHistory(item,false,zipEntryName(item,includeRoot),String(error?.message||error));
      }
      if(!runnerStopRequested&&!error?.queueZipControl)throw error;
    } finally {
      if(pending.size)await Promise.allSettled(Array.from(pending.values()));
      if(stagingFile)await removeQueueZipStagingFile(stagingFile);
      activeZipJob=null;
    }
  }

  async function runQueue(pickerPromise) {
    if(runnerActive)return;
    if(!queueLoaded)return;
    runnerActive=true;runnerStopRequested=false;
    if(queueRefreshTimer)clearInterval(queueRefreshTimer);
    queueRefreshTimer=setInterval(async()=>{if(!runnerActive||queueRefreshInFlight)return;queueRefreshInFlight=true;try{await refresh();}catch(error){console.warn('[Universal Queue] Progress refresh failed:',error);}finally{queueRefreshInFlight=false;}},1200);
    $('startQueueBtn').disabled=true;$('stopQueueBtn').disabled=false;
    $('managerNotice').textContent=(queueUiLabels[language]||queueUiLabels.en).running;
    $('queueList').classList.add('queue-running');
    refresh().catch(error=>console.warn('[Universal Queue] Initial running-state refresh failed:',error));
    try {
      const initial=await queueItemsNow();
      const zipTasks=initial.filter(item=>item.status==='queued'&&item.saveMode==='zip');
      let zipPicker=pickerPromise;
      if(zipTasks.length){
        if(!zipPicker)throw new Error('ZIP saving is unavailable or the queue needs to be refreshed.');
        const pickerResult=await zipPicker;
        if(pickerResult?.error)throw pickerResult.error;
        zipPicker=Promise.resolve(pickerResult.handle || pickerResult);
      }
      const folderItems=initial.filter(item=>item.status==='queued'&&item.saveMode!=='zip');
      const claimedFolderIds=new Set();
      const folderWorker=async()=>{
        while(!runnerStopRequested){
          const current=await queueItemsNow();
          const next=current.find(item=>item.status==='queued'&&item.saveMode!=='zip'&&!claimedFolderIds.has(item.id));
          if(!next)return;
          claimedFolderIds.add(next.id);
          await processFolderTask(next);
        }
      };
      await Promise.all(Array.from({length:Math.min(4,folderItems.length)},()=>folderWorker()));
      if(!runnerStopRequested&&zipTasks.length)await processZipTasks(zipTasks,zipPicker);
      await refresh();
    } catch(error) {
      $('managerNotice').textContent=String(error?.message||error);
    } finally {
      runnerActive=false;
      if(queueRefreshTimer){clearInterval(queueRefreshTimer);queueRefreshTimer=null;}
      $('startQueueBtn').disabled=!queueLoaded;$('stopQueueBtn').disabled=true;
      $('queueList').classList.remove('queue-running');
      const response=await send({action:'releaseQueueRunner',ids:Array.from(activeRunnerIds)});
      await refresh();
    }
  }
  function startQueueFromClick() {
    if(runnerActive||!queueLoaded)return;
    const zipTasks=queueCache.filter(item=>item.status==='queued'&&item.saveMode==='zip');
    let pickerPromise=null;
    if(zipTasks.length&&window.showSaveFilePicker){
      const name=zipTasks.every(item=>item.rootName===zipTasks[0].rootName)?zipTasks[0].rootName:(queueUiLabels[language]||queueUiLabels.en).zipName;
      try{pickerPromise=window.showSaveFilePicker({suggestedName:(name||'queued_media')+'.zip',types:[{description:'ZIP Archive',accept:{'application/zip':['.zip']}}]}).then(handle=>({handle}),error=>({error}));}
      catch(error){$('managerNotice').textContent=String(error?.message||error);return;}
    }
    runQueue(pickerPromise);
  }
  function stopQueueFromClick() {
    runnerStopRequested=true;
    if(activeZipJob)activeZipJob.cancelled=true;
    for(const controller of activeControllers.values())controller.abort();
    $('stopQueueBtn').disabled=true;
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }
  function groupQueueItems(items) {
    const groups = new Map();
    for (const item of items) {
      const key = item.batchId || item.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    return Array.from(groups.entries()).map(([id, tasks]) => {
      const counts = {};
      for (const task of tasks) counts[task.status] = (counts[task.status] || 0) + 1;
      const status = counts.processing ? 'processing'
        : counts.paused ? 'paused'
        : counts.failed ? 'failed'
        : counts.queued ? 'queued'
        : counts.cancelled ? 'cancelled' : 'completed';
      const progress = Math.round(tasks.reduce((sum, task) => sum + (Number(task.progress) || 0), 0) / Math.max(1, tasks.length));
      return { id, tasks, counts, status, progress, createdAt: Math.min(...tasks.map(task => task.createdAt || Date.now())) };
    }).sort((a,b) => b.createdAt - a.createdAt);
  }
  async function refresh() {
    if (refreshInFlight) { refreshPending = true; return; }
    refreshInFlight = true;
    try {
    const list = $('queueList');
    const response = await send({action:'getDownloadQueue'});
    if (!response.success) {
      queueLoaded = false;
      $('startQueueBtn').disabled = true;
      lastRenderedQueueStructure = null;
      list.innerHTML = '<div class="empty">' + escapeHtml(tr('loadError')) + '<br><small>' + escapeHtml(response.error || '') + '</small></div>';
      return;
    }
    queueLoaded = true;
    if (!runnerActive) $('startQueueBtn').disabled = false;
    const items = Array.isArray(response.items) ? response.items : [];
    queueCache = items;
    const groups = groupQueueItems(items);
    $('totalCount').textContent = groups.length;
    $('queuedCount').textContent = groups.filter(group => group.counts.queued || group.counts.paused).length;
    $('doneCount').textContent = groups.filter(group => group.counts.completed && group.counts.completed === group.tasks.length).length;
    $('failedCount').textContent = groups.filter(group => group.counts.failed).length;
    const overallUnits = items.reduce((sum, item) => {
      const terminal = ['completed','failed','cancelled'].includes(item.status);
      return sum + (terminal ? 100 : Math.max(0, Math.min(100, Number(item.progress) || 0)));
    }, 0);
    const overallProgress = items.length ? Math.round(overallUnits / items.length) : 0;
    const completedTasks = items.filter(item => item.status === 'completed').length;
    const activeTasks = items.filter(item => item.status === 'processing').length;
    $('overallProgressBar').style.width = overallProgress + '%';
    $('overallProgressTrack').setAttribute('aria-valuenow', String(overallProgress));
    const overallCountText=(translations[language]||translations.en).overallCount
      .replace('{done}',String(completedTasks)).replace('{active}',String(activeTasks)).replace('{total}',String(items.length));
    $('overallProgressText').textContent = items.length ? overallCountText + ' · ' + overallProgress + '%' : '0 / 0 · 0%';
    if (!groups.length) {
      lastRenderedQueueStructure = null;
      list.innerHTML = '<div class="empty">' + escapeHtml(tr('empty')) + '<br>' + escapeHtml(tr('emptyHint')) + '</div>';
      return;
    }
    const statusLabels = {queued:tr('queued'),processing:tr('processing'),completed:tr('completed'),failed:tr('errors'),cancelled:tr('cancelled'),paused:tr('paused')};
    const labels = actionLabels[language] || actionLabels.en;
    const structureKey = JSON.stringify({language,runnerActive,groups:groups.map(group=>({
      id:group.id,status:group.status,counts:group.counts,
      tasks:group.tasks.map(task=>[task.id,task.status,task.error||'',task.rootName||'',task.sourceSite||'',task.saveMode||''])
    }))});
    if (structureKey === lastRenderedQueueStructure) {
      for (const group of groups) {
        const card = Array.from(list.querySelectorAll('.item[data-group-id]')).find(node => node.dataset.groupId === String(group.id));
        if (!card) continue;
        const progress = group.counts.completed === group.tasks.length ? 100 : group.progress;
        const track = card.querySelector('.item-progress-track');
        const bar = card.querySelector('.item-progress-bar');
        const progressLabel = card.querySelector('.progress-label');
        if (track) track.setAttribute('aria-valuenow', String(progress));
        if (bar) bar.style.width = progress + '%';
        if (progressLabel) progressLabel.textContent = progress + '%';
      }
      return;
    }
    lastRenderedQueueStructure = structureKey;
    list.innerHTML = groups.map(group => {
      const tasks = group.tasks;
      const first = tasks[0];
      const count = tasks.length;
      const root = first.rootName || first.sourceSite || first.filename || tr('media');
      const modes = [...new Set(tasks.map(task => task.saveMode === 'zip' ? 'ZIP' : displayLabel('folder')))].join(' + ');
      const sites = [...new Set(tasks.map(task => task.sourceSite).filter(Boolean))].join(', ');
      const when = group.createdAt ? new Date(group.createdAt).toLocaleString(language) : '';
      const progressText = group.counts.completed === count ? '100%' : group.progress + '%';
      const mediaCount = count + ' ' + displayLabel('countMedia');
      const meta = [mediaCount, modes, sites, when].filter(Boolean).join(' · ');
      const buttons = [];
      const removable = tasks.filter(task => ['queued','completed','failed','cancelled'].includes(task.status));
      if (!runnerActive && removable.length === count && !tasks.some(task => activeZipWritingIds.has(task.id))) {
        buttons.push('<button class="secondary" data-batch-action="remove" data-batch-id="' + escapeHtml(group.id) + '">' + escapeHtml(labels.remove) + '</button>');
      }
      const error = tasks.find(task => task.error)?.error;
      const statusText = group.counts.completed === count ? statusLabels.completed
        : (group.counts.processing && group.counts.failed
          ? (translations[language]||translations.en).mixedErrors.replace('{count}',String(group.counts.failed))
          : (group.counts.completed ? statusLabels[group.status] + ' · ' + group.counts.completed + '/' + count : statusLabels[group.status]));
      return '<article class="item" data-group-id="' + escapeHtml(group.id) + '"><div><div class="filename">' + escapeHtml(root) + ' — ' + escapeHtml(mediaCount) + '</div><div class="meta">' + escapeHtml(meta) + (meta ? ' · ' : '') + '<span class="progress-label">' + escapeHtml(progressText) + '</span></div>' + (error ? '<div class="meta">' + escapeHtml(error) + '</div>' : '') + '</div><div class="status ' + escapeHtml(group.status) + '">' + escapeHtml(statusText || '') + '</div><div class="item-progress"><div class="item-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + group.progress + '"><div class="item-progress-bar" style="width:' + group.progress + '%"></div></div></div><div class="item-actions">' + buttons.join('') + '</div></article>';
    }).join('');
    } finally {
      refreshInFlight = false;
      if (refreshPending) {
        refreshPending = false;
        setTimeout(() => refresh().catch(error => console.warn('[Universal Queue] Deferred refresh failed:', error)), 0);
      }
    }
  }
  async function init() {
    try {
      const settings = await chrome.storage.local.get({language:'auto'});
      language = settings.language === 'auto' ? detectLanguage() : (translations[settings.language] ? settings.language : 'en');
    } catch { language = detectLanguage(); }
    applyLanguage();
    await refresh();
  }
  $('queueList').addEventListener('click', async event => {
    const button = event.target.closest('button[data-batch-action="remove"][data-batch-id]');
    if (!button || button.disabled || runnerActive) return;
    const batchId = button.dataset.batchId;
    const group = groupQueueItems(queueCache).find(entry => entry.id === batchId);
    if (!group) return;
    button.disabled = true;
    const eligible = group.tasks.filter(task =>
      ['queued','completed','failed','cancelled'].includes(task.status) && !activeZipWritingIds.has(task.id)
    );
    const response = await send({action:'removeDownloadQueueItems',ids:eligible.map(task => task.id)});
    if (!response.success) $('managerNotice').textContent = response.error || displayLabel('actionFailed');
    await refresh();
  });
  $('startQueueBtn').addEventListener('click', startQueueFromClick);
  $('stopQueueBtn').addEventListener('click', stopQueueFromClick);
  window.addEventListener('beforeunload', () => {
    runnerStopRequested = true;
    if (activeZipJob) activeZipJob.cancelled = true;
    for (const controller of activeControllers.values()) controller.abort();
    chrome.runtime.sendMessage({action:'releaseQueueRunner',ids:Array.from(activeRunnerIds)});
  });
  $('refreshBtn').addEventListener('click', refresh);
  $('clearBtn').addEventListener('click', async () => {
    const response = await send({action:'clearFinishedDownloadQueue'});
    if (!response.success) { $('queueList').innerHTML = '<div class="empty">' + escapeHtml(tr('loadError')) + '</div>'; return; }
    await refresh();
  });
  chrome.runtime.onMessage.addListener(message => { if (message?.action === 'downloadQueueChanged') refresh(); });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.language) init();
  });
  init();
  setInterval(() => { if (!runnerActive) refresh(); }, 5000);
})();