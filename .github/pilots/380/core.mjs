import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import path from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
export function setup(cmd, evidence, exe, scope) {
 mkdirSync(evidence,{recursive:true})
 const log=[], E='element-6066-11e4-a52e-4f735466cecf'
 const policy=()=>assert.match(readFileSync('docs/SOFTWARE_NAVIGATION.md','utf8'),/before each planned action/)
 const record=(kind,data)=>{log.push({kind,...data});writeFileSync(path.join(evidence,'matrix.json'),JSON.stringify(log,null,2));console.log(kind,data.surface??'',data.name??'',data.size??'')}
 const js=(script,args=[])=>cmd('POST','/execute/sync',{script,args})
 const wait=async(desc,get)=>{for(let i=0;i<75;i++){const v=await get();if(v)return v;await sleep(100)}throw Error('Missing '+desc)}
 const one=(css)=>wait(css,()=>js('return document.querySelector(arguments[0])',[css]))
 const click=async e=>{policy();await js('arguments[0].scrollIntoView({block:"center",inline:"nearest",behavior:"instant"})',[e]);await cmd('POST','/element/'+e[E]+'/click',{})}
 const key=async(value,shift=false)=>{policy();const a=shift?[['keyDown','\uE008'],['keyDown',value],['keyUp',value],['keyUp','\uE008']]:[['keyDown',value],['keyUp',value]];await cmd('POST','/actions',{actions:[{type:'key',id:'inspector-key',actions:a.map(([type,value])=>({type,value}))}]})}
 const named=(tag,label,root=null)=>wait(label,()=>js('return [...(arguments[2]||document).querySelectorAll(arguments[0])].find(e=>e.textContent.trim()===arguments[1])??null',[tag,label,root]))
 const tabs=async surface=>{const el=await one('[data-smoke-id="case-insert-surface-tab-'+surface.toLowerCase()+'"]');await click(el);assert.equal(await js('return arguments[0].getAttribute("aria-selected")',[el]),'true')}
 const role=async name=>{const h=await named('aside.sidebar summary [role="heading"][aria-level="2"]',name);return js('return arguments[0].closest("details")',[h])}
 const summary=async r=>js('return arguments[0].querySelector(":scope>summary")',[r])
 const open=async (name,keyboard=false)=>{const r=await role(name),s=await summary(r);if(keyboard&&await js('return arguments[0].open',[r]))await click(s);if(!await js('return arguments[0].open',[r]))await click(s);await wait(name+' expanded',()=>js('return arguments[0].open',[r]));if(keyboard){await key('\uE004');return {r,first:await js('const e=document.activeElement;return {inside:arguments[0].contains(e),tag:e.tagName,smoke:e.dataset.smokeId,id:e.id,label:(e.labels?.[0]?.textContent||e.innerText||e.getAttribute("aria-label")||"").trim().slice(0,95)}',[r])}}return {r}}
 const checkbox=async(r,label)=>{const l=await named('label',label,r);return js('return arguments[0].querySelector("input[type=checkbox]")',[l])}
 const checked=e=>js('return arguments[0].checked',[e])
 const setCheck=async(e,value)=>{if((await checked(e))!==value)await click(e);assert.equal(await checked(e),value)}
 const resize=async(w,h)=>{policy();const g=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('./geometry.ps1',import.meta.url)),exe,String(w),String(h)],{encoding:'utf8'}).trim());const view=await wait('matching physical and logical client',async()=>{const v=await js('return [innerWidth,innerHeight,devicePixelRatio]');return v[0]===w&&v[1]===h&&v});assert.equal(view[2],g.dpi/96);record('size',{size:w,scope,view,...g})}
 const shot=async name=>{const png=Buffer.from(await cmd('GET','/screenshot'),'base64');writeFileSync(path.join(evidence,name+'.png'),png)}
 const featureDialog=async name=>click(await named('button',name))
 const project=async(action)=>{const h=await named('summary .panel-summary-title','Project File'),r=await js('return arguments[0].closest("details")',[h]);if(!await js('return arguments[0].open',[r]))await click(await summary(r));await featureDialog(action)}
 const home=async()=>{await project('Main Menu');await one('#home-title')}
 const newEditor=async(s)=>{await click(await one('[data-smoke-id="home-new-'+(s==='Disc'?'disc':'case-insert')+'"]'));const arrival=s==='Disc'?'[data-smoke-id="disc-preview"]':'[data-smoke-id="case-preview-cover"]';const which=await wait('new editor',()=>js('return document.querySelector("[aria-labelledby=project-replacement-title]")?"guard":document.querySelector(arguments[0])?"editor":null',[arrival]));if(which==='guard')await featureDialog('Discard Changes');await one(arrival)}
 const snap=async(r)=>js('return ('+metrics.toString()+')(arguments[0])',[r])
 const inspect=async(surface,name,size,detail)=>{const {r,first}=await open(name,true);const data=await snap(r);record('role',{surface,name,size,first,...data});if(detail)await shot([scope,size,surface,name].join('-').replace(/[^a-z0-9-]/gi,'_'));return r}
 const wheel=async(delta)=>{policy();const xy=await js('const r=document.querySelector("aside.sidebar").getBoundingClientRect();return [Math.round(r.left+r.width/2),Math.round(r.top+r.height/2)]');await cmd('POST','/actions',{actions:[{type:'wheel',id:'inspector-wheel',actions:[{type:'scroll',x:xy[0],y:xy[1],deltaX:0,deltaY:delta,duration:160,origin:'viewport'}]}]});await sleep(220)}
 const extremes=async(surface,size)=>{const get=()=>js('const e=document.querySelector("aside.sidebar");return [e.scrollTop,e.clientHeight,e.scrollHeight]');await wheel(95000);const end=await get();await wheel(-95000);const start=await get();record('scroll',{surface,size,start,end,passed:start[0]<2&&end[2]-end[1]-end[0]<2})}
 return {cmd,js,key,one,click,wait,named,role,open,checkbox,setCheck,checked,tabs,resize,shot,project,home,newEditor,inspect,snap,extremes,record,policy}
}
function metrics(role) {
 const a=role.closest('aside.sidebar'), box=e=>e.getBoundingClientRect(), vis=e=>e.checkVisibility()&&box(e).width>0&&box(e).height>0
 const ctl='input:not([type=hidden]):not([type=file]),button,textarea,select,summary,[contenteditable=true]'
 const nodes=[...role.querySelectorAll(ctl)].filter(vis).filter(n=>n!==role.querySelector('summary'))
 const depth=n=>{let v=0;for(let p=n.parentElement;p&&p!==role;p=p.parentElement)if(p.tagName==='DETAILS')v++;return v}
 const headings=[...role.querySelectorAll('h2,h3,h4,h5,h6,[role=heading]')].filter(vis).map(e=>[e.innerText.trim(),Number(e.getAttribute('aria-level')||e.tagName.slice(1))])
 const name=e=>(e.labels?.[0]?.innerText||e.getAttribute('aria-label')||e.title||e.innerText||e.id||e.type||e.tagName).trim().slice(0,90)
 const ab=box(a), right=ab.left+a.clientLeft+a.clientWidth,issues=[]
 const clip=(kind,t,r,left,bound)=>{if(r.left<left-1.5||r.right>bound+1.5)issues.push({kind,text:t,left:r.left,right:r.right,min:left,max:bound})}
 for(const e of nodes){const v=box(e);clip('control',name(e),v,ab.left+a.clientLeft,right)}
 const texts=[...role.querySelectorAll('label,button,.editor-range-number-unit,h3,h4,h5,h6')].filter(vis)
 for(const el of texts){
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  for(let n=walker.nextNode();n;n=walker.nextNode()){if(!n.textContent.trim()||n.parentElement.closest('select,input,textarea,svg,button button')||!vis(n.parentElement))continue
   const r=new Range();r.selectNodeContents(n);let l=ab.left+a.clientLeft,u=right
   for(let p=n.parentElement;p&&p!==a;p=p.parentElement){if(/hidden|clip/.test(getComputedStyle(p).overflowX)){const b=box(p);l=Math.max(l,b.left);u=Math.min(u,b.right)}}
   for(const t of r.getClientRects())if(t.width&&t.height)clip('text',n.textContent.trim().slice(0,80),t,l,u)
  }
 }
 const ranges=[...role.querySelectorAll('.editor-range-field-control')].filter(vis).map(row=>{
  const slider=row.querySelector('input[type=range]'),field=row.querySelector('.editor-range-number-input'),unit=row.querySelector('.editor-range-number-unit');if(!slider||!field)return null
  const s=box(slider),f=box(field);if(s.right>f.left+1&&s.top<f.bottom&&f.top<s.bottom)issues.push({kind:'overlap',text:name(slider),sliderRight:s.right,fieldLeft:f.left})
  if(unit){const range=new Range();range.selectNodeContents(unit);const t=range.getBoundingClientRect();if(t.width&&t.left<f.right-1&&t.top<f.bottom&&f.top<t.bottom)issues.push({kind:'unit overlap',text:name(slider),unit:unit.textContent,fieldRight:f.right,unitLeft:t.left})}
  return {label:name(slider),value:field.value,unit:unit?.textContent??'',track:s.width}
 }).filter(Boolean)
 const nested=[...role.querySelectorAll('details')].map(d=>({name:d.querySelector(':scope>summary')?.textContent.trim().slice(0,90),open:d.open,repeated:d.classList.contains('repeated-visual-card')}))
 return {headings,controls:nodes.length,direct:nodes.filter(e=>!depth(e)).length,depth:Math.max(0,...nodes.map(depth)),nested,placeholder:role.innerText.includes('Controls move here'),ranges,issues,sidebarWidth:a.clientWidth,scrollWidth:a.scrollWidth}
}
