import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bases, solveLeg, turn } from '../dist/js/animation/footwork.js'
import { stance } from '../dist/js/animation/timeline.js'
import { skeletons, drawAthlete, armDimensions } from '../dist/js/animation/arm.js'
import { flight, flights } from '../dist/js/yoyo/flight.js'
import { swing, rotateBall } from '../dist/js/renderer/yoyo.js'
import { equipment, roster } from '../dist/js/content/catalog.js'
import { commons, signatures } from '../dist/js/content/techniques.js'

const hands=[{x:93,y:-199},{x:156,y:-228}]
const routine=(shape,progress,from='free',to='free')=>({shape,progress,from,to,miss:false,endSpin:.7})
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

function draw(rig,time,action){
  const ctx=new Proxy({}, {get:()=>()=>{}})
  const pose=stance({style:'1A',rope:'free',hit:0,guarded:false,time,action})
  const tips=drawAthlete(ctx,null,rig,pose)
  return {weight:pose.weight,tips}
}
test('六人骨骼图集和十二款球面就绪，脚尖支撑且两手独立活动',()=>{
  assert.equal(Object.keys(roster).length,6)
  for(const id of Object.keys(roster)){
    const png=readFileSync('dist/art/'+id+'-rig.png')
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1536,1024])
    const rig=skeletons[id]
    const a=draw(rig,0), b=draw(rig,1), c=draw(rig,2,routine('throw',.5))
    const {back,lead}=bases[id]
    const forward=solveLeg(lead,c.weight,false),rest=solveLeg(lead,a.weight,false)
    assert.deepEqual(forward.end,rest.end)
    assert.ok(Math.abs(forward.joint[0]-rest.joint[0])>4)
    assert.ok(Math.abs(a.weight.x-b.weight.x)>1)
    const step=solveLeg(back,c.weight,true)
    assert.deepEqual(turn(back[3],back[3],step.angle),back[3])
    assert.ok(step.end[1]<back[2][1])
    // 挂点间距随手型缩放，以实际可见手长为基准。
    const {reach}=armDimensions(rig,true)
    assert.ok(dist(c.tips[1],c.tips[1].hook)>reach*.728*.21)
    for(const i of [0,1]) assert.ok(dist(a.tips[i],b.tips[i])>1)
    assert.ok(dist(b.tips[0],c.tips[0])>20)
  }
  assert.equal(readFileSync('dist/art/rims.jpg').readUInt16BE(0),0xffd8)
  assert.deepEqual(Object.values(equipment).map(o=>o.index).sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i))
})

test('全部技巧起止绳位连续，双球分别绑定双手，球心始终在场内',()=>{
  for(const m of [...commons,...signatures]){
    for(const from of m.from) for(const second of ['2A','3A'].includes(m.style)?[false,true]:[false]){
      const to=m.to??from
      for(let i=0;i<=100;i++){
        const f=flight(m.style,from,hands,1,second,routine(m.shape,i/100,from,to))
        assert.ok(f.path.includes(hands[Number(second)]))
        assert.ok(Number.isFinite(f.center.x)&&f.center.y>=-384&&f.center.y<=-19)
        if(i===0||i===100){
          const idle=flight(m.style,i?to:from,hands,1,second)
          assert.ok(dist(idle.center,f.center)<1e-6,m.id)
          assert.equal(idle.path.length,f.path.length)
          idle.path.forEach((v,j)=>assert.ok(dist(v,f.path[j])<1e-6))
        }
      }
    }
  }
})

test('离线球腾空时绳底脱开，起落点落在绳上，配重在握持和抛出时换位',()=>{
  const toss=p=>flight('4A','free',hands,1,false,routine('toss',p,'free','off'))
  for(const p of [.18001,.79999]){
    const f=toss(p)
    assert.ok(f.lifted && dist(f.path[1],f.center)<.01)
  }
  const top=toss(.473)
  assert.equal(top.path.at(-1),hands[1])
  assert.ok(!top.path.includes(top.center) && top.center.y<top.path[1].y-100)
  assert.ok(toss(.453).center.y>top.center.y && toss(.493).center.y>top.center.y)
  const catchFrame=toss(.84)
  assert.ok(!catchFrame.lifted && catchFrame.path.includes(catchFrame.center))
  const weight=p=>flight('5A','free',hands,1,false,routine('orbit',p,'free','weight')).counter
  assert.ok(weight(0).y>hands[0].y && dist(weight(.5),hands[0])>70 && dist(weight(1),hands[0])<9)
})

