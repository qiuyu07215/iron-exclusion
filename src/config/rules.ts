import type {Ground} from '../world/terrain'
export const RUN={
  duration:480,extractRadius:13,extractSeconds:5,interactRadius:8.2,
  scanDuration:9,shieldWait:6,shieldRate:6,cellCost:9,energyReturn:2.7,energyWait:1.15,
  pulseSpeed:112,pulseLife:1.43,hostileSpeed:23,hostileLife:3.8,pulsePool:128,aimAssist:.115,
  neutralPitch:.105,eyeHeight:4.15,gunHeight:2.55,aimVertical:.076,aimSweep:.045,boostDuration:1.8,boostFraction:.35,phaseWait:32,
  viewCacheRadius:20,markerRadius:6,scanTags:9,
  visualContact:25,alertContact:38,recentContact:79,cacheGlow:11,
  restoreHealth:46,repairDelay:12,starterKits:1,maxKits:3,emergencyFraction:.42,
  eventBonus:450,extraContainers:28,bonusBots:2,roadBots:7,autoSaveSeconds:12
} as const
export const DRIVE={
  terrain:{road:1,deck:1,earth:.9,grass:.81,water:.51} as Record<Ground,number>,
  reverse:.58,brake:27,drag:10.2,turnRate:16,turnSpeedLoss:.27,turnLimit:6.8,
  impactLoss:.22,offRoadBrake:9
} as const
export const ECON={
  damageChance:.35,startingCredits:1450, repairUnit:3,kitPrice:145,successBase:215,successXp:115,
  perBotXp:26,perZoneXp:30,salvageXp:.038,failureXp:24,levelStart:360,levelGrowth:160,maxLevel:20
} as const
