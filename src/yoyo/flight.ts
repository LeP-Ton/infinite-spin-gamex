import { constrain, distance, separatePair } from './constraints.js'
export { separatePair } from './constraints.js'
import { clamp } from '../core/model.js'
import type { Rope, Shape, Style } from '../core/model.js'

export interface Point { x:number; y:number; hook?:Point; cup?:Point; pinch?:Point }
export interface Flight {
  center: Point
  path: Point[]
  counter?: Point
  lifted: boolean
  taut: number
  tilt: number
  winding: number
  limit?:number
  sway?:number
  support?:number
  rounding?:number
  behindHand?:boolean
  slackArc?:number
}
export interface Routine {
  shape: Shape
  progress: number
  from: Rope
  to: Rope
  miss: boolean
  endSpin: number
  endGuard?: boolean
}
export const tau = 2*Math.PI
export const mix = (a:number,b:number,t:number) => a+(b-a)*t
export const blend = (a:Point,b:Point,t:number):Point => ({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})
export function ease(a:number,b:number,t:number) {
  const f=clamp((t-a)/(b-a),0,1)
  return f*f*(3-2*f)
}
export const polar = (origin:Point,r:number,a:number):Point => ({x:origin.x+Math.sin(a)*r,y:origin.y+Math.cos(a)*r})
const sweepPhase=(p:number)=>ease(.05,.94,p)
const origin = {x:0,y:0}

// 抛球按绳长和摆角运动，角度从铅垂线开始计算。收球和再次出球有独立的卷绳区间。
export function trajectory(shape:Shape,time:number,second=false):Point {
  const p=clamp(time,0,1)
  const swing=Math.sin(Math.PI*p)
  const sweep=sweepPhase(p)
  const direction=second ? -1 : 1
  switch(shape) {
    case 'recover': {
      const unwind=1-ease(.02,.33,p)+ease(.47,.87,p)
      return polar(origin,9+144*unwind,.16+.50*swing+.24*Math.sin(tau*p)*swing)
    }
    case 'sleeper': return polar(origin,151-54*swing**4,.37*Math.sin(tau*p)*swing)
    case 'throw': return polar(origin,149-36*swing,.98*Math.sin(tau*(p-.24))*swing+.46*swing)
    case 'loop': {
      const cycle=sweep*2+Number(second)*.5
      const reach=36+99*(.5-.5*Math.cos(tau*cycle))
      return polar(origin,reach,Math.PI*.5+.88*Math.sin(tau*cycle))
    }
    case 'duet': return polar(origin,87+31*Math.cos(2*tau*sweep),.38+direction*1.05*Math.sin(tau*sweep))
    case 'orbit': return polar(origin,83+37*Math.cos(tau*sweep),tau*sweep)
    case 'triangle': return polar(origin,109+24*Math.cos(3*tau*sweep),.20+.86*Math.sin(2*tau*sweep))
    case 'weave': return {x:94*Math.sin(tau*sweep)*direction,y:34+52*Math.cos(2*tau*sweep)}
    case 'guard': return polar(origin,100+23*swing,.21+.81*swing)
    case 'toss': return {x:95*Math.sin(Math.PI*p),y:100-218*4*p*(1-p)}
    case 'finale': return polar(origin,120+35*Math.sin(Math.PI*sweep),direction*tau*sweep+.54*swing)
  }
}

