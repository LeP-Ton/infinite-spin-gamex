import test from 'node:test'
import assert from 'node:assert/strict'
import { stance, timeline } from '../dist/js/animation/timeline.js'
import { drawAthlete, skeletons } from '../dist/js/animation/arm.js'
import { bases, solveLeg } from '../dist/js/animation/footwork.js'
import { flights, clearLeg } from '../dist/js/yoyo/flight.js'
import { distance, pathLength } from '../dist/js/yoyo/constraints.js'
import { swing, rotateBall } from '../dist/js/renderer/yoyo.js'
import { techniques } from '../dist/js/content/techniques.js'
import { roster } from '../dist/js/content/catalog.js'

const ctx=new Proxy({}, {get:()=>()=>{}})
// 与录像保持相同的入镜时长、播放速度和时钟。逐帧继承腕速及余摆，不能单独跳至检查点。
function* clip(id,move,start) {
  const f=techniques[move], rig=skeletons[id]
  const style=f.style==='any'?roster[id].style:f.style
  const from=start??(f.from==='any'?'free':f.from[0]),to=f.to??from
  const {length}=timeline({move},false)
  const states=[]
  const point=([x,y])=>({x:(x-rig.feet[0])*.728,y:(y-rig.feet[1])*.728})
  for(let frame=0;frame<180;frame++){
    const at=(frame/60-.32)*.68,time=2.1+at
    const action=at>=0&&at<length?{shape:f.shape,from,to,progress:at/length,miss:false,endSpin:.8,endGuard:!!f.effect.guard}:undefined
    const rope=at>=length?to:from
    const pose=stance({athlete:id,style,rope,time,action,guarded:at>=length&&!!f.effect.guard,hit:0})
    const hands=drawAthlete(ctx,null,rig,pose)
    const leg=solveLeg(bases[id].lead,pose.weight,false)
    const balls=flights(style,rope,hands,time,action,(ball,i)=>{
      const s=states[i]??={angle:0,history:[],time}
      swing(s,ball,hands[i],time,style,rope,action)
      clearLeg(ball,hands[i],point(leg.joint),point(leg.toe))
    })
    balls.forEach((ball,i)=>rotateBall(states[i],ball.center,time,.8,1))
    yield {frame,hands,balls}
  }
}

test('重抛握球与配重交接分别绑定掌心和辅助手指节',()=>{
  const caught=[...clip('qi','relaunch')][59]
  assert.ok(caught.hands[0].anatomy.hold>.95)
  assert.ok(distance(caught.hands[0].cup,caught.balls[0].center)<1)
  const flip=[...clip('bai','5-flip')]
  for(const {hands,balls} of flip.slice(95,104)){
    assert.equal(hands[1].anatomy.pinch,1)
    assert.ok(distance(hands[1].pinch,balls[0].counter)<1)
  }
  assert.equal(flip[127].hands[1].anatomy.pinch,0)
})

test('三角穿线时双手分开，指尖与球轴撑出可见绳窗',()=>{
  for(const {hands,balls} of [...clip('ye','1-flare')].slice(99,108)){
    assert.ok(distance(...hands)>30)
    const [,,a,b,c]=balls[0].path
    assert.ok(distance(a,hands[1].hook)<1)
    assert.ok(distance(b,hands[0].hook)<1)
    assert.ok(Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2>500)
  }
})

test('回旋长短手交替且中段保留松紧和惯性',()=>{
  const reel=[...clip('su','2-pulse')]
  const lengths=frame=>reel[frame].balls.map(b=>pathLength(b.path))
  assert.ok(lengths(59)[0]-lengths(59)[1]>80)
  assert.ok(lengths(78)[1]-lengths(78)[0]>80)
  const middle=reel.slice(49,111).map(r=>r.balls[0])
  const tension=middle.map(b=>b.taut)
  assert.ok(Math.max(...tension)-Math.min(...tension)>.2)
  assert.ok(middle.some(b=>Math.abs(b.sway)>.15))
})

