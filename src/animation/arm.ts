import { bases, drawLegs, turn } from './footwork.js'
import type { Weight } from './footwork.js'
import { placeHand, paintHand } from './hand.js'
import type { HandPoint } from './hand.js'
import type { Angles, Stance } from './timeline.js'

type XY = [number,number]
type Arm = [socket:XY, shoulder:XY, elbow:XY, wrist:XY, axis:XY]
interface Skeleton {
  id:string
  waist: XY
  feet: XY
  front: Arm
  rear: Arm
}

// 图集按 768 × 512 标定。每条手臂的第一个点位于身体上，其余四点位于单独的手臂图层。末点确定掌轴，须与手部原画的引绳点一同校准。
export const skeletons:Record<string,Skeleton> = {
  lin:{id:'lin',waist:[176,249],feet:[184,503],
    front:[[146,139],[444,131],[513,152],[614,139],[673,146]],
    rear:[[214,144],[442,325],[507,349],[608,354],[672,346]]},
  su:{id:'su',waist:[185,227],feet:[181,502],
    front:[[163,147],[451,126],[516,150],[625,167],[682,204]],
    rear:[[216,150],[450,334],[513,359],[627,358],[689,362]]},
  fang:{id:'fang',waist:[180,239],feet:[186,503],
    front:[[158,132],[442,124],[508,149],[606,150],[665,147]],
    rear:[[224,136],[441,323],[496,346],[602,345],[679,347]]},
  qi:{id:'qi',waist:[188,233],feet:[179,505],
    front:[[167,158],[443,136],[510,148],[611,158],[670,175]],
    rear:[[227,157],[443,329],[503,346],[609,345],[680,335]]},
  bai:{id:'bai',waist:[182,253],feet:[183,505],
    front:[[148,144],[440,137],[518,155],[617,153],[668,179]],
    rear:[[229,145],[438,326],[508,351],[606,358],[674,357]]},
  ye:{id:'ye',waist:[182,222],feet:[186,503],
    front:[[163,140],[447,131],[526,148],[615,140],[665,167]],
    rear:[[214,142],[444,327],[505,352],[600,345],[657,329]]},
}

// 从腕关节到伸直指尖按各自站姿体量定标，远手做少量透视缩短。护腕沿用前臂尺寸。
const handLength:Record<string,number>={lin:59,su:52,fang:60,qi:53,bai:60,ye:52}
export function armDimensions(rig:Skeleton,rear:boolean) {
  const arm=rear?rig.rear:rig.front
  const [,,elbow,wrist]=arm
  const span=(a:XY,b:XY)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const depth=rear?.94:1
  const reach=handLength[rig.id]*depth
  const forearm=Math.min(85,handLength[rig.id]*1.53)*depth/span(elbow,wrist)
  return {reach,forearm,upper:rear?.91:1.03}
}

function drawArm(ctx:CanvasRenderingContext2D,sheet:HTMLImageElement,rig:Skeleton,angles:Angles,weight:Weight,rear:boolean,style:Stance['style']) {
  const [socket,shoulder,elbow,wrist,axis]=rear?rig.rear:rig.front
  const {upper,forearm,reach}=armDimensions(rig,rear)
  const scales=[upper,forearm]
  const bones=[shoulder,elbow,wrist]
  const top=shoulder[1]<256 ? 0 : 256
  const drive=weight.shoulder*(rear?-.48:1)
  let joint:XY=[socket[0]+drive,socket[1]-drive*.42]
  for (let i=0;i<2;i++) {
    const scale=scales[i]
    const start=bones[i], end=bones[i+1]
    const angle=angles[i]-Math.atan2(end[1]-start[1],end[0]-start[0])
    const radius=31
    const left=i===0 ? 385 : start[0]-radius
    const right=end[0]+(i===0 ? 8 : 2)
    ctx.save()
    ctx.translate(...joint)
    ctx.rotate(angles[i])
    ctx.scale(scale,i===1 ? (rear?.78:.84) : scale)
    if(i===1){
      // 图集中旧护腕的方角会在翻腕时露出，沿腕关节裁成圆头再接整手。
      const length=Math.hypot(end[0]-start[0],end[1]-start[1])
      ctx.beginPath()
      ctx.rect(-50,-100,length+42,200)
      ctx.moveTo(length+2,0)
      ctx.arc(length-8,0,10,0,2*Math.PI)
      ctx.clip()
    }
    ctx.rotate(angle-angles[i])
    ctx.translate(-start[0],-start[1])
    if (i>0) {
      // 肘部与护腕的圆形重叠区覆盖折叠接缝，避免露出另一截袖子。
      ctx.beginPath()
      ctx.rect(start[0],top,right-start[0],256)
      ctx.moveTo(start[0]+radius,start[1])
      ctx.arc(...start,radius,0,2*Math.PI)
      ctx.clip()
    }
    // 苏翎的拇指向腕内弯，分配给手掌层，避免前臂重复采到指尖。
    if(rig.id==='su' && !rear && i===1){
      ctx.beginPath()
      ctx.rect(385,0,256,185)
      ctx.clip()
    }
    const place=(point:XY):XY=>{
      const [x,y]=turn(point,start,angle)
      return [joint[0]+(x-start[0])*scale,joint[1]+(y-start[1])*scale]
    }
    ctx.drawImage(sheet,left*2,top*2,(right-left)*2,512,left,top,right-left,256)
    joint=place(end)
    ctx.restore()
  }
  const hand=placeHand(rig.id,{x:joint[0],y:joint[1]},angles[2],reach,rear,weight,style,wrist,axis)
  paintHand(ctx,hand.anatomy,sheet)
  return hand
}