function freeHang(hand:Point, time:number, second:boolean) {
  const phase=second ? 1.8 : 0
  const angle=.095+.104*Math.sin(time*2.82+phase)+.025*Math.sin(time*1.37+phase)
  return polar(hand,Math.min(154,-hand.y-23),angle)
}
// 侧视投影中，向身体内侧的弧线逐渐转到身体前方。保留横向速度，避免碰到硬边后贴边下落。
function forward(x:number,limit:number) {
  return limit+12*Math.log1p(Math.exp((x-limit)/12))
}
const mounted = (rope:Rope) => ['mount','cross','wrap','dual','orbit'].includes(rope)
function idle(style:Style, rope:Rope, hands:Point[], time:number, second:boolean) {
  const hand=hands[Number(second)]
  if (rope==='rest') return hand.cup??polar(hand,8,.5)
  if (style==='4A') {
    const middle=blend(hands[0],hands[1].hook??hands[1],.56+.16*Math.sin(time*2.2))
    return {x:middle.x+6,y:Math.max(hands[0].y,hands[1].y)+65}
  }
  if (mounted(rope)) {
    const middle=blend(hands[0],hands[1].hook??hands[1],.52+.19*Math.sin(time*2.1))
    return {x:middle.x+(style==='3A' ? second ? 29 : -29 : 0),y:middle.y+68+(second ? 21 : 0)}
  }
  return freeHang(hand,time,second)
}

