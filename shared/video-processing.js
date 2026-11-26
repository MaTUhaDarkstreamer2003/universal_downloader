(() => {
'use strict';
const FORMATS=['original','mp4','webm','gif'];
const DEFAULTS=Object.freeze({format:'original',quality:85,maxWidth:0,maxHeight:0,maxFileSizeMB:0,disableLimits:false});
function normalizeVideoSettings(input={}) {
 const n=v=>Number.isFinite(Number(v))?Number(v):0, disabled=input.disableLimits===true;
 return {format:FORMATS.includes(input.format)?input.format:'original',disableLimits:disabled,quality:Math.round(Math.min(100,Math.max(10,n(input.quality)||85))),maxWidth:disabled?0:Math.min(16384,Math.max(0,Math.round(n(input.maxWidth)))),maxHeight:disabled?0:Math.min(16384,Math.max(0,Math.round(n(input.maxHeight)))),maxFileSizeMB:disabled?0:Math.min(1000,Math.max(0,Math.round(n(input.maxFileSizeMB)*10)/10))};
}
function dimensions(w,h,settings){const s=normalizeVideoSettings(settings),scale=Math.min(1,s.maxWidth?s.maxWidth/w:1,s.maxHeight?s.maxHeight/h:1);return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};}
function supportedMime(format,source=''){if(typeof MediaRecorder==='undefined')return '';const list=format==='mp4'?['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1.42E01E','video/mp4']:format==='webm'?['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']:[source];return list.find(x=>x&&MediaRecorder.isTypeSupported(x))||'';}
function needsProcessing(blob,settings,meta){const s=normalizeVideoSettings(settings);return s.format!=='original'||(s.maxFileSizeMB>0&&blob.size>s.maxFileSizeMB*1048576)||(s.maxWidth>0&&meta.width>s.maxWidth)||(s.maxHeight>0&&meta.height>s.maxHeight);}
function check(options){if(options?.shouldCancel?.()){const e=new Error('Video processing was cancelled.');e.name='PBD_CANCELLED';throw e;}}
async function convertVideoBlob(blob,input,options={}){
 const s=normalizeVideoSettings(input);check(options);
 if(s.disableLimits&&s.format==='original')return blob;
 if(s.format==='gif')throw new Error('GIF encoding is not available in this build yet. Original GIF files are kept unchanged.');
 let url=URL.createObjectURL(blob),video=document.createElement('video'),stream=null,sourceStream=null,recorder=null,raf=0;
 try{
  video.preload='auto';video.muted=false;video.playsInline=true;video.src=url;
  await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(new Error('Timed out reading video metadata.')),20000);video.onloadedmetadata=()=>{clearTimeout(t);resolve();};video.onerror=()=>{clearTimeout(t);reject(new Error('The browser cannot decode this video format.'));};video.load();});
  check(options);
  const meta={width:video.videoWidth,height:video.videoHeight};
  if(s.format==='original'&&!needsProcessing(blob,s,meta))return blob;
  const sourceType=blob.type||'video/mp4', outputFormat=s.format==='original'?(sourceType.includes('mp4')?'mp4':sourceType.includes('webm')?'webm':'original'):s.format;
  const mime=supportedMime(outputFormat,sourceType);
  if(!mime)throw new Error(outputFormat==='mp4'?'MP4 encoding is not supported by this browser. Choose WebM or Original.':'The browser cannot encode this original video container.');
  const size=dimensions(meta.width,meta.height,s),canvas=document.createElement('canvas');canvas.width=size.width;canvas.height=size.height;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Could not create video processing canvas.');
  stream=canvas.captureStream(30);
  try{sourceStream=video.captureStream?.()||video.mozCaptureStream?.();}catch{}
  if(sourceStream)for(const track of sourceStream.getAudioTracks())stream.addTrack(track);
  const duration=Math.max(0.1,video.duration||1),target=s.maxFileSizeMB>0?s.maxFileSizeMB*1048576:0;
  const quality=s.quality/100;
  let audioRate=128000;
  let videoRate=Math.max(64000,Math.min(18000000,size.width*size.height*5*quality));
  if(target){const budget=target*8/duration*.88;audioRate=Math.max(32000,Math.min(audioRate,budget*.12));videoRate=Math.max(64000,Math.min(videoRate,budget-audioRate));}
  let bestResult=null;
  const maxAttempts=target?3:1;
  for(let attempt=0;attempt<maxAttempts;attempt++){
   check(options);
   if(attempt>0){video.pause();await new Promise((resolve,reject)=>{video.onseeked=resolve;video.onerror=()=>reject(new Error('Could not rewind video for size adjustment.'));video.currentTime=0;});}
   const chunks=[];
   recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:videoRate,audioBitsPerSecond:audioRate});
   const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};recorder.onerror=e=>reject(e.error||new Error('Video encoder failed.'));recorder.onstop=resolve;});
   let last=0;
   const draw=()=>{if(options.shouldCancel?.()){if(recorder.state!=='inactive')recorder.stop();return;}if(video.readyState>=2)ctx.drawImage(video,0,0,size.width,size.height);const progress=video.duration?video.currentTime/video.duration:0;if(options.onProgress&&progress-last>=.025){last=progress;Promise.resolve(options.onProgress(progress)).catch(error=>console.warn('[Universal Video] Progress update failed:',error));}if(!video.ended)raf=requestAnimationFrame(draw);};
   let pollTimer=null;
   const playback=new Promise((resolve,reject)=>{video.onended=()=>{clearTimeout(pollTimer);resolve();};video.onerror=()=>{clearTimeout(pollTimer);reject(new Error('Video playback failed during conversion.'));};const poll=()=>{if(options.shouldCancel?.()){clearTimeout(pollTimer);if(recorder.state!=='inactive')recorder.stop();reject(Object.assign(new Error('Video processing was cancelled.'),{name:'PBD_CANCELLED'}));return;}if(!video.ended)pollTimer=setTimeout(poll,150);};poll();});
   recorder.start(1000);
   try{await video.play();}catch(error){clearTimeout(pollTimer);if(recorder.state!=='inactive')recorder.stop();throw error;}
   draw();await playback;
   if(recorder.state!=='inactive')recorder.stop();
   await done;cancelAnimationFrame(raf);check(options);
   const result=new Blob(chunks,{type:mime.split(';')[0]});
   if(!result.size)throw new Error('Video encoder produced an empty file.');
   bestResult=result;
   if(!target||result.size<=target||attempt===maxAttempts-1)break;
   const nextRate=Math.max(64000,Math.floor(videoRate*(target/result.size)*.88));
   if(nextRate>=videoRate||videoRate===64000)break;
   videoRate=nextRate;
  }
  if(target&&bestResult.size>target)console.warn('[Universal Video] Target size could not be met; returning the smallest recorded result.');
  return bestResult;
 }finally{cancelAnimationFrame(raf);try{video.pause();}catch{}if(sourceStream)for(const track of sourceStream.getTracks())try{track.stop();}catch{}if(recorder&&recorder.state!=='inactive'){try{recorder.stop();}catch{}}if(stream)for(const track of stream.getTracks())try{track.stop();}catch{}URL.revokeObjectURL(url);}
}
globalThis.UDVideoProcessing=Object.freeze({DEFAULTS,normalizeVideoSettings,dimensions,needsProcessing,supportedMime,convertVideoBlob});
})();