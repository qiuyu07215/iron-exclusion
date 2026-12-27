import { clamp } from '../core/math'
export interface Settings {
  volume:number
  aimMode:'hold'|'toggle'
  sensitivity:number
  quality:0|1|2
  fov:number
  shadows:boolean
  particles:number
  reticle:boolean
}
export const DEFAULTS:Settings={aimMode:'hold',volume:45,sensitivity:50,quality:2,fov:62,shadows:true,particles:90,reticle:true}
export function settingsOf(raw?:Partial<Settings>|null):Settings {
  const read=(k:keyof Settings,min:number,max:number)=>Number.isFinite(raw?.[k])?clamp(Math.round(Number(raw![k])),min,max):Number(DEFAULTS[k])
  return {aimMode:raw?.aimMode==='toggle'?'toggle':'hold',volume:read('volume',0,100),sensitivity:read('sensitivity',5,100),
    quality:read('quality',0,2) as Settings['quality'],fov:read('fov',45,85),
    shadows:typeof raw?.shadows==='boolean'?raw.shadows:true,
    particles:read('particles',0,100),reticle:raw?.reticle!==false}
}
