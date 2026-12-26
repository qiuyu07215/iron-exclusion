import {DISTRICTS} from '../config/map'
import {prototypeId} from '../config/vehicles'
import type {Profile} from './profile'
export const TRACKS=['越界勘探','物资回收','车队发展'] as const
export interface Contract {
  id:string;track:number;name:string;desc:string;goal:number;credits:number;xp:number;read:(p:Profile)=>number
}
type Entry=[string,string,number,number,number,Contract['read']]
const entries:Entry[][]=[
  [
    ['归途','在任意一个绿色撤离区成功撤离',1,240,80,p=>p.totals.wins],
    ['铸铁回声','进入地图中央的铸铁工区',1,300,85,p=>Number(p.totals.regions.includes('mill'))],
    ['山路与旧街','探索雾杉岭和北麓旧城',2,430,115,p=>p.totals.regions.filter(id=>id==='town'||id==='wood').length],
    ['余晖供电','探索曙光能源站与零号研究所',2,550,150,p=>p.totals.regions.filter(id=>id==='power'||id==='lab').length],
    ['跨区测绘','累计探索六个不同区域',6,760,185,p=>p.totals.regions.length],
    ['多线接驳','从 3 个不同的撤离点成功返回',3,1150,280,p=>p.totals.ports.length],
    ['绘测全境','累计探索全部十个区域',DISTRICTS.length,1590,380,p=>p.totals.regions.length]
  ],[
    ['第一批货','累计带回 6 件物资',6,180,65,p=>p.totals.recovered],
    ['旧城拾荒者','累计搜查 10 个未开启的容器',10,315,85,p=>p.totals.opened],
    ['重启生产线','带回 12 件金属材料或机械零件',12,460,115,p=>p.totals.parts],
    ['复原记忆','带回 5 件数据模块',5,610,150,p=>p.totals.data],
    ['解码异常','从异常信号舱带回密钥并撤离 2 次',2,850,210,p=>p.totals.event],
    ['远征商队','单次成功带回价值至少 3600 CR 的货物',3600,1360,305,p=>p.totals.highest],
    ['原型档案','成功带回 4 种不同的试制件',4,1640,380,p=>p.modules.filter(prototypeId).length]
  ],[
    ['频谱校准','累计使用两次辅助扫描',2,175,60,p=>p.totals.scans],
    ['改装许可','在改装台安装任意一个新模块',1,290,100,p=>p.totals.equipped.length],
    ['清理故障','累计使 8 个敌对机械单位失效',8,495,135,p=>p.totals.robots],
    ['组建车队','解锁工程或重型载具',1,820,155,p=>Math.max(0,p.unlocked.length-2)],
    ['赤冕沉寂','使一台赤冕核心失效',1,965,230,p=>p.totals.elites],
    ['全域适配','累计安装 6 款不同模块',6,1380,315,p=>p.totals.equipped.length],
    ['巡回工坊','累计安装 3 种已解锁的试制件',3,1740,400,p=>p.totals.equipped.filter(prototypeId).length]
  ]
]
export const CONTRACTS:Contract[]=entries.flatMap((track,i)=>track.map(([name,desc,goal,credits,xp,read],j)=>({
  id:'T'+(i+1)+(j+1),track:i,name,desc,goal,credits,xp,read
})))
export const contract=(id:string)=>CONTRACTS.find(c=>c.id===id)!
export function current(p:Profile,track:number){
  return CONTRACTS.find(c=>c.track===track&&!p.tasks.includes(c.id))
}
export function activeTasks(p:Profile){
  return TRACKS.map((_,i)=>current(p,i)).filter((t):t is Contract=>!!t)
}
export function checkTasks(p:Profile){
  const done:Contract[]=[]
  for(let i=0;i<TRACKS.length;i++){
    let c=current(p,i)
    while(c&&c.read(p)>=c.goal){
      p.tasks.push(c.id);done.push(c);p.credits+=c.credits;p.xp+=c.xp
      c=current(p,i)
    }
  }
  return done
}
