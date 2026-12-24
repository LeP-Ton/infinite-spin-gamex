import {footwork} from './footwork.js'
import type {Weight} from './footwork.js'
import type { Action, Fighter } from '../battle/engine.js'
import { qiImpact, usesQiClips } from './qi-clips.js'
import type { Rope, Shape, Style } from '../core/model.js'
import { techniques } from '../content/techniques.js'
import { ease, mix, tau } from '../yoyo/flight.js'
import type { Routine } from '../yoyo/flight.js'

export interface Timeline {
  event: Action
  shape: Shape
  at: number
  length: number
  impact: number
  sounded: boolean
}
export function timeline(event: Action, reduced: boolean, actor?:Fighter): Timeline {
  const move = techniques[event.move]
  const length = reduced ? .30 : move.signature ? 1.86 : move.shape === 'recover' ? 1.16 : move.shape === 'guard' ? .83 : 1.35
  const impact=actor && usesQiClips(actor) && !reduced ? qiImpact(event.move) : undefined
  return {event,shape:move.shape,at:0,length,impact:impact ?? (move.signature ? .67 : .54),sounded:false}
}

// 每组三个角度分别控制上臂、前臂和手掌。使用绝对角度，手掌不会叠加肘部的过量转动。
export type Angles = [number,number,number]
interface Upper { lean:number; front:Angles; rear:Angles }
export interface Stance extends Upper { weight:Weight; style:Style }
export interface PerformancePose {
  style:Style
  athlete?:string
  collect?:number
  entrance?:number
  retreat?:number
  result?:'win'|'lose'|'draw'
  finish?:number
  rope:Rope
  time:number
  hit:number
  guarded:boolean
  guardRelease?:number
  action?:Routine
}
function interpolate(a:Angles,b:Angles,t:number):Angles {
  return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
}
function ready(style:Style,rope:Rope,t:number):Upper {
  const breath=Math.sin(t*1.95)
  const follow=Math.sin(t*1.95-.8)
  const joined=['mount','dual','cross','wrap','orbit'].includes(rope)
  const twin=style==='2A'||style==='3A'
  const control=joined||style==='4A'
  const front:Angles=[
    (twin && !joined ? 1.13 : 1.06)+.052*breath,
    (control ? -.40 : twin ? -.09 : -.14)+.087*follow,
    (control ? -.17 : .18)+.10*Math.sin(2.82*t+.22),
  ]
  const rear:Angles=[
    (twin ? .41 : .75)-.045*follow,
    (control ? .15 : twin ? -.38 : -.57)-.075*breath,
    -.29+.095*Math.sin(2.5*t),
  ]
  if (rope==='rest') return {lean:.01+.012*breath,front:[1.33,.27+.06*follow,.25],rear:[1.1,-.7,-.67+.08*breath]}
  return {lean:.012*breath+.008*Math.sin(.83*t),front,rear}
}
// 步幅、呼吸频率、躯干前倾、抬腕、起步相位独立于装备流派。
const manners:Record<string,[number,number,number,number,number]>={
  lin:[29,1.06,.036,-.065,.2], su:[22,1.2,-.021,-.11,1.3],
  fang:[16,.91,.026,.04,2.6], qi:[32,1.12,.043,.075,3.1],
  bai:[26,.96,-.027,.097,4.7], ye:[17,.82,.004,-.12,5.2],
}

