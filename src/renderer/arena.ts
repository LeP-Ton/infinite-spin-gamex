import { coverGrip, coverPass } from '../animation/hand.js'
import { drawAthlete, skeletons } from '../animation/arm.js'
import { drawQiFrame, qiFrame, qiSheets, usesQiClips } from '../animation/qi-clips.js'
import { stance } from '../animation/timeline.js'
import { bases, solveLeg } from '../animation/footwork.js'
import type { Weight } from '../animation/footwork.js'
import type { Timeline } from '../animation/timeline.js'
import type { Battle, Fighter } from '../battle/engine.js'
import { activeFighters, fighterById } from '../battle/engine.js'
import { equipment, roster } from '../content/catalog.js'
import { techniques } from '../content/techniques.js'
import { clamp } from '../core/model.js'
import { flights, ease, mix, clearLeg } from '../yoyo/flight.js'
import { drawBall, rotateBall, swing } from './yoyo.js'
import type { Rotation } from './yoyo.js'
import type { Point, Routine } from '../yoyo/flight.js'

const W = 1320, H = 570
const spriteWidth = 384, spriteHeight = 416
const art = new Map<string,HTMLImageElement>()
const stalled = new Set<string>()
type Rig = Record<string,Point[][]>
let joints: Rig = (window as Window & {spinAnchors?:Rig}).spinAnchors ?? {}
let anchors: Promise<void> | undefined

function asset(path:string) {
  const known = art.get(path)
  if (known) return known
  const img = new Image()
  img.decoding = 'async'
  img.src = 'art/' + path + (stalled.delete(path) ? '?retry='+Date.now() : '')
  art.set(path,img)
  return img
}
const loaded = (img:HTMLImageElement) => img.complete && img.naturalWidth > 0
function cover(ctx:CanvasRenderingContext2D,img:HTMLImageElement,x:number,y:number,w:number,h:number,offset=0) {
  if (!loaded(img)) return
  const scale = Math.max(w/img.width,h/img.height)
  const iw = img.width * scale
  const ih = img.height * scale
  ctx.drawImage(img,x+(w-iw)/2+offset,y+(h-ih)*.49,iw,ih)
}
export async function preload(battle:Battle, progress:(done:number,total:number)=>void) {
  const paths = new Set([battle.config.arena + '.jpg','rims.jpg'])
  for (const fighter of battle.fighters) {
    const id = fighter.build.athlete
    if (usesQiClips(fighter)) qiSheets.forEach(path=>paths.add(path))
    if (skeletons[id]) paths.add(id+'-rig.png')
    else for (const frame of [0,3,5]) paths.add(id + '-' + frame + '.png')
    paths.add(id+'-portrait.png')
    paths.add('fx-' + id + '.jpg')
  }
  if (!Object.keys(joints).length) {
    anchors ??= fetch('art/anchors.json').then(result => result.json()).then(value => { joints = value as Rig })
      .catch(error => { anchors = undefined; throw error })
  }
  // 首次联网加载可能比几轮动作还长，等本场素材解码后再推进时间轴。
  let done = 0
  progress(done,paths.size)
  // 慢速网络可能需要数分钟，只有进度停滞才提示重试。
  let timer = 0
  let refreshTimeout = () => {}
  const pending = new Map<string,HTMLImageElement>()
  const timeout = new Promise<never>((_,reject)=>{
    refreshTimeout = ()=>{
      clearTimeout(timer)
      timer = window.setTimeout(()=>{
        // 避免浏览器把重试合并到已经停滞的请求上。保留已就绪的图片。
        for (const [path,image] of pending) {
          if (art.get(path) !== image) continue
          art.delete(path)
          stalled.add(path)
          image.removeAttribute('src')
        }
        reject(new Error('赛场加载超时'))
      },90000)
    }
    refreshTimeout()
  })
  const images = [...paths].map(async path=>{
    const image = asset(path)
    pending.set(path,image)
    try {
      await image.decode()
      pending.delete(path)
      refreshTimeout()
      progress(++done,paths.size)
    } catch (error) {
      if (art.get(path) === image) art.delete(path)
      throw error
    }
  })
  try {
    await Promise.race([Promise.all([...images,anchors]),timeout])
  } finally {
    refreshTimeout = () => {}
    clearTimeout(timer)
  }
}

