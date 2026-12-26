export const RARITIES=['普通','优秀','稀有','史诗','传说'] as const
export const RARITY_COLORS=['#b7bdba','#86d5a0','#79bfff','#d3a2ff','#ffbb4a']
export const FAMILIES=['金属材料','电子元件','能源组件','维修组件','机械零件','数据模块','任务物资','试制组件'] as const
export type Family=0|1|2|3|4|5|6|7
export interface Item {
  id:string;name:string;group:Family;rarity:0|1|2|3|4;value:number;size:number;path:string
}
type Definition=[string,string,Family,Item['rarity'],number,number,string]
// Icons share a 32-unit grid. Each silhouette is drawn locally as an SVG path.
const definitions:Definition[]=[
  ['tide','潮汐履带',7,2,280,4,'M5 6h22l3 8-4 6H6l-4-6ZM6 13h20M10 7v12M22 7v12M2 25q4-5 9 0t10 0q4-5 9 0'],
  ['phase','蝉蜕外壳',7,3,480,4,'M16 3 4 7v9q2 9 12 13 10-4 12-13V7ZM16 7l7 4v5l-7 8-7-8v-5ZM16 7v17M4 8l5 3m14 0 5-3'],
  ['dynamo','惯性飞轮',7,2,315,3,'M16 3a13 13 0 1 1-13 13L1 20m2-4 5 3M16 10a6 6 0 1 1-6 6 6 6 0 0 1 6-6ZM16 10V3m0 19v7M10 16H4m18 0h7'],
  ['firefly','萤火探头',7,3,425,2,'M4 10q9-1 11 8H8ZM28 10q-9-1-11 8h7ZM13 21l3 8 3-8ZM14 13 9 3m9 10 5-10M4 23h4m16 0h4M14 7h4'],
  ['magnet','磁吸拖架',7,2,345,4,'M5 4h7v14a4 4 0 0 0 8 0V4h7v14a11 11 0 0 1-22 0ZM5 11h7m8 0h7M2 6h2m24 0h2M16 2v4'],
  ['echo','时砂棱镜',7,3,520,3,'M6 3h20M6 29h20M8 3v6l16 14v6M24 3v6L8 23v6M12 9h8l-4 4ZM12 26l4-4 4 4Z'],
  ['scrap','压制废钢',0,0,32,3,'M3 12 18 5 29 10 14 17ZM3 12v5l11 5 15-7v-5M3 20l11 6 15-7M14 17v5'],
  ['copper','紫铜线圈',0,0,38,2,'M7 8c-6 2-6 17 1 18h14c10 0 10-20 0-20L7 8ZM11 8c-5 4-4 15 2 18M16 7c-6 6-3 17 1 19M27 16a5 8 0 1 1-10 0 5 8 0 1 1 10 0ZM21 19l7 9'],
  ['alloy','硬化合金',0,1,86,3,'M4 19l5-11h15l5 11-4 5H8ZM4 19h25M10 8l4 11M21 8l-3 11M9 24v3h14v-3'],
  ['titan','晶格钛片',0,2,195,3,'M16 3 29 10v13l-13 6-13-6V10ZM3 10l13 7 13-7M16 17v12M10 7l13 6v12M22 6 9 13v12'],
  ['filament','超导纤维',0,3,480,2,'M6 4h20v5H6ZM6 23h20v5H6ZM9 9v14m14-14v14M9 14l14-4M9 18l14-4M9 22l14-4m0-2 6 4'],
  ['wire','绝缘线束',1,0,24,1,'M6 4v8h7V4ZM8 4V2m3 2V2M9 12v10a5 5 0 0 0 10 0V11a4 4 0 0 1 8 0v9M24 20h6v7h-6ZM26 27v3m2-3v3'],
  ['relay','信号继电器',1,1,71,2,'M7 5h18v20H7ZM10 9h12v5H10ZM11 18h3v3h-3ZM18 18h3v3h-3ZM11 25v4m5-4v4m5-4v4'],
  ['board','逻辑基板',1,1,98,2,'M4 4h24v24H4ZM11 11h10v10H11ZM4 8h4v8h3m5 5v7m5-12h7M8 23h2m12-15h2'],
  ['cpu','光栅芯片',1,2,215,1,'M7 7h18v18H7ZM12 12h8v8h-8ZM10 3v4m6-4v4m6-4v4M10 25v4m6-4v4m6-4v4M3 10h4m-4 6h4m-4 6h4m18-12h4m-4 6h4m-4 6h4'],
  ['lens','全息透镜',1,3,525,2,'M29 16a13 13 0 1 1-26 0 13 13 0 1 1 26 0ZM24 16a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM11 15l4-4M20 7l4 4'],
  ['cell','干式电芯',2,0,44,2,'M8 6h16v23H8ZM12 3h8v3h-8ZM11 10h10M18 12l-5 7h6l-5 7'],
  ['cap','脉冲电容',2,1,93,2,'M5 9h10v16H5ZM17 9h10v16H17ZM7 5h6v4H7Zm12 0h6v4h-6ZM8 25v4m4-4v4m8-4v4m4-4v4M5 14h10m2 0h10'],
  ['flux','流光晶簇',2,2,236,3,'M9 27 3 12l7 2 6-12 6 12 7-2-6 15ZM10 14l3 13m9-13-3 13M16 2v25'],
  ['plasma','蓝焰反应环',2,3,590,4,'M27 16a11 11 0 1 1-22 0 11 11 0 1 1 22 0ZM21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM16 2v8m0 12v8M2 16h8m12 0h8'],
  ['sun','微型星核',2,4,1420,5,'M16 2 20 11 30 16 20 20 16 30 12 20 2 16 12 11ZM16 12l4 4-4 4-4-4ZM6 6l3 3m14 14 3 3M26 6l-3 3M9 23l-3 3'],
  ['bolt','紧固件盒',3,0,30,1,'M4 10h24v17H4ZM7 5h18l3 5H4ZM4 16h24M13 14h6v5h-6ZM8 22h7'],
  ['gel','修复凝胶',3,1,87,2,'M10 4h12v5H10ZM11 9l-4 6v12l3 2h12l3-2V15l-4-6M16 14v10m-5-5h10M7 14h4m10 0h4'],
  ['seal','密封套组',3,1,75,2,'M18 15a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM14 15a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM16 12a8 8 0 1 1 1 11m1-7a4 4 0 1 1 1 5'],
  ['pack','纳米补片',3,2,194,2,'M6 4h15l5 5v19H6ZM21 4v6h5M14 11h4v4h4v4h-4v4h-4v-4h-4v-4h4Z'],
  ['kit','整备组件',3,2,247,4,'M4 9h24v18H4ZM11 9V5h10v4M10 9v18m12-18v18M14 18h4m-2-3v6'],
  ['gear','精制齿盘',4,1,102,3,'M13 3h6l1 4 4 1 3 5-3 3 3 4-3 5-4-1-1 5h-6l-1-5-4 1-3-5 3-4-3-3 3-5 4-1ZM21 16a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z'],
  ['rotor','微型转子',4,2,228,3,'M19 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM13 14C5 2 23 1 22 6l-5 7m2 2c14-1 7 16 3 11l-5-7m-3 0C6 31 0 15 5 15l8 1'],
  ['servo','伺服关节',4,2,256,4,'M12 4h8v8h-8ZM16 12v4m-6 1 6-2 6 2v8l-6 3-6-3ZM13 21h6M3 18h7v6H3Zm19 0h7v6h-7Z'],
  ['gyro','平衡陀螺',4,3,617,4,'M4 15Q16 2 28 15 16 28 4 15ZM16 2Q4 16 16 30 28 16 16 2ZM4 23 28 8M6 6l20 20'],
  ['matrix','逆变阵列',4,4,1570,6,'M16 2 29 10v13l-13 7-13-7V10ZM16 7l8 6-3 9H11l-3-9ZM16 7v9L11 22m5-6 5 6M3 10l5 3m16 0 5-3m-13 20v-5'],
  ['note','损坏的记录仪',5,0,54,2,'M6 3h20v26H6ZM9 7h14v9H9ZM11 11l4 1 3-3 3 3M10 21h4m4 0h4M10 25h12'],
  ['chip','地形存储片',5,1,119,1,'M7 3h14l5 5v21H7ZM11 3v8h11V5M11 17h11v12H11Zm3 4h5m-5 4h5'],
  ['log','观测日志',5,2,267,1,'M5 4h22v24H5ZM9 4v24M13 9h10m-10 5h10m-10 6h5M3 8h4m-4 8h4m-4 8h4'],
  ['blackbox','黑匣子',5,3,735,3,'M3 9l10-5h16v20l-9 5H3ZM3 9h17v20m0-20 9-5M7 14h9m-9 5h5m-5 5h3m14-12v9'],
  ['quantum','量子图谱',5,4,1810,2,'M16 3 29 16 16 29 3 16ZM16 9l7 7-7 7-7-7ZM16 3v26M3 16h26M6 6h4m12 0h4M6 26h4m12 0h4'],
  ['tag','旧厂铭牌',6,1,127,1,'M4 5h13l11 11-12 12L4 16ZM12 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM12 17l5-5m-1 9 5-5'],
  ['sample','封存样本',6,2,295,2,'M9 3h14v5H9ZM11 8v9L5 26l2 3h18l2-3-6-9V8M10 21h12M15 12h3m-2 4h2'],
  ['key','科研通行证',6,2,330,1,'M3 7h26v19H3ZM3 12h26M7 16h6v6H7Zm10 0h8m-8 5h6M13 3h6v5h-6Z'],
  ['beacon','信标密钥',6,3,680,2,'M12 29l4-16 4 16M13 24h6M18 11a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM11 5Q4 11 11 17m10-12q7 6 0 12M7 2q-10 9 0 18M25 2q10 9 0 18'],
  ['archive','零号档案',6,4,1680,3,'M16 3 28 7v10q-1 8-12 13Q5 25 4 17V7ZM12 14v-3a4 4 0 1 1 8 0v3M10 14h12v9H10ZM16 17v3']
]
export const ITEMS:Item[]=definitions.map(([id,name,group,rarity,value,size,path])=>({id,name,group,rarity,value,size,path}))
export const ITEM:Record<string,Item>=Object.fromEntries(ITEMS.map(item=>[item.id,item]))
export function isItem(id:unknown):id is string {return typeof id==='string'&&Object.hasOwn(ITEM,id)}
