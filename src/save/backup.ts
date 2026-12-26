import {VERSION,decodeSave,encodeSave,type RecordData} from './store'
import {HULLS} from '../config/vehicles'

// Portable files reuse the current save envelope. Only local startup is allowed to
// recover a partial profile from an old or incompatible active mission.
export const MAX_BACKUP_BYTES=2*1024*1024
export function readBackup(text:string):RecordData|undefined{
  if(!text||text.length>MAX_BACKUP_BYTES)return
  try{
    const envelope=JSON.parse(text)
    if(envelope?.version!==VERSION||typeof envelope.payload!=='string')return
    const raw=JSON.parse(envelope.payload,(key,v)=>{
      if(key==='__proto__'||key==='constructor'||key==='prototype')throw new Error('Unexpected key')
      return v
    })
    const p=raw?.profile
    if(!p||!Number.isSafeInteger(p.credits)||!Number.isSafeInteger(p.xp)||!HULLS.includes(p.selected)||
      !p.totals||!p.fit||!p.hp||!Array.isArray(p.unlocked)||!Array.isArray(p.stock)||
      !Array.isArray(p.modules)||!Array.isArray(p.tasks))return
    const data=decodeSave(text)
    if(!data||!!p.active!==!!data.snapshot||!!raw.snapshot!==!!data.snapshot||
      !!p.last!==!!data.profile.last||p.credits!==data.profile.credits||p.xp!==data.profile.xp||
      p.selected!==data.profile.selected||p.stock.length!==data.profile.stock.length||
      p.modules.length!==data.profile.modules.length||p.tasks.length!==data.profile.tasks.length)return
    return data
  }catch{return}
}

export function downloadBackup(data:RecordData){
  const text=encodeSave(data)
  if(!readBackup(text))return false
  const file=new Blob([text],{type:'application/json'})
  if(file.size>MAX_BACKUP_BYTES)return false
  const url=URL.createObjectURL(file)
  const link=document.createElement('a')
  const stamp=new Date().toISOString().slice(0,19).replace(/:/g,'-')
  link.href=url
  link.download='Iron-Exclusion-v'+VERSION+'-'+stamp+'Z.json'
  document.body.appendChild(link)
  try{link.click()}finally{
    link.remove()
    window.setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
  return true
}
