// Deterministic display and Web Audio clock, shared by browser proof and video.
export function installCaptureClock(){
 // Exactly 60 gameplay updates / 30 camera samples; offline WebAudio receives the exact same clock.
 let now=0,serial=0,pending=new Map(),ending=[];
 const mix=new OfflineAudioContext(1,48000*112,48000);
 const schedule=(origin)=>{
  const start=origin.start.bind(origin),stop=origin.stop.bind(origin);
  let serial=0;
  origin.start=(when=now/1000,...args)=>start(when,...args);
  origin.stop=(when=now/1000)=>{
   stop(when);ending.push({at:when,close:()=>{if(serial===tick)origin.onended?.({type:'ended'});}});const tick=++serial;
  };
  return origin;
 };
 Object.defineProperty(performance,'now',{value:()=>now});
 window.requestAnimationFrame=f=>{pending.set(++serial,f);return serial};
 window.cancelAnimationFrame=i=>pending.delete(i);
 window.__teaserRAF=n=>{
  for(let i=0;i<n;i++){
   now+=1000/60+1e-6;
   const due=ending.filter(t=>t.at<=now/1000);ending=ending.filter(t=>t.at>now/1000);
   for(const t of due)t.close();
   const callbacks=pending;pending=new Map();for(const f of callbacks.values())f(now);
  }
 };
 const retainAudio=(method)=>{
  const node=mix[method]();
  // Changing the live mix would throw away already scheduled notes in an OfflineAudioContext.
  node.disconnect=()=>{};return node;
 };
 window.AudioContext=function(){
  return {get currentTime(){return now/1000},get state(){return 'running'},sampleRate:mix.sampleRate,destination:mix.destination,
   createBiquadFilter:()=>retainAudio('createBiquadFilter'),createGain:()=>retainAudio('createGain'),
   createBufferSource:()=>schedule(retainAudio('createBufferSource')),createOscillator:()=>schedule(retainAudio('createOscillator')),
   createBuffer:mix.createBuffer.bind(mix),resume:async()=>{},close:async()=>{}};
 };
 window.__teaserSound=async()=>{
  const capture=await mix.startRendering(),channel=capture.getChannelData(0),n=Math.min(channel.length,Math.ceil((now/1000+1.2)*mix.sampleRate));
  const data=new Uint8Array(44+n*2),v=new DataView(data.buffer);
  function ascii(at,s){for(let i=0;i<s.length;i++)data[at+i]=s.charCodeAt(i);}
  ascii(0,'RIFF');v.setUint32(4,data.byteLength-8,true);ascii(8,'WAVE');ascii(12,'fmt ');v.setUint32(16,16,true);
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,mix.sampleRate,true);v.setUint32(28,mix.sampleRate*2,true);
  v.setUint16(32,2,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,channel[i]))*32767),true);
  let bytes='';for(let i=0;i<data.length;i+=8192)bytes+=String.fromCharCode(...data.subarray(i,i+8192));
  return btoa(bytes);
 };
}
