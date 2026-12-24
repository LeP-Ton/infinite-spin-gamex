import type { Flight, Point } from './flight.js'

// 约束使用最终投影的折线长度，包含回程和小三角中的额外指环。
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export function pathLength(path:Point[]){
  let length=0
  for(let i=1;i<path.length;i++)length+=distance(path[i-1],path[i])
  return length
}
function move(f:Flight,x:number,y:number){
  f.center.x=x
  f.center.y=Math.min(-19,Math.max(-384,y))
  if(f.support===undefined)return
  const [root,press,hook]=f.path
  const t=1-f.support
  press.x=x+t*(root.x*.41+hook.x*.59-x)
  press.y=f.center.y+t*(root.y*.41+hook.y*.59-f.center.y)
}

// 各段到活动球轴的距离之和为凸函数。从可行的内点向目标二分，指尖不随修正漂移。
export function constrain(f:Flight){
  const limit=f.limit
  if(!limit)return
  const {x,y}=f.center
  move(f,x,y)
  if(pathLength(f.path)<=limit)return
  const [root,,hook,guide]=f.path
  let a=root.x,b=root.y
  if(f.support!==undefined){
    if(f.path.length===5){
      // 三角穿线始终沿同一条指间线搜索，避免两种内点在绳长临界处来回切换。
      const span=distance(root,guide)+2*distance(guide,hook)
      if(span>limit){
        const remain=Math.max(0,limit-distance(root,hook))
        const k=remain/Math.max(.01,span-distance(root,hook))
        guide.x=hook.x+(guide.x-hook.x)*k
        guide.y=hook.y+(guide.y-hook.y)*k
      }
      const t=Math.max(0,Math.min(.46,(limit-span)/Math.max(1,distance(guide,hook))))
      a=guide.x+(hook.x-guide.x)*t
      b=guide.y+(hook.y-guide.y)*t
    }else{
      a=.29*root.x+.71*hook.x
      b=.29*root.y+.71*hook.y
    }
  }
  let lo=0,hi=1
  for(let i=0;i<14;i++){
    const t=(lo+hi)/2
    move(f,a+(x-a)*t,b+(y-b)*t)
    if(pathLength(f.path)>limit)hi=t
    else lo=t
  }
  move(f,a+(x-a)*lo,b+(y-b)*lo)
}

// 只有球盖真正相遇才需要让位。单绳优先绕手腕偏转，双绳同时检查承托与绳长。
export function separatePair(front:Flight,rear:Flight){
  constrain(front);constrain(rear)
  const a=front.center,b=rear.center
  const d=distance(a,b)
  if(d>=34)return
  const initial=[{...a},{...b}]
  const pair=[front,rear]
  const radius=pair.map(f=>distance(f.center,f.path[0]))
  const normal=Math.atan2(b.y-a.y,b.x-a.x)
  const turn=(f:Flight,j:number,angle:number,delta:number)=>{
    const sign=j?1:-1
    const x=initial[j].x+Math.cos(angle)*sign*delta
    const y=initial[j].y+Math.sin(angle)*sign*delta
    const pivot=f.path[0]
    if(f.support===undefined&&radius[j]>26){
      const theta=Math.atan2(y-pivot.y,x-pivot.x)
      move(f,pivot.x+radius[j]*Math.cos(theta),pivot.y+radius[j]*Math.sin(theta))
    }else move(f,x,y)
    constrain(f)
  }
  for(const offset of [0,.65,-.65,1.3,-1.3,2.1,-2.1,Math.PI]){
    let amount=(34-d)*.5
    for(let i=0;i<7;i++){
      turn(front,0,normal+offset,amount)
      turn(rear,1,normal+offset,amount)
      const gap=distance(a,b)
      if(gap>=32.2)return
      amount+=(34-gap)*.64
    }
  }
}
