(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {Queue,formatTime}=window.AuralisCore;
  const tracks=window.AURALIS_TRACKS.map(track=>({...track}));
  const queue=new Queue(tracks.map(t=>t.id));
  const audio=$('audio');
  const storage={get(k,defaultValue){try{const v=localStorage.getItem('auralis.'+k);return v===null?defaultValue:JSON.parse(v);}catch{return defaultValue;}},set(k,v){try{localStorage.setItem('auralis.'+k,JSON.stringify(v));}catch{}}};
  const favData=storage.get('favorites',[]);
  const favorites=new Set(Array.isArray(favData)?favData.filter(id=>typeof id==='string'):[]);
  let filter='all',autoplay=storage.get('autoplay',true)!==false,volume=Number(storage.get('volume',65));
  volume=Number.isFinite(volume)?Math.min(100,Math.max(0,volume)):65;
  let speed=1, muted=false, toastTimer, loadingId=null, playSequence=0, introFinished=false;
  let track=tracks[0], lastNonZero=volume||65,audioContext=null,analyser=null,source=null,frequency=null;
  const getTrack=id=>tracks.find(t=>t.id===id);
  const speedOptions=[.75,1,1.25,1.5,2];
  const allowedArt=['coral','blue','violet','green','amber','slate'];
  function persistFav(){storage.set('favorites',[...favorites].filter(id=>window.AURALIS_TRACKS.some(t=>t.id===id)));}
  function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600);}
  function create(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
  function artElement(t,cls){
    const cover=create('div',cls);cover.dataset.art=allowedArt.includes(t.color)?t.color:'slate';cover.setAttribute('aria-hidden','true');
    const inner=create('div','cover-art');inner.append(create('div','art-core'),create('div','art-ring'));cover.append(inner);return cover;
  }
  function setRange(element,value){element.value=value;const percent=100*(Number(value)-Number(element.min))/(Number(element.max)-Number(element.min)||1);element.style.setProperty('--fill',Math.min(100,Math.max(0,percent))+'%');}
  function updateFavorite(button,id){const is=favorites.has(id);button.textContent=is?'♥':'♡';button.setAttribute('aria-pressed',String(is));button.setAttribute('aria-label',is?'Remove from favorites':'Add to favorites');button.title=is?'Remove from favorites':'Add to favorites';}
  function toggleFavorite(id){if(favorites.has(id)){favorites.delete(id);toast('Removed from favorites');}else{favorites.add(id);toast('Added to favorites');}persistFav();renderLibrary();updateFavorite($('hero-favorite'),track.id);updateFavorite($('mini-favorite'),track.id);}
  function renderTrack(){
    const color=allowedArt.includes(track.color)?track.color:'slate';
    for(const id of ['hero-backdrop','hero-cover','mini-cover'])$(id).dataset.art=color;
    $('hero-title').textContent=track.title;$('mini-title').textContent=track.title;
    $('hero-artist').textContent=track.artist;$('mini-artist').textContent=track.artist;$('hero-genre').textContent=track.genre;
    const details=$('track-details');details.replaceChildren();
    for(const val of [track.bpm?track.bpm+' BPM':null,track.key,track.uploaded?'Local audio file':'Original instrumental'].filter(Boolean))details.append(create('span','',val));
    updateFavorite($('hero-favorite'),track.id);updateFavorite($('mini-favorite'),track.id);
    updateProgress();renderQueue();renderLibrary();
  }
  function renderQueue(){
    const list=$('queue-list');list.replaceChildren();
    const upNext=queue.upcoming();$('queue-subtitle').textContent=upNext.length+' '+(upNext.length===1?'track':'tracks')+' remaining';
    if(!upNext.length){list.append(create('div','queue-empty',queue.repeat==='one'?'Repeating the current track.':'End of the queue. Play any track or enable repeat to continue.'));return;}
    for(const id of upNext){
      const t=getTrack(id);if(!t)continue;
      const b=create('button','queue-entry');b.type='button';b.setAttribute('aria-label','Play '+t.title);
      const text=create('div','queue-text');text.append(create('span','queue-title',t.title),create('span','queue-artist',t.artist));
      b.append(artElement(t,'queue-cover'),text,create('span','queue-duration',formatTime(t.duration)));
      b.addEventListener('click',()=>choose(t.id,true));list.append(b);
    }
  }
  function renderLibrary(){
    const list=$('library-list');list.replaceChildren();
    $('track-count').textContent=tracks.length+' tracks';$('clear-imported').hidden=!tracks.some(t=>t.uploaded);
    const q=$('search').value.trim().toLowerCase();
    const shown=tracks.filter(t=>(filter==='all'||filter==='favorites'&&favorites.has(t.id)||filter==='uploads'&&t.uploaded)&&[t.title,t.artist,t.genre].join(' ').toLowerCase().includes(q));
    $('filter-count').textContent=shown.length+' '+(shown.length===1?'track':'tracks');
    if(!shown.length){list.append(create('div','library-empty',q?'No matching tracks. Try another search.':filter==='favorites'?'Favorite tracks using the heart button.':'Add music from your device to build your collection.'));return;}
    for(const t of shown){
      const current=t.id===track.id;
      const row=create('div','library-row'+(current?' current':''));
      const number=create('button','row-play',current?(audio.paused?'▶':'Ⅱ'):String(tracks.indexOf(t)+1).padStart(2,'0'));number.type='button';number.setAttribute('aria-label',(current&&!audio.paused?'Pause ':'Play ')+t.title);
      number.addEventListener('click',()=>choose(t.id,true));
      const titleButton=create('button','row-track');titleButton.type='button';titleButton.setAttribute('aria-label',(current&&!audio.paused?'Pause ':'Play ')+t.title);titleButton.addEventListener('click',()=>choose(t.id,true));
      const info=create('div','row-info');info.append(create('span','row-title',t.title),create('span','row-artist',t.artist));titleButton.append(artElement(t,'track-cover'),info);
      const heart=create('button','row-favorite');heart.type='button';updateFavorite(heart,t.id);heart.addEventListener('click',()=>toggleFavorite(t.id));
      row.append(number,titleButton,create('span','row-genre',t.genre),create('span','row-time',formatTime(t.duration)),heart);
      list.append(row);
    }
  }
  function setFilter(next){filter=next;document.querySelectorAll('[data-filter]').forEach(b=>{const on=b.dataset.filter===filter;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});renderLibrary();}
  function safeDuration(){return Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:Number.isFinite(track.duration)?track.duration:0;}
  function updateProgress(){
    const elapsed=Number.isFinite(audio.currentTime)?audio.currentTime:0,duration=safeDuration();
    $('elapsed').textContent=$('hero-elapsed').textContent=formatTime(elapsed);
    $('duration').textContent=$('hero-duration').textContent=duration?formatTime(duration):'—';
    $('seek').disabled=!duration||!Number.isFinite(audio.duration);
    setRange($('seek'),duration?Math.round(1000*elapsed/duration):0);
  }
  function updatePlayUI(){
    const playing=!audio.paused&&!audio.ended;
    document.body.classList.toggle('playing',playing);
    $('play').textContent=playing?'Ⅱ':'▶';$('play').setAttribute('aria-label',playing?'Pause':'Play');$('play').title=playing?'Pause':'Play';
    $('hero-play-icon').textContent=playing?'Ⅱ':'▶';$('hero-play-text').textContent=playing?'Pause track':'Play track';
    $('audio-status').textContent=playing?'PLAYING':audio.ended?'FINISHED':audio.currentTime>0?'PAUSED':'READY';
    renderLibrary();
  }
  function prepareAnalyser(){
    // Local file:// playback avoids MediaElementAudioSource CORS restrictions.
    // The bundled waveform remains real, measured from each original MP3 source.
    if(location.protocol==='file:'||analyser)return;
    const AudioCtx=window.AudioContext||window.webkitAudioContext;
    if(!AudioCtx)return;
    try{
      audioContext=new AudioCtx();analyser=audioContext.createAnalyser();analyser.fftSize=256;
      source=audioContext.createMediaElementSource(audio);source.connect(analyser);analyser.connect(audioContext.destination);frequency=new Uint8Array(analyser.frequencyBinCount);
    }catch{analyser=null;frequency=null;try{source?.connect(audioContext.destination);}catch{}}
  }
  async function play(){
    const seq=++playSequence;
    // play() is invoked directly from a gesture; no delayed promise before it.
    try{
      if(audio.ended)audio.currentTime=0;
      prepareAnalyser();
      if(audioContext?.state==='suspended')audioContext.resume().catch(()=>{});
      await audio.play();
      if(seq===playSequence)updatePlayUI();
    }catch(error){if(seq===playSequence&&error.name!=='AbortError'){updatePlayUI();toast('Could not play this audio. Try another file or press play again.');}}
  }
  function pause(){++playSequence;audio.pause();updatePlayUI();}
  function togglePlay(){if(audio.paused||audio.ended)play();else pause();}
  function load(id,shouldPlay=false){
    const chosen=getTrack(id);if(!chosen)return;
    ++playSequence;audio.pause();queue.select(id);track=chosen;loadingId=id;
    audio.src=track.src;audio.defaultPlaybackRate=speed;audio.load();audio.playbackRate=speed;
    renderTrack();updatePlayUI();if(shouldPlay)play();
  }
  function choose(id,shouldPlay){if(id===track.id){if(shouldPlay)togglePlay();return;}load(id,shouldPlay);}
  function next(manual=true){
    const id=queue.next(manual);if(!id){updatePlayUI();return;}
    if(id===track.id){audio.currentTime=0;play();}else load(id,true);
  }
  function previous(){
    if(audio.currentTime>3){audio.currentTime=0;updateProgress();return;}
    const id=queue.previous();if(id)load(id,true);
  }
  function seek(seconds){if(Number.isFinite(audio.duration)&&audio.duration>0){audio.currentTime=Math.max(0,Math.min(audio.duration,seconds));updateProgress();}}
  function updateVolume(){
    audio.volume=volume/100;audio.muted=muted||volume===0;setRange($('volume'),muted?0:volume);
    $('volume-value').textContent=(muted?0:volume)+'%';$('mute').textContent=audio.muted?'◖×':'◖))';
    $('mute').title=audio.muted?'Unmute':'Mute';$('mute').setAttribute('aria-label',$('mute').title);
    storage.set('volume',volume);
  }
  function setVolume(value){volume=Math.max(0,Math.min(100,Math.round(value)));if(volume>0){lastNonZero=volume;muted=false;}updateVolume();}
  function toggleMute(){if(volume===0){volume=lastNonZero;muted=false;}else muted=!muted;updateVolume();}
  function updateQueueModes(){
    $('shuffle').setAttribute('aria-pressed',String(queue.shuffled));
    $('repeat').setAttribute('aria-pressed',String(queue.repeat!=='off'));
    $('repeat').textContent=queue.repeat==='one'?'↻¹':'↻';
    $('repeat').title='Repeat '+queue.repeat;$('repeat').setAttribute('aria-label',$('repeat').title);
    $('autoplay').setAttribute('aria-pressed',String(autoplay));$('queue-status').textContent=autoplay?'Auto-advance enabled':'Auto-advance disabled';
    renderQueue();
  }
  function setSpeed(){speed=speedOptions[(speedOptions.indexOf(speed)+1)%speedOptions.length];audio.defaultPlaybackRate=speed;audio.playbackRate=speed;$('speed').textContent=speed+'×';toast('Playback speed: '+speed+'×');}
  function importFiles(fileList){
    const files=[...fileList].filter(file=>file.type.startsWith('audio/')||/\.(mp3|wav|ogg|m4a|flac|aac|opus|webm)$/i.test(file.name));
    if(!files.length){toast('Select an audio file');return;}
    for(const file of files){
      const id='local-'+Date.now()+'-'+Math.random().toString(36).slice(2);
      const t={id,title:file.name.replace(/\.[^.]+$/,''),artist:'Imported music',genre:'Local file',color:'slate',duration:NaN,src:URL.createObjectURL(file),uploaded:true};
      tracks.push(t);queue.add(id);
      // Probe real metadata without interrupting the currently playing track.
      const probe=document.createElement('audio');probe.preload='metadata';probe.src=t.src;
      const finish=()=>{probe.removeAttribute('src');probe.load();renderLibrary();renderQueue();};
      probe.addEventListener('loadedmetadata',()=>{t.duration=probe.duration;finish();},{once:true});
      probe.addEventListener('error',()=>{finish();},{once:true});
      probe.load();
    }
    setFilter('uploads');toast(files.length+' '+(files.length===1?'track':'tracks')+' imported');
  }
  function clearImported(){
    const removed=tracks.filter(t=>t.uploaded);if(!removed.length)return;
    if(track.uploaded){pause();load(window.AURALIS_TRACKS[0].id,false);}
    for(const t of removed){queue.remove(t.id);favorites.delete(t.id);URL.revokeObjectURL(t.src);}
    for(let i=tracks.length-1;i>=0;i--)if(tracks[i].uploaded)tracks.splice(i,1);
    setFilter('all');renderQueue();toast('Imported music removed');
  }
  const wave=$('waveform');let waveCtx, lastWaveMode='';try{waveCtx=wave.getContext('2d');}catch{}
  function drawWave(){
    if(!waveCtx)return;
    const w=wave.clientWidth,h=wave.clientHeight,ratio=Math.min(devicePixelRatio||1,2);
    if(w&&h){
      if(wave.width!==Math.round(w*ratio)||wave.height!==Math.round(h*ratio)){wave.width=Math.round(w*ratio);wave.height=Math.round(h*ratio);}
      waveCtx.setTransform(ratio,0,0,ratio,0,0);waveCtx.clearRect(0,0,w,h);
      const bars=Math.max(20,Math.round(w/5)),step=w/bars,percent=safeDuration()?audio.currentTime/safeDuration():0;
      const live=analyser&&frequency&&!audio.paused&&!audio.ended&&audioContext?.state==='running';
      if(live)analyser.getByteFrequencyData(frequency);
      const waveMode=live?'Live spectrum':track.wave?'Track waveform':'Audio position';
      if(waveMode!==lastWaveMode){$('wave-mode').textContent=waveMode;lastWaveMode=waveMode;}
      for(let i=0;i<bars;i++){
        let amplitude=.04;
        if(live){const idx=Math.min(frequency.length-1,Math.floor((i/bars)**1.6*frequency.length));amplitude=frequency[idx]/255;}
        else if(track.wave?.length){amplitude=track.wave[Math.min(track.wave.length-1,Math.floor(i/bars*track.wave.length))];}
        const bar=Math.max(3,amplitude*(h-5));waveCtx.fillStyle=live?'rgba(190,255,75,'+(.28+.72*amplitude)+')':i/bars<=percent?'#ccff4b':'#809bff';
        waveCtx.fillRect(i*step+(step*.15),(h-bar)/2,Math.max(1.2,step*.65),bar);
      }
    }
    requestAnimationFrame(drawWave);
  }
  wave.addEventListener('pointerdown',event=>{const rect=wave.getBoundingClientRect();seek((event.clientX-rect.left)/rect.width*safeDuration());});
  audio.addEventListener('loadedmetadata',()=>{if(track.id===loadingId&&Number.isFinite(audio.duration)){track.duration=audio.duration;updateProgress();renderLibrary();renderQueue();}});
  audio.addEventListener('timeupdate',updateProgress);audio.addEventListener('durationchange',updateProgress);
  audio.addEventListener('play',updatePlayUI);audio.addEventListener('pause',updatePlayUI);
  audio.addEventListener('waiting',()=>{if(!audio.paused)$('audio-status').textContent='BUFFERING';});
  audio.addEventListener('playing',updatePlayUI);
  audio.addEventListener('ended',()=>{updateProgress();if(queue.repeat==='one'){audio.currentTime=0;play();}else if(autoplay)next(false);else updatePlayUI();});
  audio.addEventListener('error',()=>{$('audio-status').textContent='UNAVAILABLE';toast('This audio file could not be loaded.');});
  $('hero-play').addEventListener('click',togglePlay);$('play').addEventListener('click',togglePlay);
  $('next').addEventListener('click',()=>next(true));$('previous').addEventListener('click',previous);
  $('seek').addEventListener('input',()=>seek(Number($('seek').value)/1000*safeDuration()));
  $('volume').addEventListener('input',()=>setVolume(Number($('volume').value)));$('mute').addEventListener('click',toggleMute);
  $('shuffle').addEventListener('click',()=>{queue.setShuffle(!queue.shuffled);updateQueueModes();toast(queue.shuffled?'Shuffle enabled':'Shuffle disabled');});
  $('repeat').addEventListener('click',()=>{queue.cycleRepeat();updateQueueModes();toast('Repeat '+queue.repeat);});
  $('autoplay').addEventListener('click',()=>{autoplay=!autoplay;storage.set('autoplay',autoplay);updateQueueModes();});
  $('hero-favorite').addEventListener('click',()=>toggleFavorite(track.id));$('mini-favorite').addEventListener('click',()=>toggleFavorite(track.id));
  $('speed').addEventListener('click',setSpeed);$('search').addEventListener('input',renderLibrary);
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>setFilter(b.dataset.filter)));
  $('import').addEventListener('click',()=>$('files').click());$('files').addEventListener('change',event=>{importFiles(event.target.files);event.target.value='';});
  $('clear-imported').addEventListener('click',clearImported);
  $('shortcuts').addEventListener('click',()=>$('help').showModal());$('close-help').addEventListener('click',()=>$('help').close());
  document.addEventListener('keydown',event=>{
    if(!introFinished){if(event.key==='Escape')finishIntro();return;}
    if($('help').open||event.target.closest('input,textarea,select,[contenteditable]')||event.ctrlKey||event.metaKey||event.altKey)return;
    if(event.key===' '&&event.target.closest('button'))return;
    const actions={' ':togglePlay,'ArrowLeft':()=>seek(audio.currentTime-5),'ArrowRight':()=>seek(audio.currentTime+5),'ArrowUp':()=>setVolume(volume+5),'ArrowDown':()=>setVolume(volume-5),n:()=>next(true),p:previous,m:toggleMute,f:()=>toggleFavorite(track.id)};
    const action=actions[event.key.length===1?event.key.toLowerCase():event.key];if(action){event.preventDefault();action();}
  });
  // Startup sequence: record, expanding waves, and animated particles.
  const intro=$('intro'),introCanvas=$('intro-canvas');let frame,timer;
  function finishIntro(){if(introFinished)return;introFinished=true;cancelAnimationFrame(frame);clearTimeout(timer);intro.classList.add('done');intro.inert=true;$('shell').inert=false;setTimeout(()=>intro.remove(),500);}
  $('skip').addEventListener('click',finishIntro);
  function startIntro(){
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){finishIntro();return;}
    let ctx;try{ctx=introCanvas.getContext('2d');}catch{}
    if(!ctx){timer=setTimeout(finishIntro,1200);return;}
    const start=performance.now();
    function paint(now){
      if(introFinished)return;
      const w=innerWidth,h=innerHeight,ratio=Math.min(devicePixelRatio||1,2),t=(now-start)/1000;
      if(introCanvas.width!==Math.round(w*ratio)||introCanvas.height!==Math.round(h*ratio)){introCanvas.width=Math.round(w*ratio);introCanvas.height=Math.round(h*ratio);}
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#0d1430';ctx.fillRect(0,0,w,h);
      const cx=w/2,cy=h*.44,r=Math.min(w,h)*.52;
      const gradient=ctx.createRadialGradient(cx,cy,20,cx,cy,r*1.5);gradient.addColorStop(0,'#254cff');gradient.addColorStop(.56,'#182a75');gradient.addColorStop(1,'#0d1430');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
      for(let i=0;i<8;i++){const k=(i/8+t*.18)%1;ctx.beginPath();ctx.strokeStyle='rgba(190,255,75,'+(.16*(1-k))+')';ctx.lineWidth=1;ctx.ellipse(cx,cy,r*k*1.9,r*k*.85,-.4,0,Math.PI*2);ctx.stroke();}
      for(let i=0;i<65;i++){const a=i*2.39996+t*.12,rad=(.28+((i*47)%100)/105)*r;ctx.fillStyle='rgba(157,204,255,'+(.12+.26*Math.abs(Math.sin(i+t)))+')';ctx.fillRect(cx+Math.cos(a)*rad*1.7,cy+Math.sin(a)*rad,2,2);}
      frame=requestAnimationFrame(paint);
    }
    frame=requestAnimationFrame(paint);timer=setTimeout(finishIntro,2500);
  }
  updateVolume();updateQueueModes();load(track.id,false);drawWave();startIntro();
})();