// 两手、球心、配重共享以脚底为原点的局部坐标。动画首尾使用同一套稳定绳位。
function singleFlight(style:Style,rope:Rope,hands:Point[],time:number,second:boolean,action?:Routine):Flight {
  const hand=hands[Number(second)]
  const helper=hands[Number(!second)]
  const other=helper.hook??helper
  const p=action?.progress ?? 0
  const shape=action?.shape
  const entry=ease(.01,.23,p)
  const exit=ease(.74,1,p)
  const weight=entry*(1-exit)
  const from=action?.from ?? rope
  const to=action?.to ?? rope
  const base=blend(idle(style,from,hands,time,second),idle(style,to,hands,time,second),ease(.32,.78,p))
  let center=base
  let support:number|undefined
  let rounding:number|undefined
  let winding=1
  let lifted=false
  let behindHand=false
  let slackArc=0
  let taut=.96
  const toss=style==='4A'&&(shape==='toss'||shape==='finale')
  const releasePoint={x:112,y:-171},catchPoint={x:142,y:-134}
  if (shape) {
    const relative=trajectory(shape,p,second)
    let move={x:hand.x+relative.x,y:hand.y+relative.y}
    if (shape==='throw' && style==='1A') {
      // 侧抛后食指截绳，剩余绳长形成小圆弧，球绕指上翻后落入两手之间。
      const reach=Math.hypot(hand.x-other.x,hand.y-other.y)
      const radius=clamp(144-reach,32,68)
      // 接触时，指尖必须落在投掷手与球轴的直线上。先从指外掠过，再绕食指翻上来。
      const axis=Math.atan2(other.x-hand.x,other.y-hand.y)
      const first=axis+(p-.49)*8
      const past=ease(.435,.778,p)
      const pass=(past-ease(.435,.778,.49))/(1-ease(.435,.778,.49))
      const loop=polar(other,radius,p<.49?first:mix(axis,tau-.48,pass))
      // 翻入辅助手背面时摆动平面转向纵深。缩短水平投影，避免球轴从腕骨穿过。
      const depth=ease(.57,.657,p)*(1-ease(.687,.778,p))
      loop.x=mix(loop.x,other.x,.53*depth)
      behindHand=p>.58&&p<.794
      const landing=blend(hand,other,.62)
      landing.y+=36+19*Math.sin(Math.PI*ease(.70,.90,p))
      move=blend(blend(move,loop,ease(.32,.49,p)),landing,ease(.665,.85,p))
      taut=1-.30*Math.sin(Math.PI*ease(.62,.9,p))
    }
    if (shape==='recover') {
      winding=1-ease(.01,.32,p)+ease(.46,.86,p)
      if(from==='rest'&&p<.46)winding=0
      move=blend(hand.cup??polar(hand,8,.5),move,winding)
    }
    if(toss){
      // 腾空时只由起落点、初速度和重力决定球心。触绳后沿入射速度继续下沉再回弹。
      const u=clamp((p-.18)/.62,0,1)
      const height=(shape==='finale'?376:351)+(releasePoint.y+catchPoint.y)*.5
      const airborne=blend(releasePoint,catchPoint,u)
      airborne.y-=4*height*u*(1-u)
      const v=clamp((p-.80)/.135,0,1)
      const compress=(catchPoint.y-releasePoint.y+4*height)/.62*.135*v*(1-v)**3
      airborne.y+=compress
      airborne.x+=v*(1-v)*6
      const lead=clamp((.18-p)/.10,0,1)
      airborne.y+=.1*(4*height+releasePoint.y-catchPoint.y)/.62*lead*(1-lead)**3
      move=airborne
      lifted=p>.18 && p<.80
    }
    if(style==='4A'&&shape==='recover'){
      // 离线重抛保持两指间的承托，避免拉成两根完整长度的绳子。
      const low=blend(hand,other,.57)
      low.y=Math.max(hand.y,other.y)+73+9*Math.sin(tau*p)
      move=blend(hand.cup??polar(hand,8,.5),low,winding)
    }
    if(style==='2A'&&shape==='finale'){
      const phase=tau*sweepPhase(p)
      move.x=hand.x+63+85*Math.sin(phase+(second?.76:0))
      move.y=hand.y+(second?95:127)*Math.cos(phase+(second?.76:0))
    }else if(style==='2A'&&shape==='duet'){
      // 同向双摆用腕距分轨，避免对穿时法线翻向。
      const phase=tau*sweepPhase(p)+(second?.22:0)
      move={x:hand.x+60+45*Math.sin(phase),y:hand.y+58+51*Math.cos(phase)}
    }else if (style==='3A'&&['duet','weave','triangle'].includes(shape)){
      // 两个摇篮错开半拍穿梭，前后通道在交叉时保留高差。
      const phase=tau*sweepPhase(p)+(shape==='weave'?1.1:shape==='triangle'?.52:0)
      const mid=blend(hand,other,.5)
      const side=second?1:-1
      move={x:mid.x+side*(31+13*Math.cos(phase))+18*Math.sin(phase),
        y:Math.max(hand.y,other.y)+47+side*(8+17*Math.sin(phase))+6*Math.cos(2*phase)}
    }else if(style==='1A'&&(shape==='triangle'||shape==='weave')){
      const phase=tau*sweepPhase(p)+(shape==='weave'?.63:0)
      const mid=blend(hand,other,.52)
      move={x:mid.x+23*Math.sin(phase),y:Math.max(hand.y,other.y)+53+15*Math.cos(phase*2)}
    }else if(style==='5A'&&shape==='orbit'){
      // 主球走前方的大弧线，给配重从掌下穿过留出空间。
      const phase=tau*sweepPhase(p)
      move={x:hand.x+72+44*Math.sin(phase),y:hand.y+22+86*Math.cos(phase)}
    }else if(shape==='triangle'||shape==='weave'||shape==='duet'){
      move.x+=.46*(other.x-hand.x)
    }
    const influence=toss?ease(.025,.18,p)*(1-ease(.83,1,p)):weight
    center=blend(base,move,influence)
    if (action.miss) {
      center.y+=Math.sin(Math.PI*ease(.49,.95,p))*39
      taut=.41
    }
  }
  // 接近脚面和画面上缘时平滑减速，不在边界上横向平移。
  if(style!=='4A'|| !lifted){
    if(center.y>-48)center.y=-48+29*Math.tanh((center.y+48)/29)
    if(center.y< -344)center.y=-344+40*Math.tanh((center.y+344)/40)
  }
  if(shape==='recover'||shape==='orbit'||shape==='finale'&&style!=='4A'){
    // 大环绕的回程从前臂外侧绕回，抬手时给刘海和后手留出投影空间。
    const raised=ease(-215,-304,center.y)
    const around=shape==='finale'?ease(.14,.35,p)*(1-ease(.68,.86,p)):0
    const arm=1-ease(20,96,Math.abs(center.y-hand.y))
    const limit=96+29*ease(-176,-87,center.y)+raised*28+around*(25+arm*67)
    const free=shape==='recover'?winding:1
    center.x=mix(center.x,forward(center.x,limit),weight*free)
  }
  const path=[hand]
  let counter:Point|undefined
  if (style==='4A') {
    if (lifted) {
      // 双手提前铺开绳面。先离开起抛点，在落球前约四分之一拍完成对位。
      const free=blend(hand,other,.51)
      free.y=Math.max(hand.y,other.y)+46
      const sag=blend(blend(releasePoint,free,ease(.18,.31,p)),catchPoint,ease(.48,.776,p))
      // 交接瞬间绳面保留竖向速度，随腕弹起和下沉，横向落点提前确定。
      const edge=Math.min(p-.18,.80-p)
      sag.y-=edge*920*(1-ease(0,.031,edge))
      if(action?.miss)sag.y+=39*Math.sin(Math.PI*ease(.49,.95,p))*ease(.55,.78,p)
      slackArc=ease(.18,.28,p)*(1-ease(.71,.80,p))
      path.push(sag,other)
      taut=.21+.52*ease(.58,.8,p)
    } else {
      const open=mix(Number(from!=='rest'),Number(to!=='rest'),ease(.28,.68,p))
      path.push(center,open===1?other:blend(center,other,open))
      if(toss)taut=.88-.46*Math.sin(Math.PI*ease(.8,.96,p))
    }
  } else {
    // 辅助手接绳时，转折点从当前绳段滑入指尖，避免一帧内绳形跳变。
    const incoming=mounted(from)?1:0
    const outgoing=mounted(to)?1:0
    const involved=shape==='triangle'||shape==='weave'||shape==='duet'||shape==='finale'
    const release=involved&&!outgoing
    const contact=release ? ease(.01,.18,p)*(1-ease(.58,.91,p)) : shape==='duet' ? ease(.01,.15,p)*(1-exit) : weight
    const touch=shape==='throw' ? mix(incoming,outgoing,Number(p>=.49))
      : mix(mix(incoming,outgoing,ease(.51,.87,p)),involved?1:0,contact)
    if (touch>0 && style!=='2A' && style!=='5A') {
      const hook=blend(blend(hand,center,.42),other,touch)
      // 球越过食指后，原来绷直的手指间绳段被球轴压下，形成承托。
      // 辅助手触绳前保持圆滑，触绳后才由轴槽压出承托折角。
      rounding=1-ease(.6,1,touch)
      support=shape==='throw' ? touch*mix(incoming,1,ease(.656,.763,p))
        : release ? ease(.16,1,touch)*mix(incoming,1,ease(.12,.29,p))
        : style==='3A' ? ease(.24,1,touch)*mix(incoming,1,ease(.08,.32,p))
        : ease(.78,1,touch)
      // 解绳时过渡点沿绳收回，避免手指已经离开，空中仍悬着一个折角。
      if(release && p>.58)Object.assign(hook,blend(blend(hand,center,.63),other,ease(.24,1,touch)))
      const landing=blend(blend(hand,hook,.59),center,support)
      path.push(landing,hook)
      // 线上三角由另一只食指撑出第三边，连携前后逐渐穿入、抽出。
      if(style==='1A'&&(shape==='triangle'||shape==='weave')&&weight>0&&support===1){
        const spread=ease(.025,.27,p)*(1-ease(.73,1,p))
        if(spread>0)path.push(blend(hook,hand.hook??hand,spread))
      }
      path.push(center)
    } else path.push(center)
    if (style==='5A') {
      // 配重在手时收至掌边，松手后在球轴对侧旋出，结束时靠重力下垂。
      const grip=(state:Rope)=>state==='weight'||state==='rest' ? 8 : 25
      const length=mix(grip(from),grip(to),ease(.32,.78,p))
      const hanging=polar(hand,length,-.41+.19*Math.sin(time*3.1))
      const opposite=Math.atan2(hand.x-center.x,hand.y-center.y)
      counter=blend(hanging,polar(hand,74,opposite+.26*Math.sin(tau*p)),weight)
      // 配重收在手中时保持挂点，抛到脸侧时缩短投影半径并向外翻腕。
      counter.x=mix(counter.x,forward(counter.x,92),ease(0,.47,weight)*ease(-214,-276,counter.y))
      if(shape==='orbit'||shape==='triangle'||shape==='weave'){
        const grip=helper.pinch??other
        const handoff=ease(.515,.625,p)*(1-ease(.715,.866,p))
        // 配重沿掌侧摆入，两指夹持一段时间后再抛回。
        const sweep=ease(.09,.49,p)*(1-ease(.51,.69,p))
        counter.x+=sweep*15
        counter.y+=sweep*20
        counter=blend(counter,grip,handoff)
      }
      path.unshift(counter)
    }
  }
  if(action&&to==='rest'&&style!=='4A'&&p>.82){
    const t=ease(.82,1,p)
    Object.assign(center,blend(center,hand.cup??polar(hand,8,.5),t))
  }
  const limit=support!==undefined?(style==='3A'?239:222):undefined
  const tilt=clamp((center.x-hand.x)*.0014,-.19,.19)+.04*Math.sin(time*1.7)
  const stroke={center,path,counter,lifted,taut,tilt,winding,support,rounding,limit,behindHand,slackArc}
  constrain(stroke)
  return stroke
}

