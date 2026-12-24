import type { ArenaId } from '../core/model.js'

export class Sound {
  private context?: AudioContext
  private master?: GainNode
  private ambiance?: AudioBufferSourceNode
  private ambienceGain?: GainNode
  private volume = .55

  open() {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.connect(this.context.destination)
      this.master.gain.value = this.volume * .56
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => undefined)
  }
  setVolume(volume:number) {
    this.volume = volume / 100
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.volume * .56,this.context.currentTime,.08)
  }
  private tone(from:number,to:number,length:number,volume:number,type:OscillatorType = 'sine',offset=0) {
    const context = this.context, master = this.master
    if (!context || !master || context.state !== 'running' || volume <= 0) return
    const start = context.currentTime + .01 + offset
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(from,start)
    oscillator.frequency.exponentialRampToValueAtTime(to,start+length)
    gain.gain.setValueAtTime(.0001,start)
    gain.gain.exponentialRampToValueAtTime(volume,start+.026)
    gain.gain.exponentialRampToValueAtTime(.0001,start+length)
    oscillator.connect(gain)
    gain.connect(master)
    oscillator.start(start)
    oscillator.stop(start+length+.01)
  }
  select() { this.tone(405,265,.09,.12,'triangle') }
  release(ultimate:boolean) {
    this.tone(180,ultimate ? 480 : 790,.27,.085,'triangle')
    this.tone(850,1140,.18,.032,'sine',.13)
    if (ultimate) this.tone(82,210,.6,.22,'sawtooth')
  }
  hit(ultimate:boolean,success:boolean) {
    this.tone(success ? 170 : 315,49,ultimate ? .46 : .17,.26,'triangle')
    if (success) {
      this.tone(580,230,.21,.12,'sine',.025)
      if (ultimate) this.tone(125,51,.5,.15,'sawtooth',.04)
    }
  }
  result(won:boolean) {
    const notes = won ? [261.63,392,523.25,659] : [329,293,220]
    notes.forEach((note,i) => this.tone(note,note*.999,.34,.15,'triangle',i*.09))
  }
  arena(id?:ArenaId) {
    const context = this.context, master = this.master
    if (this.ambiance && this.ambienceGain && context) {
      this.ambienceGain.gain.setTargetAtTime(0,context.currentTime,.08)
      this.ambiance.stop(context.currentTime+.4)
      this.ambiance = undefined
    }
    if (!context || !master || !id) return
    const info = {campus:{frequency:730,noise:.05,hum:98},club:{frequency:360,noise:.08,hum:62},stadium:{frequency:510,noise:.13,hum:48}}[id]
    const buffer = context.createBuffer(1,context.sampleRate * 4,context.sampleRate)
    const data = buffer.getChannelData(0)
    let smooth = 0
    for (let i=0;i<data.length;i++) {
      const t = i / context.sampleRate
      smooth = smooth *.85 + (Math.random() * 2 - 1) *.15
      data[i] = smooth * (.68 + Math.sin(t*4.712)*.24) + Math.sin(t * Math.PI * 2 * info.hum) * .08
    }
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = info.frequency
    const gain = context.createGain()
    gain.gain.setValueAtTime(.001,context.currentTime)
    gain.gain.linearRampToValueAtTime(info.noise,context.currentTime+.38)
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(filter).connect(gain).connect(master)
    source.start()
    this.ambiance = source
    this.ambienceGain = gain
  }
}
