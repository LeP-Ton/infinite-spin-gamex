import { drawCel, drawCuff, gesture, handCels } from './hand-art.js'
import type { Gesture } from './hand-art.js'
import type { Style } from '../core/model.js'
import type { Point } from '../yoyo/flight.js'
import type { Weight } from './footwork.js'

type Ctx=CanvasRenderingContext2D
type XY=[number,number]
type Mounts=[near:XY,far:XY]
type Hand={
  id:string; wrist:Point; angle:number; scale:number; rear:boolean
  hold:number; pinch:number; flip:number
} & ({pose:'atlas'; origin:XY; rotation:number; zoom:number} | {pose:Gesture})
export interface HandPoint extends Point { anatomy:Hand; hook:Point; cup:Point; pinch:Point }

// 沿用角色图集的 768 × 512 标尺。每只手只标绳环和引线点，两者随整张原画刚性转动。
const mounts:Record<string,Mounts>={
  lin:[[705,154],[694,319]],
  fang:[[706,134],[705,326]],
  bai:[[694,190],[700,337]],
  ye:[[695,170],[678,309]],
}

export function placeHand(id:string,wrist:Point,angle:number,reach:number,rear:boolean,w:Weight,
  style:Style,origin:XY,axis:XY):HandPoint {
  const hold=rear?w.farHold:w.hold
  const pinch=rear?w.pinch:0
  const pose=gesture(style,rear,w)
  const scale=reach/60
  const flip=rear && style==='2A' ? -1 : 1
  const project=(x:number,y:number,rotation=angle,size=scale)=>{
    const c=Math.cos(rotation)*size,s=Math.sin(rotation)*size
    return {x:wrist.x+x*c-y*s,y:wrist.y+x*s+y*c}
  }
  const cup=project(34,9*flip),grip=project(38,-3)
  const hook=mounts[id]?.[Number(rear)]
  // 绳环固定在掌指交界，避免换姿时双球绕腕的支点突变。
  const loop=project(31,0)
  if(hook && pose!=='receive' && pose!=='carry' && pose!=='pinch'){
    const rotation=-Math.atan2(axis[1]-origin[1],axis[0]-origin[0])
    const dx=hook[0]-origin[0],dy=hook[1]-origin[1]
    const zoom=60/Math.hypot(dx,dy)
    return {...loop,hook:project(dx,dy,angle+rotation,scale*zoom),cup,pinch:grip,
      anatomy:{id,pose:'atlas',origin,rotation,zoom,wrist,angle,scale,rear,hold,pinch,flip}}
  }
  // 迎球、合握和配重交接用整幅手势。球心和夹持点在换图前后共用同一个腕部坐标系。
  const [hx,hy]=handCels[pose].hook
  return {...loop,hook:project(hx,hy*flip),cup,pinch:grip,
    anatomy:{id,pose,wrist,angle,scale,rear,hold,pinch,flip}}
}

export function paintHand(ctx:Ctx,hand:Hand,sheet?:HTMLImageElement){
  ctx.save()
  ctx.translate(hand.wrist.x,hand.wrist.y)
  ctx.rotate(hand.angle)
  if(hand.pose==='atlas'){
    const [x,y]=hand.origin
    // 仅裁圆袖口，掌心至指尖始终一次绘完，翻腕时保留护腕与前臂交叠。
    const r=hand.id==='ye'||hand.id==='bai'?10:16
    const top=hand.rear?256:0
    ctx.save()
    ctx.rotate(hand.rotation)
    ctx.scale(hand.scale*hand.zoom,hand.scale*hand.zoom)
    ctx.beginPath()
    ctx.rect(0,-90,160,180)
    ctx.moveTo(r,0)
    ctx.arc(0,0,r,0,2*Math.PI)
    ctx.clip()
    if(sheet)ctx.drawImage(sheet,(x-r)*2,top*2,(768-x+r)*2,512,-r,top-y,768-x+r,256)
    ctx.restore()
    if(hand.id==='ye'){
      // 叶澄图集的前臂没有护腕，用整手样板的同款腕带盖住肤色接缝。
      ctx.scale(hand.scale,hand.scale)
      drawCuff(ctx,hand.id)
    }
  }else{
    ctx.scale(hand.scale,hand.flip*hand.scale)
    drawCel(ctx,hand.id,hand.pose,hand.rear)
  }
  ctx.restore()
}

// 翻球经过手背时，使用与人物层相同的图集及变换，避免出现第二个轮廓。
export function coverPass(ctx:Ctx,hand:Point,center:Point,sheet:HTMLImageElement) {
  if(!('anatomy' in hand))return
  ctx.save()
  ctx.beginPath()
  ctx.arc(center.x,center.y,21,0,2*Math.PI)
  ctx.clip()
  paintHand(ctx,(hand as HandPoint).anatomy,sheet)
  ctx.restore()
}

export function coverGrip(ctx:Ctx,hand:Point,center:Point,counter?:Point) {
  if(!('anatomy' in hand))return
  const {anatomy,cup,pinch}=hand as HandPoint
  const caught=(anatomy.pose==='carry'||anatomy.pose==='receive') && Math.hypot(center.x-cup.x,center.y-cup.y)<15
  const held=anatomy.pose==='pinch' && counter && Math.hypot(counter.x-pinch.x,counter.y-pinch.y)<9
  if(caught||held)paintHand(ctx,anatomy)
}
