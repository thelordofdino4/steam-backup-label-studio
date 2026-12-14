import assert from 'node:assert/strict'
export async function mapSurface(t,surface,size,allRoles){
 const names=await t.js('return [...document.querySelectorAll("aside.sidebar summary [aria-level=\\\"2\\\"][role=heading]")].filter(e=>e.checkVisibility()).map(e=>e.textContent.trim())')
 const core={Disc:['Game Info Logos'],Front:['Game Title'],Back:['Screenshots','Game Description Text'],Spine:['Vertical Game Logo or Game Title']}[surface]
 assert(core.every(x=>names.includes(x)),JSON.stringify(names))
 const tabs=await t.js('return [...document.querySelectorAll(".case-insert-surface-tabs-shell button[role=tab]")].map(e=>[e.textContent.trim(),e.getAttribute("aria-selected")])')
 t.record('inventory',{surface,size,names,tabs})
 for(const name of allRoles?names:core)await t.inspect(surface,name,size,core.includes(name))
 await t.extremes(surface,size)
}