interface Spot extends Point { scale:number }
function place(fighter:Fighter, battle:Battle):Spot {
  const face = fighter.side === 0 ? 1 : -1
  if (battle.config.mode !== 'team') return {x:W/2 - face*350,y:479,scale:.98}
  const positions = [{x:204,y:465,scale:.64},{x:368,y:393,scale:.59},{x:504,y:511,scale:.69}]
  const selected = positions[fighter.slot]
  return {x:fighter.side === 0 ? selected.x : W-selected.x,y:selected.y,scale:selected.scale}
}
function drawShadow(ctx:CanvasRenderingContext2D,spot:Spot,color:string,selected:boolean,w:Weight|undefined,face:number) {
  ctx.save()
  ctx.translate(spot.x,spot.y-1)
  ctx.scale(1,.25)
  const shade = ctx.createRadialGradient(0,0,0,0,0,104*spot.scale)
  shade.addColorStop(0,'rgba(1,5,12,.75)')
  shade.addColorStop(1,'rgba(1,5,12,0)')
  ctx.fillStyle = shade
  ctx.fillRect(-105*spot.scale,-105*spot.scale,210*spot.scale,210*spot.scale)
  ctx.scale(spot.scale,spot.scale)
  const feet=w ? [[face*(-72+w.backX*.728),w.backY],[face*(77+w.leadX*.728),w.leadY]] : []
  for (const [x,lift] of feet) {
    ctx.save()
    ctx.globalAlpha*=clamp(1+lift*.05,.2,1)
    const foot=ctx.createRadialGradient(x,0,0,x,0,57)
    foot.addColorStop(0,'rgba(1,7,19,.82)')
    foot.addColorStop(.54,'rgba(1,6,17,.47)')
    foot.addColorStop(1,'rgba(2,8,16,0)')
    ctx.fillStyle=foot
    ctx.fillRect(x-58,-58,116,116)
    ctx.restore()
  }
  if (selected) {
    ctx.beginPath()
    ctx.strokeStyle = color
    ctx.shadowColor = color
    ctx.shadowBlur = 14
    ctx.globalAlpha *= .7
    ctx.lineWidth = 2.1
    ctx.ellipse(0,0,119,71,0,0,Math.PI*2)
    ctx.stroke()
  }
  ctx.restore()
}

export class Arena {
  private readonly ctx:CanvasRenderingContext2D
  private width = 0
  private height = 0
  private dx = 0
  private scale = 1
  private observer: ResizeObserver
  private rotations = new Map<string,Rotation>()
  private releasePoint?:Point
  private arrival = new Map<string,number>()
  private endedAt?:number
  private fadeLayer?:CanvasRenderingContext2D

