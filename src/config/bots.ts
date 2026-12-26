export const ROBOTS=['patrol','dart','warden','link','prime'] as const
export type BotKind=typeof ROBOTS[number]
export interface Personality {
  name:string;color:number;eye:number;hp:number;shield:number;speed:number;sense:number;leash:number
  reach:number;power:number;period:number;radius:number;lift:number;points:number;react:number
}
export const BOTS:Record<BotKind,Personality>={
  patrol:{name:'巡游机',color:0xc4804c,eye:0xff6637,hp:44,shield:0,speed:6.3,sense:44,leash:71,reach:28,power:8,period:2.6,radius:1.15,lift:1.55,points:35,react:.95},
  dart:{name:'迅行者',color:0x993c33,eye:0xff5741,hp:65,shield:12,speed:11,sense:49,leash:83,reach:25,power:10,period:1.85,radius:1.31,lift:1.27,points:55,react:.76},
  warden:{name:'镇守机',color:0x9b6749,eye:0xff462a,hp:136,shield:32,speed:4.2,sense:56,leash:73,reach:39,power:21,period:3.45,radius:1.9,lift:1.92,points:98,react:1.11},
  link:{name:'织网机',color:0x478c82,eye:0x6affac,hp:54,shield:26,speed:7.4,sense:52,leash:82,reach:34,power:6,period:2.8,radius:1.24,lift:2.85,points:70,react:1.2},
  prime:{name:'赤冕核心',color:0x944469,eye:0xff4192,hp:185,shield:68,speed:8.1,sense:63,leash:96,reach:42,power:17,period:1.84,radius:1.96,lift:2.14,points:235,react:.69}
}
export const BRAIN={
  patrolMin:8,patrolMax:27,patrolDuration:11,restMin:1.4,restMax:4.1,
  maxPursuit:7.5,cull:155,repath:1.15,stuck:1.4,separation:1.18,support:24,
  boost:18,boostTime:4.4,proximity:6,wakeMin:9,wakeMax:16,wakeOnLoot:26,startup:1.38
} as const
