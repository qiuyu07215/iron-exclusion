export const HULLS=['courier','atlas','bastion','mason'] as const
export type Hull=typeof HULLS[number]
export const SLOTS=['drive','shell','cell','scan','cargo','pulse'] as const
export type Slot=typeof SLOTS[number]
export type Fitting=Partial<Record<Slot,string>>
export interface Stats {
  hp:number;speed:number;energy:number;guard:number;cargo:number;cooldown:number;shield:number
  scan:number;power:number;cycle:number;charge:number;turn:number;accel:number;efficiency:number;radius:number
  waterGrip?:number;phase?:number;regenPerMeter?:number;passive?:number;magnet?:number;echo?:number
  waterShield?:number;remoteReach?:number;breakScan?:number
}
interface Vehicle {
  name:string;code:string;role:string;description:string;paint:number;trim:number
  price:number;level:number;stats:Stats
}
export const VEHICLES:Record<Hull,Vehicle>={
  courier:{
    name:'游隼',code:'L-12',role:'轻型探索',description:'低矮的分体车架配备快速扫描器，适合沿林间小径寻找信号。',
    paint:0x4fa39e,trim:0xe1e3cf,price:0,level:1,
    stats:{hp:108,speed:29,energy:85,guard:6,cargo:36,cooldown:16,shield:32,scan:98,power:19,cycle:.32,charge:2,turn:2.06,accel:12.3,efficiency:1,radius:1.96}
  },
  atlas:{
    name:'砾岩',code:'M-07',role:'中型多用途',description:'稳定的双履带平台和均衡的能量回路。远行、探索与回收都能胜任。',
    paint:0xea8025,trim:0xe0d8bd,price:0,level:1,
    stats:{hp:155,speed:23,energy:108,guard:13,cargo:52,cooldown:21,shield:48,scan:78,power:26,cycle:.42,charge:2.25,turn:1.63,accel:9.6,efficiency:1,radius:2.22}
  },
  bastion:{
    name:'铁幕',code:'H-90',role:'重型防护',description:'宽阔的四组履带支撑大型护盾阵列，能在高干扰区维持更久。',
    paint:0x9c4936,trim:0xd2ad77,price:10600,level:5,
    stats:{hp:238,speed:17.5,energy:136,guard:25,cargo:56,cooldown:25,shield:78,scan:74,power:38,cycle:.58,charge:2.7,turn:1.29,accel:7,efficiency:1,radius:2.62}
  },
  mason:{
    name:'筑巢者',code:'E-46',role:'工程回收',description:'后置货舱与磁吸回收臂。首次打开物资箱时额外回收 1 件基础材料。',
    paint:0xd9a32f,trim:0x78a58c,price:6200,level:3,
    stats:{hp:168,speed:19.5,energy:102,guard:16,cargo:89,cooldown:19,shield:43,scan:86,power:21,cycle:.39,charge:2.2,turn:1.42,accel:8.4,efficiency:1.35,radius:2.34}
  }
}
export const SLOT_NAME:Record<Slot,string>={drive:'动力',shell:'防护',cell:'能源',scan:'传感器',cargo:'储物',pulse:'脉冲器'}
export interface Module {
  id:string;slot:Slot;name:string;price:number;level:number;tier:1|2|3;desc:string;effects:Partial<Stats>
}
export const MODULES:Module[]=[
  {id:'v1',slot:'drive',name:'涡流驱动',price:720,level:1,tier:1,desc:'极速 +3　防护 −2%',effects:{speed:3,guard:-2}},
  {id:'v2',slot:'drive',name:'逐风矩阵',price:5250,level:5,tier:2,desc:'极速 +6　防护 −5%',effects:{speed:6,guard:-5}},
  {id:'s1',slot:'shell',name:'琥珀力场',price:1250,level:2,tier:1,desc:'护盾 +20　极速 −1',effects:{shield:20,speed:-1}},
  {id:'s2',slot:'shell',name:'棱镜屏障',price:6850,level:6,tier:2,desc:'护盾 +48　极速 −4',effects:{shield:48,speed:-4}},
  {id:'c1',slot:'cell',name:'聚能电池',price:930,level:1,tier:1,desc:'能量 −12　快充 −0.5 秒',effects:{energy:-12,charge:-.5}},
  {id:'c2',slot:'cell',name:'极光电容',price:5600,level:5,tier:2,desc:'能量 +68　快充 +0.6 秒',effects:{energy:68,charge:.6}},
  {id:'r1',slot:'scan',name:'回声探头',price:850,level:1,tier:1,desc:'扫描 −15 米　冷却 −6 秒',effects:{scan:-15,cooldown:-6}},
  {id:'r2',slot:'scan',name:'深空信标',price:4650,level:4,tier:2,desc:'扫描 +65 米　冷却 +8 秒',effects:{scan:65,cooldown:8}},
  {id:'b1',slot:'cargo',name:'扩容货架',price:1100,level:2,tier:1,desc:'容量 +16　转向 −0.08',effects:{cargo:16,turn:-.08}},
  {id:'b2',slot:'cargo',name:'折叠货舱',price:4900,level:4,tier:2,desc:'容量 +36　转向 −0.32',effects:{cargo:36,turn:-.32}},
  {id:'p1',slot:'pulse',name:'蓝移线圈',price:1570,level:2,tier:1,desc:'强度 −3　周期 −0.09 秒',effects:{power:-3,cycle:-.09}},
  {id:'p2',slot:'pulse',name:'日珥共振器',price:7650,level:7,tier:2,desc:'强度 +14　周期 +0.15 秒',effects:{power:14,cycle:.15}}
]
export const PART_NAMES:Record<Slot,string>={
  drive:'行走履带',shell:'车身护板',cell:'能源舱',scan:'探测组件',cargo:'储物架',pulse:'上部脉冲座'
}
export const FIELD_MODULES:Module[]=[
  {id:'tide',slot:'drive',name:'潮汐履带',tier:3,price:0,level:1,desc:'水面不再减速，草地加速。',effects:{waterGrip:1,speed:1}},
  {id:'phase',slot:'shell',name:'蝉蜕外壳',tier:3,price:0,level:1,desc:'护盾耗尽时展开 2.8 秒屏障，间隔 32 秒。',effects:{shield:10,phase:2.8}},
  {id:'dynamo',slot:'cell',name:'惯性飞轮',tier:3,price:0,level:1,desc:'每前进或倒退 10 米回收 2.5 能量。',effects:{energy:14,regenPerMeter:.25}},
  {id:'firefly',slot:'scan',name:'萤火探头',tier:3,price:0,level:1,desc:'被动接收 62 米内物资方位，扫描 +15 米。',effects:{passive:62,scan:15}},
  {id:'magnet',slot:'cargo',name:'磁吸拖架',tier:3,price:0,level:1,desc:'隔 14 米也能收取物资，无法穿墙。',effects:{cargo:10,magnet:5.8}},
  {id:'echo',slot:'pulse',name:'时砂棱镜',tier:3,price:0,level:1,desc:'每次命中使扫描冷却缩短 1.2 秒。',effects:{power:3,echo:1.2}}
]
export const ALL_MODULES=[...MODULES,...FIELD_MODULES]
export const MODULE_BY_ID=new Map(ALL_MODULES.map(m=>[m.id,m]))
export const prototypeId=(id:string)=>MODULE_BY_ID.get(id)?.tier===3
export interface PairBonus {parts:[string,string];name:string;desc:string;effects:Partial<Stats>}
export const PAIRS:PairBonus[]=[
  {parts:['tide','dynamo'],name:'水域充能',desc:'每涉水行进 1 米，恢复 1.5 护盾。',effects:{waterShield:1.5}},
  {parts:['firefly','magnet'],name:'远程拾取',desc:'扫描期间可搜查 32 米内无遮挡的容器。',effects:{remoteReach:32}},
  {parts:['phase','echo'],name:'自动扫描',desc:'蝉蜕屏障展开时，自动扫描 6 秒。',effects:{breakScan:6}}
]
export function linkedPairs(fit:Fitting) {
  return PAIRS.filter(pair=>pair.parts.every(id=>fit[MODULE_BY_ID.get(id)!.slot]===id))
}
export function fittingFor(slot:Slot,id?:string){
  const part=MODULE_BY_ID.get(id||'')
  return part?.slot===slot?part:undefined
}
export function statsFor(hull:Hull,loadout:Fitting={}):Stats {
  const result={...VEHICLES[hull].stats}
  for(const slot of SLOTS){
    const mod=MODULE_BY_ID.get(loadout[slot]||'')
    if(!mod||mod.slot!==slot)continue
    for(const [stat,value] of Object.entries(mod.effects))result[stat as keyof Stats]=(result[stat as keyof Stats]??0)+value
  }
  for(const pair of linkedPairs(loadout))Object.assign(result,pair.effects)
  return result
}
