import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
export async function roundTrip(t,exe,folder,basename,arrival) {
 const file=path.join(folder,basename+'.sbls')
 const dialog=(title)=>{t.policy();execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-File',fileURLToPath(new URL('./file-dialog.ps1',import.meta.url)),exe,title,file,folder],{encoding:'utf8',timeout:25000})}
 assert(!existsSync(file))
 await t.project('Save Project')
 if(t.enterPath) await t.enterPath('Save As',file);else dialog('Save As')
 await t.wait('written package',()=>existsSync(file)&&readFileSync(file).length>0)
 await t.home()
 await t.click(await t.one('[data-smoke-id="home-load-project"]'));if(t.enterPath) await t.enterPath('Open',file);else dialog('Open')
 await t.one(arrival)
 t.record('save-open',{name:basename,bytes:readFileSync(file).length})
 return file
}
async function input(t,el,text){const id=el['element-6066-11e4-a52e-4f735466cecf'];t.policy();await t.cmd('POST','/element/'+id+'/value',{text,value:[...text]})}
async function upload(t,el,file){return input(t,el,file)}
export async function discBehavior(t,exe,folder){
 const name='Game Info Logos',surface='Disc'
 let {r}=await t.open(name)
 let toggle=await t.checkbox(r,'Show rating badge')
 await t.setCheck(toggle,true)
 const scale=await t.one('#rating-badge-scale')
 await t.click(scale);await t.key('\uE027')
 const value=await t.js('return arguments[0].value',[scale])
 for(const [w,h] of [[900,650],[1000,720]]){
  await t.resize(w,h);r=await t.inspect(surface,name,w,true)
  t.record('enabled details',{surface,size:w,...await t.snap(r)})
  await t.extremes(surface,w)
 }
 await t.setCheck(toggle,false)
 assert(!await t.js('return Boolean(document.querySelector("#rating-badge-scale"))'))
 await roundTrip(t,exe,folder,'disc-rating','[data-smoke-id="disc-preview"]')
 r=(await t.open(name)).r;toggle=await t.checkbox(r,'Show rating badge')
 assert.equal(await t.checked(toggle),false)
 await t.setCheck(toggle,true)
 assert.equal(await t.js('return arguments[0].value',[await t.one('#rating-badge-scale')]),value)
 t.record('optional retention',{surface,name,field:'rating scale',value})
}
export async function caseBehavior(t,exe,folder){
 await t.tabs('Front')
 let r=(await t.open('Game Title')).r
 const logo=await t.checkbox(r,'Show game logo')
 await t.setCheck(logo,true)
 const png=path.join(folder,'inspector-logo.png')
 execFileSync('python',['-c','import struct,zlib,sys;chunk=lambda t,b:struct.pack(">I",len(b))+t+b+struct.pack(">I",zlib.crc32(t+b)&0xffffffff);open(sys.argv[1],"wb").write(bytes.fromhex("89504e470d0a1a0a")+chunk(b"IHDR",struct.pack(">2I5B",48,24,8,2,0,0,0))+chunk(b"IDAT",zlib.compress((b"\\0"+bytes([62,143,192])*48)*24))+chunk(b"IEND",b""))',png])
 const file=await t.js('return arguments[0].querySelector(".case-insert-title-artwork-control input[type=file]")',[r])
 assert(file);await upload(t,file,png)
 await t.wait('uploaded logo',()=>t.js('return [...arguments[0].querySelectorAll("label")].some(e=>e.textContent.trim()==="Replace game logo image")',[r]))
 const gameLogo=await t.js('return arguments[0].querySelector(".case-insert-title-artwork-control input[type=range]:not(:disabled)")',[r])
 assert(gameLogo);await t.click(gameLogo);await t.key('\uE027')
 const saveLogo=await t.js('return {id:arguments[0].id,value:arguments[0].value}',[gameLogo])
 await t.tabs('Back')
 r=(await t.open('Screenshots')).r
 let group=await t.checkbox(r,'Show screenshots')
 await t.setCheck(group,true)
 await t.click(await t.named('button','Add screenshot/supporting art',r))
 const card=await t.wait('new repeated card',()=>t.js('return [...arguments[0].querySelectorAll("details.repeated-visual-card")].at(-1)',[r]))
 const summary=await t.js('return arguments[0].querySelector("summary")',[card])
 if(!await t.js('return arguments[0].open',[card]))await t.click(summary)
 const available=await t.js('return arguments[0].querySelector("input[type=checkbox]")',[card])
 await t.setCheck(available,true)
 const labelInput=await t.js('return arguments[0].querySelector(".repeated-visual-card-label-input")',[card])
 assert(labelInput);await t.click(labelInput)
 t.policy();await t.cmd('POST','/actions',{actions:[{type:'key',id:'inspector-key',actions:[{type:'keyDown',value:'\uE009'},{type:'keyDown',value:'a'},{type:'keyUp',value:'a'},{type:'keyUp',value:'\uE009'}]}]})
 await input(t,labelInput,'Inspector saved screenshot')
 assert.equal(await t.js('return arguments[0].value',[labelInput]),'Inspector saved screenshot')
 await t.click(summary);assert.equal(await t.js('return arguments[0].open',[card]),false);await t.click(summary)
 let desc=(await t.open('Game Description Text')).r
 const enabled=await t.js('return arguments[0].querySelector("input[type=checkbox]")',[desc]);assert(enabled);await t.setCheck(enabled,true)
 await t.tabs('Spine');const mirror=await t.one('[data-smoke-id="case-spine-mirror-toggle"]')
 if(await t.js('return arguments[0].getAttribute("aria-pressed")==="true"',[mirror]))await t.click(mirror)
 r=(await t.open('Vertical Game Logo or Game Title')).r
 const left=await t.one('[data-smoke-id="case-sidebar-spine-title-left"] input[type=checkbox]'),right=await t.one('[data-smoke-id="case-sidebar-spine-title-right"] input[type=checkbox]')
 await t.setCheck(left,true);await t.setCheck(right,true)
 const orientation=async side=>t.one('#'+side+'-spine-title-orientation')
 const leftOpt=await orientation('left'),rightOpt=await orientation('right')
 const rightVal=await t.js('return arguments[0].value',[rightOpt])
 const choices=await t.js('return [...arguments[0].options].map(o=>o.value)',[leftOpt])
 const next=choices.find(v=>v!==rightVal);assert(next)
 const option=await t.js('return [...arguments[0].options].find(o=>o.value===arguments[1])',[leftOpt,next]);await t.click(option)
 assert.equal(await t.js('return arguments[0].value',[leftOpt]),next)
 assert.equal(await t.js('return arguments[0].value',[rightOpt]),rightVal)
 await t.click(mirror);assert(!await t.js('return Boolean(document.querySelector("[data-smoke-id=case-sidebar-spine-title-right]"))'));await t.click(mirror)
 assert.equal(await t.js('return arguments[0].value',[await orientation('right')]),rightVal)
 for(const [w,h] of [[900,650],[1000,720]]){
  await t.resize(w,h)
  for(const [surface,names] of [['Front',['Game Title']],['Back',['Screenshots','Game Description Text']],['Spine',['Vertical Game Logo or Game Title']]]){
   await t.tabs(surface)
   for(const name of names)await t.inspect(surface,name,w,true)
   await t.extremes(surface,w)
  }
 }
 await t.tabs('Front');r=(await t.open('Game Title')).r;await t.setCheck(await t.checkbox(r,'Show game logo'),false)
 await t.tabs('Back');r=(await t.open('Screenshots')).r;await t.setCheck(await t.checkbox(r,'Show screenshots'),false)
 assert(!await t.js('return arguments[0].querySelector(".repeated-visual-card")',[r]))
 await roundTrip(t,exe,folder,'case-hidden','[data-smoke-id="case-insert-editor"]')
 await t.tabs('Back');r=(await t.open('Screenshots')).r;group=await t.checkbox(r,'Show screenshots')
 assert.equal(await t.checked(group),false);await t.setCheck(group,true)
 assert(await t.js('return [...arguments[0].querySelectorAll(".repeated-visual-card-label-input")].some(e=>e.value==="Inspector saved screenshot")',[r]))
 await t.tabs('Front');r=(await t.open('Game Title')).r;const reopened=await t.checkbox(r,'Show game logo')
 assert.equal(await t.checked(reopened),false);await t.setCheck(reopened,true)
 assert.equal(await t.js('return document.getElementById(arguments[0]).value',[saveLogo.id]),saveLogo.value)
 assert(await t.js('return [...arguments[0].querySelectorAll("label")].some(e=>e.textContent.trim()==="Replace game logo image")',[r]))
 await t.tabs('Spine');await t.open('Vertical Game Logo or Game Title')
 assert.equal(await t.js('return arguments[0].value',[await orientation('left')]),next)
 assert.equal(await t.js('return arguments[0].value',[await orientation('right')]),rightVal)
 t.record('optional retention',{surface:'Case',name:'Front logo, Back screenshot, unmirrored Spine titles',saveLogo,left:next,right:rightVal})
}
