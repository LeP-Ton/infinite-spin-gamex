import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {qiFrame,qiImpact,qiSheets,usesQiClips} from '../dist/js/animation/qi-clips.js'
import {timeline} from '../dist/js/animation/timeline.js'
import {stockBuild} from '../dist/js/content/catalog.js'
import {techniques} from '../dist/js/content/techniques.js'

const qi={build:stockBuild('qi')}
const frame=(move,p)=>qiFrame(move,p,0,false,false,false)
test('整人动画只用于装备陨红飞轮的祁夏，招式覆盖离线技巧和通用动作',()=>{
  assert.ok(usesQiClips(qi))
  assert.ok(!usesQiClips({build:{...qi.build,yoyo:'ivory'}}))
  assert.ok(!usesQiClips({build:{...qi.build,athlete:'su'}}))
  const moves=Object.values(techniques).filter(t=>t.style==='4A'||t.style==='any')
  const clips=new Set()
  for(const {id} of moves){
    const frames=Array.from({length:101},(_,i)=>frame(id,i/100))
    assert.ok(frames.every(Boolean),id)
    assert.ok(new Set(frames).size>=4,id)
    clips.add(JSON.stringify(frames))
  }
  assert.equal(clips.size,moves.length)
})
test('图集裁切无越界，球心特效位置落在当前整帧内',()=>{
  const sizes=new Map(qiSheets.map(sheet=>{
    const png=readFileSync('dist/art/'+sheet)
    return [sheet,[png.readUInt32BE(16),png.readUInt32BE(20)]]
  }))
  for(const t of Object.values(techniques)){
    if(!qiImpact(t.id))continue
    for(let i=0;i<=100;i++){
      const {sheet,x,y,width,height,ball,scale,foot,floor}=frame(t.id,i/100)
      const [w,h]=sizes.get(sheet)
      assert.ok(x>=0&&x+width<=w&&y>=0&&y+height<=h)
      const bx=foot+ball.x/scale,by=floor+ball.y/scale
      assert.ok(bx>=x&&bx<x+width&&by>=y&&by<y+height)
    }
  }
})
test('脱绳掠影接绳下压才命中，失误、旧装备和减弱动态保留各自反馈',()=>{
  const move='4-launch', {impact}=timeline({move},false,qi)
  assert.ok(impact>.7)
  assert.ok(frame(move,impact).ball.y>frame(move,.55).ball.y+200)
  assert.notEqual(frame(move,impact),qiFrame(move,impact,0,false,false,true))
  assert.equal(timeline({move},true,qi).impact,.54)
  assert.equal(timeline({move},false,{build:{...qi.build,yoyo:'ivory'}}).impact,.54)
})

test('祁夏补帧沿用九招命中拍，不以重复停格或腾空位移代替不同原画',()=>{
  const impacts={'4-launch':11/14,'4-catch':8/12,'4-comet':8/13,'4-shield':4/8,
    '4-still':6/9,'4-break':8/12,'f-qi':12/18,brace:3/6,relaunch:5/9}
  const minimum={'4-launch':22,'4-catch':16,'4-shield':10,'f-qi':25,relaunch:18}
  for(const [move,impact] of Object.entries(impacts)){
    assert.equal(qiImpact(move),impact)
    const poses=new Set()
    for(let i=0;i<=180;i++){
      const {sheet,x,y}=frame(move,i/180)
      poses.add([sheet,x,y].join(':'))
    }
    assert.ok(poses.size>=(minimum[move]??8),move)
  }
})

test('抛接的球位过渡连续，飞踢在落地打出冲击前收腿',()=>{
  let prev=frame('4-launch',0).ball
  for(let i=1;i<=180;i++){
    const {ball}=frame('4-launch',i/180)
    assert.ok(Math.hypot(prev.x-ball.x,prev.y-ball.y)<60)
    prev=ball
  }
  const impact=qiImpact('f-qi')
  const air=Array.from({length:60},(_,n)=>frame('f-qi',n/60*impact))
  const tucked=air.findIndex(c=>c.sheet==='qi-flight.png'&&c.y===409)
  assert.ok(tucked>0)
  const landing=air.findIndex((c,i)=>i>tucked && c.sheet==='qi-flight.png'&&c.y===818)
  assert.ok(landing>tucked)
  assert.ok(air.slice(tucked,landing).every(c=>c.floor>c.y+c.height-65))
  const {ball}=frame('f-qi',impact)
  assert.ok(ball.x>150&&ball.y>-170)
})
