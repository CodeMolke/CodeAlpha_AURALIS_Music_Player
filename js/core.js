/* Pure queue logic, usable in the browser and in Node.js tests. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AuralisCore=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
  'use strict';
  function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '—';let s=Math.floor(seconds);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
  function shuffle(items,random=Math.random){const result=[...items];for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
  class Queue {
    constructor(ids,random=Math.random){this.base=[...new Set(ids)];this.order=[...this.base];this.current=this.order[0]??null;this.shuffled=false;this.repeat='off';this.random=random;}
    select(id){if(!this.base.includes(id))return false;this.current=id;return true;}
    setShuffle(on){this.shuffled=Boolean(on);this.order=this.shuffled?[this.current,...shuffle(this.base.filter(id=>id!==this.current),this.random)].filter(Boolean):[...this.base];}
    add(id){if(!this.base.includes(id)){this.base.push(id);this.order.push(id);if(!this.current)this.current=id;}}
    remove(id){this.base=this.base.filter(x=>x!==id);this.order=this.order.filter(x=>x!==id);if(this.current===id)this.current=this.order[0]??null;}
    cycleRepeat(){this.repeat=({off:'all',all:'one',one:'off'})[this.repeat];return this.repeat;}
    next(manual=false){
      if(!this.order.length)return null;
      if(!manual&&this.repeat==='one')return this.current;
      const index=this.order.indexOf(this.current);
      if(index<this.order.length-1){this.current=this.order[index+1];return this.current;}
      if(!manual&&this.repeat==='off')return null;
      if(this.shuffled&&this.order.length>1){
        const old=this.current;
        this.order=[...shuffle(this.order.filter(x=>x!==old),this.random),old];
      }
      this.current=this.order[0];return this.current;
    }
    previous(){if(!this.order.length)return null;const index=this.order.indexOf(this.current);this.current=this.order[(index-1+this.order.length)%this.order.length];return this.current;}
    upcoming(){let idx=this.order.indexOf(this.current);const rest=this.order.slice(idx+1);return this.repeat==='all'?[...rest,...this.order.slice(0,idx)]:rest;}
  }
  return {Queue,formatTime,shuffle};
});