test('收球卷绳、停转、暂停与腕部惯性独立于战斗数值',()=>{
  const pulled=flight('1A','free',hands,1,false,routine('recover',.39))
  assert.ok(pulled.winding===0 && dist(hands[0],pulled.center)<10)
  const state={angle:0,history:[],time:0}
  const initial=flight('1A','free',hands,0,false)
  swing(state,initial,hands[0],0,'1A','free')
  const shifted=[{...hands[0],x:hands[0].x+3},hands[1]]
  const next=flight('1A','free',shifted,.016,false)
  const radius=dist(next.center,shifted[0])
  swing(state,next,shifted[0],.016,'1A','free')
  assert.ok(state.pendulum.velocity<0 && Math.abs(dist(next.center,shifted[0])-radius)<1e-6)
  rotateBall(state,next.center,.016,.7,1)
  const angle=state.angle
  assert.ok(angle>0)
  rotateBall(state,next.center,.016,.8,1)
  assert.equal(state.history.length,1)
  rotateBall(state,next.center,.06,0,1)
  assert.equal(state.angle,angle)
})

test('蓄力先落髋，后脚蹬起，前膝承重，动作为首尾相接的闭环',()=>{
  const pose=p=>stance({style:'1A',rope:'free',hit:0,guarded:false,time:0,action:routine('throw',p,'free','mount')})
  const start=pose(0),load=pose(.125),drive=pose(.35),land=pose(.51),end=pose(1)
  assert.ok(load.weight.x<start.weight.x-12 && load.weight.y>start.weight.y+14)
  assert.ok(drive.weight.heel>.2 && drive.weight.x>start.weight.x+19)
  assert.ok(land.weight.y>drive.weight.y+12)
  assert.ok(land.weight.hook>.9 && land.weight.grip<load.weight.grip)
  for(const key of ['x','y','heel','gaze','hook'])assert.ok(Math.abs(start.weight[key]-end.weight[key])<1e-6)
  for(const base of Object.values(bases)){
    const rest=solveLeg(base.back,start.weight,true)
    const step=solveLeg(base.back,drive.weight,true)
    assert.ok(step.end[1]<rest.end[1]-2)
    assert.deepEqual(step.toe,rest.toe)
    assert.deepEqual(solveLeg(base.lead,start.weight,false).end,solveLeg(base.lead,drive.weight,false).end)
  }
})

test('六人抛球在食指截绳时共线，落绳后球轴承托，松手飞行不随腕部漂移',()=>{
  for(const rig of Object.values(skeletons)){
    const p=.49,act=routine('throw',p,'free','mount')
    const h=draw(rig,2.74,act).tips
    const f=flight('1A','free',h,2.74,false,act)
    const index=h[1].hook
    assert.ok(dist(index,f.path[2])<1e-6)
    assert.ok(Math.abs(dist(h[0],index)+dist(index,f.center)-dist(h[0],f.center))<1e-6)
    const caught=flight('1A','free',h,3,false,{...act,progress:.81})
    assert.ok(dist(caught.path[1],caught.center)<1e-6)
  }
  const raised=hands.map(({x,y})=>({x:x+30,y:y-52}))
  for(let i=19;i<80;i++){
    const act=routine('toss',i/100,'free','off')
    const a=flight('4A','free',hands,0,false,act)
    const b=flight('4A','free',raised,0,false,act)
    assert.ok(dist(a.center,b.center)<1e-6)
  }
})

test('手长与各自身材匹配，近手略大于远手，男球手手掌略大',()=>{
  for(const rig of Object.values(skeletons)){
    const front=armDimensions(rig,false),rear=armDimensions(rig,true)
    const ratio=front.reach/rig.feet[1]
    const male=['lin','fang','bai'].includes(rig.id)
    assert.ok(male ? ratio>.115 && ratio<.125 : ratio>.10 && ratio<.11)
    assert.ok(rear.reach<front.reach && rear.reach>front.reach*.90)
  }
})