test('离线落球前绳底提前对位，接球后连续缓冲',()=>{
  const reel=[...clip('qi','4-launch')].map(r=>r.balls[0])
  assert.ok(reel[108].lifted&&!reel[115].lifted)
  const x=reel.slice(108,115).map(b=>b.path[1].x)
  assert.ok(Math.max(...x)-Math.min(...x)<2)
  const speed=i=>distance(reel[i].center,reel[i-1].center)
  for(let i=115;i<=118;i++)assert.ok(speed(i)<speed(i-1)&&speed(i-1)-speed(i)<4)
})

test('六人逐招检查摆动、避腿和分轨后的绳长、球间距与连续性',()=>{
  for(const id of Object.keys(roster))for(const f of Object.values(techniques)){
    if(f.signature&&roster[id].signature!==f.id)continue
    for(const from of f.from==='any'?['free','rest']:f.from){
      let last
      for(const {frame,balls} of clip(id,f.id,from)){
        const tag=[id,f.id,from,frame].join('/')
        for(const [i,b] of balls.entries()){
          if(b.limit)assert.ok(pathLength(b.path)<=b.limit+.001,tag+' 搭绳超长')
          if(last)assert.ok(distance(b.center,last[i].center)<30,tag+' 球心跳帧')
        }
        if(balls.length===2)assert.ok(distance(balls[0].center,balls[1].center)>=32,tag+' 双球重叠')
        last=balls
      }
    }
  }
})

test('苏翎与祁夏只切整手原画，支撑手换姿不挪动引绳点',()=>{
  for(const [id,move,index] of [['su','2-pulse',0],['qi','4-launch',1]]){
    const poses=new Set()
    for(const {hands} of clip(id,move)){
      for(const {anatomy} of hands){
        assert.equal('fingers' in anatomy,false)
        assert.ok(anatomy.pose)
      }
      const hand=hands[index]
      const {pose,wrist,scale,angle}=hand.anatomy
      poses.add(pose)
      const local=pt=>{
        const x=(pt.x-wrist.x)/scale,y=(pt.y-wrist.y)/scale
        return {x:x*Math.cos(angle)+y*Math.sin(angle),y:y*Math.cos(angle)-x*Math.sin(angle)}
      }
      assert.ok(distance(local(hand),{x:31,y:0})<1e-6)
      if(id==='qi')assert.ok(distance(local(hand.hook),{x:53,y:-5})<1e-6)
    }
    assert.deepEqual([...poses].sort(),id==='su'?['cast','loose','turn']:['lift','palm'])
  }
})

test('原画整手随腕转动，招式中不拆指组，配重交接使用整幅手势',()=>{
  for(const [id,move] of [['lin','1-mount'],['fang','3-collapse'],['bai','5-flip'],['ye','1-flare']]){
    const span=[]
    for(const {hands} of clip(id,move)){
      for(const [side,hand] of hands.entries()){
        const {anatomy}=hand
        assert.ok(Math.abs(distance(hand,anatomy.wrist)-31*anatomy.scale)<1e-6)
        assert.equal('fingers' in anatomy,false)
        if(anatomy.pinch>.52){
          assert.equal(anatomy.pose,'pinch')
          continue
        }
        assert.equal(anatomy.pose,'atlas')
        assert.ok(Math.abs(distance(anatomy.wrist,hand.hook)-60*anatomy.scale)<1e-6)
        const width=distance(hand,hand.hook)
        span[side]??=width
        assert.ok(Math.abs(width-span[side])<1e-6)
      }
    }
  }
})

test('六人重抛均经过迎球、合握与松手，握球时球心贴掌',()=>{
  for(const id of Object.keys(roster)){
    const frames=[...clip(id,'relaunch')]
    const count=['2A','3A'].includes(roster[id].style)?2:1
    for(let i=0;i<count;i++){
      const poses=[]
      for(const {hands,balls} of frames){
        const pose=hands[i].anatomy.pose
        if(pose!==poses.at(-1))poses.push(pose)
        if(pose==='carry')assert.ok(distance(hands[i].cup,balls[i].center)<3)
      }
      const at=poses.indexOf('carry')
      assert.deepEqual(poses.slice(at-1,at+2),['receive','carry','receive'])
    }
  }
})
