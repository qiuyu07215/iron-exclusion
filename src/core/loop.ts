export const STEP = 1/60
// Ignore stale elapsed time from hidden tabs and drop excessive backlog.
export class FixedLoop {
  private debt = 0
  readonly maxSteps=12
  reset() { this.debt=0 }
  advance(delta:number,step:(dt:number)=>void) {
    this.debt+=Math.min(this.maxSteps*STEP, Math.max(0,delta))
    let count=0
    while (this.debt + 1e-10 >= STEP && count<this.maxSteps) {
      this.debt-=STEP
      step(STEP)
      count++
    }
    return count
  }
  get alpha(){return Math.max(0,this.debt/STEP)}
}
