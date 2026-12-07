'use strict';
const KEY='calculatrice-notes-v2';
const initial=()=>({total:0,input:'',op:null,left:null,history:[],error:false});
const clean=n=>Number.isFinite(n)?Number(n.toPrecision(14)):NaN;
const fmt=n=>Number.isFinite(n)?String(n).replace('.',','):'Erreur';
const symbol={'+':'+','-':'−'};
const value=s=>Number(s.input);
function commit(s,result,label){
  if(!Number.isFinite(result)) return {...s,input:'',op:null,left:null,error:true};
  result=clean(result);
  return {...s,total:result,input:'',op:null,left:null,error:false,history:[...s.history,{label,result}].slice(-200)};
}
function evaluate(s){
  if(!s.op||!s.input||s.input==='.')return s;
  const a=s.left,b=value(s); let r;
  switch(s.op){case '+':r=a+b;break;case '-':r=a-b;break;}
  return commit(s,r,`${fmt(a)} ${symbol[s.op]} ${fmt(b)}`);
}
function transition(s,action,v){
  if(action==='clear')return initial();
  if(s.error){if(action==='digit'||action==='grade'||action==='decimal')s={...s,error:false};else if(action==='back')return {...s,error:false};else return s;}
  if(action==='digit'){
    if(!/^[0-9]$/.test(v))return s;
    if(s.input.length>=14)return s;
    return {...s,input:s.input==='0'?v:s.input+v};
  }
  if(action==='decimal')return s.input.includes('.')?s:{...s,input:(s.input||'0')+'.'};
  if(action==='back'){
    if(s.input)return {...s,input:s.input.slice(0,-1)};
    if(s.op)return {...s,input:String(s.left),op:null,left:null};
    return s;
  }
  if(action==='grade'){
    if(![0.25,0.5,0.75].includes(v))return s;
    if(s.op)return {...s,input:String(clean((s.input?value(s):1)*v))};
    const n=s.input?value(s):1;
    return commit(s,s.total+n*v,`+ ${n===1?fmt(v):`${fmt(n)} × ${fmt(v)}`}`);
  }
  if(action==='op'&&symbol[v]){
    if(s.op){if(!s.input)return {...s,op:v};s=evaluate(s);if(s.error)return s;}
    return {...s,left:s.input?value(s):s.total,op:v,input:''};
  }
  if(action==='equals'){
    if(s.op)return evaluate(s);
    if(s.input)return commit(s,s.total+value(s),`+ ${fmt(value(s))}`);
  }
  return s;
}
function restore(raw,old){
  try {const p=JSON.parse(raw);if(p&&Number.isFinite(p.total)&&typeof p.input==='string'&&/^\d*(\.\d*)?$/.test(p.input)&&Array.isArray(p.history)&&(!p.op||Number.isFinite(p.left)))return p.op&&!symbol[p.op]?{...p,op:null,left:null,input:'',error:false}:p;}catch{}
  try {const p=JSON.parse(old);if(p&&Array.isArray(p.entries)){let s=initial();for(const e of p.entries){if(Number.isInteger(e.count)&&e.count>=1&&e.count<=9&&[1,2,3].includes(e.grade)){s=transition({...s,input:String(e.count)},'grade',e.grade/4);}}if(Number.isInteger(p.pending)&&p.pending>=1&&p.pending<=9)s.input=String(p.pending);return s;}}catch{}
  return initial();
}
if(typeof module!=='undefined'&&module.exports)module.exports={initial,transition,restore,fmt};
if(typeof document!=='undefined'){
  const $=id=>document.getElementById(id);let state;
  try{state=restore(localStorage.getItem(KEY),localStorage.getItem('calculatrice-notes-v1'));}catch{state=initial();}
  function render(){
    const shown=state.error?'Erreur':state.input?state.input.replace('.',','):state.op?fmt(state.left):fmt(state.total);
    $('total').textContent=shown;$('total').classList.toggle('small',shown.length>7);$('total').classList.toggle('tiny',shown.length>12);
    $('expression').textContent=state.error?'Résultat trop grand':state.op?`${fmt(state.left)} ${symbol[state.op]} ${state.input?state.input.replace('.',','): '…'}`:state.input?`Total : ${fmt(state.total)} · ${state.input.replace('.',',')} × …`:state.history.length?state.history.at(-1).label:'Choisissez une valeur à ajouter';
    $('expression').classList.toggle('pending',!!(state.input||state.op));
    document.querySelectorAll('[data-op]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.op===state.op)));
    $('history-count').textContent=`${state.history.length} calcul(s)`;$('empty-history').hidden=state.history.length>0;
    const f=document.createDocumentFragment();for(const h of state.history.slice().reverse()){const li=document.createElement('li'),a=document.createElement('span'),b=document.createElement('span');a.textContent=h.label;b.textContent=`Total : ${fmt(h.result)}`;li.append(a,b);f.append(li);}$('history-list').replaceChildren(f);
  }
  function dispatch(action,v){
    state=transition(state,action,v);
    try{localStorage.setItem(KEY,JSON.stringify(state));}catch{}render();
  }
  document.querySelector('.keypad').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.digit!==undefined)dispatch('digit',b.dataset.digit);else if(b.dataset.grade)dispatch('grade',Number(b.dataset.grade));else if(b.dataset.op)dispatch('op',b.dataset.op);else if(b.dataset.action)dispatch(b.dataset.action);});
  document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key;if(/^[0-9]$/.test(k))dispatch('digit',k);else if(symbol[k])dispatch('op',k);else if(k==='.'||k===',')dispatch('decimal');else if(k==='Enter'||k==='=')dispatch('equals');else if(k==='Backspace')dispatch('back');else if(k==='Escape')dispatch('clear');else return;e.preventDefault();});
  render();
  if('serviceWorker'in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{$('offline').textContent='Hors ligne prêt';$('offline').classList.add('ready');}).catch(()=>{});
}