test('带防守的收招落在防守待机位，解除防守后腕指和下肢没有跳变',()=>{
  const ctx=new Proxy({},{get:()=>()=>{}})
  for(const move of [...commons,...signatures].filter(m=>m.effect.guard)){
    const style=move.style
    const rig=skeletons[style==='4A'?'qi':'su']
    const time=4.1
    const action={...routine(move.shape,1,move.from[0],move.to),endGuard:true}
    const sample=(rope,guarded,act,guardRelease=0)=>{
      const pose=stance({style,rope,time,hit:0,guarded,action:act,guardRelease})
      const hands=drawAthlete(ctx,null,rig,pose)
      return [pose.weight,...hands,...flights(style,rope,hands,time,act).map(s=>s.center)]
    }
    const end=sample(action.from,false,action)
    const ready=sample(action.to,true)
    const released=sample(action.to,true,undefined,1)
    const neutral=sample(action.to,false)
    for(let i=0;i<end.length;i++){
      assert.ok(dist(end[i],ready[i])<1e-6,move.id)
      assert.ok(dist(released[i],neutral[i])<1e-6,move.id)
    }
  }
})

test('双球分轨后保持轴槽挂绳，六人不同流派和绳位均无投影重叠',()=>{
  const ctx=new Proxy({},{get:()=>()=>{}})
  for(const rig of Object.values(skeletons)){
    for(const move of [...commons,...signatures].filter(m=>['2A','3A'].includes(m.style))){
      for(const from of move.from)for(let i=0;i<=240;i++){
        const action=routine(move.shape,i/240,from,move.to)
        const style=move.style,time=2.1+i*1.35/240
        const hands=drawAthlete(ctx,null,rig,stance({style,rope:from,time,hit:0,guarded:false,action}))
        const [a,b]=flights(style,from,hands,time,action)
        assert.ok(dist(a.center,b.center)>=32,rig.id+' '+move.id)
        assert.equal(a.path.at(-1),a.center)
        assert.equal(b.path.at(-1),b.center)
        if(a.support===1)assert.ok(dist(a.path[1],a.center)<1e-6)
      }
    }
  }
})

test('三倍速仍能区分高中低速球面，线上摇篮回摆受绳长约束',()=>{
  for(const speed of [1,2,3]){
    const phases=[.6,.8,1].map(ratio=>{
      const state={angle:0,time:0,history:[]}
      rotateBall(state,hands[0],speed/60,ratio,1)
      return state.angle
    })
    assert.ok(phases[0]<phases[1] && phases[1]<phases[2] && phases[2]<Math.PI)
  }
  for(let i=0;i<=240;i++){
    const action=routine('triangle',i/240,'mount','cross')
    const h=draw(skeletons.lin,2.1+1.35*i/240,action).tips
    const {path}=flight('1A','mount',h,1,false,action)
    const total=path.slice(1).reduce((sum,pt,i)=>sum+dist(path[i],pt),0)
    assert.ok(total<=222.001)
  }
})

test('六人出步先抬脚再落地，失速、换人及胜负姿势衔接稳定',()=>{
  const ctx=new Proxy({},{get:()=>()=>{}})
  for(const {id,style} of Object.values(roster)){
    const rig=skeletons[id]
    const input={athlete:id,style,time:2.7,rope:'free',guarded:false,hit:0}
    const pose=opts=>stance({...input,...opts})
    const sample=opts=>drawAthlete(ctx,null,rig,pose(opts))
    const toe=p=>solveLeg(bases[id].lead,pose({action:routine('throw',p)}).weight,false).toe
    assert.ok(toe(.2)[1]<toe(0)[1]-3)
    assert.ok(toe(.4)[0]>toe(0)[0]+12)
    assert.deepEqual(toe(1),toe(0))
    const caught=sample({collect:1})
    const rest=sample({rope:'rest'})
    const settled=flights(style,'free',caught,2.7,undefined,undefined,1)
    const idle=flights(style,'rest',rest,2.7)
    settled.forEach((ball,j)=>{
      assert.equal(ball.winding,0)
      assert.ok(dist(ball.center,idle[j].center)<1e-6)
      assert.equal(ball.path.length,idle[j].path.length)
      ball.path.forEach((v,i)=>assert.ok(dist(v,idle[j].path[i])<1e-6))
    })
    const start=sample({})
    assert.deepEqual(sample({entrance:1}),start)
    assert.deepEqual(sample({result:'win',finish:0}),start)
    assert.ok(sample({result:'win',finish:.87,collect:1})[1].y<start[1].y-20)
    assert.ok(sample({result:'lose',finish:.87,collect:1})[0].y>start[0].y+20)
  }
})