export function stance(input:PerformancePose):Stance {
  const {athlete,action,collect=0,entrance=1,retreat=0,finish=0,result}=input
  const [stride,rate,tilt,wrist,offset]=manners[athlete??'']??[0,1,0,0,0]
  const time=input.time*rate+offset
  const pose=basePose({...input,time})
  const w=pose.weight
  const p=action?.progress??0
  const effort=ease(.02,.28,p)*(1-ease(.69,1,p))
  const advance=ease(.105,.31,p)-ease(.715,.96,p)
  const stepScale=action?.shape==='guard'?0:action?.shape==='finale'?1.18:action?.shape==='throw'||action?.shape==='toss'?1:.54
  const step=stride*stepScale
  w.leadX=advance*step
  w.leadY=-Math.sin(Math.PI*advance)*step*.31
  w.backX=-stride*.56*input.hit
  w.backY=-Math.sin(Math.PI*input.hit)*stride*.21
  w.x+=w.leadX*.28+w.backX*.38
  const natural=1-.68*effort
  pose.lean+=tilt*natural
  pose.front[1]+=wrist*natural
  pose.rear[1]-=wrist*.65*natural
  w.shoulder+=tilt*88*effort
  const blink=Math.abs((time+1.4)%3.67-1.835)
  w.blink=Math.max(1-ease(.012,.086,blink),ease(.75,1,input.hit))
  if(collect){
    const ready=basePose({...input,time,hit:0,action:undefined,rope:'rest',guardRelease:0})
    const pull=Math.sin(Math.PI*collect)
    pose.front=interpolate(pose.front,ready.front,collect)
    pose.rear=interpolate(pose.rear,ready.rear,collect)
    pose.front[1]+=wrist*collect-.35*pull
    pose.rear[1]-=wrist*.65*collect+.19*pull
    pose.lean=mix(pose.lean,ready.lean+tilt,collect)
    // 失速收线时先迎球，球进入掌侧再弯曲手指。
    w.hold=mix(w.hold,1,ease(.56,.97,collect))
    w.farHold=(input.style==='2A'||input.style==='3A')?w.hold:0
    w.pinch*=1-collect
    w.roll=mix(w.roll,ready.weight.roll,collect)
    w.hook*=1-collect
    w.grip=mix(w.grip,1,ease(.45,1,collect))
    w.shoulder-=5*pull
    w.gaze+=.13*pull
  }
  // 换人时先前脚落位，再收后脚。退场时后脚先撤，双脚分阶段离地。
  if(entrance<1||retreat){
    const incoming=entrance<1
    const u=incoming?entrance:1-retreat
    const a=ease(0,.58,u),b=ease(.36,1,u)
    w.leadX-=47*(1-a)
    w.backX-=47*(1-b)
    w.leadY-=13*Math.sin(Math.PI*a)
    w.backY-=11*Math.sin(Math.PI*b)
    w.x-=47*(1-u)
    w.y+=10*Math.sin(Math.PI*u)
    pose.lean+=(incoming?.12:-.09)*(1-u)
  }
  if(result){
    const win=result==='win',lose=result==='lose'
    const a=ease(.18,.81,finish)
    const lift=Math.sin(Math.PI*ease(.31,1,finish))
    const pump=Math.sin(Math.PI*ease(.62,1.12,finish))
    pose.lean=mix(pose.lean,win?-.10:lose?.24:.05,a)
    pose.front=interpolate(pose.front,win?[1.3,-.29-.52*pump,-.44]:[1.41,.94,.85],a)
    pose.rear=interpolate(pose.rear,win?[-.46-.36*lift,-1.24,-1.17]:[1.13,.43,.36],a)
    w.gaze+=a*(win?-.12:lose?.29:.03)
    w.blink=Math.max(w.blink,lose?a:0)
    w.y+=a*(win?-9:lose?26:0)-lift*5
    w.backX+=a*23
    w.backY-=Math.sin(Math.PI*a)*9
    w.shoulder-=a*6
    w.fabric+=lift*6
  }
  return pose
}
function basePose(input:PerformancePose):Stance {
  const pose={...upperBody(input),weight:footwork(input),style:input.style}
  const {action}=input
  // 抛接、反击和绝技也会以防守结束。手、腰、脚同时进入结算姿势。
  const blendOut=action?.endGuard ? ease(action.shape==='toss'?.81:.71,1,action.progress) : 0
  const blendHit=input.guardRelease??0
  const t=Math.max(blendOut,blendHit)
  if(!t)return pose
  const destination={...input,action:undefined,rope:action?.to??input.rope,guarded:!!blendOut,guardRelease:0}
  const target=upperBody(destination)
  const load=footwork(destination)
  for(const key of Object.keys(load) as (keyof Weight)[])pose.weight[key]=mix(pose.weight[key],load[key],t)
  return {
    style:input.style,weight:pose.weight,lean:mix(pose.lean,target.lean,t),
    front:interpolate(pose.front,target.front,t),rear:interpolate(pose.rear,target.rear,t),
  }
}
function upperBody({style,rope,time,hit,guarded,action}:PerformancePose):Upper {
  const p=action?.progress ?? 0
  const transfer=ease(.38,.88,p)
  const a=ready(style,action?.from ?? rope,time)
  const b=ready(style,action?.to ?? rope,time)
  const idle:Upper={lean:mix(a.lean,b.lean,transfer),front:interpolate(a.front,b.front,transfer),rear:interpolate(a.rear,b.rear,transfer)}
  const brace=guarded ? 1-ease(0,.24,p) : 0
  const recoil=Math.max(hit,brace*.6)
  if (!action) return {
    lean:idle.lean-recoil*.17,
    front:interpolate(idle.front,[.91,-1.11,-.85],recoil),
    rear:interpolate(idle.rear,[.54,-.96,-.71],recoil),
  }

  const coil=ease(.01,.15,p)*(1-ease(.15,.34,p))
  const release=ease(.14,.42,p)*(1-ease(.66,.98,p))
  const weave=Math.sin(tau*2*ease(.10,.90,p))
  const turn=Math.cos(tau*ease(.10,.88,p))
  let front:Angles=[.18,.06,.33]
  let rear:Angles=[1.02,-.87,-.6]
  let amount=release
  let lean=release*.096-coil*.074
  switch(action.shape) {
    case 'throw': {
      // 抛球手先伸后让位，辅助食指迎绳，最后拉开两手。
      const catchAt=ease(.38,.69,p)
      front=interpolate([.42,.12,.48],[1.46,-.62,-.43],catchAt)
      rear=interpolate([.84,-.07,-.12],[.36,.07,-.41],catchAt)
      amount=ease(.12,.36,p)*(1-ease(.75,1,p))
      lean=.16*release-.115*coil-.08*catchAt*(1-ease(.7,1,p))
      break
    }
    case 'sleeper':
      front=[.75,.24+.42*turn,.52+.22*turn]
      rear=[1.04,-.45,-.27]
      break
    case 'triangle':
    case 'weave':
      // 从相反高度穿线，收手时仍保留两指之间的三角开口。
      front=[1.27+.26*weave,-.34+.45*turn,.27*weave-.09]
      rear=[.43-.26*weave,-.26-.38*turn,-.33*weave-.06]
      break
    case 'duet':
      front=[1.17-.16*weave,.04+.32*weave,.44*weave]
      rear=[.51+.18*weave,-.20-.32*weave,-.29*weave]
      break
    case 'loop': {
      const cycle=2*tau*ease(.05,.94,p)
      const flick=Math.sin(cycle+.65)
      front=[1.13-.13*weave,.01+.18*weave,-.04+.68*flick]
      rear=[.54+.1*weave,-.4-.18*weave,-.24-.62*flick]
      amount=ease(.07,.22,p)*(1-ease(.78,1,p))
      lean*=.47
      break
    }
    case 'toss':
      amount=ease(.01,.16,p)*(1-ease(.84,1,p))
      const lift=ease(.09,.31,p)*(1-ease(.32,.74,p))
      const catchLow=ease(.775,.865,p)*(1-ease(.865,.99,p))
      const guide=ease(.41,.72,p)*(1-ease(.84,.98,p))
      front=[1.46-.18*lift-.24*guide,.10-.64*lift+.34*catchLow,.12-.57*lift+.27*catchLow]
      rear=[.56+.20*lift-.36*guide,.03-.31*lift+.26*catchLow,-.17-.30*lift+.29*catchLow]
      lean=.08*catchLow-.075*lift
      break
    case 'orbit':
      front=[1.08-.20*weave,-.12-.29*turn,.41*weave]
      rear=[.43+.23*turn,-.42+.21*weave,.14*turn-.20]
      break
    case 'recover':
      amount=ease(0,.27,p)*(1-ease(.72,1,p))
      front=[1.29-.84*ease(.34,.58,p),-.86+1.55*ease(.38,.62,p),-.8+1.4*ease(.4,.61,p)]
      rear=[.53,-.46-.18*ease(.31,.54,p),-.37]
      break
    case 'guard':
      amount=ease(0,.25,p)*(1-.4*ease(.76,1,p))
      front=[.91,-1.11,-.85]
      rear=[.54,-.96,-.71]
      lean=-.17*amount
      break
    case 'finale':
      front=[.17+.2*turn,-.18+.3*weave,.12+.28*weave]
      rear=[.44+.28*weave,-.52-.22*turn,-.4]
      lean*=1.22
      break
  }
  const miss=action.miss ? Math.sin(Math.PI*ease(.47,.97,p)) : 0
  return {
    lean:lean-.11*hit+.09*miss+idle.lean-.102*brace,
    front:interpolate(interpolate(interpolate(idle.front,[.91,-1.11,-.85],brace*.6),[1.34,-.77,-.59],coil),front,amount),
    rear:interpolate(interpolate(interpolate(idle.rear,[.54,-.96,-.71],brace*.6),[1.10,-.63,-.3],coil),rear,amount),
  }
}