// 以图集中的眼角和发圈为局部支点，保持眉毛、眼镜、衣领在原图层。
const eyes:Record<string,XY>={lin:[235,73],su:[237,88],fang:[252,69],qi:[245,101],bai:[239,71],ye:[233,71]}
function eyelid(ctx:CanvasRenderingContext2D,id:string,blink:number) {
  if(blink<.04)return
  ctx.save()
  ctx.translate(...eyes[id])
  ctx.rotate(.29)
  ctx.globalAlpha*=blink
  ctx.beginPath()
  ctx.ellipse(0,0,6.6,id==='fang'?3.6:5,0,0,Math.PI*2)
  ctx.fillStyle=id==='su'||id==='ye'?'#ffdeca':'#ffcca5'
  ctx.fill()
  ctx.strokeStyle='#461f25'
  ctx.lineWidth=1.6
  ctx.beginPath()
  ctx.moveTo(-6,0)
  ctx.quadraticCurveTo(-1,3,5,0)
  ctx.stroke()
  ctx.restore()
}
function tailMask(ctx:CanvasRenderingContext2D,red:boolean){
  ctx.moveTo(55,0)
  ctx.lineTo(228,0)
  ctx.lineTo(221,red?44:32)
  ctx.lineTo(red?196:187,red?59:46)
  ctx.lineTo(red?184:174,87)
  ctx.lineTo(142,117)
  ctx.lineTo(138,178)
  ctx.lineTo(55,178)
  ctx.closePath()
}
export function drawAthlete(ctx:CanvasRenderingContext2D,sheet:HTMLImageElement,rig:Skeleton,pose:Stance):HandPoint[] {
  const [rootX,rootY]=rig.feet
  const [waistX,waistY]=rig.waist
  const unit=.728
  ctx.save()
  ctx.scale(unit,unit)
  ctx.translate(-rootX,-rootY)
  const base=bases[rig.id], weight=pose.weight
  drawLegs(ctx,sheet,base,waistY,weight)
  ctx.translate(waistX+weight.x,waistY+weight.y)
  ctx.rotate(pose.lean)
  ctx.translate(-waistX,-waistY)
  const rear=drawArm(ctx,sheet,rig,pose.rear,weight,true,pose.style)
  const [nx,ny]=base.neck
  // 颈部沿衣领分层，后发与头部同步转动。
  const collar=ny+2
  ctx.save()
  ctx.translate(nx,ny)
  ctx.rotate(weight.gaze-pose.lean*.43)
  ctx.translate(-nx,-ny)
  if(rig.id==='su'||rig.id==='qi'){
    const red=rig.id==='qi'
    const [x,y]=red?[203,52]:[194,41]
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(.014*weight.fabric+pose.lean*.26-.18*weight.gaze)
    ctx.translate(-x,-y)
    ctx.beginPath()
    tailMask(ctx,red)
    ctx.clip()
    ctx.drawImage(sheet,0,0,512,360,0,0,256,180)
    ctx.restore()
    ctx.beginPath()
    ctx.rect(0,0,384,200)
    tailMask(ctx,red)
    ctx.clip('evenodd')
  }
  ctx.beginPath()
  ctx.rect(0,0,384,collar+5)
  ctx.rect(0,collar,134,65)
  ctx.clip()
  ctx.drawImage(sheet,0,0,768,400,0,0,384,200)
  eyelid(ctx,rig.id,weight.blink)
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.rect(133,collar-6,251,waistY+14-collar)
  ctx.rect(0,collar+62,134,waistY-collar-54)
  ctx.clip()
  // 下摆随躯干延迟摆动，沿胸线剪切，肩部和衣领仍与手臂接缝对齐。
  const seam=waistY-55
  ctx.drawImage(sheet,0,0,768,(seam+1)*2,0,0,384,seam+1)
  ctx.translate(0,seam)
  ctx.transform(1,0,-weight.fabric/110,1,0,0)
  ctx.drawImage(sheet,0,seam*2,768,126,0,0,384,63)
  ctx.restore()
  const front=drawArm(ctx,sheet,rig,pose.front,weight,false,pose.style)
  ctx.restore()
  const world=(pt:{x:number;y:number})=>{
    const [x,y]=turn([pt.x,pt.y],rig.waist,pose.lean)
    return {x:(x+weight.x-rootX)*unit,y:(y+weight.y-rootY)*unit}
  }
  return [front,rear].map(hand=>{
    const h=hand.anatomy
    return {...world(hand),hook:world(hand.hook),cup:world(hand.cup),pinch:world(hand.pinch),
      anatomy:{...h,wrist:world(h.wrist),angle:h.angle+pose.lean,scale:h.scale*unit}}
  })
}