  constructor(private canvas:HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d',{alpha:false})!
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
  }
  dispose() { this.observer.disconnect() }
  private resize() {
    const ratio = Math.min(2,window.devicePixelRatio || 1)
    const width = Math.max(1,Math.round(this.canvas.clientWidth * ratio))
    const height = Math.max(1,Math.round(this.canvas.clientHeight * ratio))
    if (width === this.width && height === this.height) return
    this.width = this.canvas.width = width
    this.height = this.canvas.height = height
    this.scale = height / H
    this.dx = (width - W * this.scale) / 2
    // 小尺寸浏览器窗口仍需保留两侧出战球手。
    const widthScale = width / W
    if (widthScale < this.scale * .79) {
      this.scale = widthScale / .79
      this.dx = (width-W*this.scale)/2
    }
  }
  private get sceneY() { return (this.height - H * this.scale) / 2 }
  targetAt(event:PointerEvent,battle:Battle) {
    const rect = this.canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) * this.width / rect.width - this.dx) / this.scale
    const y = ((event.clientY - rect.top) * this.height / rect.height - this.sceneY) / this.scale
    const targets = activeFighters(battle).filter(fighter => {
      const spot = place(fighter,battle)
      return Math.abs(spot.x-x) <= 95*spot.scale && y >= spot.y - 360*spot.scale && y <= spot.y + 20
    })
    return targets.sort((a,b) => place(b,battle).y-place(a,battle).y)[0]?.id
  }
  render(battle:Battle, sequence:Timeline | null, time:number, target:string | undefined, motion:boolean, after?:Battle, finishClock?:number) {
    if (this.width <= 1) return
    const ctx = this.ctx
    if (!sequence) this.releasePoint = undefined
    const event = sequence?.event
    const progress = sequence ? clamp(sequence.at / sequence.length,0,1) : 0
    const impact = sequence?.impact ?? .54
    const pulse = progress >= impact ? Math.max(0,1-(progress-impact)*3.5) : 0
    const finale = sequence?.shape === 'finale'
    const actor = event ? fighterById(battle,event.actor) : undefined
    const camera = motion && event ? (finale ? .073 : .021) * Math.sin(Math.PI*progress) : 0
    const bump = motion ? Math.sin(progress*90)*pulse*(finale ? 6 : 2.7) : 0
    ctx.setTransform(1,0,0,1,0,0)
    ctx.fillStyle = '#071224'
    ctx.fillRect(0,0,this.width,this.height)
    ctx.setTransform(this.scale,0,0,this.scale,this.dx,this.sceneY)
    const left = -this.dx/this.scale
    const top = -this.sceneY/this.scale
    const fullWidth = this.width/this.scale
    const fullHeight = this.height/this.scale
    // 地面和脚底使用同一相机，推进时不产生滑步。
    ctx.save()
    const focusX = actor ? place(actor,battle).x : W/2
    ctx.translate(W/2+(W/2-focusX)*camera*.56+bump,H*.51)
    ctx.scale(1+camera,1+camera)
    ctx.translate(-W/2,-H*.51)
    const backdrop = asset(battle.config.arena + '.jpg')
    cover(ctx,backdrop,left-8,top-12,fullWidth+16,fullHeight+25)
    const light = ctx.createLinearGradient(0,0,0,H)
    light.addColorStop(0,'rgba(4,10,23,.81)')
    light.addColorStop(.32,'rgba(5,11,22,.10)')
    light.addColorStop(.66,'rgba(4,9,18,.04)')
    light.addColorStop(1,'rgba(4,11,23,.85)')
    ctx.fillStyle = light
    ctx.fillRect(left-4,top-4,fullWidth+8,fullHeight+8)
    if (motion) this.glints(ctx,time,battle.config.arena === 'campus')
    if (finale && progress > .17 && progress < .82) {
      ctx.fillStyle = 'rgba(4,8,26,' + (.57*Math.sin(Math.PI * progress)) + ')'
      ctx.fillRect(left,top,fullWidth,fullHeight)
    }
    // 兽灵、冲击线与闪光放在球手背后。
    if (event && (pulse > 0 || finale)) this.burst(ctx,battle,sequence!,progress,pulse,motion)
    if(battle.winner===null)this.endedAt=undefined
    else this.endedAt??=time
    const finish=this.endedAt===undefined?0:motion?(finishClock??time-this.endedAt):1.2
    const ending=after ? after.winner!==null : !!event?.exits.some(id=>{
      const side=fighterById(battle,id).side
      return !battle.fighters.some(f=>f.side===side&&f.spirit>0&&!event.exits.includes(f.id))
    })
    const lastExits = battle.winner === null ? [] : battle.actions.at(-1)?.exits ?? []
    const onCourt = battle.fighters.filter(fighter => battle.active.includes(fighter.id) || lastExits.includes(fighter.id))
    const order = [...onCourt].sort((a,b) => {
      if (a.id === event?.actor) return 1
      if (b.id === event?.actor) return -1
      return place(a,battle).y - place(b,battle).y
    })
    for (const fighter of order) {
      const spot = place(fighter,battle)
      const joined=battle.actions.at(-1)?.joined.includes(fighter.id)
      if(joined&&!this.arrival.has(fighter.id))this.arrival.set(fighter.id,time)
      const entrance=motion?ease(0,.37,time-(this.arrival.get(fighter.id)??-1)):1
      this.paint(ctx,battle,fighter,spot,sequence,time,progress,target === fighter.id,motion,ending,finish,entrance)
    }
    ctx.restore()
    if (motion && finale && progress < .54 && actor) this.cutin(ctx,actor,progress)
  }
  private glints(ctx:CanvasRenderingContext2D,time:number,campus:boolean) {
    for (let i=0;i<26;i++) {
      const x = (i*97+73)%W
      const y = 93+(i*35)%167
      const alpha = Math.max(0,Math.sin(time*(.57+i%6*.13)+i*4.72))*.51
      ctx.globalAlpha = alpha
      ctx.fillStyle = campus ? '#ffcf9c' : i % 4 ? '#aadeff' : '#ffbd82'
      ctx.fillRect(x,y,i%5 === 0 ? 3 : 1.5,i%5 === 0 ? 3 : 1.5)
    }
    ctx.globalAlpha = 1
  }
  private paint(ctx:CanvasRenderingContext2D,battle:Battle,fighter:Fighter,spot:Spot,sequence:Timeline | null,time:number,p:number,selected:boolean,motion:boolean,ending:boolean,finish:number,entrance:number) {
    const who = roster[fighter.build.athlete]
    const event = sequence?.event
    const acting = event?.actor === fighter.id
    const hit = sequence && event?.changes.some(change => change.id === fighter.id && change.spirit < 0)
      ? Math.sin(Math.PI*ease(sequence.impact,.96,p)) : 0
    const face = fighter.side === 0 ? 1 : -1
    const delta=event?.changes.find(value=>value.id===fighter.id)
    const impact=sequence?.impact??.54
    const retreat=!ending&&event?.exits.includes(fighter.id)?ease(impact+.09,1,p):0
    const result=battle.winner===null?undefined:battle.winner==='draw'?'draw':battle.winner===fighter.side?'win':'lose'
    const stopped=!acting&&fighter.spin>0&&fighter.spin+(delta?.spin??0)<=0
    const collect=Math.max(stopped?ease(impact,.99,p):0,result?ease(0,.38,finish):0,
      retreat?ease(impact,impact+(1-impact)*.74,p):0)
    const gear = equipment[fighter.build.yoyo]
    const rig = skeletons[who.id]
    const artSheet = rig && asset(who.id+'-rig.png')
    const dim=ease(0,.6,entrance)*(1-ease(.39,1,retreat))*(result==='lose'?1-.12*ease(.36,1,finish):1)
    const action:Routine|undefined = acting && sequence ? {
      shape:sequence.shape,progress:p,from:event.beforeRope,to:event.afterRope,miss:event.grade==='失误',
      endSpin:event.rotation / fighter.maxSpin,
      endGuard:!!techniques[event.move].effect.guard && event.grade!=='失误',
    } : undefined
    const beat = motion ? time + fighter.slot*1.26 + fighter.side*2.14 : 0
    const blocked=!acting && fighter.guard>0 && event && event.targets.includes(fighter.id)
      && techniques[event.move].effect.power && event.grade!=='失误'
    const guardRelease=blocked ? ease(sequence!.impact,.95,p) : 0
    const cel=usesQiClips(fighter) ? qiFrame(acting ? event.move : undefined,motion?p:0,motion?hit:0,
      fighter.guard>0,fighter.rope==='rest'||collect>.7,event?.grade==='失误',result) : undefined
    const image=cel && asset(cel.sheet)
    const sprite=cel && image && loaded(image) ? {cel,image} : undefined
    const body = sprite ? undefined : stance({style:gear.style,rope:fighter.rope,time:beat,hit,guarded:fighter.guard>0,guardRelease,action,
      athlete:who.id,collect,entrance,retreat,result,finish})
    ctx.save()
    ctx.globalAlpha = dim
    drawShadow(ctx,spot,selected ? '#ffcf9e' : who.color,selected || fighter.id === battle.current,body?.weight,face)
    ctx.translate(spot.x,spot.y)
    ctx.scale(face*spot.scale,spot.scale)
    // 先把所有肢体、手指和球合成一个不透明的角色，再整体淡入淡出，防止重叠的肘膝透出底图。
    const stage=ctx
    if(dim<1){
      if(!this.fadeLayer){
        const layer=document.createElement('canvas')
        layer.width=1240
        layer.height=960
        this.fadeLayer=layer.getContext('2d')!
      }
      ctx=this.fadeLayer
      ctx.save()
      ctx.clearRect(0,0,1240,960)
      ctx.setTransform(2,0,0,2,450,890)
    }
    let hands:Point[] = []
    if (sprite) {
      drawQiFrame(ctx,sprite.image,sprite.cel)
    } else if (body && artSheet && loaded(artSheet)) {
      hands=drawAthlete(ctx,artSheet,rig,body)
    } else {
      const frame=result==='win' ? 5 : result==='lose' ? 3 : 0
      const image=asset(who.id+'-'+frame+'.png')
      if (loaded(image)) ctx.drawImage(image,-spriteWidth/2,-403,spriteWidth,spriteHeight)
      hands=(joints[who.id]?.[frame] ?? []).map(pt=>({x:pt.x-192,y:pt.y-403}))
    }
    // 逐帧原画已包含手、绳、球，只有骨骼角色需要再绘制球路。
    if (body && hands.length===2) {
      const ball=this.paintYoyo(ctx,fighter,time,hands,action,motion,collect,body.weight)
      if (acting && (p <= sequence!.impact || !this.releasePoint)) {
        this.releasePoint={x:spot.x+face*spot.scale*ball.x,y:spot.y+spot.scale*ball.y}
      }
    }
    const shield=action ? Math.max(fighter.guard>0?1-ease(0,.24,p):0,action.endGuard?ease(.78,1,p):0)
      : fighter.guard>0?1-guardRelease:0
    if (shield>0) {
      ctx.globalAlpha *= .37*shield*(result?1-collect:1)
      ctx.strokeStyle = who.color
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(25,-155,104,128,-.17,-Math.PI*.57,Math.PI*.31)
      ctx.stroke()
    }
    if(ctx!==stage){
      ctx.restore()
      stage.drawImage(ctx.canvas,-225,-445,620,480)
      ctx=stage
    }
    ctx.restore()
    if (delta && p > (sequence?.impact ?? .54) && (delta.spirit || delta.spin > 7)) {
      const alpha = clamp((1-p)*6,0,1)
      const text = delta.spirit < 0 ? '−'+(-delta.spirit) : '+'+delta.spin+' 转速'
      ctx.save()
      ctx.font = '900 italic 45px "Avenir Next Condensed","PingFang SC",sans-serif'
      ctx.lineWidth = 6
      ctx.textAlign = 'center'
      ctx.globalAlpha = alpha
      ctx.strokeStyle = '#121525'
      ctx.fillStyle = delta.spirit < 0 ? '#ffe1b7' : '#82f1fb'
      const y = spot.y - 342*spot.scale - (p-.5)*92
      ctx.strokeText(text,spot.x+face*57,y)
      ctx.fillText(text,spot.x+face*57,y)
      ctx.restore()
    }
  }
  private paintYoyo(ctx:CanvasRenderingContext2D,fighter:Fighter,time:number,hands:Point[],action:Routine|undefined,motion:boolean,collect:number,weight:Weight) {
    const gear=equipment[fighter.build.yoyo]
    const sheet=asset('rims.jpg')
    const states:Rotation[]=[]
    const id=fighter.build.athlete
    const leg=bases[id]&&solveLeg(bases[id].lead,weight,false)
    const footPoint=([x,y]:[number,number])=>({x:(x-skeletons[id].feet[0])*.728,y:(y-skeletons[id].feet[1])*.728})
    const pair=flights(gear.style,fighter.rope,hands,time+fighter.slot*1.3,action,(stroke,index)=>{
      const key=fighter.id+'-'+index
      let state=this.rotations.get(key)
      if(!state){
        state={angle:0,time,history:[]}
        this.rotations.set(key,state)
      }
      states.push(state)
      if(motion)swing(state,stroke,hands[index],time,gear.style,fighter.rope,action)
      if(leg)clearLeg(stroke,hands[index],footPoint(leg.joint),footPoint(leg.toe))
    },collect)
    for(let index=pair.length-1;index>=0;index--){
      const state=states[index],stroke=pair[index]
      const ratio=fighter.spin/fighter.maxSpin
      const end=action ? action.endSpin : ratio
      const spin=mix(ratio,end,ease(.42,.88,action?.progress ?? 0))*stroke.winding
      if (motion) rotateBall(state,stroke.center,time,spin,index ? -1 : 1)
      drawBall(ctx,stroke,state,gear,sheet,spin,!!index,!!action && motion)
      if(stroke.behindHand)coverPass(ctx,hands[1],stroke.center,asset(id+'-rig.png'))
      coverGrip(ctx,hands[index],stroke.center)
      if(stroke.counter)coverGrip(ctx,hands[1],stroke.center,stroke.counter)
    }
    return pair[0].center
  }
  private burst(ctx:CanvasRenderingContext2D,battle:Battle,sequence:Timeline,p:number,pulse:number,motion:boolean) {
    const event = sequence.event
    const fighter = fighterById(battle,event.actor)
    const who = roster[fighter.build.athlete]
    const from = place(fighter,battle)
    const face = fighter.side === 0 ? 1 : -1
    // 冲击先于人物绘制，跨过命中拍时要直接查该拍的原画，不能沿用上一格的球位。
    const key=usesQiClips(fighter) ? qiFrame(event.move,motion?sequence.impact:0,0,fighter.guard>0,event.beforeRope==='rest',false) : undefined
    const release=key && loaded(asset(key.sheet))
      ? {x:from.x+face*key.ball.x*from.scale,y:from.y+key.ball.y*from.scale}
      : this.releasePoint ?? {x:from.x+face*125*from.scale,y:from.y-196*from.scale}
    const move = techniques[event.move]
    if (move.signature && p > .39 && p < .92) {
      const spirit = asset('fx-'+who.id+'.jpg')
      const beat = (p-.39)/.53
      if (loaded(spirit)) {
        ctx.save()
        ctx.globalCompositeOperation = 'screen'
        ctx.globalAlpha = Math.sin(beat*Math.PI)*.76
        const opponent=place(fighterById(battle,event.targets[0]),battle)
        ctx.translate(mix(release.x,opponent.x,beat),mix(release.y,opponent.y-181*opponent.scale,beat)-Math.sin(beat*Math.PI)*48)
        ctx.scale(face,1)
        const width = 330 + 125*beat
        ctx.drawImage(spirit,-width/2,-width/2,width,width)
        ctx.restore()
      }
    }
    const power = move.effect.power ?? 0
    if (pulse <= 0 || !power || event.grade === '失误') return
    for (const target of event.targets) {
      const to = place(fighterById(battle,target),battle)
      const phase = 1-pulse
      const hits = move.effect.hits ?? 1
      const x = to.x - face*55
      const y = to.y - 175*to.scale
      const color = who.color
      ctx.save()
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = pulse
      if (hits > 1) {
        for (let i=1;i<hits;i++) {
          const fraction = phase - i*.65/hits
          if (fraction < 0 || fraction > .55) continue
          ctx.strokeStyle = i%2 ? '#f9f4de' : color
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.ellipse(x-face*17*i,y+(i%2 ? -1 : 1)*12*i,10+fraction*95,8+fraction*40,face*.65,0,Math.PI*2)
          ctx.stroke()
        }
      }
      ctx.strokeStyle = color
      ctx.shadowColor = color
      ctx.shadowBlur = 22
      ctx.lineWidth = 2 + pulse*4
      ctx.beginPath()
      ctx.ellipse(x,y,30+phase*99,13+phase*52,face*-.54,0,Math.PI*2)
      ctx.stroke()
      ctx.globalAlpha = pulse*.78
      ctx.beginPath()
      ctx.moveTo(release.x,release.y)
      ctx.quadraticCurveTo((x+release.x)/2,y-100-phase*80,x,y)
      ctx.stroke()
      if (motion) {
        for (let i=0;i<(move.signature ? 43 : 18);i++) {
          const theta = i*4.699+event.index
          const reach = (19 + phase*(51+(i*13)%77))*(move.signature ? 1.4 : 1)
          const px = x + Math.cos(theta)*reach
          const py = y + Math.sin(theta)*reach*.66 + phase*phase*32
          ctx.beginPath()
          ctx.moveTo(px,py)
          ctx.lineTo(px - Math.cos(theta)*(8+i%7),py - Math.sin(theta)*(8+i%7))
          ctx.lineWidth = i%4 === 0 ? 3 : 1.2
          ctx.strokeStyle = i%5 === 0 ? '#fff1cf' : color
          ctx.stroke()
        }
      }
      ctx.restore()
    }
  }
  private cutin(ctx:CanvasRenderingContext2D,fighter:Fighter,p:number) {
    const who = roster[fighter.build.athlete]
    const splash = asset(who.id+'-portrait.png')
    if (!loaded(splash)) return
    ctx.save()
    ctx.globalAlpha = ease(0,.09,p)*(1-ease(.42,.54,p))
    ctx.translate(W/2-20*(1-ease(0,.17,p)),150)
    const gradient=ctx.createLinearGradient(-183,0,186,0)
    gradient.addColorStop(0,who.color+'24')
    gradient.addColorStop(.23,who.color+'bf')
    gradient.addColorStop(.46,'#091327f7')
    gradient.addColorStop(.86,'#091327dd')
    gradient.addColorStop(1,'#09132700')
    ctx.beginPath()
    ctx.moveTo(-187,40)
    ctx.lineTo(-160,-31)
    ctx.lineTo(190,-39)
    ctx.lineTo(163,31)
    ctx.closePath()
    ctx.clip()
    ctx.fillStyle=gradient
    ctx.fillRect(-190,-40,380,80)
    ctx.drawImage(splash,-273+12*p,-62,265,265)
    ctx.strokeStyle=who.color
    ctx.lineWidth=3
    ctx.stroke()
    ctx.fillStyle='#fff4da'
    ctx.font='900 25px "PingFang SC",sans-serif'
    ctx.fillText(techniques[who.signature].name,-43,17,200)
    ctx.font='700 15px "PingFang SC",sans-serif'
    ctx.fillStyle=who.color
    ctx.fillText(who.name,-42,-12)
    ctx.restore()
  }
}
