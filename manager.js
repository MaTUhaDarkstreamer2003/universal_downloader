(() => {
  const $ = id => document.getElementById(id);
  const notices = {
    ru:"Менеджер управляет загрузками после передачи браузеру: пауза, продолжение, отмена и возобновление прерванных загрузок, если браузер это поддерживает. Получение и обработка медиа пока выполняются в панели расширения.",
    en:"The manager can pause, resume and cancel downloads after they are handed to the browser. Interrupted downloads can be resumed when the browser allows it. Media fetching and processing still run in the extension panel.",
    de:"Nach der Übergabe an den Browser kann der Manager Downloads pausieren, fortsetzen und abbrechen. Unterbrochene Downloads lassen sich fortsetzen, wenn der Browser dies unterstützt. Abruf und Verarbeitung laufen weiterhin im Erweiterungsfenster.",
    fr:"Après le transfert au navigateur, le gestionnaire peut mettre les téléchargements en pause, les reprendre ou les annuler. Les téléchargements interrompus peuvent être repris si le navigateur le permet. La récupération et le traitement des médias restent dans le panneau.",
    es:"Tras entregar las descargas al navegador, el gestor puede pausarlas, reanudarlas y cancelarlas. Las descargas interrumpidas se pueden reanudar si el navegador lo permite. La obtención y el procesamiento de medios siguen en el panel.",
    ja:"ブラウザーへの引き渡し後、管理者はダウンロードの一時停止、再開、キャンセルを行えます。ブラウザーが対応していれば、中断したダウンロードも再開できます。メディアの取得と処理は引き続き拡張機能パネルで行われます。",
    zh:"下载交给浏览器后，管理器可以暂停、继续或取消任务。如果浏览器支持，也可以恢复中断的下载。媒体获取和处理仍在扩展程序面板中进行。",
    ko:"브라우저로 전달된 다운로드는 관리자에서 일시중지, 재개 및 취소할 수 있습니다. 브라우저가 지원하면 중단된 다운로드도 재개할 수 있습니다. 미디어 가져오기와 처리는 계속 확장 프로그램 패널에서 수행됩니다.",
    pl:"Po przekazaniu pobierania do przeglądarki menedżer może je wstrzymywać, wznawiać i anulować. Przerwane pobieranie można wznowić, jeśli przeglądarka na to pozwala. Pobieranie źródeł i przetwarzanie mediów nadal odbywa się w panelu rozszerzenia.",
    pt:"Depois que os downloads são enviados ao navegador, o gestor pode pausá-los, retomá-los e cancelá-los. Downloads interrompidos podem ser retomados se o navegador permitir. A obtenção e o processamento de mídia continuam no painel da extensão."
  };
  const translations = {"ru":{"managerTooltip":"Очередь загрузок","title":"Очередь загрузок","subtitle":"Очередь и история задач","refresh":"Обновить","clear":"Очистить завершённые","total":"Всего","queued":"В очереди","processing":"Загружается","completed":"Завершено","errors":"Ошибки","empty":"Очередь пока пуста.","emptyHint":"Запустите загрузку из панели расширения — её статус появится здесь.","loadError":"Не удалось получить очередь.","description":"Задачи появятся здесь после передачи файлов браузеру.","cancelled":"Отменено","paused":"Приостановлено","media":"Медиа","source":"Источник"},"en":{"managerTooltip":"Download Queue","title":"Download Queue","subtitle":"Queue and task history","refresh":"Refresh","clear":"Clear finished","total":"Total","queued":"Queued","processing":"Downloading","completed":"Completed","errors":"Errors","empty":"The queue is empty.","emptyHint":"Start a download from the extension panel and its status will appear here.","loadError":"Could not load the queue.","description":"Tasks appear here after files are handed over to the browser.","cancelled":"Cancelled","paused":"Paused","media":"Media","source":"Source"},"de":{"managerTooltip":"Download-Warteschlange","title":"Download-Warteschlange","subtitle":"Warteschlange und Aufgabenverlauf","refresh":"Aktualisieren","clear":"Abgeschlossene löschen","total":"Gesamt","queued":"In Warteschlange","processing":"Wird heruntergeladen","completed":"Abgeschlossen","errors":"Fehler","empty":"Die Warteschlange ist leer.","emptyHint":"Starte einen Download im Erweiterungsfenster; sein Status erscheint hier.","loadError":"Warteschlange konnte nicht geladen werden.","description":"Aufgaben erscheinen hier, sobald Dateien an den Browser übergeben werden.","cancelled":"Abgebrochen","paused":"Pausiert","media":"Medien","source":"Quelle"},"fr":{"managerTooltip":"File de téléchargements","title":"File de téléchargements","subtitle":"File d’attente et historique","refresh":"Actualiser","clear":"Effacer les tâches terminées","total":"Total","queued":"En attente","processing":"Téléchargement","completed":"Terminé","errors":"Erreurs","empty":"La file d’attente est vide.","emptyHint":"Lancez un téléchargement depuis le panneau de l’extension ; son état apparaîtra ici.","loadError":"Impossible de charger la file d’attente.","description":"Les tâches apparaissent ici lorsque les fichiers sont transmis au navigateur.","cancelled":"Annulé","paused":"En pause","media":"Média","source":"Source"},"es":{"managerTooltip":"Cola de descargas","title":"Cola de descargas","subtitle":"Cola e historial de tareas","refresh":"Actualizar","clear":"Borrar completadas","total":"Total","queued":"En cola","processing":"Descargando","completed":"Completadas","errors":"Errores","empty":"La cola está vacía.","emptyHint":"Inicia una descarga desde el panel de la extensión y su estado aparecerá aquí.","loadError":"No se pudo cargar la cola.","description":"Las tareas aparecen aquí cuando los archivos se envían al navegador.","cancelled":"Cancelada","paused":"En pausa","media":"Medios","source":"Origen"},"ja":{"managerTooltip":"ダウンロードキュー","title":"ダウンロードキュー","subtitle":"キューとタスク履歴","refresh":"更新","clear":"完了項目を削除","total":"合計","queued":"待機中","processing":"ダウンロード中","completed":"完了","errors":"エラー","empty":"キューは空です。","emptyHint":"拡張機能のパネルからダウンロードを開始すると、ここに状態が表示されます。","loadError":"キューを読み込めませんでした。","description":"ファイルがブラウザーに渡されると、ここにタスクが表示されます。","cancelled":"キャンセル","paused":"一時停止","media":"メディア","source":"ソース"},"zh":{"managerTooltip":"下载队列","title":"下载队列","subtitle":"队列与任务历史","refresh":"刷新","clear":"清除已完成","total":"总计","queued":"排队中","processing":"正在下载","completed":"已完成","errors":"错误","empty":"队列为空。","emptyHint":"从扩展程序面板开始下载，状态将显示在这里。","loadError":"无法加载队列。","description":"文件交给浏览器后，相关任务会显示在这里。","cancelled":"已取消","paused":"已暂停","media":"媒体","source":"来源"},"ko":{"managerTooltip":"다운로드 대기열","title":"다운로드 대기열","subtitle":"대기열 및 작업 기록","refresh":"새로고침","clear":"완료 항목 지우기","total":"전체","queued":"대기 중","processing":"다운로드 중","completed":"완료","errors":"오류","empty":"대기열이 비어 있습니다.","emptyHint":"확장 프로그램 패널에서 다운로드를 시작하면 상태가 여기에 표시됩니다.","loadError":"대기열을 불러오지 못했습니다.","description":"파일이 브라우저로 전달되면 작업이 여기에 표시됩니다.","cancelled":"취소됨","paused":"일시중지","media":"미디어","source":"출처"},"pl":{"managerTooltip":"Kolejka pobierania","title":"Kolejka pobierania","subtitle":"Kolejka i historia zadań","refresh":"Odśwież","clear":"Wyczyść ukończone","total":"Łącznie","queued":"W kolejce","processing":"Pobieranie","completed":"Ukończone","errors":"Błędy","empty":"Kolejka jest pusta.","emptyHint":"Uruchom pobieranie z panelu rozszerzenia, a jego status pojawi się tutaj.","loadError":"Nie udało się wczytać kolejki.","description":"Zadania pojawią się tutaj po przekazaniu plików do przeglądarki.","cancelled":"Anulowano","paused":"Wstrzymano","media":"Media","source":"Źródło"},"pt":{"managerTooltip":"Fila de downloads","title":"Fila de downloads","subtitle":"Fila e histórico de tarefas","refresh":"Atualizar","clear":"Limpar concluídos","total":"Total","queued":"Na fila","processing":"Baixando","completed":"Concluídos","errors":"Erros","empty":"A fila está vazia.","emptyHint":"Inicie um download no painel da extensão e o status aparecerá aqui.","loadError":"Não foi possível carregar a fila.","description":"As tarefas aparecem aqui quando os arquivos são enviados ao navegador.","cancelled":"Cancelado","paused":"Pausado","media":"Mídia","source":"Origem"}};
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
  const languageAliases = { 'zh-CN':'zh', 'zh-TW':'zh', 'pt-BR':'pt', 'pt-PT':'pt' };
  function detectLanguage() {
    const raw = chrome.i18n?.getUILanguage?.() || navigator.language || 'en';
    return languageAliases[raw] || languageAliases[raw.replace('_','-')] || raw.split(/[-_]/)[0].toLowerCase();
  }
  function tr(key) { return (translations[language] || translations.en)[key] || translations.en[key] || key; }
  function applyLanguage() {
    document.documentElement.lang = language;
    document.title = tr('title') + ' — Universal Downloader';
    $('pageTitle').textContent = tr('title');
    $('subtitle').textContent = tr('subtitle');
    $('refreshBtn').textContent = tr('refresh');
    $('clearBtn').textContent = tr('clear');
    $('totalLabel').textContent = tr('total');
    $('queuedLabel').textContent = tr('queued');
    $('doneLabel').textContent = tr('completed');
    $('failedLabel').textContent = tr('errors');
    $('managerNotice').textContent = notices[language] || notices.en;
  }
  function send(message) {
    return new Promise(resolve => chrome.runtime.sendMessage(message, response => {
      const runtimeError = chrome.runtime.lastError;
      resolve(runtimeError ? {success:false,error:runtimeError.message} : (response || {success:false,error:'No response from background'}));
    }));
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }
  async function refresh() {
    const list = $('queueList');
    list.innerHTML = '<div class="empty">…</div>';
    const response = await send({action:'getDownloadQueue'});
    if (!response.success) {
      list.innerHTML = '<div class="empty">' + escapeHtml(tr('loadError')) + '<br><small>' + escapeHtml(response.error || '') + '</small></div>';
      return;
    }
    const items = Array.isArray(response.items) ? response.items : [];
    $('totalCount').textContent = items.length;
    $('queuedCount').textContent = items.filter(x => x.status === 'queued' || x.status === 'paused').length;
    $('doneCount').textContent = items.filter(x => x.status === 'completed').length;
    $('failedCount').textContent = items.filter(x => x.status === 'failed').length;
    if (!items.length) {
      list.innerHTML = '<div class="empty">' + escapeHtml(tr('empty')) + '<br>' + escapeHtml(tr('emptyHint')) + '</div>';
      return;
    }
    const statusLabels = {queued:tr('queued'),processing:tr('processing'),completed:tr('completed'),failed:tr('errors'),cancelled:tr('cancelled'),paused:tr('paused')};
    list.innerHTML = items.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(item => {
      const when = item.createdAt ? new Date(item.createdAt).toLocaleString() : '';
      const meta = [item.sourceSite || '', item.type || tr('media'), when, Number.isFinite(item.progress) && item.progress > 0 ? item.progress + '%' : ''].filter(Boolean).join(' · ');
      const buttons = [];
      const canControl = Number.isInteger(item.downloadId);
      const labels = actionLabels[language] || actionLabels.en;
      const unavailableTitle = labels.waitForBrowser;
      if (item.status === 'queued') buttons.push('<button class="secondary" data-action="remove" data-id="' + escapeHtml(item.id) + '">' + escapeHtml((actionLabels[language] || actionLabels.en).remove) + '</button>');
      if (item.status === 'processing') buttons.push('<button class="secondary" data-action="pause" data-id="' + escapeHtml(item.id) + '"' + (canControl ? '' : ' disabled title="' + escapeHtml(unavailableTitle) + '"') + '>' + escapeHtml(labels.pause) + '</button>');
      if (item.status === 'paused') buttons.push('<button class="secondary" data-action="resume" data-id="' + escapeHtml(item.id) + '"' + (canControl ? '' : ' disabled title="' + escapeHtml(unavailableTitle) + '"') + '>' + escapeHtml(labels.resume) + '</button>');
      if (item.status === 'failed' && item.canResume && canControl) buttons.push('<button class="secondary" data-action="retry" data-id="' + escapeHtml(item.id) + '">' + escapeHtml(labels.retry) + '</button>');
      if (['processing','paused'].includes(item.status)) buttons.push('<button class="secondary" data-action="cancel" data-id="' + escapeHtml(item.id) + '"' + (canControl ? '' : ' disabled title="' + escapeHtml(unavailableTitle) + '"') + '>' + escapeHtml(labels.cancel) + '</button>');
      if (['completed','failed','cancelled'].includes(item.status)) buttons.push('<button class="secondary" data-action="remove" data-id="' + escapeHtml(item.id) + '">' + escapeHtml((actionLabels[language] || actionLabels.en).remove) + '</button>');
      return '<article class="item"><div><div class="filename">' + escapeHtml(item.filename || item.title || item.url || tr('media')) + '</div><div class="meta">' + escapeHtml(meta) + '</div>' + (item.error ? '<div class="meta">' + escapeHtml(item.error) + '</div>' : '') + '</div><div class="status ' + escapeHtml(item.status) + '">' + escapeHtml(statusLabels[item.status] || item.status || '') + '</div><div class="item-actions">' + buttons.join('') + '</div></article>';
    }).join('');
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
    const button = event.target.closest('button[data-action][data-id]');
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    button.disabled = true;
    const messageAction = action === 'remove' ? 'removeDownloadQueueItem' : action + 'DownloadQueueItem';
    const response = await send({ action: messageAction, id });
    if (!response.success) $('managerNotice').textContent = response.error || 'Action failed.';
    await refresh();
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
  setInterval(refresh, 5000);
})();