// 先估计前膝到鞋尖的轮廓，再转动悬垂段。用摆角修正保留原来的绳长。
export function clearLeg(stroke:Flight,hand:Point,knee:Point,toe:Point){
  const {center}=stroke
  if(stroke.lifted||center.y<=knee.y-46)return
  const r=distance(center,hand)
  const margin=mix(knee.x+36,toe.x+17,ease(knee.y,-12,center.y))
  const weight=ease(knee.y-46,knee.y+9,center.y)*ease(38,85,r)
  if(weight===0)return
  const angle=Math.atan2(center.x-hand.x,center.y-hand.y)
  const target=Math.asin(clamp((forward(center.x,margin)-hand.x)/r,-.85,.85))
  Object.assign(center,polar(hand,r,mix(angle,Math.max(angle,target),weight)))
  if(stroke.support!==undefined){
    const [start,,hook]=stroke.path
    stroke.path[1]=blend(blend(start,hook,.59),center,stroke.support)
  }
}

export function flights(style:Style,rope:Rope,hands:Point[],time:number,action?:Routine,
  swing?:(stroke:Flight,index:number)=>void,collect=0):Flight[] {
  // 失速时继承上一帧的摆动。先放松勾线，再把球轴提到掌边，末帧完全复用收球绳位。
  const settle=(stroke:Flight,index:number)=>{
    swing?.(stroke,index)
    if(collect<=0){constrain(stroke);return}
    const rest=singleFlight(style,'rest',hands,time,!!index)
    const curl=rope==='rest'?0:Math.sin(Math.PI*collect)
    const center=blend(stroke.center,rest.center,collect)
    center.x+=curl*(index?18:12)
    center.y+=curl*6
    Object.assign(stroke.center,center)
    if(style==='4A')stroke.path[2]=blend(stroke.path[2],center,collect)
    if(stroke.counter&&rest.counter) Object.assign(stroke.counter,blend(stroke.counter,rest.counter,collect))
    if(stroke.support!==undefined){
      const [start,,hook]=stroke.path
      if(stroke.path.length===5)stroke.path.splice(3,1)
      stroke.support*=1-collect
      stroke.rounding=collect
      stroke.path[2]=blend(hook,blend(start,center,.42),collect)
      stroke.path[1]=blend(blend(start,stroke.path[2],.59),center,stroke.support)
    }
    stroke.taut=mix(stroke.taut,rest.taut,collect)-.48*curl
    stroke.tilt=mix(stroke.tilt,rest.tilt,collect)
    stroke.winding*=1-collect
    if(collect===1) Object.assign(stroke,rest,{winding:0})
    constrain(stroke)
  }
  const main=singleFlight(style,rope,hands,time,false,action)
  settle(main,0)
  if(style!=='2A'&&style!=='3A')return [main]
  const second=singleFlight(style,rope,hands,time,true,action)
  settle(second,1)
  separatePair(main,second)
  return [main,second]
}

export function flight(style:Style,rope:Rope,hands:Point[],time:number,second:boolean,action?:Routine):Flight {
  return flights(style,rope,hands,time,action)[Number(second)]
}
