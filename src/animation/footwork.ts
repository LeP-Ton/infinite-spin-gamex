import { ease, mix, tau } from '../yoyo/flight.js'
import type { PerformancePose } from './timeline.js'

type XY=[number,number]
type Leg=[hip:XY,knee:XY,ankle:XY,toe:XY]
interface Base { split:XY; back:Leg; lead:Leg; neck:XY }
export const bases:Record<string,Base>={
  lin:{split:[178,299],neck:[198,92],back:[[148,273],[137,335],[66,440],[94,500]],lead:[[198,268],[279,327],[280,438],[340,495]]},
  su:{split:[179,304],neck:[204,105],back:[[146,264],[149,342],[83,452],[119,499]],lead:[[200,261],[254,340],[245,455],[301,496]]},
  fang:{split:[180,303],neck:[205,93],back:[[144,272],[120,345],[73,443],[102,500]],lead:[[202,272],[268,338],[261,443],[329,495]]},
  qi:{split:[179,307],neck:[210,115],back:[[145,271],[132,348],[74,450],[92,503]],lead:[[199,271],[268,342],[270,452],[318,498]]},
  bai:{split:[185,312],neck:[204,95],back:[[152,281],[123,355],[80,446],[109,502]],lead:[[209,280],[270,348],[262,447],[321,497]]},
  ye:{split:[183,310],neck:[203,99],back:[[145,259],[156,344],[100,454],[130,501]],lead:[[200,263],[259,341],[242,455],[296,498]]},
}
export interface Weight { x:number; y:number; heel:number; gaze:number; grip:number; hook:number
  hold:number; farHold:number; pinch:number; roll:number
  leadX:number; leadY:number; backX:number; backY:number; shoulder:number; fabric:number; blink:number
}

// 髋部先于肩臂启动。每段依次为后坐蓄力、蹬伸、承重和回稳。
export function footwork({time,style,action,hit,guarded,rope}:PerformancePose):Weight {
  const p=action?.progress??0
  const wave=(a:number,b:number,c:number,d:number)=>ease(a,b,p)*(1-ease(c,d,p))
  const cast=action?.shape
  const high=style==='4A'&&(cast==='toss'||cast==='finale')
  const loop=cast==='loop'||cast==='duet'
  const thread=cast==='triangle'||cast==='weave'
  const strength=cast==='finale'?1.22:loop?.62:thread?.78:cast==='sleeper'?.46:1
  const push=wave(.115,.345,.42,.92)*strength
  const coil=wave(0,.125,.125,.295)*strength
  const brake=wave(.29,.485,.535,.94)*strength
  const rhythm=Math.sin(tau*2*ease(.06,.89,p))
  const settle=wave(.68,.835,.835,1)
  const guard=cast==='guard'?ease(0,.24,p)*(1-.4*ease(.6,1,p)):0
  const recoil=Math.max(hit,guard,guarded?.6*(1-ease(0,.22,p)):0)
  const sway=Math.sin(time*1.81)
  let x=4.8*sway+1.7*Math.sin(time*3.62+.3)
  let y=3.2*Math.sin(time*1.81-.92)+1.3*Math.sin(time*3.62)
  let heel=0, gaze=.018*Math.sin(1.81*time-.7)
  if(high){
    const launch=wave(.08,.245,.30,.64)
    const land=wave(.716,.85,.85,1)
    x+=-12*coil+12*launch+17*land
    y+=19*coil-12*launch+22*land
    heel=.19*launch
    gaze+=-.25*wave(.15,.38,.56,.77)+.085*land
  }else if(cast==='recover'){
    x+=-15*wave(0,.25,.30,.52)+18*wave(.32,.60,.63,.94)
    y+=-6*wave(0,.27,.31,.5)+15*wave(.38,.62,.63,.95)
    heel=.10*wave(.34,.56,.59,.88)
    gaze+=.10*wave(.4,.64,.71,.98)
  }else if(cast!=='guard'){
    x+=-17*coil+22*push+8*brake-4*settle
    y+=19*coil-5*push+18*brake+4*settle
    heel=.29*push
    gaze+=.085*coil-.065*push+.095*settle
    if(loop||thread){ x+=rhythm*7; y+=rhythm*rhythm*6 }
  }
  const closed=(state:string)=>state==='rest'||state==='weight'?1:.23
  const idleGrip=mix(closed(action?.from??rope),closed(action?.to??rope),ease(.58,.96,p))
  const grip=cast==='recover'?mix(idleGrip,1,wave(.18,.315,.45,.58)):mix(idleGrip,.02,wave(.11,.34,.58,.83))+.48*coil
  const hook=cast==='throw'?wave(.24,.46,.71,.91):thread||loop?.5-.5*Math.cos(2*tau*ease(.08,.92,p)):wave(.25,.48,.55,.86)
  const twin=style==='2A'||style==='3A'
  const hold=cast==='recover'?(action?.from==='rest'?1:ease(.22,.33,p))*(1-ease(.46,.60,p)):
    mix(Number((action?.from??rope)==='rest'),Number((action?.to??rope)==='rest'),ease(.81,.99,p))
  const pinch=style==='5A'&&(cast==='orbit'||thread)?wave(.49,.62,.72,.83):0
  const roll=.12*Math.sin(2.7*time)+.82*rhythm*Number(loop||thread)+.57*(push-brake)-.6*hold
  const shoulder=9*push-5*coil-4*recoil+3*rhythm*Number(loop||thread)
  const fabric=2*Math.sin(time*2.4-.7)+7*wave(.21,.39,.46,.7)-5*settle+5*recoil
  return {x:x-21*recoil,y:y+18*recoil,heel,gaze:gaze-.06*recoil,grip,hook,
    hold,farHold:twin?hold:0,pinch,roll,leadX:0,leadY:0,backX:0,backY:0,shoulder,fabric,blink:0}
}

