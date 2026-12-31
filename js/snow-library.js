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
 const pool=[...b.groups,...(changes.extra||[])];for(const [n] of pool)group(n);
 for(const [n,items] of pool)for(const x of items||[]){
  const t=title(x);if(!t)continue;
  const media=b.media||typeof x==='string'&&x.includes('|||');
  const identity=x.id!=null?'#'+x.id:media&&b.ident?b.ident(t):t;
  const tag=id(n,identity),idx=seen.get(tag)||0;seen.set(tag,idx+1);
  const code=id('c',n,identity,idx),meta=changes[code]||{},g=group(meta.to??n);
  if(collect){
   const original=media?(b.caption?.(t)|| (t.indexOf('|||')>0?t.split('|||')[0]:'')||b.name):t;
   g.rows.push({g,code,meta,text:meta.text||original,original,media,source:n,raw:x});
  }else if(!meta.del&&!meta.off&&!g.meta.del&&(!g.meta.off||meta.pin||meta.override)){
   let value=x;
   if(meta.text)value=replace(x,media?meta.text+'|||'+t.slice(t.indexOf('|||')<0?0:t.indexOf('|||')+3):meta.text);
   if(b.remap&&g.n!==n)value=b.remap(value,g.n);
   g.items.push(b.name==="文字"&&typeof value==="object"?value.text:value)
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
 if(!("text" in data)){const b=bank(scope==="public"?"公用":"专属","文字",[]);banks.push(b);if(!collect)out.text=project(b,false,cid)}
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
html[data-theme="dark"] :is(#snowDBox,#snowLib,.snowDest){background:var(--private-bg,#171b23);color:var(--private-ink,#e0e5ee);color-scheme:dark}
html[data-theme="dark"] #snowDBox iframe{background:var(--private-bg,#171b23)}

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
style.textContent+="html body button.snow-switch,html body .phone button.snow-switch,html body #page-private-functions .private-date-head button.snow-switch,html body.d #detail .top button.snow-switch{\n display:inline-flex!important;align-items:center!important;justify-content:center!important;\n color:var(--private-accent,#406c96)!important;flex:0 0 40px!important;width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;box-sizing:border-box;\n padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;border-radius:50%!important;cursor:pointer;touch-action:manipulation;vertical-align:middle;line-height:1\n}\nhtml body button.snow-switch svg{width:21px!important;height:21px!important;fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;pointer-events:none}\nhtml body button.snow-switch:focus-visible{outline:2px solid currentColor;outline-offset:-3px}\nhtml body button.snow-switch:active{transform:scale(.92)}\nhtml body .phone #deco-widget>.snow-switch{position:absolute!important;right:5px;top:5px;z-index:6}\n.snow-settings-title{display:flex;align-items:center;justify-content:space-between;flex-shrink:0;margin:8px 12px 0;font-size:21px;color:var(--private-ink)}\n#page-setting:has(>.private-settings-menu[hidden])>.snow-settings-title{display:none!important}\n#page-setting>.set-title{position:relative;padding-right:52px}\n#page-setting>.set-title>.snow-switch{position:absolute;right:8px;top:0}\nhtml body .phone .chat-head:has(>.snow-switch){gap:6px}\nhtml body .phone .chat-head:has(>.snow-switch) .ch-name{min-width:0}\nhtml body.d .homehead .chat-title{margin-right:auto}\nhtml body.d #detail .top .lineup{gap:6px}\nhtml body.d #detail.selecting #selection{margin-right:auto}\nhtml body.d #detail.selecting #mode{margin-left:0}\nhtml.night body.d{--private-accent:#eee}\nhtml.night body.d #dlg :is(input,textarea,select),html.night body.d #q{background:transparent!important;color:#eee!important}\nhtml.night body.d .row+.row{border-color:#484848}\nhtml.night body.d .group .row .fixed,html.night body.d .tick.checked{color:#eee;background:#555}\nhtml.night body.d #actions button.danger,html.night body.d .danger{color:#ffaead}\nhtml.night body.d #groupSlider::-webkit-slider-runnable-track{background:#494949}\nhtml.night body.d #groupSlider::-moz-range-track{background:#494949}\nhtml.night body.d #selection,html.night body.d #summary{color:#eee}\n@media(max-width:370px){html body .phone .chat-head:has(>.snow-switch){gap:3px}html body.d #detail .top h1{font-size:17px}html body.d #detail #mode{min-width:54px}}\n#snowDBox{border:0;border-radius:20px;overflow:hidden;padding:0;margin:auto;width:min(100vw,510px);max-width:100vw;height:min(100dvh,900px);max-height:100dvh;background:var(--private-panel,#fff)}#snowDBox::backdrop{background:#0c233e60}#snowDBox iframe{width:100%;height:100%;border:0;display:block}";
const chatTypes=['文字','颜文字','表情','拍一拍','语音','表情包','图片']
function belongs(g,i){
 const n=g.b.name,s=g.b.scope
 if(i<4)return s===(i%2?'专属':'公用') && (i<2?chatTypes.includes(n):Object.values(labels).includes(n)&&!chatTypes.includes(n))
 if(s!==(i<12?'专属':'预设'))return false
 if(i===4||i===18)return n.startsWith('寻踪日常')
 if(i===5||i===19)return n==='今日情话'
 if(i===20)return n==='位置卡'
 if(i===12)return ['默认聊天','颜文字','表情','触碰'].includes(n)
 if(i===13)return n==='词典'
 if(i===15)return ['聊天情绪','心声','特别心声','意图'].includes(n)
 if(i===16)return n==='TA的心情'
 if(i===17)return n==='聊天回应'
 if(i===14)return ![12,13,15,16,17,18,19,20,21,22,23,24,25,26].some(j=>belongs(g,j))
 return n===['TA的询问','TA的小问题','TA的好奇','TA的吐槽','TA的查岗','TA的邀请'][i<12?i-6:i-21]
}
let busy=false,nativeTarget
async function launchD(target,i){
 if(busy||dialog?.open)return
 busy=true
 try{
 await window.mochiSite.ensure('services');await window.hydrateLibScopes?.(['public','own'])
 owner=prefix();initial={};for(const s of ['公用','专属','预设'])initial[key(s)]=read(key(s))
 draft=structuredClone(initial);collect()
 const list=all.filter(g=>belongs(g,i)&&!g.meta.del)
 const box=dialog=document.createElement('dialog');box.id='snowDBox'
 document.body.append(box)
 const frame=el('iframe',box);frame.title='字卡库';frame.id='preview-D'
 const close=()=>{if(!dirty())box.close();else if(confirm('保存字卡修改并刷新页面？'))save()}
 box.oncancel=e=>{e.preventDefault();close()}
 box.onclose=()=>box.remove()
 const source=new Map(),rows=new Map(),added=[]
 
 const cards=list.map(g=>{
  const model={name:g.label,on:!g.meta.off,cards:[]}
  source.set(model,g)
  for(const r of g.rows)if(!r.meta.del){
   const card={text:r.text,on:!r.meta.off&&(!g.meta.off||!!r.meta.pin||!!r.meta.override),pin:!!r.meta.pin}
   model.cards.push(card);rows.set(card,r)
  }
  return model
 })
 const scope=i===0?'公用':'专属'
 let snapshot=JSON.stringify(cards)
 const original=()=>{if(dirty()){alert('请先保存修改后再打开原有工具。');return}box.close();nativeTarget=target;try{target.click()}finally{nativeTarget=null}}
 const persist=()=>{
  if(JSON.stringify(cards)===snapshot&&JSON.stringify(initial)===JSON.stringify(draft))return; if(!box.open||owner!==prefix())return
  draft=structuredClone(initial)
  if(JSON.stringify(cards)===snapshot)return
  const used=new Set(),names=new Set()
  for(const m of cards){
   let g=source.get(m)
   if(!g)continue
   patch(g,{label:m.name===g.n?null:m.name,off:!m.on})
   for(const c of m.cards){
    const r=rows.get(c);if(!r)continue
    used.add(r)
    patch(r,{off:!c.on,pin:!!c.pin,override:c.on&&!m.on&&!c.pin,text:c.text===r.original?null:c.text,to:r.source===g.n?null:g.n})
   }
  }
  for(const [m,g] of source)if(!cards.includes(m))patch(g,{del:true})
  for(const r of rows.values())if(!used.has(r)&&cards.some(m=>source.get(m)===r.g))patch(r,{del:true})
  for(const m of cards){
   const g=source.get(m)
   if(g&&g.b.name!=='文字')continue
   const extras=m.cards.filter(c=>!rows.has(c))
   if(g&&!extras.length)continue
   const k=key(scope),base=id(scope,'文字'),state=draft[k][base]??={}
   const n=g?g.n:m.name
   const map=state.extra??=[]
   let pair=map.find(x=>x[0]===n)
   if(!pair){pair=[n,[]];map.push(pair)}
   if(!g)state[id('g',n)]={off:!m.on}
   for(const c of extras){
    const uid=c.uid??=crypto.randomUUID()
    pair[1].push({id:uid,text:c.text})
    state[id('c',n,'#'+uid,0)]={off:!c.on,pin:!!c.pin,override:c.on&&!m.on}
   }
  }
 }
 box.api={cards,i,persist,original,close,source,rows,submit:()=>{persist();if(dirty())save();else box.close()},discard:()=>{if(!dirty()||confirm('放弃未保存的修改？'))box.close()}}
 frame.srcdoc="<!doctype html><html lang=zh-CN><meta charset=utf-8><meta name=viewport content=\"width=device-width,initial-scale=1\"><title>Snow · 字卡库 D 版完整预览</title>\n<style>\n*{box-sizing:border-box}body{margin:0;color:#23374b;background:linear-gradient(155deg,#e3eff9,#f6f8fc 52%,#e9e7f4) fixed;font:15px/1.55 system-ui,\"Noto Sans CJK SC\",sans-serif;min-height:100vh}main{max-width:580px;margin:auto;padding:22px 16px 60px}header,.row,.chat-item,nav,.card-tabs{display:flex;align-items:center;gap:10px}header,nav{justify-content:space-between}header{color:#627f97;font-size:12px;letter-spacing:1px;margin-bottom:20px}header b{font-size:17px;color:#426887}button,input{font:inherit;color:inherit;border:0;background:none;min-width:0}button,.chat-item{cursor:pointer}button{font-size:14px;color:#386b96;padding:7px 9px;border-radius:10px}button:hover,.chat-item:hover{background:#dfedf9}h1,.chat-title{font-size:25px;font-weight:650;margin:12px 0}.card-tabs{background:#dce7f2;border-radius:14px;padding:4px}.cc-tab{flex:1}.sel{background:white!important;box-shadow:0 2px 6px #33567812}input{border-radius:13px;padding:11px 14px;width:100%;background:#ffffffb0;margin:14px 0;outline-color:#8ab2db}.tc-search-wrap{padding:0!important}.chat-item,.group,dialog{background:#ffffffca;border:1px solid white;box-shadow:0 4px 16px #39557208;border-radius:18px;padding:15px;margin-bottom:12px}.av{display:grid;place-items:center;background:#e6effa;width:40px;height:40px;border-radius:14px;flex:none}.av svg{width:22px;stroke:#547ba3}.ci,.grow{flex:1;overflow-wrap:anywhere}.n{font-weight:550}.m,small,.t{color:#73869a;font-size:12px}.t:after{content:'  ›'}.note,.sm-set-hint,[hidden]{display:none!important}.chips{display:flex;overflow:auto;gap:7px;padding:4px 0}.chips button{white-space:nowrap;background:#dce9f4;padding:6px 14px;border-radius:20px}.group{padding:0;overflow:hidden}.row{padding:15px 14px}.row+.row{border-top:1px solid #e6edf3}.gh{background:#eef5fc}.gh b{display:block;font-size:16px}.sw{width:40px;height:24px;background:#bac7d3!important;border-radius:30px;padding:3px;flex:none}.sw:before{display:block;content:'';width:18px;height:18px;background:white;border-radius:50%;box-shadow:0 1px 3px #2343}.sw.on{background:#578bb8!important}.on:before{margin-left:auto}.dim{color:#8996a2}.more{color:#65819b;font-weight:bold;letter-spacing:1px}.solid{background:#416f99!important;color:white;padding:8px 16px}.danger{color:#b74a51}dialog{margin:auto;width:min(90vw,400px);background:#f7fbff;padding:22px;color:inherit}dialog::backdrop{background:#172f4c52;backdrop-filter:blur(3px)}dialog button{padding:10px}dialog h3{margin:0 0 15px;overflow-wrap:anywhere}#toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:#29425a;color:white;padding:10px 18px;border-radius:15px;white-space:nowrap}#toast button{color:#badeff}nav button{padding-left:0}#list{margin-top:3px}\nnav{gap:3px}#tools{margin-left:auto}nav button{padding:8px 6px}#mode{font-weight:600;margin-left:4px}#bar{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:min(100%,580px);z-index:3;padding:7px 12px calc(12px + env(safe-area-inset-bottom));background:#fafdff;border-radius:20px 20px 0 0;box-shadow:0 -4px 25px #34587920}.line,#actions{display:flex;align-items:center;gap:4px}.line{font-size:13px;margin-bottom:6px}.line b{flex:1}.line button{font-size:13px;padding:8px 4px}#actions button{background:#e6eff8;flex:1;padding:11px 0;font-weight:550}#actions .danger{background:#fbe9eb}button:disabled{opacity:.45;cursor:default}.selecting{padding-bottom:140px}.selecting~#toast,body:has(.selecting) #toast{bottom:155px}.selecting .row{cursor:pointer}.tick{border:1.5px solid #abc1d4;width:22px;height:22px;padding:0;line-height:18px;flex:none;border-radius:7px}.checked{color:white;background:#477ba7!important;border-color:#477ba7}.chosen{background:#e3effc}.row{gap:7px;padding:12px}.pin{display:grid;place-items:center;color:#9eafbf;padding:9px 6px}.fixed{color:#3776ad;background:#e3effb}.more{padding:9px 4px}.row small{font-size:12px}.sw{margin:0 3px}#toast{z-index:6}#selection{padding:7px 0}@media(max-width:350px){nav button,#actions button{font-size:12px}.solid{padding:8px}.row{padding:10px 8px}}</style><style>\nbody{background:linear-gradient(160deg,#e7f1fb,#f3f6fb 54%,#eef0f8) fixed;scrollbar-width:none}::-webkit-scrollbar{display:none}main{padding:16px 15px 40px}\n.top{display:flex;flex-direction:column;gap:13px;margin:0 0 16px}.lineup,.find,#tools,.top button{display:flex;align-items:center}.lineup{gap:9px}.top button{justify-content:center;white-space:nowrap;padding:0 9px;min-height:36px;gap:5px}.top svg{flex:none}.top h1{margin:0;font-size:20px;line-height:1.4;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;flex:1;font-weight:650;color:#1d354d}\n#back{width:32px;margin-left:-7px;padding:0;color:#2d4c69}#back svg{width:23px;height:23px}#mode{margin:0;font-weight:500;padding:0 4px}#selection{font-size:15px;padding:5px 0}.selecting .top h1{display:none}.selecting #mode{margin-left:auto}.find{background:#ffffffd9;border-radius:12px;gap:9px;padding:0 12px;flex:1;min-width:0;color:#7691aa}.find:focus-within{box-shadow:0 0 0 2px #a8cce8}#q{margin:0;padding:0;height:40px;font-size:15px;color:#25425b;background:none;outline:none}#q::placeholder{color:#8496aa}.add{background:#416f99!important;color:white;border-radius:50%;width:36px}.chips{padding:0;gap:6px;scrollbar-width:none;max-width:100%}.top .chips button{min-height:32px;border-radius:18px;padding:0 14px;background:transparent;color:#62788d}.top .chips .sel{background:#426f97!important;color:white;box-shadow:none}\n.a .lineup:first-child{position:relative;justify-content:space-between}.a h1{text-align:center;position:absolute;left:50%;transform:translateX(-50%);max-width:60%;font-size:18px}.a .chips{background:#dbe7f2;border-radius:11px;padding:3px;gap:2px}.a .chips button{flex:1;border-radius:9px}.a .chips .sel{background:white!important;color:#284963;box-shadow:0 1px 5px #193b5812}.a .add{border-radius:12px;height:40px;width:40px}\n.b h1{font-size:23px}.b .lineup{gap:6px}.b .chips{gap:22px;border-bottom:1px solid #d2deea}.b .chips button{padding:0 2px 8px;border-radius:0;border-bottom:2px solid transparent;font-size:15px}.b .chips .sel{background:transparent!important;color:#275984;font-weight:600;border-color:#396f9d}.b .add{margin-left:6px}\n.c .chips{display:none}.c select{max-width:44%;min-width:78px;border:0;border-radius:11px;background:#d7e6f5;color:#315981;font:inherit;font-size:14px;padding:0 10px;height:40px}.c .lineup{gap:6px}.c .add{background:transparent!important;color:#386b96}.c #mode{border-right:1px solid #cbd9e6;padding-right:12px;min-height:22px}\n.d{background:white}.d main{background:linear-gradient(#edf5fc,white 350px)}.d .top{gap:14px}.d .group{border-color:#e4ebf1}.d .ops{gap:8px}.d #tools{flex:1;gap:8px}.d #tools button,.d #mode{background:#fff;border:1px solid #d8e4ef;flex:1;padding:0 7px}.d #mode{flex:none;min-width:21%}.d #tools button:last-child{background:#416f99;color:white}.d .chips button{background:#e5edf6}.d .find{border:1px solid #dbe6ef}.d h1{font-size:22px}.d .selecting .ops{display:none}.d .selecting #mode{display:flex}\ndialog button{min-height:42px}dialog h3{font-size:17px}#list{margin:0}.selecting #selection{width:auto}.top button:active{opacity:.7}\n\n.groupbar{display:flex;align-items:center;min-width:0;gap:7px;width:100%}\n.groupbar .chips{min-width:0;flex:1 1 0;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;gap:8px;scroll-padding-inline:5px}\n.top .groupbar .chips button{flex:0 0 auto;width:max-content;max-width:90%;min-width:0;white-space:nowrap}\n.groupbar .chips button span{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}\n.a .groupbar .chips button{flex:1 0 auto}\n.b .groupbar .chips{gap:22px}\n.top .expand{width:36px;flex:none;padding:0;background:#ffffffc9;border:1px solid #d7e4ef;border-radius:11px}\n.c .groupbar{display:none}\n#dlg{max-height:89vh;overflow:auto}\n#dlg .choices{display:grid;gap:5px;max-height:48vh;overflow-y:auto;overscroll-behavior:contain}\n#dlg .choices button{white-space:normal;overflow-wrap:anywhere;text-align:left;padding:9px 12px;background:#eef4fa}\n#dlg .choices button.active{background:#416f99;color:white}\n#dlg h3{margin-bottom:5px}\n#dlg .choices:empty:after{content:\"没有匹配的分组\";padding:12px}\n\n.railWrap{min-width:0;flex:1 1 0}\n.railWrap .chips{width:100%;box-sizing:border-box}\n.groupbar{align-items:flex-start}\n.groupbar .expand{margin-top:0}\n#groupSlider{appearance:none;-webkit-appearance:none;background:transparent;display:block;width:100%;height:26px;margin:0 0 -9px;padding:0;border:0;cursor:pointer;touch-action:pan-y;outline-offset:1px}\n#groupSlider::-webkit-slider-runnable-track{height:5px;border-radius:6px;background:#dce7f1}\n#groupSlider::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:var(--grip,56px);height:7px;margin-top:-1px;border-radius:8px;background:#739bbd;cursor:grab}\n#groupSlider::-moz-range-track{height:5px;border-radius:6px;background:#dce7f1}\n#groupSlider::-moz-range-thumb{border:0;width:var(--grip,56px);height:7px;border-radius:8px;background:#739bbd;cursor:grab}\n#groupSlider:active::-webkit-slider-thumb{background:#416f99;cursor:grabbing}\n#groupSlider:active::-moz-range-thumb{background:#416f99;cursor:grabbing}\n</style><style>\nbody.d{background:#f6f9fd}body.d main{min-height:100vh;background:linear-gradient(#e8f2fb,#f6f9fd 315px);padding-top:16px}\n.homehead{display:flex;align-items:center;justify-content:space-between;margin:0 0 16px}\n.chat-title{font-size:24px;margin:0}.homehead button{border:1px solid #dbe5ee;background:white;padding:7px 13px}\n.card-tabs{gap:4px;background:#dce9f5}.cc-tab{padding:8px 2px;color:#586f84}.cc-tab.sel{color:#274e71;font-weight:600}\n#chatcard-search{font-size:15px;margin:14px 0 0;border:1px solid #dfeaf3;background:#fff}\nh2{font-size:13px;font-weight:550;color:#637e96;letter-spacing:.04em;margin:21px 3px 8px}\n.chat-item{background:white;border:1px solid #e0e9f2;border-radius:15px;padding:13px;margin-bottom:8px;gap:12px;box-shadow:0 3px 6px #22486b03}\n.chat-item:hover{background:#eff6fc}.av{background:#eaf3fc;border-radius:12px}.av svg{height:22px;fill:none}.t{font-size:13px;white-space:nowrap;color:#496b8a}.t:after{font-size:19px;margin-left:7px;color:#8faac1}.m{margin-top:2px}.n{line-height:1.4}\nfooter,#empty{text-align:center;padding:18px 0;color:#73869a;font-size:12px}\n#dlg textarea,#dlg select{width:100%;padding:12px;font:inherit;background:white;color:inherit;border:1px solid #d9e5f0;border-radius:11px;margin:10px 0 0;font-size:16px;resize:vertical}#dlg p,#list p{color:#617a92;font-size:13px}\n#dlg>button{display:block;width:100%;margin-top:7px;border:1px solid #dce7f1}#dlg>button:last-child{border:0;color:#667e94}#dlg>h3{max-height:24vh;overflow:auto}#dlg{overscroll-behavior:contain}\n#dlg input,#q{font-size:16px}.d .top h1{font-size:clamp(17px,5.5vw,22px)}.d .selecting .ops{display:none}.selecting .row small{white-space:nowrap}.row .grow{white-space:pre-wrap}\n@media(max-width:360px){body.d main{padding-inline:10px}.chat-item{padding:11px;gap:9px}.d #tools button{font-size:13px}.group .row{gap:5px}.line button{font-size:12px}.t{font-size:12px}}\n</style><style>\nhtml,body.d,body.d main{min-height:100%;background:transparent}body.d main{padding:16px 12px 36px}.chat-title{font-size:21px}body.d .homehead{margin-bottom:12px}.chat-item{background:#ffffffc9}.homehead button{padding:6px 10px}.top .chips{scrollbar-width:none}\nhtml.night{color-scheme:dark}html.night body.d{color:#eee}html.night :is(.group,.chat-item,.gh,#dlg,.find,#bar,.homehead button,#mode,#tools button:first-child,.expand,.card-tabs,input,textarea,select){background:#303030!important;color:#eee!important;border-color:#484848!important}\nhtml.night :is(.av,.chips button,.chosen,.sel,.choices button,.fixed,#actions button){background:#393939!important;color:#eee!important}html.night :is(small,.t,.m,h2,.dim,#saveState,#dlg p){color:#aaa}html.night .top h1,html.night button{color:#eee}html.night .row+.row{border-color:#484848}html.night .chips .sel,html.night .card-tabs .sel{background:#555!important}html.night .av svg{stroke:#eee}\n</style><style>html body button.snow-switch,html body .phone button.snow-switch,html body #page-private-functions .private-date-head button.snow-switch,html body.d #detail .top button.snow-switch{\n display:inline-flex!important;align-items:center!important;justify-content:center!important;\n color:var(--private-accent,#406c96)!important;flex:0 0 40px!important;width:40px!important;height:40px!important;min-width:40px!important;min-height:40px!important;box-sizing:border-box;\n padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;border-radius:50%!important;cursor:pointer;touch-action:manipulation;vertical-align:middle;line-height:1\n}\nhtml body button.snow-switch svg{width:21px!important;height:21px!important;fill:none!important;stroke:currentColor!important;stroke-width:1.8!important;pointer-events:none}\nhtml body button.snow-switch:focus-visible{outline:2px solid currentColor;outline-offset:-3px}\nhtml body button.snow-switch:active{transform:scale(.92)}\nhtml body .phone #deco-widget>.snow-switch{position:absolute!important;right:5px;top:5px;z-index:6}\n.snow-settings-title{display:flex;align-items:center;justify-content:space-between;flex-shrink:0;margin:8px 12px 0;font-size:21px;color:var(--private-ink)}\n#page-setting:has(>.private-settings-menu[hidden])>.snow-settings-title{display:none!important}\n#page-setting>.set-title{position:relative;padding-right:52px}\n#page-setting>.set-title>.snow-switch{position:absolute;right:8px;top:0}\nhtml body .phone .chat-head:has(>.snow-switch){gap:6px}\nhtml body .phone .chat-head:has(>.snow-switch) .ch-name{min-width:0}\nhtml body.d .homehead .chat-title{margin-right:auto}\nhtml body.d #detail .top .lineup{gap:6px}\nhtml body.d #detail.selecting #selection{margin-right:auto}\nhtml body.d #detail.selecting #mode{margin-left:0}\nhtml.night body.d{--private-accent:#eee}\nhtml.night body.d #dlg :is(input,textarea,select),html.night body.d #q{background:transparent!important;color:#eee!important}\nhtml.night body.d .row+.row{border-color:#484848}\nhtml.night body.d .group .row .fixed,html.night body.d .tick.checked{color:#eee;background:#555}\nhtml.night body.d #actions button.danger,html.night body.d .danger{color:#ffaead}\nhtml.night body.d #groupSlider::-webkit-slider-runnable-track{background:#494949}\nhtml.night body.d #groupSlider::-moz-range-track{background:#494949}\nhtml.night body.d #selection,html.night body.d #summary{color:#eee}\n@media(max-width:370px){html body .phone .chat-head:has(>.snow-switch){gap:3px}html body.d #detail .top h1{font-size:17px}html body.d #detail #mode{min-width:54px}}\n</style><style>.liveops{display:flex;justify-content:flex-end;gap:4px;margin:0 0 10px}.liveops button:first-child{margin-right:auto}.selecting .liveops{display:none}body.d main{background:#f5f8fc}html.night body.d main{background:#282828}\nhtml.night body.d #dlg :is(textarea,input,select,option){background:#282828!important;color:#eee!important;border-color:#484848!important;caret-color:currentColor;-webkit-text-fill-color:currentColor}\nhtml.night body.d #dlg .choices button{background:#303030;color:#eee;border-color:#484848}\nhtml.night body.d #dlg :is(.choices button.active,.solid){background:#555!important;color:#fff!important}\nhtml.night body.d #dlg ::placeholder{color:#aaa;opacity:1}\nhtml.night body.d #detail #groupSlider{background:transparent!important}\nhtml.night body.d main{background:#282828;color:#eee}\nhtml.night body.d .group{background:radial-gradient(ellipse at 78% 0%,#ffffff10 0%,#ffffff04 46%,transparent 75%),linear-gradient(110deg,#252525ba 0%,#343434c7 58%,#292929bf 100%)!important;border:1px solid #ffffff0c!important;box-shadow:inset 0 1px 0 #ffffff0b,0 6px 20px #00000015}\nhtml.night body.d :is(.gh,.chat-item,.row){background:transparent!important;border-color:#ffffff1a;color:#eee}\nhtml.night body.d :is(.find,#dlg input,#dlg textarea,#dlg select){background:#1f1f1f!important;border-color:#404040!important}\nhtml.night body.d :is(#tools button,#actions button,.line button,.liveops button,#dlg button,.sw){background:#404040!important;color:#eee;border-color:#505050}\nhtml.night body.d :is(#detail,#dlg) :is(.solid,.chips button.sel,.choices button.active,.pin.fixed,.sw.on,.tick.checked,#tools button:last-child){background:#dadad7!important;color:#16191c!important}\nhtml.night body.d .sw.on:before{background:#292929}\nhtml.night body.d #groupSlider::-webkit-slider-thumb{background:#aaa}\nhtml.night body.d #groupSlider::-moz-range-thumb{background:#aaa}\nhtml.night body.d #dlg{box-shadow:0 12px 48px #0006}\nhtml.night body.d #dlg::backdrop{background:#0008}\nhtml.night body.d #q::placeholder{color:#aaa}\nhtml.night body.d #detail .top button.snow-switch{color:#eee!important;background:transparent!important}\nhtml:not(.night) body.d{--private-accent:var(--accent);background:var(--bg);color:var(--ink)}\nhtml:not(.night) body.d main{background:var(--bg);color:var(--ink)}\nhtml:not(.night) body.d :is(.group,.find,#dlg,#bar,.expand,.chat-item,.card-tabs,#mode,#tools button,#actions button,.liveops button,input,textarea,select){background:var(--panel)!important;color:var(--ink)!important;border-color:var(--line)!important}\nhtml:not(.night) body.d :is(.row,.top h1,.gh b,#back,button,.more){color:var(--ink);border-color:var(--line)}\nhtml:not(.night) body.d :is(.gh,.chips button,.choices button,.pin.fixed,.chosen){background:var(--soft)!important;color:var(--ink)!important}\nhtml:not(.night) body.d :is(.dim,.m,small,#summary,#saveState,#dlg p){color:var(--muted)}\nhtml:not(.night) body.d :is(input,textarea)::placeholder{color:var(--muted)}\nhtml:not(.night) body.d .sw{background:var(--line)!important}\nhtml:not(.night) body.d :is(#detail,#dlg) :is(.solid,.sw.on,.tick.checked,.chips button.sel,.choices button.active,#tools button:last-child,.card-tabs .sel){background:var(--accent)!important;color:var(--panel)!important}\nhtml:not(.night) body.d :is(.pin.fixed,.more,.liveops button){color:var(--accent)!important}\nhtml:not(.night) body.d .danger{color:#ad4343!important}\nhtml:not(.night) body.d #groupSlider{background:transparent!important}\nhtml:not(.night) body.d #groupSlider::-webkit-slider-runnable-track{background:var(--line)}\nhtml:not(.night) body.d #groupSlider::-moz-range-track{background:var(--line)}\nhtml:not(.night) body.d #groupSlider::-webkit-slider-thumb{background:var(--accent)}\nhtml:not(.night) body.d #groupSlider::-moz-range-thumb{background:var(--accent)}\n</style><body class=\"d\"><main>\n<div class=\"page\" id=\"page-chatcard\" hidden=\"\">\n      <div class=\"homehead\"><div class=\"chat-title\">字卡库</div><button onclick=\"dataMenu()\">导入 / 导出</button></div><input id=\"file\" hidden type=\"file\" accept=\"application/json,.json\" onchange=\"restoreFile(this)\">\n      <div class=\"card-tabs cc-top-tabs\">\n        <button class=\"cc-tab sel\" data-ccsect=\"custom\">可自定义字卡</button>\n        <button class=\"cc-tab\" data-ccsect=\"preset\">系统预设字卡</button>\n      </div>\n      <div class=\"tc-search-wrap\" style=\"padding:0 12px 8px\">\n        <input type=\"text\" id=\"chatcard-search\" class=\"tc-input\" placeholder=\"搜索当前栏的分类、分组或字卡\" style=\"width:100%\">\n      </div>\n      <div id=\"empty\" hidden>没有找到匹配结果，试试切换上方分类。</div><div class=\"cc-sect-body\" id=\"cc-sect-custom\">\n      \n      <div class=\"chat-item glass\" id=\"li-custom-cards-public\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M3.6 9h16.8M3.6 15h16.8M12 3a15 15 0 000 18M12 3a15 15 0 010 18\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">公用字卡</div><div class=\"m\">聊天和保留功能均可使用</div></div>\n        <div class=\"t\" id=\"cc-pub-count\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-custom-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 19.5A2.5 2.5 0 016.5 17H20\"></path><path d=\"M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">专属字卡</div><div class=\"m\">仅用于当前角色</div></div>\n        <div class=\"t\" id=\"cc-list-count\">0</div>\n      </div>\n      \n      <div class=\"chat-item glass\" id=\"li-fun-cards-public\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">其他互动功能字卡·公用</div><div class=\"m\">添加的通用功能字卡</div></div>\n        <div class=\"t\" id=\"cc-fun-pub-count\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-fun-cards-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">其他互动功能字卡·专属</div><div class=\"m\">当前角色的功能字卡</div></div>\n        <div class=\"t\" id=\"cc-fun-count\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-checkin-cards-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 7v5l3 3\"></path><path d=\"M12 3a9 9 0 000 18\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">寻踪日常·我的添加</div><div class=\"m\">你添加的地点/做的事/说的话</div></div>\n        <div class=\"t\" id=\"cc-checkin-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-quote-cards-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6.5 3.5h11a1 1 0 011 1v16l-6.5-4-6.5 4v-16a1 1 0 011-1z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">今日情话·我的添加</div><div class=\"m\">你添加的桌面每日情话</div></div>\n        <div class=\"t\" id=\"cc-quote-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-ask-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"></circle><path d=\"M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3\"></path><line x1=\"12\" y1=\"17\" x2=\"12.01\" y2=\"17\"></line></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的询问·我的添加</div><div class=\"m\">你添加的开放式提问</div></div>\n        <div class=\"t\" id=\"cc-ta-ask-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-choose-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polygon points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\"></polygon></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的小问题·我的添加</div><div class=\"m\">你添加的选择题</div></div>\n        <div class=\"t\" id=\"cc-ta-choose-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-curious-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 3a9 9 0 000 18\"></path><circle cx=\"12\" cy=\"12\" r=\"2\"></circle></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的好奇·我的添加</div><div class=\"m\">你添加的好奇提问</div></div>\n        <div class=\"t\" id=\"cc-ta-curious-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-roast-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l1.8 5.4 5.7.3-4.4 3.6 1.5 5.5-4.6-3.3-4.6 3.3 1.5-5.5-4.4-3.6 5.7-.3z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的吐槽·我的添加</div><div class=\"m\">你添加的吐槽字卡</div></div>\n        <div class=\"t\" id=\"cc-ta-roast-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-checkin-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 7v5l3 3\"></path><path d=\"M12 3a9 9 0 000 18\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的查岗·我的添加</div><div class=\"m\">你添加的查岗问题</div></div>\n        <div class=\"t\" id=\"cc-ta-checkin-count-mine\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-invite-mine\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"2\" y=\"7\" width=\"20\" height=\"11\" rx=\"5\"></rect><path d=\"M7 10.5v3M5.5 12h3\"></path><path d=\"M15.5 11h.01M18.5 13h.01\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的邀请·我的添加</div><div class=\"m\">你添加的邀请话术</div></div>\n        <div class=\"t\" id=\"cc-ta-invite-count-mine\">0</div>\n      </div>\n      \n</div>\n      <div class=\"cc-sect-body\" id=\"cc-sect-preset\" hidden=\"\">\n      <div class=\"sm-set-hint\" style=\"padding:2px 16px 10px\">说明：本站「系统预设字卡」均为自搓字卡（AI 辅助设计），按分类/分组展示，可逐张开启或关闭；想一次停掉一组，用分组标题右侧的「整组停用」开关（没有分组标题的页面在列表上方的「整组停用『本类』」条）——组内每张卡自己的开关一字不改，重新启用即恢复原样。</div>\n      \n      \n      <div class=\"chat-item glass\" id=\"li-default-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">默认聊天字卡</div><div class=\"m\">日常默认回复字卡（自搓）</div></div>\n        <div class=\"t\" id=\"dc-lib-count\">0</div>\n      </div>\n      \n      <div class=\"chat-item glass\" id=\"li-dict-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4 4h13a3 3 0 013 3v13H7a3 3 0 01-3-3z\"></path><path d=\"M7 8.5h11M7 12.5h7\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">聊天默认字卡·词典</div><div class=\"m\">词典拼字 · 语录/词库/常用词</div></div>\n        <div class=\"t\" id=\"dc-dict-count\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-fun-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">其他互动功能字卡</div><div class=\"m\">保留功能的系统预设字卡 · 如吃饭、经期、音乐</div></div>\n        <div class=\"t\" id=\"fc-lib-count\">0</div>\n      </div>\n      \n      <div class=\"chat-item glass\" id=\"li-mood-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-7.5-4.7-9.3-9A5.3 5.3 0 0112 6.4 5.3 5.3 0 0121.3 12c-1.8 4.3-9.3 9-9.3 9z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">聊天情绪字卡</div><div class=\"m\">按情绪分类的字卡</div></div>\n        <div class=\"t\">209</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-mood\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-7.5-4.7-9.3-9A5.3 5.3 0 0112 6.4 5.3 5.3 0 0121.3 12c-1.8 4.3-9.3 9-9.3 9z\"></path><circle cx=\"9\" cy=\"10\" r=\"1\"></circle><circle cx=\"15\" cy=\"10\" r=\"1\"></circle><path d=\"M8.5 14.5a4 4 0 007 0\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的心情</div><div class=\"m\">TA 偶尔主动分享 · 心情/近况/状态</div></div>\n        <div class=\"t\" id=\"cc-ta-mood-count\">235</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-reply-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">聊天回应字卡</div><div class=\"m\">逻辑连接词字卡</div></div>\n        <div class=\"t\">102</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-checkin-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 7v5l3 3\"></path><path d=\"M12 3a9 9 0 000 18\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">寻踪日常字卡</div><div class=\"m\">TA 的日常 · 地点/做的事/说的话</div></div>\n        <div class=\"t\" id=\"cc-checkin-count\">30</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-quote-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M6.5 3.5h11a1 1 0 011 1v16l-6.5-4-6.5 4v-16a1 1 0 011-1z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">桌面今日情话</div><div class=\"m\">桌面每日展示 · 可自由添加</div></div>\n        <div class=\"t\" id=\"cc-quote-count\">46</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-loc-cards\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-6-5.3-6-10a6 6 0 1112 0c0 4.7-6 10-6 10z\"></path><circle cx=\"12\" cy=\"11\" r=\"2.2\"></circle></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA在身边位置卡</div><div class=\"m\">TA 的位置 · 方位/距离/状态/感知</div></div>\n        <div class=\"t\" id=\"cc-loc-count\">0</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-ask\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"></circle><path d=\"M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3\"></path><line x1=\"12\" y1=\"17\" x2=\"12.01\" y2=\"17\"></line></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的询问</div><div class=\"m\">开放式提问 · 按题库向你提问</div><div class=\"note\">回应：90% 系统预设 + 10% 字卡库</div></div>\n        <div class=\"t\">3</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-choose\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><polygon points=\"12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2\"></polygon></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的小问题</div><div class=\"m\">选择题轻互动 · 选完 TA 再回应</div><div class=\"note\">回应：90% 系统预设 + 10% 字卡库</div></div>\n        <div class=\"t\">18</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-curious\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 3a9 9 0 000 18\"></path><circle cx=\"12\" cy=\"12\" r=\"2\"></circle></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的好奇</div><div class=\"m\">开放式提问 · 回答后 TA 记住你</div><div class=\"note\">回应：90% 系统预设 + 10% 字卡库</div></div>\n        <div class=\"t\">26</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-roast\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 3l1.8 5.4 5.7.3-4.4 3.6 1.5 5.5-4.6-3.3-4.6 3.3 1.5-5.5-4.4-3.6 5.7-.3z\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的吐槽</div><div class=\"m\">突然吐槽你一句 · 情侣式调侃</div><div class=\"note\">回应：90% 系统预设 + 10% 字卡库</div></div>\n        <div class=\"t\">46</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-checkin\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"9\"></circle><path d=\"M12 7v5l3 3\"></path><path d=\"M12 3a9 9 0 000 18\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的查岗</div><div class=\"m\">TA 来查你的岗 · 随机出查岗问题卡</div><div class=\"note\">开关/概率在 回复设置 → 查岗</div></div>\n        <div class=\"t\" id=\"cc-ta-checkin-count\">23</div>\n      </div>\n      <div class=\"chat-item glass\" id=\"li-ta-invite\">\n        <div class=\"av\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><rect x=\"2\" y=\"7\" width=\"20\" height=\"11\" rx=\"5\"></rect><path d=\"M7 10.5v3M5.5 12h3\"></path><path d=\"M15.5 11h.01M18.5 13h.01\"></path></svg></div>\n        <div class=\"ci\"><div class=\"n\">TA的邀请</div><div class=\"m\">TA 主动发来的贴贴邀请</div><div class=\"note\">开关/概率在 回复设置 → 其他</div></div>\n        <div class=\"t\" id=\"cc-ta-invite-count\">10</div>\n      </div>\n      </div>\n    </div>\n\n\n\n<section hidden id=\"detail\"><div class=\"top\"><div class=\"lineup\"><button id=\"back\" aria-label=\"返回字卡库\" onclick=\"home()\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M15 5l-7 7 7 7\"/></svg></button><b id=\"selection\" hidden></b><h1>专属字卡</h1><button id=\"mode\" onclick=\"changeMode(!multi)\">多选</button></div><div class=\"lineup ops\"><div id=\"tools\"><button onclick=\"addGroup()\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 6h7l2 3h9v11H3Z\"/><path d=\"M12 12v5m-2.5-2.5h5\"/></svg>新建分组</button><button onclick=\"edit()\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 4v16M4 12h16\"/></svg>添加字卡</button></div></div><div class=\"groupbar\"><div class=\"railWrap\"><div class=\"chips\"></div><input id=\"groupSlider\" type=\"range\" aria-label=\"左右滚动分组\" value=\"0\" min=\"0\" step=\"1\" hidden></div><button class=\"expand\" title=\"查看全部分组\" aria-label=\"查看全部分组\" onclick=\"showGroups()\"><svg viewBox=\"0 0 24 24\" width=\"19\" height=\"19\" fill=\"none\" stroke=\"currentColor\" stroke-linejoin=\"round\" stroke-linecap=\"round\" stroke-width=\"2\"><path d=\"M5 9l7 7 7-7\"/></svg></button></div><label class=\"find\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"10\" cy=\"10\" r=\"7\"/><path d=\"M15 15l6 6\"/></svg><input id=\"q\" type=search aria-label=\"搜索字卡\" placeholder=\"搜索字卡\" oninput=\"draw()\"></label></div><aside hidden id=\"bar\"><div class=\"line\"><b id=\"summary\"></b><button id=\"selectAll\" onclick=\"toggleSet(seen)\">全选当前</button><button onclick=\"picked.clear();draw()\">清空选择</button></div><div id=\"actions\"></div></aside><div class=\"liveops\"><button onclick=\"api.original()\">原有工具</button><button onclick=\"api.discard()\">取消</button><button class=\"solid\" onclick=\"api.submit()\">保存并刷新</button></div><div id=\"list\"></div></section>\n<dialog id=\"dlg\"></dialog><div id=\"toast\" hidden></div></main>\n<script>function palette(){\n  const host=parent.document.documentElement\n  const root=document.documentElement\n  const dark=host.dataset.theme==='dark'\n  if(!dark){const style=parent.getComputedStyle(host);root.style.setProperty('--bg',style.getPropertyValue('--private-bg').trim()||'#f6fafb');root.style.setProperty('--panel',style.getPropertyValue('--private-panel').trim()||'#ffffff');root.style.setProperty('--ink',style.getPropertyValue('--private-ink').trim()||'#36505d');root.style.setProperty('--muted',style.getPropertyValue('--private-muted').trim()||'#8a9da5');root.style.setProperty('--accent',style.getPropertyValue('--private-accent').trim()||'#719aaa');root.style.setProperty('--soft',style.getPropertyValue('--private-soft').trim()||'#eef5f6');root.style.setProperty('--line',style.getPropertyValue('--private-line').trim()||'#e0ebee')}\n  root.classList.toggle('night',dark)\n  root.dataset.theme=dark?'dark':'light'\n}\npalette()\nconst themeObserver=new MutationObserver(palette)\nthemeObserver.observe(parent.document.documentElement,{attributes:true,attributeFilter:['data-theme','style','class']})\nwindow.addEventListener('pagehide',()=>themeObserver.disconnect(),{once:true})\n</script><script>\nconst $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],root=$('#page-chatcard'),detail=$('#detail'),dlg=$('#dlg'),q=$('#q'),toast=$('#toast'),search=$('#chatcard-search')\nlet current,filter=-1,timer\nconst group=(name,...lines)=>({name,on:true,cards:lines.map(text=>({text,on:true}))})\nlet db={}\nconst nodes=all('.chat-item')\nconst api=window.frameElement.parentElement.api\nconst active=nodes[api.i]\ndb[active.id]=api.cards\nfunction home(){api.close()}\nfunction save(){api.persist()}\nfunction openLib(n){\n current=n;filter=-1;root.hidden=true;detail.hidden=false;$('h1').textContent=n.querySelector('.n').textContent;draw()\n}\nfunction dataMenu(){api.original()}\nconst groups=()=>db[current.id],esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')\nfunction btn(label,fn,cls=''){let b=document.createElement('button');b.textContent=label;b.onclick=fn;b.className=cls;return b}\nlet multi=false,seen=[],picked=new Set()\nconst mode=$('#mode'),bar=$('#bar')\nfunction changeMode(on){multi=on;picked.clear();draw()}\nfunction toggleSet(items){\n const remove=items.every(c=>picked.has(c))\n for(const c of items)remove?picked.delete(c):picked.add(c)\n draw()\n}\nfunction setPin(g,c,value){c.pin=value;if(!value)c.on=g.on}\nfunction flipGroup(g){g.on=!g.on;for(const c of g.cards)if(!c.pin)c.on=g.on}\nfunction notice(msg,undo){\n clearTimeout(timer);toast.replaceChildren(msg)\n if(undo)toast.append(btn('撤销',()=>{undo();toast.hidden=true;draw()}))\n toast.hidden=false;timer=setTimeout(()=>toast.hidden=true,undo?7000:2200)\n}\nfunction apply(op){\n const targets=groups().flatMap(g=>g.cards.flatMap((c,i)=>picked.has(c)?[{g,c,i}]:[]))\n if(!targets.length)return\n const run=()=>{\n dlg.close()\n if(op==='删除'){\n for(const {g,c} of targets.slice().reverse())g.cards.splice(g.cards.indexOf(c),1)\n changeMode(false)\n notice('已删除 '+targets.length+' 张',()=>{for(const {g,c,i} of targets)g.cards.splice(i,0,c)})\n return\n }\n for(const {g,c} of targets){\n if(op==='固定'||op==='取消固定')setPin(g,c,op==='固定')\n else c.on=op==='启用'\n }\n draw();notice('已'+op+' '+targets.length+' 张')\n }\n const hidden=targets.length-seen.filter(c=>picked.has(c)).length\n if(op==='删除')show('删除选中的 '+targets.length+' 张字卡？'+(hidden?'其中 '+hidden+' 张不在当前列表。':''),btn('确认删除',run,'danger'))\n else run()\n}\n\n\nconst railEl=$('.chips'),slider=$('#groupSlider')\nfunction syncBar(){\n const w=railEl.clientWidth, extent=railEl.scrollWidth-w\n slider.hidden=!w||extent<=0\n if(slider.hidden)return\n slider.max=extent\n slider.style.setProperty('--grip',Math.min(w*.85,Math.max(42,w*w/railEl.scrollWidth))+'px')\n slider.value=Math.min(extent,Math.max(0,railEl.scrollLeft))\n slider.setAttribute('aria-valuetext',Math.round(100*slider.value/extent)+'%')\n}\nslider.oninput=()=>{railEl.scrollLeft=Number(slider.value);syncBar()}\nrailEl.addEventListener('scroll',syncBar,{passive:true})\nif(window.ResizeObserver)new ResizeObserver(syncBar).observe(railEl)\nwindow.addEventListener('resize',syncBar)\nif(document.fonts)document.fonts.ready.then(syncBar)\nfunction revealGroup(){\n const rail=$('.chips'),active=rail.querySelector('.sel')\n if(!active||!rail.clientWidth)return\n const rect=active.getBoundingClientRect(),area=rail.getBoundingClientRect()\n if(rect.left<area.left+3)rail.scrollLeft+=rect.left-area.left-4\n else if(rect.right>area.right-3)rail.scrollLeft+=rect.right-area.right+4\n syncBar()\n}\nfunction chooseGroup(index){filter=index;draw();revealGroup()}\nfunction showGroups(adding=false){\n const input=document.createElement('input'),options=document.createElement('div')\n input.placeholder='搜索分组';input.type='search';options.className='choices'\n const render=()=>{\n options.replaceChildren()\n const choice=(name,i)=>{\n if(!name.toLowerCase().includes(input.value.trim().toLowerCase()))return\n options.append(btn(name,()=>{dlg.close();if(adding)edit(groups()[i]);else chooseGroup(i)},filter===i?'active':''))\n }\n if(!adding)choice('全部',-1)\n groups().forEach((g,i)=>choice(g.name,i))\n }\n input.oninput=render;render();show(adding?'添加到哪个分组？':'切换分组',input,options)\n}\nwindow.addEventListener('resize',revealGroup)\nfunction createMenu(){show('新建',btn('添加字卡',()=>{dlg.close();edit()}),btn('新建分组',()=>{dlg.close();addGroup()}))}\nfunction draw(){\n save();\n const fold=$('#fold')\n if(fold){fold.replaceChildren(...['全部分组',...groups().map(g=>g.name)].map((name,i)=>new Option(name,i-1)));fold.value=filter}\n \n const chips=$('.chips'),list=$('#list');let left=chips.scrollLeft;chips.replaceChildren();list.replaceChildren();seen=[]\n mode.textContent=multi?'完成':'多选';bar.hidden=!multi;$('#tools').hidden=multi;$('#back').hidden=multi;$('#selection').hidden=!multi\n detail.className=multi?'selecting':''\n ;['全部',...groups().map(g=>g.name)].forEach((s,i)=>{const b=btn('',()=>chooseGroup(i-1),filter===i-1?'sel':'');const label=document.createElement('span');label.textContent=s;b.title=s;b.append(label);chips.append(b)})\n chips.scrollLeft=left;syncBar();\n function row(box,g,c,items){\n const obj=c||g,r=document.createElement('div');r.className='row'+(c?'':' gh')\n const label=document.createElement('div');label.className='grow'\n label.innerHTML=c?'<span class=\"'+(c.on?'':'dim')+'\">'+esc(c.text)+'</span>':'<b>'+esc(g.name)+'</b><small>启用 '+g.cards.filter(x=>x.on).length+'/'+g.cards.length+' · 固定 '+g.cards.filter(x=>x.pin).length+'</small>'\n if(multi){\n const n=items.filter(x=>picked.has(x)).length,full=n&&n===items.length\n const check=btn(full?'✓':n?'−':'',null,'tick'+(n?' checked':''))\n check.role='checkbox';check.setAttribute('aria-checked',full?'true':n?'mixed':'false');check.ariaLabel=c?c.text:'选择本组可见字卡'\n r.onclick=()=>toggleSet(items);r.append(check,label)\n if(c){if(n)r.className+=' chosen';let info=document.createElement('small');info.textContent=(c.pin?'已固定 · ':'')+(c.on?'启用':'停用');r.append(info)}\n else r.append(btn(full?'取消本组':q.value.trim()?'选本组结果':'全选本组',null))\n }else{\n r.append(label)\n if(c){\n label.onclick=()=>edit(g,c);label.style.cursor='pointer';let pin=btn('',()=>{setPin(g,c,!c.pin);draw();notice(c.pin?'已固定为'+(c.on?'启用':'停用'):'已跟随分组')},'pin'+(c.pin?' fixed':''))\n pin.title=pin.ariaLabel=c.pin?'取消固定':'固定当前状态';pin.setAttribute('aria-pressed',!!c.pin)\n pin.innerHTML='<svg width=\"19\" height=\"19\" viewBox=\"0 0 24 24\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linejoin=\"round\" stroke-linecap=\"round\" fill=\"'+(c.pin?'currentColor':'none')+'\"><g transform=\"rotate(35 12 12)\"><path d=\"M7 3h10v2l-2 1 1 6 3 2v1H5v-1l3-2 1-6-2-1Z\"/><path d=\"M12 15v7\"/></g></svg>'\n r.append(pin)}\n let sw=btn('',()=>{if(c)c.on=!c.on;else flipGroup(g);draw()},'sw'+(obj.on?' on':''));sw.role='switch';sw.setAttribute('aria-checked',obj.on);sw.ariaLabel=c?'单张开关':'整组开关'\n let more=btn('···',()=>menu(g,c),'more');more.ariaLabel=c?'字卡操作':'分组操作';r.append(sw,more)\n }\n box.append(r)}\n groups().forEach((g,i)=>{if(filter!==-1&&i!==filter)return;let s=q.value.trim(),cards=g.cards.filter(c=>g.name.includes(s)||c.text.includes(s));if(s&&!cards.length&&!g.name.includes(s))return\n seen.push(...cards)\n let box=document.createElement('div');box.className='group';row(box,g,null,cards);cards.forEach(c=>row(box,g,c,[c]));if(!g.cards.length&&!multi)box.append(btn('＋ 添加第一张',()=>edit(g)));list.append(box)})\n if(!list.children.length){list.append(paragraph(q.value?'没有找到匹配的字卡':'还没有分组。'));if(q.value)list.append(btn('清空搜索',()=>{q.value='';draw()}));else if(!multi)list.append(btn('新建分组',()=>addGroup()))}\n if(multi){\n const hidden=picked.size-seen.filter(c=>picked.has(c)).length\n $('#selection').textContent='已选 '+picked.size+' 张'\n $('#summary').textContent='已选 '+picked.size+' 张'+(hidden?' · 含其他位置 '+hidden+' 张':'')\n $('#selectAll').textContent=seen.length&&seen.every(c=>picked.has(c))?'取消当前全选':'全选当前'\n $('#selectAll').disabled=!seen.length\n $('#actions').replaceChildren(...['启用','停用','固定','取消固定','删除'].map(op=>{const b=btn(op,()=>apply(op),op==='删除'?'danger':'');b.disabled=!picked.size;return b}))\n }\n}\nfunction show(title,...items){if(dlg.open)dlg.close();dlg.innerHTML='<h3>'+esc(title)+'</h3>';dlg.append(...items,btn('取消',()=>dlg.close()));dlg.showModal()}\nfunction form(title,val,save){let input=document.createElement('input');input.value=val;input.placeholder=title;let ok=btn('保存',()=>{let s=input.value.trim();if(!s||save(s)===false){input.setCustomValidity('请输入有效且不重复的名称或内容');input.reportValidity();return}dlg.close();q.value='';draw()},'solid');input.oninput=()=>input.setCustomValidity('');input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ok.click()};show(title,input,ok);input.focus()}\nfunction addGroup(g){if(!g&&api.i>1)return api.original();form(g?'重命名分组':'新建分组',g?.name||'',s=>{if(groups().some(x=>x!==g&&x.name===s))return false;if(g)g.name=s;else groups().push(group(s));filter=g?groups().indexOf(g):groups().length-1;requestAnimationFrame(revealGroup)})}\nfunction menu(g,c){let arr=c?g.cards:groups(),obj=c||g;show(c?c.text:g.name,btn(c?'编辑或移动':'重命名',()=>c?edit(g,c):addGroup(g)),...(!c?[btn('添加字卡',()=>edit(g))]:[]),btn(c?'删除':'删除整组',()=>show(c?'删除这张字卡？':'删除「'+g.name+'」及组内 '+g.cards.length+' 张字卡？',btn('确认删除',()=>{let i=arr.indexOf(obj);arr.splice(i,1);dlg.close();filter=-1;draw();toast.textContent='已删除　';toast.append(btn('撤销',()=>{arr.splice(i,0,obj);toast.hidden=true;detail.hidden?home():draw()}));toast.hidden=false;clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,6000)},'danger')),'danger'))}\nfunction paragraph(s){let el=document.createElement('p');el.textContent=s;return el}\nfunction edit(g=groups()[Math.max(0,filter)],c){\n if(!c&&(api.i>1||(g&&api.source.has(g)&&api.source.get(g).b.name!==\"文字\")))return api.original();\n const area=document.createElement('textarea'),select=document.createElement('select'),status=paragraph('')\n area.rows=c?4:6;area.placeholder=c?'输入字卡内容':'每行一张，可直接粘贴多行文字';area.value=c?.text||''\n groups().forEach((x,i)=>select.append(new Option(x.name,i)))\n if(!g)select.append(new Option('未分组','0'))\n select.value=String(Math.max(0,groups().indexOf(g)));select.ariaLabel='所属分组'\n const lines=()=>c?[area.value.trim()].filter(Boolean):area.value.split(/\\r?\\n/).map(t=>t.trim()).filter(Boolean)\n const submit=btn('保存',()=>{\n const values=lines();if(!values.length){area.focus();return}\n if(!groups().length)groups().push(group('未分组'))\n const dest=groups()[+select.value]\n if((api.source.get(dest)?.b.name||\"文字\")!==(api.source.get(g)?.b.name||\"文字\"))return alert(\"请选择同一类型的分组\")\n if(values.some(x=>x.includes(\"|||\")||x.startsWith(\"data:\")))return alert(\"请通过原有工具添加媒体\")\n if(c){c.text=values[0];if(g!==dest){g.cards.splice(g.cards.indexOf(c),1);dest.cards.push(c);if(!c.pin)c.on=dest.on}}\n else for(const text of values)dest.cards.push({text,on:dest.on})\n dlg.close();q.value='';filter=groups().indexOf(dest);draw();revealGroup()\n notice(c?'已保存':'已添加 '+values.length+' 张')\n },'solid')\n area.oninput=()=>{let n=lines().length;submit.disabled=!n;status.textContent=c?'更改分组可移动字卡，固定状态保留。':'将添加 '+n+' 张 · 保留重复内容'}\n area.oninput();show(c?'编辑字卡':'添加字卡',select,area,status,submit);area.focus()\n}\nopenLib(active)\nparent.snowDecorateCards?.()\n</script></html>"
 box.showModal()
 }catch(e){console.error(e);alert('字卡暂时无法读取，请刷新后再试。')}finally{busy=false}
}
style.textContent += `
#snowDBox {
  box-sizing:border-box;
  background:#f5f8fc;
  padding-top:max(0px,calc(max(var(--private-safe-top,0px),var(--mochi-safe-top,0px),env(safe-area-inset-top,0px)) - max(0px,(100dvh - 900px) / 2)));
}
@media (max-width:600px) {
  html body .phone #page-chatcard > .chat-title {
    box-sizing:border-box;
    padding-top:12px;
    line-height:1.4;
  }
}
`
const targets=[...document.querySelectorAll('#page-chatcard .chat-item')].filter(x=>!x.id.startsWith('li-cc-full'))
document.addEventListener('click',e=>{
 const target=e.target.closest?.('#page-chatcard .chat-item')
 if(!target||target===nativeTarget)return
 const i=targets.indexOf(target)
 if(i<0)return
 e.stopImmediatePropagation();e.preventDefault();launchD(target,i)
},true)

const host=document.querySelector('#page-chatcard .tc-search-wrap');
if(host){const button=btn(host.parentNode,'回收站与查重',open,'slopen');host.before(button);
 document.getElementById('chatcard-search')?.addEventListener('input',e=>button.textContent=e.target.value?'管理搜索结果':'回收站与查重')}
})();
