import type { Weather } from '../config/map'
import { Rng, clamp } from '../core/math'
import type {Effect} from '../gameplay/combat'

type Chime='open'|'button'|'buy'|'evac'|'success'|'lost'|'no'|'pick'|'start'
type Wave=OscillatorType
export class Sound {
  private ctx?:AudioContext
  private master?:GainNode
  private noise?:AudioBuffer
  private volume=.45
  private wind?:BiquadFilterNode
  private air?:GainNode
  private motor?:GainNode
  private voice:OscillatorNode[]=[]
  private until=new Map<string,number>()
  private lastMotion=-1
  private env='off'
  start(){
    if(!window.AudioContext)return
    if(this.ctx){if(this.ctx.state==='suspended')void this.ctx.resume().catch(()=>{});return}
    try {
      const c=this.ctx=new AudioContext()
      const master=this.master=c.createGain()
      master.gain.value=this.volume*.59
      const compressor=c.createDynamicsCompressor()
      compressor.threshold.value=-13;compressor.knee.value=13;compressor.ratio.value=7
      master.connect(compressor);compressor.connect(c.destination)
      const rng=new Rng(1743)
      this.noise=c.createBuffer(1,Math.floor(c.sampleRate*2.6),c.sampleRate)
      const data=this.noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=rng.range(-1,1)
      const bed=c.createBufferSource()
      bed.buffer=this.noise;bed.loop=true
      const wind=this.wind=c.createBiquadFilter()
      wind.type='lowpass';wind.frequency.value=560;wind.Q.value=.71
      const air=this.air=c.createGain();air.gain.value=0
      bed.connect(wind);wind.connect(air);air.connect(master);bed.start()
      const hum=this.motor=c.createGain()
      hum.gain.value=0
      const muffler=c.createBiquadFilter()
      muffler.type='lowpass';muffler.frequency.value=320
      hum.connect(muffler);muffler.connect(master)
      for(let i=0;i<3;i++){
        const voice=c.createOscillator(),g=c.createGain()
        voice.type=i===0?'triangle':i===1?'sawtooth':'sine'
        voice.frequency.value=34+i*22
        g.gain.value=[.59,.19,.21][i]
        voice.connect(g);g.connect(hum);voice.start();this.voice.push(voice)
      }
    }catch{this.ctx=undefined}
  }
  setVolume(percent:number){
    this.volume=clamp(percent/100,0,1)
    if(this.ctx&&this.master)this.master.gain.setTargetAtTime(this.volume*.59,this.ctx.currentTime,.028)
  }
  environment(active:boolean,weather:Weather|undefined,speed=0) {
    const c=this.ctx
    if(!c||!this.air||!this.wind||!this.motor)return
    const mode=active?weather||'base':'off',motion=weather&&active?Math.round(Math.abs(speed)*2)/2:-1
    const t=c.currentTime
    if(this.env!==mode){
      this.env=mode
      this.air.gain.setTargetAtTime(!active?0:weather==='rain'?.158:weather==='dust'?.24:weather?.119:.058,t,.31)
      this.wind.frequency.setTargetAtTime(weather==='rain'?3500:weather==='dust'?880:weather?580:285,t,.52)
    }
    if(this.lastMotion!==motion){
      this.lastMotion=motion
      this.motor.gain.setTargetAtTime(motion<0?0:.126+motion*.0043,t,.116)
      for(let i=0;i<this.voice.length;i++)this.voice[i].frequency.setTargetAtTime((33+motion*1.86)*[1,1.51,2.03][i],t,.088)
    }
  }
  private tone(from:number,to:number,duration:number,loudness:number,wave:Wave='sine',wait=0,pan=0){
    if(!this.ctx||!this.master||!this.volume)return
    const c=this.ctx,t=c.currentTime+wait
    const osc=c.createOscillator(),amp=c.createGain()
    osc.type=wave;osc.frequency.setValueAtTime(from,t);osc.frequency.exponentialRampToValueAtTime(to,t+duration)
    amp.gain.setValueAtTime(.00001,t)
    amp.gain.exponentialRampToValueAtTime(loudness,t+.009)
    amp.gain.exponentialRampToValueAtTime(.0001,t+duration)
    const stereo=pan&&c.createStereoPanner?c.createStereoPanner():undefined
    osc.connect(amp)
    if(stereo){
      stereo.pan.value=clamp(pan,-.87,.87)
      amp.connect(stereo);stereo.connect(this.master)
    }else amp.connect(this.master)
    osc.onended=()=>{osc.disconnect();amp.disconnect();stereo?.disconnect()}
    osc.start(t);osc.stop(t+duration+.012)
  }
  private hiss(dur:number,loud:number,hz:number) {
    if(!this.ctx||!this.noise||!this.master||!this.volume)return
    const c=this.ctx,t=c.currentTime
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain()
    src.buffer=this.noise
    filter.type='lowpass';filter.frequency.setValueAtTime(hz,t);filter.frequency.exponentialRampToValueAtTime(90,t+dur)
    amp.gain.setValueAtTime(loud,t);amp.gain.exponentialRampToValueAtTime(.0001,t+dur)
    src.connect(filter);filter.connect(amp);amp.connect(this.master)
    src.onended=()=>{src.disconnect();filter.disconnect();amp.disconnect()}
    src.start();src.stop(t+dur)
  }
  private allow(name:string,delay:number) {
    if(!this.ctx||!this.volume)return false
    if((this.until.get(name)??-1)>this.ctx.currentTime)return false
    this.until.set(name,this.ctx.currentTime+delay);return true
  }
  cue(kind:Chime){
    if(!this.allow(kind,.042))return
    if(kind==='button'){this.tone(537,763,.072,.094,'triangle');this.hiss(.062,.085,4300)}
    if(kind==='open'){this.tone(396,618,.173,.136);this.tone(753,879,.123,.093,'sine',.056)}
    if(kind==='buy'||kind==='pick'){
      this.tone(640,890,.145,.15,'triangle');this.tone(1175,1435,.189,.13,'triangle',.091)
    }
    if(kind==='no')this.tone(195,148,.24,.154,'triangle')
    if(kind==='evac'){this.tone(733,733,.229,.156);this.tone(1098,1098,.212,.084,'sine',.065)}
    if(kind==='start'){this.tone(74,231,.82,.231,'triangle');this.hiss(.668,.18,830)}
    if(kind==='success'||kind==='lost'){
      const notes=kind==='success'?[329,493,659,830,988]:[349,294,196,147]
      notes.forEach((n,i)=>{this.tone(n,n*.999,.76,.193,'sine',i*.128);this.tone(n*.5,n*.49,.88,.17,'triangle',i*.128)})
    }
  }
  effect(type:Effect,d:number,pan=0){
    if(!this.allow(type,type==='red'?.111:.049))return
    const v=clamp(1-d/100,.05,1)
    switch(type){
      case 'flyby':
        this.tone(61,48,8.1,.19,'triangle',0,pan)
        this.tone(127,104,8.3,.14,'sine',.35,pan)
        this.tone(221,194,1.51,.145,'triangle',.41,pan)
        this.tone(328,294,1.45,.115,'triangle',.58,pan)
        break
      case 'touchdown':this.tone(107,34,.84,.19,'triangle',0,pan);this.hiss(.69,.19,575);break
      case 'timber':
        this.hiss(.18,.43*v,1910);this.tone(172,48,.22,.28*v,'triangle',0,pan)
        this.hiss(.48,.2*v,520);break
      case 'pierce':
        this.tone(510,1970,.19,.15,'triangle',0,pan);this.hiss(.21,.16,6400);break
      case 'emit':
        this.tone(125,39,.19,.29,'triangle')
        this.tone(780,77,.263,.234,'triangle')
        this.tone(247,46,.38,.254,'sine')
        this.hiss(.146,.23,2650);break
      case 'red':this.tone(362,111,.31,.21*v,'triangle',0,pan);break
      case 'collapse':this.hiss(.92,.73*v,2689);this.tone(126,32,.59,.35*v);break
      case 'hurt':case 'bump':this.tone(105,36,.32,.29);this.hiss(.41,.42,1050);break
      case 'barrier':case 'spark':this.hiss(.225,.234*v,4270);this.tone(1345,582,.17,.09*v);break
      case 'scan':this.tone(269,1370,.79,.181);this.tone(1320,1209,.76,.116,'sine',.44);break
      case 'phase':this.tone(292,990,.54,.133,'sine');this.tone(417,1368,.61,.091,'sine',.06);break
      case 'empty':this.tone(142,556,.76,.12,'triangle');break
      case 'full':case 'healed':this.cue('pick');break
      case 'wake':
        this.tone(47,270,.74,.26*v,'triangle',0,pan)
        this.tone(151,76,.23,.23*v,'triangle',.07,pan)
        this.tone(818,620,.28,.18*v,'sine',.32,pan)
        this.hiss(.34,.19*v,1180)
        break
      case 'alert':this.tone(521,392,.29,.17*v,'sine',0,pan);this.tone(392,296,.28,.149*v,'sine',.139,pan);break
      case 'link':this.tone(361,753,.46,.11*v);break
    }
  }
}
