import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.PILOT_HOST_TYPE,'github-hosted')
const exe=resolve('src-tauri/target/release/app.exe')
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(sha,process.env.TESTED_COMMIT)
console.log('source',sha,'exe',createHash('sha256').update(readFileSync(exe)).digest('hex'))
function policy(){
 for(const f of ['AGENTS.md','README.md','docs/README.md','docs/TEXT_EDITOR_SMOKE_AUTOMATION.md'])readFileSync(f,'utf8')
 assert.match(readFileSync('docs/SOFTWARE_NAVIGATION.md','utf8'),/before each planned action/)
}
policy()
const driver=spawn('tauri-driver.exe',['--native-driver',process.env.EDGE_DRIVER],{stdio:'inherit',windowsHide:true})
let session
async function req(method,route,payload){
 policy()
 const res=await fetch('http://127.0.0.1:4444'+route,{method,...(payload?{headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{}),signal:AbortSignal.timeout(80000)})
 const {value}=await res.json()
 if(!res.ok||value?.error)throw Error(route+' '+String(value?.message).slice(0,230))
 return value
}
const cmd=(path,payload)=>req('POST','/session/'+session+path,payload)
const read=script=>cmd('/execute/sync',{script,args:[]})
async function wait(check,what){
 for(let i=0;i<80;i++){if(await check())return;await sleep(150)}
 throw Error('Expected '+what)
}
const key=async value=>{await cmd('/actions',{actions:[{type:'key',id:'keyboard',actions:[{type:'keyDown',value},{type:'keyUp',value}]}]});await sleep(170)}
async function measure(mode){
 policy()
 const m=JSON.parse(execFileSync('powershell.exe',['-NoProfile','-File',fileURLToPath(new URL('./measure.ps1',import.meta.url)),exe,mode],{encoding:'utf8'}))
 const view=await read('return [innerWidth,innerHeight,devicePixelRatio,location.origin]')
 console.log(mode,JSON.stringify({m,view}))
 assert(Math.abs(m.text-Number(process.env.TEXT_TARGET)/100)<0.001);assert.equal(m.dpi,Number(process.env.DPI_TARGET||96));assert(view[2]>0);assert.equal(view[3],'http://tauri.localhost')
 assert.equal(m.work[2],Number(process.env.MODE_WIDTH))
 assert(m.work[3]<=Number(process.env.MODE_HEIGHT)&&m.work[3]>0)
 assert.equal(view[2],m.dpi/96)
 for(const i of [0,1])assert(Math.abs(m.client[i]-view[i]*view[2])<=Math.ceil(view[2]))
 assert.equal(m.maximized,mode==='maximize')
 if(!m.maximized) assert(m.fit)
}
try{
 await wait(async()=>{try{return (await req('GET','/status')).ready}catch{return false}},'driver')
 session=(await req('POST','/session',{capabilities:{alwaysMatch:{'tauri:options':{application:exe}}}})).sessionId
 assert(session)
 await wait(()=>read('return !!document.querySelector("#home-title")'),'Home')
 await sleep(700)
 await measure('cold')
 const focus=()=>read(`const e=document.activeElement,r=e.getBoundingClientRect();return [e.dataset.smokeId,r.top,r.bottom,innerHeight,e.matches(':focus-visible')]`)
 for(const id of ['home-load-project','home-new-disc','home-new-case-insert']){
  await key('\uE004')
  const f=await focus()
  console.log('Home focus',f);assert.equal(f[0],id);assert(f[1]>=0&&f[2]<=f[3]&&f[4])
 }
 await key('\uE007')
 await wait(()=>read('return !!document.querySelector(".case-insert-preview")'),'Cover')
 const fit=async()=>{
  const report=await read(`const a=document.querySelector('aside.sidebar'),b=document.querySelector('.case-insert-preview').getBoundingClientRect(),s=document.querySelector('.preview-viewport-stage').getBoundingClientRect();return [a.clientHeight,innerHeight,a.clientWidth,a.scrollWidth,[b.x,b.y,b.width,b.height],[s.x,s.y,s.width,s.height],b.top>=s.top-1&&b.left>=s.left-1&&b.right<=s.right+1&&b.bottom<=s.bottom+1&&b.width>0]`)
  console.log('case',report);assert(report[6]&&report[0]<=report[1]&&report[2]>=report[3])
 }
 await fit();await measure('maximize');await fit();await measure('restore');await fit()
 if(process.env.DPI_TARGET==='168'){
  for(const factor of [100,175]){
   policy()
   execFileSync('powershell.exe',['-NoProfile','-File',fileURLToPath(new URL('./display.ps1',import.meta.url)),'-Target',String(factor)],{stdio:'inherit',timeout:35000})
   process.env.DPI_TARGET=String(96*factor/100)
   await measure('live')
   await fit()
  }
 }
 console.log('PASS exact Tauri cold/keyboard/Case/maximize/restore')
}finally{
 if(session)await req('DELETE','/session/'+session).catch(()=>{})
 driver.kill()
}