test('配重绕开脸侧，低位弧线避开前膝并保留悬绳长度',async()=>{
  const {clearLeg}=await import('../dist/js/yoyo/flight.js')
  const ctx=new Proxy({},{get:()=>()=>{}})
  for(const shape of ['orbit','recover','finale']){
    for(let i=0;i<=120;i++){
      const action=routine(shape,i/120)
      const time=2.1+1.35*i/120
      const pose=stance({athlete:'bai',style:'5A',rope:'free',hit:0,guarded:false,time,action})
      const tips=drawAthlete(ctx,null,skeletons.bai,pose)
      const {center,counter}=flight('5A','free',tips,time,false,action)
      if(counter.y<-282)assert.ok(counter.x>77,shape+' '+i)
      if(center.y<-300)assert.ok(center.x>108,shape+' '+i)
    }
  }
  const f=flight('1A','free',hands,1,false)
  const r=dist(f.center,hands[0])
  clearLeg(f,hands[0],{x:76,y:-115},{x:115,y:0})
  assert.ok(f.center.x>120&&Math.abs(dist(f.center,hands[0])-r)<1e-6)
  assert.equal(f.path.at(-1),f.center)
})

test('实战第 31 手被动失速和折叠坠星解绳逐帧回归',async()=>{
  const {createBattle,applyCommand}=await import('../dist/js/battle/engine.js')
  const {decide}=await import('../dist/js/ai/strategy.js')
  const {stockBuild}=await import('../dist/js/content/catalog.js')
  const {timeline}=await import('../dist/js/animation/timeline.js')
  // 只桩化浏览器绘图接口，坐标计算、积分和前后状态切换都走正式渲染器。
  const noop=()=>{}
  const ctx=new Proxy({},{get:()=>()=>({addColorStop:noop})})
  const canvas={getContext:()=>ctx,clientWidth:1320,clientHeight:570}
  const globals={window:{spinAnchors:{lin:[]}},Image:class{complete=true;naturalWidth=1;width=1;height=1},
    ResizeObserver:class{observe(){} disconnect(){}},document:{createElement:()=>canvas}}
  const descriptors=Object.getOwnPropertyDescriptors(globalThis)
  try{
    Object.assign(globalThis,globals)
    const {Arena}=await import('../dist/js/renderer/arena.js')
    for(const relay of [true,false]){
      const ids=relay?[['fang','qi','bai'],['ye','lin','su']]:[['fang'],['lin']]
      const b=createBattle({id:'check',mode:relay?'relay':'duel',arena:relay?'club':'campus',
        rule:'standard',seed:relay?24766:0,teams:ids.map(team=>team.map(id=>stockBuild(id)))})
      const arena=new Arena(canvas)
      let clock=0
      for(let i=1;i<=(relay?31:6);i++){
        const before=structuredClone(b)
        const event=applyCommand(b,decide(b).command)
        const seq=timeline(event,false)
        if(i===(relay?31:6)){
          assert.equal(event.move,relay?'5-halo':'3-collapse')
          const frames=Math.round(seq.length*60)
          const snapshot=structuredClone(b)
          for(let j=0;j<=frames;j++){
            seq.at=j/60
            const done=j===frames
            arena.render(done?b:before,done?null:seq,clock+j/60,undefined,true,b)
            if(relay?!done:j<58||j>68)continue
            for(const index of [0,1]){
              const history=arena.rotations.get((relay?'1-2-':'0-0-')+index).history
              assert.ok(dist(history.at(-1),history.at(-2))<(relay?1:16))
            }
          }
          assert.deepEqual(b,snapshot)
        }
        clock+=seq.length+.3
      }
      arena.dispose()
    }
  }finally{
    for(const key of Object.keys(globals)){
      if(descriptors[key])Object.defineProperty(globalThis,key,descriptors[key])
      else delete globalThis[key]
    }
  }
})
