// Controller integration smoke tests with a lightweight mock DOM and audio element.
// Real browser decoding, CSS, and media policies are outside the mock's scope.
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
class Element{
  constructor(tag='div'){
    this.tagName=tag.toUpperCase();this.dataset={};this.hidden=false;this.textContent='';this.children=[];this.value='';this.attrs={};this.listeners={};this.style={setProperty(){}};
    const classes=new Set();this.classList={add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x)};
  }
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attrs[k]=v;}
  removeAttribute(k){delete this[k];}
  addEventListener(k,fn){(this.listeners[k]??=[]).push(fn);}
  dispatch(k,event={}){for(const f of this.listeners[k]??[])f({target:this,...event});}
  closest(){return null;}
  showModal(){this.open=true;}close(){this.open=false;}
  remove(){} click(){this.dispatch('click');}
  getContext(){return null;}
}
class Audio extends Element{
  constructor(){super('audio');this.duration=65;this.currentTime=0;this.paused=true;this.ended=false;this.src='';}
  load(){this.currentTime=0;this.ended=false;}
  pause(){this.paused=true;this.dispatch('pause');}
  play(){this.paused=false;this.dispatch('play');return Promise.resolve();}
}
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
ids.audio=new Audio();ids.seek.min=0;ids.seek.max=1000;ids.volume.min=0;ids.volume.max=100;
const document=new Element();document.getElementById=id=>ids[id];document.createElement=tag=>tag==='audio'?new Audio():new Element(tag);document.body=new Element();
const filters=['all','favorites','uploads'].map(filter=>{const b=new Element('button');b.dataset.filter=filter;return b;});
document.querySelectorAll=()=>filters;
const storage=new Map();
const context={window:{AuralisCore:require('../js/core.js')},document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},location:{protocol:'file:'},matchMedia:()=>({matches:true}),setTimeout:()=>0,clearTimeout(){},cancelAnimationFrame(){},URL:{createObjectURL:()=> 'blob:mock',revokeObjectURL(){}},console};
vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(root,'js/tracks.js'),'utf8'),context);vm.runInContext(fs.readFileSync(path.join(root,'js/app.js'),'utf8'),context);
const click=id=>ids[id].click(),text=id=>ids[id].textContent;
(async()=>{
 assert.equal(text('hero-title'),'Afterglow');assert.equal(ids['library-list'].children.length,5);
 click('play');await Promise.resolve();assert.equal(text('audio-status'),'PLAYING');
 click('next');await Promise.resolve();assert.equal(text('hero-title'),'Lunar Bloom');
 click('previous');await Promise.resolve();assert.equal(text('hero-title'),'Afterglow');
 click('play');assert.equal(text('audio-status'),'READY');
 ids.seek.value=500;ids.seek.dispatch('input');assert.equal(ids.audio.currentTime,32.5);
 ids.volume.value=25;ids.volume.dispatch('input');assert.equal(ids.audio.volume,.25);click('mute');assert.equal(ids.audio.muted,true);
 click('hero-favorite');assert.equal(ids['hero-favorite'].attrs['aria-pressed'],'true');filters[1].click();assert.equal(ids['library-list'].children.length,1);
 filters[0].click();ids.search.value='coast';ids.search.dispatch('input');assert.equal(ids['library-list'].children.length,1);ids.search.value='';ids.search.dispatch('input');
 click('shuffle');assert.equal(ids.shuffle.attrs['aria-pressed'],'true');click('repeat');assert.equal(ids.repeat.attrs['aria-pressed'],'true');click('autoplay');assert.equal(ids.autoplay.attrs['aria-pressed'],'false');
 click('speed');assert.equal(ids.audio.playbackRate,1.25);
 ids.files.dispatch('change',{target:{files:[{name:'Demo.wav',type:'audio/wav'}],value:''}});assert.equal(text('track-count'),'6 tracks');assert.equal(ids['library-list'].children.length,1);
 click('clear-imported');assert.equal(text('track-count'),'5 tracks');
 assert.equal(JSON.parse(storage.get('auralis.favorites'))[0],'afterglow');
 console.log('Mock DOM controller smoke tests passed: playback, seeking, volume, navigation, favorites, search, settings, imports.');
})().catch(e=>{console.error(e);process.exit(1);});
