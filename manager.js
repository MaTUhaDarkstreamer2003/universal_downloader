(() => {
  const $ = id => document.getElementById(id);
  const notices = {"ru":"Пока менеджер только отображает загрузки, переданные браузеру. Получение и обработка медиа всё ещё выполняются в панели расширения; самостоятельное выполнение очереди и восстановление задач — следующие этапы.","en":"For now, the manager only displays downloads handed over to the browser. Fetching and processing still run in the extension panel; independent queue execution and task recovery are planned next.","de":"Der Manager zeigt derzeit nur Downloads an, die an den Browser übergeben wurden. Abruf und Verarbeitung laufen weiterhin im Erweiterungsfenster; eine eigenständige Warteschlange und Wiederherstellung folgen später.","fr":"Pour le moment, le gestionnaire affiche uniquement les téléchargements transmis au navigateur. La récupération et le traitement restent dans le panneau ; l’exécution autonome de la file et la reprise viendront ensuite.","es":"Por ahora, el gestor solo muestra las descargas entregadas al navegador. La obtención y el procesamiento siguen en el panel; la ejecución independiente de la cola y la recuperación llegarán después.","ja":"現在、マネージャーにはブラウザーに渡されたダウンロードのみ表示されます。取得と処理は拡張機能パネルで行われ、キューの独立実行と復旧は今後追加されます。","zh":"目前，管理器仅显示已交给浏览器的下载。获取和处理仍在扩展面板中进行；独立队列执行和任务恢复将在后续实现。","ko":"현재 관리자는 브라우저로 전달된 다운로드만 표시합니다. 가져오기와 처리는 확장 프로그램 패널에서 계속 수행되며, 독립 대기열 실행과 복구는 이후 추가됩니다.","pl":"Obecnie menedżer pokazuje tylko pobieranie przekazane przeglądarce. Pobieranie źródeł i przetwarzanie nadal odbywa się w panelu rozszerzenia; niezależna kolejka i odzyskiwanie zadań pojawią się później.","pt":"Por enquanto, o gestor mostra apenas downloads enviados ao navegador. A obtenção e o processamento continuam no painel da extensão; a execução independente da fila e a recuperação serão adicionadas depois."};
  const translations = {"ru":{"managerTooltip":"Менеджер загрузок","title":"Менеджер загрузок","subtitle":"Очередь и история задач","refresh":"Обновить","clear":"Очистить завершённые","total":"Всего","queued":"В очереди","processing":"Загружается","completed":"Завершено","errors":"Ошибки","empty":"Очередь пока пуста.","emptyHint":"Запустите загрузку из панели расширения — её статус появится здесь.","loadError":"Не удалось получить очередь.","description":"Задачи появятся здесь после передачи файлов браузеру.","cancelled":"Отменено","paused":"Приостановлено","media":"Медиа","source":"Источник"},"en":{"managerTooltip":"Download Manager","title":"Download Manager","subtitle":"Queue and task history","refresh":"Refresh","clear":"Clear finished","total":"Total","queued":"Queued","processing":"Downloading","completed":"Completed","errors":"Errors","empty":"The queue is empty.","emptyHint":"Start a download from the extension panel and its status will appear here.","loadError":"Could not load the queue.","description":"Tasks appear here after files are handed over to the browser.","cancelled":"Cancelled","paused":"Paused","media":"Media","source":"Source"},"de":{"managerTooltip":"Download-Manager","title":"Download-Manager","subtitle":"Warteschlange und Aufgabenverlauf","refresh":"Aktualisieren","clear":"Abgeschlossene löschen","total":"Gesamt","queued":"In Warteschlange","processing":"Wird heruntergeladen","completed":"Abgeschlossen","errors":"Fehler","empty":"Die Warteschlange ist leer.","emptyHint":"Starte einen Download im Erweiterungsfenster; sein Status erscheint hier.","loadError":"Warteschlange konnte nicht geladen werden.","description":"Aufgaben erscheinen hier, sobald Dateien an den Browser übergeben werden.","cancelled":"Abgebrochen","paused":"Pausiert","media":"Medien","source":"Quelle"},"fr":{"managerTooltip":"Gestionnaire de téléchargements","title":"Gestionnaire de téléchargements","subtitle":"File d’attente et historique","refresh":"Actualiser","clear":"Effacer les tâches terminées","total":"Total","queued":"En attente","processing":"Téléchargement","completed":"Terminé","errors":"Erreurs","empty":"La file d’attente est vide.","emptyHint":"Lancez un téléchargement depuis le panneau de l’extension ; son état apparaîtra ici.","loadError":"Impossible de charger la file d’attente.","description":"Les tâches apparaissent ici lorsque les fichiers sont transmis au navigateur.","cancelled":"Annulé","paused":"En pause","media":"Média","source":"Source"},"es":{"managerTooltip":"Gestor de descargas","title":"Gestor de descargas","subtitle":"Cola e historial de tareas","refresh":"Actualizar","clear":"Borrar completadas","total":"Total","queued":"En cola","processing":"Descargando","completed":"Completadas","errors":"Errores","empty":"La cola está vacía.","emptyHint":"Inicia una descarga desde el panel de la extensión y su estado aparecerá aquí.","loadError":"No se pudo cargar la cola.","description":"Las tareas aparecen aquí cuando los archivos se envían al navegador.","cancelled":"Cancelada","paused":"En pausa","media":"Medios","source":"Origen"},"ja":{"managerTooltip":"ダウンロードマネージャー","title":"ダウンロードマネージャー","subtitle":"キューとタスク履歴","refresh":"更新","clear":"完了項目を削除","total":"合計","queued":"待機中","processing":"ダウンロード中","completed":"完了","errors":"エラー","empty":"キューは空です。","emptyHint":"拡張機能のパネルからダウンロードを開始すると、ここに状態が表示されます。","loadError":"キューを読み込めませんでした。","description":"ファイルがブラウザーに渡されると、ここにタスクが表示されます。","cancelled":"キャンセル","paused":"一時停止","media":"メディア","source":"ソース"},"zh":{"managerTooltip":"下载管理器","title":"下载管理器","subtitle":"队列与任务历史","refresh":"刷新","clear":"清除已完成","total":"总计","queued":"排队中","processing":"正在下载","completed":"已完成","errors":"错误","empty":"队列为空。","emptyHint":"从扩展程序面板开始下载，状态将显示在这里。","loadError":"无法加载队列。","description":"文件交给浏览器后，相关任务会显示在这里。","cancelled":"已取消","paused":"已暂停","media":"媒体","source":"来源"},"ko":{"managerTooltip":"다운로드 관리자","title":"다운로드 관리자","subtitle":"대기열 및 작업 기록","refresh":"새로고침","clear":"완료 항목 지우기","total":"전체","queued":"대기 중","processing":"다운로드 중","completed":"완료","errors":"오류","empty":"대기열이 비어 있습니다.","emptyHint":"확장 프로그램 패널에서 다운로드를 시작하면 상태가 여기에 표시됩니다.","loadError":"대기열을 불러오지 못했습니다.","description":"파일이 브라우저로 전달되면 작업이 여기에 표시됩니다.","cancelled":"취소됨","paused":"일시중지","media":"미디어","source":"출처"},"pl":{"managerTooltip":"Menedżer pobierania","title":"Menedżer pobierania","subtitle":"Kolejka i historia zadań","refresh":"Odśwież","clear":"Wyczyść ukończone","total":"Łącznie","queued":"W kolejce","processing":"Pobieranie","completed":"Ukończone","errors":"Błędy","empty":"Kolejka jest pusta.","emptyHint":"Uruchom pobieranie z panelu rozszerzenia, a jego status pojawi się tutaj.","loadError":"Nie udało się wczytać kolejki.","description":"Zadania pojawią się tutaj po przekazaniu plików do przeglądarki.","cancelled":"Anulowano","paused":"Wstrzymano","media":"Media","source":"Źródło"},"pt":{"managerTooltip":"Gestor de downloads","title":"Gestor de downloads","subtitle":"Fila e histórico de tarefas","refresh":"Atualizar","clear":"Limpar concluídos","total":"Total","queued":"Na fila","processing":"Baixando","completed":"Concluídos","errors":"Erros","empty":"A fila está vazia.","emptyHint":"Inicie um download no painel da extensão e o status aparecerá aqui.","loadError":"Não foi possível carregar a fila.","description":"As tarefas aparecem aqui quando os arquivos são enviados ao navegador.","cancelled":"Cancelado","paused":"Pausado","media":"Mídia","source":"Origem"}};
  const actionLabels = {
    ru:{pause:'Пауза',resume:'Продолжить',retry:'Повторить',cancel:'Отменить',remove:'Убрать'},
    en:{pause:'Pause',resume:'Resume',retry:'Retry',cancel:'Cancel',remove:'Remove'},
    de:{pause:'Pausieren',resume:'Fortsetzen',retry:'Erneut versuchen',cancel:'Abbrechen',remove:'Entfernen'},
    fr:{pause:'Pause',resume:'Reprendre',retry:'Réessayer',cancel:'Annuler',remove:'Supprimer'},
    es:{pause:'Pausar',resume:'Reanudar',retry:'Reintentar',cancel:'Cancelar',remove:'Eliminar'},
    ja:{pause:'一時停止',resume:'再開',retry:'再試行',cancel:'キャンセル',remove:'削除'},
    zh:{pause:'暂停',resume:'继续',retry:'重试',cancel:'取消',remove:'移除'},
    ko:{pause:'일시중지',resume:'재개',retry:'다시 시도',cancel:'취소',remove:'삭제'},
    pl:{pause:'Wstrzymaj',resume:'Wznów',retry:'Ponów',cancel:'Anuluj',remove:'Usuń'},
    pt:{pause:'Pausar',resume:'Retomar',retry:'Tentar novamente',cancel:'Cancelar',remove:'Remover'}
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
      if (Number.isInteger(item.downloadId) && item.status === 'processing') buttons.push('<button class="secondary" data-action="pause" data-id="' + escapeHtml(item.id) + '">' + escapeHtml((actionLabels[language] || actionLabels.en).pause) + '</button>');
      if (Number.isInteger(item.downloadId) && item.status === 'paused') buttons.push('<button class="secondary" data-action="resume" data-id="' + escapeHtml(item.id) + '">' + escapeHtml((actionLabels[language] || actionLabels.en).resume) + '</button>');
      if (Number.isInteger(item.downloadId) && item.status === 'failed' && item.canResume) buttons.push('<button class="secondary" data-action="retry" data-id="' + escapeHtml(item.id) + '">' + escapeHtml((actionLabels[language] || actionLabels.en).retry) + '</button>');
      if (Number.isInteger(item.downloadId) && ['processing','paused'].includes(item.status)) buttons.push('<button class="secondary" data-action="cancel" data-id="' + escapeHtml(item.id) + '">' + escapeHtml((actionLabels[language] || actionLabels.en).cancel) + '</button>');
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