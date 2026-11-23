(() => {
  const $ = id => document.getElementById(id);
  const labels = { queued:'В очереди', processing:'Загружается', paused:'Приостановлено', completed:'Завершено', failed:'Ошибка', cancelled:'Отменено' };
  function send(message){return new Promise(resolve=>chrome.runtime.sendMessage(message,response=>resolve(response||{success:false,error:chrome.runtime.lastError?.message||'Нет ответа от фонового процесса'})));}
  function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
  async function refresh(){
    const response=await send({action:'getDownloadQueue'});
    const items=response.items||[];
    $('totalCount').textContent=items.length;
    $('queuedCount').textContent=items.filter(x=>x.status==='queued').length;
    $('doneCount').textContent=items.filter(x=>x.status==='completed').length;
    $('failedCount').textContent=items.filter(x=>x.status==='failed').length;
    const list=$('queueList');
    if(!items.length){list.innerHTML='<div class="empty">Очередь пока пуста.<br>Запустите загрузку из панели расширения — её статус появится здесь.</div>';return;}
    list.innerHTML=items.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(item=>{
      const status=labels[item.status]||item.status||'Неизвестно';
      const when=item.createdAt?new Date(item.createdAt).toLocaleString():'';
      return '<article class="item"><div><div class="filename">'+escapeHtml(item.filename||item.title||item.url)+'</div><div class="meta">'+escapeHtml(item.sourceSite||'')+' · '+escapeHtml(item.type||'media')+' · '+escapeHtml(when)+'</div>'+(item.error?'<div class="meta">'+escapeHtml(item.error)+'</div>':'')+'</div><div class="status '+escapeHtml(item.status)+'">'+escapeHtml(status)+'</div></article>';
    }).join('');
  }
  $('refreshBtn').addEventListener('click',refresh);
  $('clearBtn').addEventListener('click',async()=>{await send({action:'clearFinishedDownloadQueue'});refresh();});
  chrome.runtime.onMessage.addListener(message=>{if(message?.action==='downloadQueueChanged')refresh();});
  refresh();
  setInterval(refresh,5000);
})();