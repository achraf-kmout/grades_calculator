'use strict';
const KEY='calculatrice-notes-v8'; // Preserve V8's current calculation.
const HISTORY_KEY='calculatrice-notes-history-v1';
const initial=()=>({expr:'',done:false,quick:false});
const valid=/^-?(?:\d+(?:\.\d*)?(?:[+-]\d+(?:\.\d*)?)*[+-]?)?$/;
const tail=/\d+(?:\.\d*)?$/;
const number=s=>{const [a,b='']=s.split('.');return {n:BigInt((a||'0')+b),p:b.length};};
function sum(a,b,minus=false){const p=Math.max(a.p,b.p);return {n:a.n*10n**BigInt(p-a.p)+(minus?-1n:1n)*b.n*10n**BigInt(p-b.p),p};}
function decimal({n,p}){const sign=n<0n?'-':'';let x=(n<0n?-n:n).toString().padStart(p+1,'0');if(p)x=(x.slice(0,-p)+'.'+x.slice(-p)).replace(/0+$/,'').replace(/\.$/,'');return (n===0n?'':sign)+x;}
function calculate(expr){let total={n:0n,p:0};for(const part of expr.match(/[+-]?\d+(?:\.\d*)?/g)||[]){const neg=part[0]==='-';total=sum(total,number(part.replace(/^[+-]/,'')),neg);}return decimal(total);}
const fmt=s=>s.replace(/\./g,',').replace(/-/g,'−');
function transition(s,action,v){
 if(action==='clear')return initial();
 let {expr,done,quick}=s;
 if(action==='back')return {expr:expr.slice(0,-1),done:false,quick:false};
 if(action==='equals'){
  if(done||!tail.test(expr))return s;
  return {expr:calculate(expr),done:true,quick:false};
 }
 if(action==='op'&&['+','-'].includes(v)){
  if(!expr||expr==='-')return {expr:v==='-'?'-':'',done:false,quick:false};
  expr=/[+-]$/.test(expr)?expr.slice(0,-1)+v:expr+v;
  return {expr,done:false,quick:false};
 }
 if(action==='digit'||action==='decimal'){
  if(action==='digit'&&!/^[0-9]$/.test(v))return s;
  if(done)expr='';else if(quick)expr+='+';
  const term=expr.match(tail)?.[0]||'';
  if(action==='decimal'){if(term.includes('.'))return s;expr+=term?'.':'0.';}
  else {if(term.length>=18)return s;expr=term==='0'?expr.slice(0,-1)+v:expr+v;}
  return {expr,done:false,quick:false};
 }
 if(action==='grade'&&[0.25,0.5,0.75].includes(v)){
  const g=String(v);
  if(done||quick){expr+=(expr?'+':'')+g;}
  else {const term=expr.match(tail)?.[0];if(term)expr=expr.slice(0,-term.length)+decimal(sum(number(term),number(g)));else expr+=g;}
  return {expr,done:false,quick:true};
 }
 return s;
}
function restore(raw){try{const s=JSON.parse(raw);if(s&&typeof s.expr==='string'&&valid.test(s.expr)&&typeof s.done==='boolean'&&typeof s.quick==='boolean')return s;}catch{}return initial();}
function readHistory(raw){try{const list=JSON.parse(raw);if(Array.isArray(list))return list.filter(x=>x&&typeof x.expr==='string'&&typeof x.result==='string'&&valid.test(x.expr)&&tail.test(x.expr)&&/^-?\d+(?:\.\d+)?$/.test(x.result)).slice(0,200);}catch{}return [];}
if(typeof module!=='undefined' &&module.exports)module.exports={initial,transition,restore,fmt,calculate,readHistory};
if(typeof document!=='undefined'){
 const display=document.getElementById('total');let state;try{state=restore(localStorage.getItem(KEY));}catch{state=initial();}
 function render(){const shown=fmt(state.expr||'0');display.textContent=shown;display.classList.toggle('small',shown.length>7);display.classList.toggle('tiny',shown.length>12);display.scrollLeft=display.scrollWidth;document.querySelectorAll('[data-op]').forEach(b=>b.setAttribute('aria-pressed',String(!state.done&&state.expr.endsWith(b.dataset.op))));}
 const dialog=document.getElementById('history-dialog'),historyList=document.getElementById('history-list'),clearHistory=document.getElementById('history-clear');
 let history=[];try{history=readHistory(localStorage.getItem(HISTORY_KEY));}catch{}
 function saveHistory(){try{localStorage.setItem(HISTORY_KEY,JSON.stringify(history));}catch{}}
 function renderHistory(){
  historyList.replaceChildren();clearHistory.disabled=!history.length;
  if(!history.length){const empty=document.createElement('p');empty.className='history-empty';empty.textContent='Aucun calcul enregistré.';historyList.append(empty);return;}
  for(const item of history){const row=document.createElement('div');row.className='history-item';const expr=document.createElement('div');expr.className='history-expr';expr.textContent=fmt(item.expr);const result=document.createElement('div');result.className='history-result';result.textContent='= '+fmt(item.result);row.append(expr,result);historyList.append(row);}
 }
 document.getElementById('history-open').addEventListener('click',()=>{renderHistory();dialog.showModal();});
 document.getElementById('history-close').addEventListener('click',()=>dialog.close());
 clearHistory.addEventListener('click',()=>{if(history.length&&window.confirm('Effacer tous les calculs enregistrés ?')){history=[];saveHistory();renderHistory();}});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 function dispatch(action,v){const before=state;state=transition(state,action,v);if(action==='equals'&&!before.done&&state.done){history.unshift({expr:before.expr,result:state.expr});history=history.slice(0,200);saveHistory();}try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}render();}
 document.querySelector('.keypad').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.digit!==undefined)dispatch('digit',b.dataset.digit);else if(b.dataset.grade)dispatch('grade',Number(b.dataset.grade));else if(b.dataset.op)dispatch('op',b.dataset.op);else if(b.dataset.action)dispatch(b.dataset.action);});
 document.addEventListener('keydown',e=>{if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;if(/^[0-9]$/.test(k))dispatch('digit',k);else if(['+','-'].includes(k))dispatch('op',k);else if(k==='.'||k===',')dispatch('decimal');else if(k==='Enter'||k==='=')dispatch('equals');else if(k==='Backspace')dispatch('back');else if(k==='Escape')dispatch('clear');else return;e.preventDefault();});
 render();
 if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
}
