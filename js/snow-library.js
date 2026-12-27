(()=>{
'use strict';
const sources=new Map(), cached=new Map(), labels={main:'默认聊天',text:'文字',kaomoji:'颜文字',emoji:'表情',touch:'触碰',poke:'拍一拍',voice:'语音',sticker:'表情包',image:'图片',dict:'词典',eat:'饮食',interact:'互动',music:'音乐',drift:'漂流瓶',period:'经期',fish:'鱼塘',garden:'花园',room:'房间',water:'喝水',piggy:'存钱罐',sync:'同步',reach:'在身边',cjian:'此间',mjfree:'自由字卡'};
const prefix=()=>window.activePrefix?.()||'xy-home-v2:default';
const key=(scope,cid)=> (scope==='公用'?'snow-public':scope==='预设'?'snow-presets':cid?'xy-home-v2:'+cid:prefix())+':snow-library-v1';
function read(k){
 const raw=localStorage.getItem(k)||'{}';
 if(cached.get(k)?.raw!==raw)cached.set(k,{raw,value:JSON.parse(raw)});
 return cached.get(k).value
}
const id=(...items)=>JSON.stringify(items);
const title=x=>typeof x==='string'?x:x?.text??x?.content??x?.t??'';
const replace=(x,t)=>typeof x==='string'?t:{...x,['text'in x?'text':'content'in x?'content':'t']:t};
function register(name,get,lock=false){sources.set(name,{get,lock})}
function bank(scope,name,groups,extra={}){return {scope,name,groups,...extra}}
function split(list,group){
 const map=new Map();
 for(const x of list||[]){if(!x)continue;const n=String(group(x)||'未分组');if(!map.has(n))map.set(n,[]);map.get(n).push(x)}
 return [...map]
}
function project(b,collect=false,cid){
 const k=key(b.scope,cid),state=collect?draft[k]:read(k),base=id(b.scope,b.name);
 if(!collect&&!state[base])return b.groups;
 const changes=state[base]||{}, groups=new Map(),seen=new Map();
 function group(n){
  if(!groups.has(n)){
   const code=id('g',n),meta=changes[code]||{};
   groups.set(n,{n,b,k,base,code,meta,label:meta.label||n,rows:[],items:[]})
  }
  return groups.get(n)
 }
 for(const [n] of b.groups)group(n);
 for(const [n,items] of b.groups)for(const x of items||[]){
  const t=title(x);if(!t)continue;
  const media=b.media||typeof x==='string'&&x.includes('|||');
  const identity=x.id!=null?'#'+x.id:media&&b.ident?b.ident(t):t;
  const tag=id(n,identity),idx=seen.get(tag)||0;seen.set(tag,idx+1);
  const code=id('c',n,identity,idx),meta=changes[code]||{},g=group(meta.to??n);
  if(collect){
   const original=media?(b.caption?.(t)|| (t.indexOf('|||')>0?t.split('|||')[0]:'')||b.name):t;
   g.rows.push({g,code,meta,text:meta.text||original,original,media,source:n,raw:x});
  }else if(!meta.del&&!meta.off&&!g.meta.del&&!g.meta.off){
   let value=x;
   if(meta.text)value=replace(x,media?meta.text+'|||'+t.slice(t.indexOf('|||')<0?0:t.indexOf('|||')+3):meta.text);
   if(b.remap&&g.n!==n)value=b.remap(value,g.n);
   g.items.push(value)
  }
 }
 return collect?[...groups.values()]:[...groups.values()].map(g=>[g.n,g.items])
}
function questions(name,list,collect=false){
 const out=[];
 for(const preset of [true,false]){
  const b=bank(preset?'预设':'专属',name,split(list.filter(x=>!!x&&!!x.isPreset===preset),x=>x.grp||x.group||x.cat||x.kind||'默认'));
  if(collect)out.push(b);else out.push(...project(b).flatMap(g=>g[1]))
 }
 return out
}
function custom(data,scope,collect=false,cid){
 const out={},banks=[];
 for(const [t,groups] of Object.entries(data)){
  if(!Array.isArray(groups)){out[t]=groups;continue}
  const b=bank(scope==='public'?'公用':'专属',labels[t]||t,groups,{media:['image','sticker'].includes(t),ident:window.snowMediaKey,caption:window.snowMediaName});
  banks.push(b);if(!collect)out[t]=project(b,false,cid)
 }
 return collect?banks:out
}
function defaults(data){
 const banks=Object.keys(data).filter(t=>t!=='dict_ext'&&Array.isArray(data[t])).map(t=>{
  const b=bank('预设',labels[t]||t,data[t],{cat:t});data[t]=project(b);return b
 });
 register('默认',()=>banks,true)
}
function moods(data,ta){
 const banks=[];
 if(ta){
  const b=bank('预设','TA的心情',split(data.cards,c=>c.group),{remap:(x,n)=>({...x,group:n})});
  banks.push(b);data.cards=project(b).flatMap(g=>g[1])
 }else{
  for(const [t,name] of Object.entries({mood:'聊天情绪',heart:'心声',specialHeart:'特别心声',intent:'意图'})){
   const b=bank('预设',name,(data[t]||[]).map(g=>[g.group,g.cards]));banks.push(b);
   const result=new Map(project(b));for(const g of data[t]||[])g.cards=result.get(g.group)||[]
  }
  const b=bank('预设','聊天回应',Object.entries(data.followup||{}));banks.push(b);data.followup=Object.fromEntries(project(b))
 }
 register(ta?'心情':'情绪',()=>banks)
}
window.SnowLib={register,bank,project,split,questions,custom,defaults,moods,labels};
let draft,initial,all,selected,mode,scope,category,query,limit,dialog,body,bar,search,filters,info,owner,history;
const el=(tag,parent,txt,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;parent.append(e);return e};
function btn(parent,txt,action,cls){const e=el('button',parent,txt,cls);e.type='button';e.onclick=action;return e}
function select(parent,options,value,fn){const e=el('select',parent);for(const [k,v] of options)e.add(new Option(v,k));e.value=value;e.onchange=()=>fn(e.value);return e}
function matches(anchor){
 const out=[];
 for(const {get,lock} of sources.values()){
  if(lock&&!window.cardLockOpen?.())continue;
  for(const b of get()){
   const state=read(key(b.scope))[id(b.scope,b.name)]||{};
   for(const [n,items] of project(b)){
    for(const x of items){
     let t=title(x);if(!t)continue;
     if(b.media||t.includes('|||'))t=t.indexOf('|||')>0?t.split('|||')[0]:b.caption?.(t)||b.name;
     if(t.toLowerCase().includes(anchor))out.push({t,cat:state[id('g',n)]?.label||n,mod:b.scope+' · '+b.name})
    }
   }
  }
 }
 return out
}
window.SnowLib.matches=matches;
function collect(){
 all=[];
 for(const {get,lock} of sources.values()){
  if(lock&&!window.cardLockOpen?.())continue;
  for(const b of get())all.push(...project(b,true))
 }
}
function patch(o,changes){
 const g=o.g||o,d=draft[g.k],m=d[g.base]??={};
 const v={...m[o.code],...changes};for(const k in v)if(!v[k])delete v[k];
 if(Object.keys(v).length)m[o.code]=v;else delete m[o.code];
 if(!Object.keys(m).length)delete d[g.base]
}
function change(fn){
 history.push(JSON.stringify(draft));if(history.length>20)history.shift();
 fn();selected.clear();collect();render()
}
const deleted=r=>r.meta.del||r.g.meta.del;
function move(rows){
 const g=rows[0].g;
 if(rows.some(r=>r.g.base!==g.base))return alert('请在同一来源和用途内移动，避免改变字卡类型。');
 const dest=all.filter(x=>x.base===g.base&&!x.meta.del);
 if(dest.length<2)return alert('该分类下暂时没有其他分组。');
 const box=el('dialog',dialog,null,'snowDest');el('strong',box,'移到分组');
 const pick=select(box,dest.map(x=>[x.n,x.label]),dest.find(x=>x!==g)?.n,()=>{});
 btn(box,'取消',()=>box.close());btn(box,'移动',()=>{box.close();change(()=>rows.forEach(r=>patch(r,{to:r.source===pick.value?null:pick.value})))});
 box.onclose=()=>box.remove();box.showModal()
}
function edit(r){
 const t=prompt(r.g?(r.media?'修改媒体名称':'编辑字卡'):'设置分组显示名',r.text||r.label)?.trim();
 if(!t)return;
 if(r.media&&t.includes('|||'))return alert('媒体名称不能含有 |||');
 if(!r.g&&all.some(g=>g!==r&&g.base===r.base&&g.label===t))return alert('这个组名已存在');
 change(()=>patch(r,r.g?{text:t===r.original?null:t}:{label:t===r.n?null:t}))
}
function batch(list,op){
 if(!list.length)return;
 if(op==='move')return move(list);
 if(op==='del'&&!confirm('将选中的 '+list.length+' 项移入回收站？'))return;
 if(op==='edit'){
  const from=prompt('批量替换选中字卡中的文字，请输入查找内容');if(!from)return;
  const to=prompt('替换为');if(to===null)return;
  const updates=list.filter(o=>o.text.includes(from)).map(o=>[o,o.text.replaceAll(from,()=>to).trim()]);
  if(!updates.length||updates.some(([o,t])=>!t||(o.media&&t.includes('|||'))))return alert('未匹配或替换后内容无效');
  if(confirm('修改 '+updates.length+' 张字卡？'))change(()=>updates.forEach(([o,t])=>patch(o,{text:t===o.original?null:t})));
  return
 }
 if(op==='rename'){
  const names=prompt('按选择顺序逐个输入新组名，用换行或中文分号分隔',list.map(g=>g.label).join('；'))?.split(/[；\n]/).map(v=>v.trim());
  if(!names)return;if(names.length!==list.length||names.some(v=>!v))return alert('组名数量不符');
  return change(()=>list.forEach((g,i)=>patch(g,{label:names[i]})))
 }
 change(()=>list.forEach(o=>patch(o,op==='del'?{del:true}:op==='restore'?{del:false}:{off:op==='off'})))
}
function actions(){
 bar.replaceChildren();const a=[...selected];
 if(!a.length){el('span',bar,'勾选可批量操作 · 修改后点保存');return}
 btn(bar,'取消 '+a.length,()=>{selected.clear();render()});
 if(mode==='trash')btn(bar,'恢复',()=>batch(a,'restore'));
 else for(const [t,op] of [['开启','on'],['关闭','off'],mode==='groups'?['改名','rename']:['移动','move'],...(mode==='groups'?[]:[['替换','edit']]),['删除','del']])btn(bar,t,()=>batch(a,op))
}
function reset(){selected.clear();limit=50;body.scrollTop=0;render()}
function render(){
 const y=body.scrollTop;body.replaceChildren();filters.replaceChildren();
 const banks=all.filter(g=>!scope||g.b.scope===scope);
 select(filters,[['','所有来源'],...['公用','专属','预设'].map(n=>[n,n])],scope,v=>{focusGroup=null;scope=v;category='';reset()});
 select(filters,[['','全部分类'],...[...new Set(banks.map(g=>g.b.name))].map(n=>[n,n])],category,v=>{focusGroup=null;category=v;reset()});
 select(filters,[['groups','分组'],['cards','单条'],['dup','查重'],['trash','回收站']],mode,v=>{focusGroup=null;mode=v;reset()});
 const terms=query.trim().toLowerCase().split(/\s+/),hit=s=>terms.every(w=>s.toLowerCase().includes(w));
 if(focusGroup!==null)btn(filters,"全部组",()=>{focusGroup=null;reset()});const gs=banks.filter(g=>focusGroup===null||g.n===focusGroup).filter(g=>!category||category===g.b.name);
 let list;
 if(mode==='groups')list=gs.filter(g=>!g.meta.del&&hit(g.label+' '+g.b.name));
 else if(mode==='trash')list=gs.flatMap(g=>g.meta.del?[g]:g.rows.filter(r=>r.meta.del)).filter(o=>hit(o.label||o.text));
 else{
  list=gs.flatMap(g=>g.rows).filter(r=>!deleted(r)&&hit(r.text+' '+r.g.label));
  if(mode==='dup'){
   const counts=new Map();list=list.filter(r=>!r.media);
   for(const r of list)counts.set(r.text,(counts.get(r.text)||0)+1);
   list=list.filter(r=>counts.get(r.text)>1).sort((a,b)=>a.text.localeCompare(b.text))
  }
 }
 info.replaceChildren();el('span',info,list.length+(mode==='groups'?' 组':' 项')+(window.cardLockOpen?.()?'':' · 部分预设已锁定'));
 btn(info,'全选结果',()=>{selected=new Set(list);render()});
 if(history.length)btn(info,'撤销',()=>{draft=JSON.parse(history.pop());selected.clear();collect();render()});
 for(const o of list.slice(0,limit)){
  const g=o.g||o,row=el('div',body,null,'slrow'),cb=el('input',row);cb.type='checkbox';cb.checked=selected.has(o);cb.setAttribute('aria-label','选择'+(o.text||g.label).slice(0,32));
  cb.onchange=()=>{if(cb.checked)selected.add(o);else selected.delete(o);actions()};
  const desc=el('div',row,null,'sldesc');
  const live=o.g?[]:g.rows.filter(r=>!r.meta.del);
  const count=o.g?'':' · '+(g.meta.off?0:live.filter(r=>!r.meta.off).length)+'/'+live.length;
  el('small',desc,g.b.scope+' · '+g.b.name+(o.g?' · '+g.label:'')+count+(o.g&&g.meta.off?' · 组已关':''));
  const titleBtn=btn(desc,o.text||g.label,()=>{if(mode==='trash')return;if(o.g)edit(o);else{scope=g.b.scope;category=g.b.name;mode='cards';query=search.value='';focusGroup=g.n;reset()}},'sltitle');
  if(!o.g)titleBtn.title='查看组内字卡';
  const ops=el('div',desc,null,'slops');
  if(mode==='trash')btn(ops,'恢复',()=>batch([o],'restore'));
  else{
   btn(ops,o.g?'编辑':'改名',()=>edit(o));if(o.g)btn(ops,'移动',()=>move([o]));
   btn(ops,'删除',()=>batch([o],'del'));
   const sw=btn(row,o.meta.off?'已关':'已开',()=>batch([o],o.meta.off?'on':'off'),'slswitch');
   sw.setAttribute('aria-pressed',String(!o.meta.off))
  }
 }
 if(list.length>limit)btn(body,'继续显示',()=>{limit+=50;render()});
 actions();body.scrollTop=y
}
let focusGroup=null;
function dirty(){return JSON.stringify(initial)!==JSON.stringify(draft)}
function save(){
 if(owner!==prefix())return dialog.close();
 if(!dirty())return dialog.close();
 const keys=Object.keys(draft).filter(k=>JSON.stringify(draft[k])!==JSON.stringify(initial[k]));
 if(keys.some(k=>JSON.stringify(read(k))!==JSON.stringify(initial[k])))return alert('另一窗口修改了字卡，请重新打开管理。');
 const written=[];
 try{
  for(const k of keys){localStorage.setItem(k,JSON.stringify(draft[k]));written.push(k)}
 }catch(e){for(const k of written)localStorage.setItem(k,JSON.stringify(initial[k]));return alert('存储空间不足，未保存。')}
 initial=draft;dialog.close();location.reload()
}
async function open(){
 if(dialog?.open)return;
 try{
 await window.mochiSite.ensure('services');await window.hydrateLibScopes?.(['public','own']);
 owner=prefix();initial={};for(const scope of ['公用','专属','预设'])initial[key(scope)]=read(key(scope));
 draft=structuredClone(initial);history=[];selected=new Set();collect();
 query=document.getElementById('chatcard-search')?.value||'';mode=query?'cards':'groups';scope=category='';limit=50;focusGroup=null;
 dialog=document.createElement('dialog');dialog.id='snowLib';dialog.classList.toggle('dark',document.documentElement.dataset.theme==='dark'||document.body.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches));document.body.append(dialog);
 const head=el('div',dialog,null,'slbar');btn(head,'关闭',()=>{if(!dirty()||confirm('放弃未保存的修改？'))dialog.close()});el('strong',head,'全部字卡管理');btn(head,'保存并刷新',save);
 search=el('input',dialog);search.type='search';search.placeholder='搜索字卡或组名';search.value=query;
 let timer;search.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!dialog.open)return;query=search.value;if(mode==='groups'&&query)mode='cards';reset()},145)};
 filters=el('div',dialog,null,'slbar');info=el('div',dialog,null,'slbar');
 body=el('div',dialog,null,'slbody');bar=el('div',dialog,null,'slbar');
 el('small',dialog,'公用和预设在本机共享。保留原库，原有停用和锁定仍生效。');
 dialog.oncancel=e=>{if(dirty()&&!confirm('放弃未保存的修改？'))e.preventDefault()};
 const self=dialog;self.onclose=()=>{clearTimeout(timer);self.remove()};
 render();dialog.showModal();head.querySelector('button').focus()
 }catch(e){console.error(e);alert('字卡未完整载入，请刷新后重试。')}
}
for(const event of ['contact-switched','mochi-cardlock-locked'])document.addEventListener(event,()=>dialog?.close());
const style=el('style',document.head);
style.textContent=`
#snowLib,.snowDest{color:var(--ink,#27384a);background:var(--card,#f6f8fa);border:0;border-radius:20px;box-sizing:border-box;margin:auto;padding:14px;max-width:96vw;width:560px;font-size:15px}
#snowLib[open]{display:flex;flex-direction:column;gap:8px;height:90dvh;max-height:92vh;overflow:hidden}
#snowLib::backdrop,.snowDest::backdrop{background:#121e2b99}
#snowLib button,#snowLib select,#snowLib input,.slopen{font:inherit;color:inherit;border:0;background:transparent;padding:7px;min-height:34px;cursor:pointer}
#snowLib select,#snowLib input[type=search],#snowLib .slswitch,.slopen{background:#849ab724;border-radius:10px;min-width:0}
#snowLib select{flex:1;width:30%;font-size:14px}
#snowLib input[type=checkbox]{width:19px;height:19px;accent-color:#568195;flex:none}
#snowLib .slbody{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
#snowLib .slrow,#snowLib .slbar{display:flex;align-items:center;justify-content:space-between;gap:4px}#snowLib .slbar{flex-wrap:wrap}#snowLib .slbar button{padding:5px}
#snowLib .slrow{padding:10px 0;border-bottom:1px solid #8191a533}
#snowLib .sldesc{flex:1;min-width:0;overflow-wrap:anywhere}
#snowLib small,#snowLib .slops,#snowLib .slbar{font-size:13px}
#snowLib small,#snowLib .slops{opacity:.78}
#snowLib .sltitle{display:block;text-align:left;padding:4px 0;overflow-wrap:anywhere;white-space:pre-wrap;width:100%}
#snowLib .slswitch[aria-pressed=true],#snowLib strong{color:#326382}
#snowLib .slswitch[aria-pressed=false]{opacity:.6}
#snowLib button:active{opacity:.45}
#snowLib,#snowLib .snowDest{background:#f5f8fc;color:#25394a}
#snowLib.dark,#snowLib.dark .snowDest{background:#202933;color:#edf1f6;color-scheme:dark}
#snowLib.dark strong,#snowLib.dark .slswitch[aria-pressed=true]{color:#a4d6f6}
.slopen{display:block;margin:6px auto 10px;font-size:14px;width:94%;color:inherit}
`;
const host=document.querySelector('#page-chatcard .tc-search-wrap');
if(host){const button=btn(host.parentNode,'管理全部字卡',open,'slopen');host.before(button);
 document.getElementById('chatcard-search')?.addEventListener('input',e=>button.textContent=e.target.value?'管理搜索结果':'管理全部字卡')}
})();
