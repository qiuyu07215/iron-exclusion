export type Screen='menu'|'base'|'raid'|'results'
export type Overlay='pause'|'settings'|'guide'|'credits'|'inventory'|'loot'|'map'|'confirm'|'report'|'workshop'|'backups'
export type Tab='garage'|'warehouse'|'shop'|'service'|'tune'|'tasks'|'deploy'
export class Flow {
  screen:Screen='menu'
  tab:Tab='garage'
  private stack:Overlay[]=[]
  get top() { return this.stack.at(-1) }
  get live() { return this.screen==='raid' && !this.top }
  get planning(){return this.inField&&(this.top==='map'||this.top==='workshop')}
  get inField(){return this.screen==='raid'}
  goto(screen:Screen,tab:Tab='garage') { this.stack=[]; this.screen=screen; this.tab=tab }
  open(overlay:Overlay) {
    if(this.top===overlay) return
    if(!this.inField && ['pause','inventory','loot','map','workshop'].includes(overlay)) return
    this.stack.push(overlay)
  }
  back() {
    if(this.top) this.stack.pop()
    else if(this.live) this.open('pause')
    else if(this.screen==='base') this.goto('menu')
    else if(this.screen==='results') this.goto('base')
  }
  clear(){this.stack=[]}
}
