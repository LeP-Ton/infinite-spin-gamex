import { clamp } from '../core/model.js'
import type { Rope, Style } from '../core/model.js'
import type { Flight, Point, Routine } from './flight.js'
import { ease, mix, polar } from './flight.js'

export interface Pendulum {
  pivot:Point
  speed:number
  vertical:number
  angle:number
  velocity:number
  radius:number
  direction:number
  tension:number
  sway:number
  at:number
}

interface MotionState { time:number; pendulum?:Pendulum }

// 编排曲线给出放绳长度和目标摆角。积分的状态是相对目标的余摆，换招时仍继承腕速和绳张力。
export function swing(state:MotionState,stroke:Flight,hand:Point,time:number,style:Style,rope:Rope,action?:Routine) {
  const {center}=stroke
  const hinge=stroke.support!==undefined?stroke.path[2]:hand
  const length=Math.max(1,Math.hypot(center.x-hinge.x,center.y-hinge.y))
  const angle=Math.atan2(center.x-hinge.x,center.y-hinge.y)
  const p=action?.progress??0
  const active=ease(0,.14,p)*(1-ease(.81,1,p))
  const initial: Pendulum={pivot:hinge,speed:0,vertical:0,angle:0,velocity:0,radius:length,direction:angle,tension:stroke.taut,sway:0,at:time}
  const previous=state.pendulum
  const dt=time-(previous?.at??state.time)
  const body=state.pendulum=previous&&dt>=0&&dt<=.18?previous:initial
  const fixed=stroke.lifted||rope==='rest'&&!action
  if(dt>0 && body!==initial){
    const vx=(hinge.x-body.pivot.x)/dt,vy=(hinge.y-body.pivot.y)/dt
    const speed=(length-body.radius)/dt
    const arc=Math.atan2(Math.sin(angle-body.direction),Math.cos(angle-body.direction))/dt
    const turn=clamp(arc,-16,16)
    const impulse=(vx-body.speed)*Math.cos(angle)-(vy-body.vertical)*Math.sin(angle)
    const drive=clamp(impulse/Math.max(60,length),-1.8,1.8)
    const pull=clamp(.48+Math.abs(turn)*.041+speed*.00084,0,1)
    const tension=mix(stroke.taut,.21+.78*pull,active*.89)
    body.velocity-=drive*(fixed?0:.78)
    const steps=Math.ceil(dt*160)
    const h=dt/steps
    for(let i=0;i<steps;i++){
      const gravity=-1550/Math.max(50,length)*Math.sin(body.angle+angle)
      const stiffness=mix(16,226,active)
      const damping=mix(4.1,20,active)
      body.velocity+=(gravity-stiffness*body.angle-damping*body.velocity-turn*active*2.4)*h
      body.angle=clamp(body.angle+body.velocity*h,-.44,.44)
      body.tension+=(tension-body.tension)*(1-Math.exp(-21*h))
      body.sway+=(clamp(-turn*.047-body.velocity*.14,-1,1)-body.sway)*(1-Math.exp(-13*h))
    }
    body.speed=vx;body.vertical=vy
    body.direction=angle;body.radius=length
    body.pivot=hinge;body.at=time
  }
  if(fixed){body.angle=0;body.velocity=0}
  // 接触窗口锁定挂点和离线起落点。自由段只转动绳端，避免改变放绳半径。
  const hook=action?.shape==='throw'?ease(0,.115,Math.abs(p-.49)):1
  const contact=style==='4A'?0:stroke.support!==undefined?.44:1
  const energy=ease(13,50,length)*stroke.winding
  const delta=body.angle*contact*hook*energy
  if(length>1&&!fixed&&delta)Object.assign(center,polar(hinge,length,angle+delta))
  stroke.taut=fixed?stroke.taut:clamp(body.tension,.18,1)
  stroke.sway=body.sway*energy
}