export function turn([x,y]:XY,[cx,cy]:XY,a:number):XY {
  const c=Math.cos(a),s=Math.sin(a)
  return [cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]
}

// 从两段骨长与脚尖约束逆解膝盖。屈膝平面朝镜头外侧，投影保留初始站姿的前后差。
export function solveLeg([hip,knee,ankle,toe]:Leg,weight:Weight,back:boolean) {
  const angle=back?weight.heel:0
  const dxFoot=back?weight.backX:weight.leadX,dyFoot=back?weight.backY:weight.leadY
  const project=(pt:XY):XY=>{
    const [x,y]=turn(pt,toe,angle)
    return [x+dxFoot,y+dyFoot]
  }
  const end=project(ankle)
  const start:XY=[hip[0]+weight.x,hip[1]+weight.y]
  const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1]
  const kx=knee[0]-hip[0],ky=knee[1]-hip[1]
  const depth=back?51:36
  const upper=kx*kx+ky*ky+depth*depth
  const lower=(dx-kx)**2+(dy-ky)**2+depth*depth
  const nx=end[0]-start[0],ny=end[1]-start[1]
  const d=Math.hypot(nx,ny)
  const along=(upper-lower+d*d)/(2*d)
  const initial=(kx*dy-ky*dx)/Math.hypot(dx,dy)
  const bend=Math.sqrt(Math.max(0,upper-along*along))
  const radius=initial+(bend-Math.hypot(initial,depth))*(back?.53:.84)
  const joint:XY=[start[0]+(nx*along+ny*radius)/d,start[1]+(ny*along-nx*radius)/d]
  return {start,joint,end,toe:project(toe),angle,project}
}

type Ctx=CanvasRenderingContext2D
// 在裤腿的髋、膝、踝三个关节之间蒙皮。相邻面共用关节截面，屈膝时保留裤缝连续性。
function panel(ctx:Ctx,img:HTMLImageElement,src:XY[],dst:XY[]){
  const [a,b,c]=src,[u,v,w]=dst
  const dx=b[0]-a[0],dy=c[1]-a[1]
  const xx=(v[0]-u[0])/dx,xy=(v[1]-u[1])/dx
  const yx=(w[0]-u[0])/dy,yy=(w[1]-u[1])/dy
  ctx.save()
  ctx.transform(xx,xy,yx,yy,u[0],u[1])
  const sx=Math.sign(dx)*1.2,sy=Math.sign(dy)*1.2
  ctx.beginPath()
  ctx.moveTo(-sx,-sy)
  ctx.lineTo(dx+2*sx,-sy)
  ctx.lineTo(-sx,dy+2*sy)
  ctx.closePath()
  ctx.clip()
  const left=Math.min(0,dx)-1,top=Math.min(0,dy)-1
  const width=Math.abs(dx)+2,height=Math.abs(dy)+2
  ctx.drawImage(img,(a[0]+left)*2,(a[1]+top)*2,width*2,height*2,left,top,width,height)
  ctx.restore()
}

export function drawLegs(ctx:Ctx,img:HTMLImageElement,base:Base,waist:number,weight:Weight){
  const [divide,fork]=base.split
  const top=waist-9
  for(const back of [false,true]){
    const leg=back?base.back:base.lead
    const [,knee,ankle]=leg
    const {joint,project}=solveLeg(leg,weight,back)
    const left=back?1:divide, right=back?divide:383
    const kneeShift=[joint[0]-knee[0],joint[1]-knee[1]]
    // 分裆以下左右腿独立运动。关节处按骨骼偏移量分配衣料的跟随幅度。
    const rows=[top,fork,knee[1],ankle[1],511]
    function vertex(x:number,i:number):XY {
      const y=rows[i]
      if(i>=3) return project([x,y])
      if(i===2) return [x+kneeShift[0],y+kneeShift[1]]
      const ratio=i===0||x===divide?0:.42
      return [x+mix(weight.x,kneeShift[0],ratio),y+mix(weight.y,kneeShift[1],ratio)]
    }
    for(let i=0;i<rows.length-1;i++){
      const y=rows[i],z=rows[i+1]
      const a=vertex(left,i),b=vertex(right,i),c=vertex(left,i+1),d=vertex(right,i+1)
      panel(ctx,img,[[left,y],[right,y],[left,z]],[a,b,c])
      panel(ctx,img,[[right,z],[left,z],[right,y]],[d,c,b])
    }
  }
}
