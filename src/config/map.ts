import type { Point } from '../core/math'
export const HALF=720
export const SPAWN:Point={x:0,z:324}
export const BRIDGES=[-660,-520,-360,-220,0,220,360,520,660]
export const ROWS=[-652,-500,-365,-226,12,155,284,365,500,652]
export const WORLD_SEED=40782
export const POOLS=[
  {x:-445,z:619,rx:51,rz:19,level:-2.8},
  {x:103,z:575,rx:67,rz:43,level:-2.3},
  {x:435,z:65,rx:56,rz:37,level:-2.6},
  {x:-436,z:-316,rx:48,rz:31,level:5.2},
  {x:-111,z:-568,rx:67,rz:41,level:5.1},
  {x:306,z:574,rx:36,rz:44,level:-2.85}
]
export const DISTRICTS=[
  {id:'mill',name:'铸铁工区',label:'铸铁工区',code:'01',x:0,z:12,r:101,risk:2,crates:12,bots:5,detail:'熔炉与装配线之间留有大量工业零件。'},
  {id:'yard',name:'西岸货场',label:'西岸货场',code:'02',x:-220,z:155,r:95,risk:1,crates:10,bots:3,detail:'开阔的转运场，散落着补给和维修物资。'},
  {id:'power',name:'曙光能源站',label:'能源站',code:'03',x:220,z:155,r:106,risk:2,crates:12,bots:5,detail:'冷却塔附近聚集了能源组件和维护机。'},
  {id:'wood',name:'雾杉岭',label:'雾杉岭',code:'04',x:-220,z:-226,r:128,risk:1,crates:10,bots:4,detail:'林道深处的气象站保留了勘探数据。'},
  {id:'lab',name:'零号研究所',label:'零号研究所',code:'05',x:220,z:-226,r:113,risk:3,crates:15,bots:7,detail:'封锁的环形实验场，稀有核心与精英机共存。'},
  {id:'town',name:'北麓旧城',label:'北麓旧城',code:'06',x:0,z:-226,r:96,risk:2,crates:11,bots:4,detail:'废弃居住区，通讯节点仍在发出信号。'},
  {id:'quarry',name:'赤砾矿坑',label:'赤砾矿坑',code:'07',x:-520,z:-500,r:132,risk:3,crates:16,bots:7,detail:'红岩阶地围绕废弃斗轮机，深处留有磁吸拖架。'},
  {id:'array',name:'天穹阵列',label:'天穹阵列',code:'08',x:520,z:-500,r:134,risk:3,crates:16,bots:7,detail:'天线群仍在监听旧频段，萤火探头遗落在阵列间。'},
  {id:'breaker',name:'泊湾拆解坞',label:'拆解坞',code:'09',x:-520,z:500,r:129,risk:2,crates:14,bots:5,detail:'搁浅货船和吊架之间可以找到潮汐履带。'},
  {id:'farm',name:'日镜温室',label:'日镜温室',code:'10',x:520,z:500,r:133,risk:1,crates:13,bots:4,detail:'集光镜仍维持着温室供能，这里留有一套蝉蜕外壳。'}
] as const
export type District=typeof DISTRICTS[number]
export type Zone=District['id']|'entry'|'road'
export const PORTS=[
  {id:'south',tag:'S',name:'南线接驳站',x:0,z:379},
  {id:'west',tag:'W',name:'西港坡道',x:-680,z:155},
  {id:'east',tag:'E',name:'东侧闸门',x:680,z:12},
  {id:'north',tag:'N',name:'北部中继站',x:0,z:-680},
  {id:'ridge',tag:'NW',name:'山麓索道',x:-680,z:-500},
  {id:'arc',tag:'NE',name:'科研专线',x:680,z:-500},
  {id:'dock',tag:'SW',name:'旧港渡口',x:-680,z:500},
  {id:'garden',tag:'SE',name:'温室专线',x:680,z:500},
] as const
export type Port=typeof PORTS[number]
export const ENTRY={x:3.85,z:305}
export const WEATHER=['clear','dust','rain','mist','night'] as const
export type Weather=typeof WEATHER[number]
export const WEATHER_NAME:Record<Weather,string>={clear:'晴朗',dust:'扬尘',rain:'阵雨',mist:'晨雾',night:'静夜'}
