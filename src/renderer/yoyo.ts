import type { Flight, Point } from '../yoyo/flight.js'
import { ease, mix, tau } from '../yoyo/flight.js'
import type { Pendulum } from '../yoyo/dynamics.js'
export { swing } from '../yoyo/dynamics.js'
import type { Yoyo } from '../core/model.js'
import { clamp } from '../core/model.js'

interface Sample extends Point {time:number}
export interface Rotation {
  pendulum?:Pendulum
  angle:number
  history:Sample[]
  time:number
}

export function rotateBall(state:Rotation,center:Point,time:number,spin:number,direction:number) {
  const dt=time-state.time
  if (dt <= 0) return
  // 积分角速度。转速变化不会让轴心纹路突然倒转，采样间隔过长时清空历史。
  if (dt>.18) state.history=[]
  // 先压缩帧间跨度，再乘转速。高倍速下保留不同转速的差异，同时避免采样倒转。
  const step=direction*2.56*Math.tanh(78*dt/2.56)*spin**.68
  state.angle=(state.angle+step)%tau
  state.time=time
  state.history.push({...center,time})
  while (state.history.length>1 && state.history[0].time<time-.108) state.history.shift()
}
function trail(ctx:CanvasRenderingContext2D,state:Rotation,color:string) {
  const opacity=ctx.globalAlpha
  const history=state.history
  if (history.length<2) return
  ctx.save()
  ctx.lineCap='round'
  ctx.globalCompositeOperation='screen'
  for (let i=1;i<history.length;i++) {
    const a=history[i-1],b=history[i]
    const speed=Math.hypot(a.x-b.x,a.y-b.y)/Math.max(.001,b.time-a.time)
    const strength=clamp((speed-75)/440,0,1)
    if (!strength) continue
    const f=(i/history.length)**1.5
    ctx.beginPath()
    ctx.moveTo(a.x,a.y)
    ctx.lineTo(b.x,b.y)
    ctx.strokeStyle=color
    ctx.lineWidth=1+12*f
    ctx.globalAlpha=opacity*.5*f*strength
    ctx.stroke()
    ctx.strokeStyle='#fffce0'
    ctx.lineWidth=1+3*f
    ctx.globalAlpha=opacity*.82*f*strength
    ctx.stroke()
  }
  ctx.restore()
}

function string(ctx:CanvasRenderingContext2D,flight:Flight,second:boolean) {
  const {path,taut}=flight
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(path[0].x,path[0].y)
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    if(flight.slackArc && i===1){
      // 球离绳后，最低点两侧相切。起落时逐渐收紧到球轴的承托折角。
      const end=path[2]
      const span=(end.x-a.x)*.21*flight.slackArc
      ctx.quadraticCurveTo(b.x-span,b.y,b.x,b.y)
      ctx.quadraticCurveTo(b.x+span,b.y,end.x,end.y)
      break
    }
    if(flight.rounding && i===1){
      const radius=flight.rounding*.49
      const c=path[2],d=path[3]
      ctx.lineTo(mix(b.x,a.x,radius),mix(b.y,a.y,radius))
      ctx.quadraticCurveTo(b.x,b.y,mix(b.x,c.x,radius),mix(b.y,c.y,radius))
      ctx.lineTo(mix(c.x,b.x,radius),mix(c.y,b.y,radius))
      ctx.quadraticCurveTo(c.x,c.y,mix(c.x,d.x,radius),mix(c.y,d.y,radius))
      ctx.lineTo(d.x,d.y)
      break
    }
    const dx=b.x-a.x,dy=b.y-a.y
    const slack=(1-taut)*Math.hypot(dx,dy)*.25
    const drag=(flight.sway??0)*(.05+.11*(1-taut))
    ctx.quadraticCurveTo((a.x+b.x)*.5+dy*drag,(a.y+b.y)*.5+slack-dx*drag,b.x,b.y)
  }
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.lineWidth=3.3
  ctx.strokeStyle='#0a142c8c'
  ctx.stroke()
  ctx.strokeStyle=second ? '#93f4ff' : '#fff3b2'
  ctx.lineWidth=1.65
  ctx.stroke()
  ctx.restore()
}

// 将前盖、后轮、绳槽和环境高光分开，只有球面纹理按轴角旋转。
export function drawBall(ctx:CanvasRenderingContext2D,flight:Flight,state:Rotation,gear:Yoyo,
  sheet:HTMLImageElement,spin:number,second:boolean,active:boolean) {
  const {center,tilt,counter}=flight
  if (center.y>-148) {
    ctx.save()
    ctx.globalAlpha*=.44*ease(-148,-12,center.y)
    ctx.translate(center.x,0)
    ctx.scale(1,.24)
    const shade=ctx.createRadialGradient(0,0,0,0,0,26)
    shade.addColorStop(0,'#020710')
    shade.addColorStop(1,'rgba(2,7,16,0)')
    ctx.fillStyle=shade
    ctx.fillRect(-26,-26,52,52)
    ctx.restore()
  }
  if (active) trail(ctx,state,gear.color)
  string(ctx,flight,second)
  if (counter) {
    ctx.save()
    ctx.translate(counter.x,counter.y)
    ctx.rotate(state.angle*.12)
    const facet=ctx.createLinearGradient(-7,-7,7,7)
    facet.addColorStop(0,'#edfff9')
    facet.addColorStop(.4,gear.color)
    facet.addColorStop(1,'#103545')
    ctx.fillStyle=facet
    ctx.beginPath()
    ctx.roundRect(-6,-6,12,12,3)
    ctx.fill()
    ctx.fillStyle='#162f32'
    ctx.fillRect(-2,-2,4,4)
    ctx.restore()
  }
  const radius=gear.style==='4A'?12.5:10.5
  const spread=radius*.41+Math.abs(tilt)*5
  const x=192*(gear.index%4)+96
  const y=192*Math.floor(gear.index/4)+96
  ctx.save()
  ctx.translate(center.x,center.y)
  ctx.rotate(tilt)
  const rim=ctx.createLinearGradient(0,-radius,0,radius)
  rim.addColorStop(0,'#f3fbff')
  rim.addColorStop(.21,gear.color)
  rim.addColorStop(.59,'#10203a')
  rim.addColorStop(.8,gear.color)
  rim.addColorStop(1,'#091423')
  ctx.fillStyle='#0a1220'
  ctx.fillRect(-spread,-6,spread*2,12)
  ctx.strokeStyle='#09162b'
  ctx.lineWidth=1.5
  for (const side of [1,-1]) {
    ctx.fillStyle=rim
    ctx.beginPath()
    ctx.ellipse(side*spread,0,radius*.78,radius,0,0,tau)
    ctx.stroke()
    ctx.fill()
    ctx.lineWidth=1.1
    ctx.strokeStyle='#e7f5ffc4'
    ctx.beginPath()
    ctx.ellipse(side*spread,0,radius*.75,radius-.9,0,-2.9,-.35)
    ctx.stroke()
    ctx.strokeStyle='#0a1636'
  }
  ctx.translate(-spread,0)
  ctx.scale(.75-Math.abs(tilt)*.28,1)
  ctx.beginPath()
  ctx.arc(0,0,radius-.9,0,tau)
  ctx.clip()
  if (sheet.naturalWidth && gear.index<12) {
    // 连续角度曝光降低高速旋转时的频闪，同时保留球面标识。
    const samples=spin>.75 ? 6 : spin>.42 ? 4 : 1
    for(let i=0;i<samples;i++) {
      ctx.save()
      ctx.rotate(state.angle-(second ? -1 : 1)*i*spin*.27)
      ctx.globalAlpha*=1/(i+1)
      ctx.drawImage(sheet,x-87,y-87,174,174,-radius,-radius,2*radius,2*radius)
      ctx.restore()
    }
  }
  ctx.strokeStyle='rgba(248,253,255,.88)'
  ctx.lineWidth=1.65
  ctx.beginPath()
  ctx.arc(0,0,radius-2,-2.7,-1.1)
  ctx.stroke()
  ctx.restore()
}
