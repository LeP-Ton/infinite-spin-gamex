import { test } from 'node:test'
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { athletes, equipment, leagues, stockBuild, yoyos } from '../dist/js/content/catalog.js'
import { commons, signatures } from '../dist/js/content/techniques.js'
import { activeFighters, applyCommand, choices, createBattle, fighterById } from '../dist/js/battle/engine.js'
import { decide } from '../dist/js/ai/strategy.js'
import { simulate } from '../dist/js/simulation/run.js'
import { loadProfile, saveProfile, parseProfile, readCheckpoint, checkpointKey, profileKey, settle, completedLeagues, createLeagueMatch, swapYoyo } from '../dist/js/progression/profile.js'
import { trajectory } from '../dist/js/yoyo/flight.js'

function config(mode='duel',seed=28193) {
  const size=mode==='duel'?1:3
  const teams=[['lin','su','qi'],['fang','bai','ye']].map(side=>side.slice(0,size).map(id=>stockBuild(id)))
  return {mode,seed,id:'local',arena:'campus',rule:'standard',teams}
}
function play(battle,id) {
  const choice=choices(battle).find(item=>item.move.id===id)
  assert.ok(choice)
  assert.equal(choice.reason,'')
  return applyCommand(battle,{move:id,target:choice.targets[0].id})
}
function fakeStorage(){
  const data=new Map()
  return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}
}

test('资源表覆盖、图像文件与动作挂点一致',async()=>{
  assert.equal(athletes.length,6)
  assert.equal(yoyos.length,12)
  assert.equal(new Set(commons.map(item=>item.id)).size,30)
  assert.equal(new Set(signatures.map(item=>item.id)).size,6)
  const anchors=JSON.parse(await readFile('dist/art/anchors.json','utf8'))
  for(const who of athletes){
    const poses=anchors[who.id]
    assert.equal(poses.length,6)
    for (const [i,points] of poses.entries()){
      assert.equal(points.length,2)
      for(const pt of points)assert.ok(pt.x>=0&&pt.x<=384&&pt.y>=0&&pt.y<=416)
      await access('dist/art/'+who.id+'-'+i+'.png')
    }
    await access('dist/art/fx-'+who.id+'.jpg')
    const build=stockBuild(who.id)
    assert.equal(equipment[build.yoyo].style,who.style)
    assert.ok(signatures.some(move=>move.id===who.signature))
  }
  for(const gear of yoyos)await access('dist/art/gear-'+gear.index+'.png')
  for(const map of ['campus','club','stadium'])await access('dist/art/'+map+'.jpg')
  for(const move of [...commons,...signatures]){
    for(const fraction of [0,.17,.55,.999,1]){
      const {x,y}=trajectory(move.shape,fraction)
      assert.ok(Number.isFinite(x)&&Number.isFinite(y))
    }
  }
})

test('旋转周期、连携前置条件、失速与重抛',()=>{
  const battle=createBattle(config())
  const actor=fighterById(battle,battle.current)
  const snapshot=structuredClone(battle)
  assert.throws(()=>applyCommand(battle,{move:'1-flare',target:'1-0'}))
  assert.throws(()=>applyCommand(battle,{move:'1-mount',target:'0-0'}))
  assert.deepEqual(battle,snapshot)
  play(battle,'1-mount')
  assert.equal(actor.rope,'mount')
  assert.ok(actor.spin<actor.maxSpin)
  play(battle,'brace')
  const link=play(battle,'1-cradle')
  assert.equal(link.linked,true)
  assert.equal(actor.rope,'cross')
  play(battle,'brace')
  actor.spin=2
  play(battle,'brace')
  assert.equal(actor.rope,'rest')
  while(battle.current!==actor.id)play(battle,'brace')
  assert.deepEqual(choices(battle).filter(item=>!item.reason).map(item=>item.move.id),['relaunch'])
  play(battle,'relaunch')
  assert.equal(actor.spin,actor.maxSpin)
  assert.equal(actor.cycle,2)
  assert.equal(actor.rope,'free')
})

test('反击、支援和追击实际消耗转速并影响行动顺序',()=>{
  const cfg=config('team')
  cfg.teams[0][0].moves.push('1-thread')
  const battle=createBattle(cfg)
  const actor=fighterById(battle,'0-0')
  const mate=fighterById(battle,'0-1')
  battle.current=actor.id
  actor.rope='mount'
  const before=mate.gauge
  applyCommand(battle,{move:'1-thread',target:mate.id})
  assert.ok(mate.gauge>before)
  assert.equal(mate.partner,actor.id)
  const prev=actor.spin
  battle.current=mate.id
  const target=fighterById(battle,'1-0')
  target.guard=40
  target.retort=12
  const event=play(battle,'2-pulse')
  assert.ok(event.notes.some(note=>note.includes('追击')))
  assert.equal(actor.spin,prev-6)
  assert.equal(target.stats.counter,12)
  assert.equal(mate.partner,undefined)
})

test('同一种子自动决策和完整指令回放均可复现',()=>{
  for(const mode of ['duel','team','relay']){
    const cfg=config(mode)
    const battle=simulate(cfg)
    assert.deepEqual(simulate(cfg),battle)
    const replay=simulate(cfg,battle.commands)
    assert.deepEqual(replay.fighters,battle.fighters)
    assert.equal(replay.rng,battle.rng)
    assert.equal(replay.winner,battle.winner)
    if(mode==='relay')assert.ok(replay.actions.some(item=>item.joined.length))
  }
})
test('任意流派与人物组合的 AI 指令均合法，资源有界且能够终局',()=>{
  for(const who of athletes){
    for(const gear of yoyos){
      const cfg=config('duel',2011+gear.index)
      const build=stockBuild(who.id)
      swapYoyo(build,gear.id,commons.map(item=>item.id))
      cfg.teams[0][0]=build
      const battle=createBattle(cfg)
      while(battle.winner===null){
        const choice=decide(battle)
        assert.ok(choices(battle).some(c=>c.move.id===choice.command.move&&!c.reason))
        applyCommand(battle,choice.command)
        for(const f of battle.fighters){
          assert.ok(f.spin>=0&&f.spin<=f.maxSpin)
          assert.ok(f.rage>=0&&f.rage<=100)
          assert.ok(f.spirit>=0&&f.spirit<=f.maxSpirit)
        }
        assert.ok(battle.actions.length<=72)
      }
    }
  }
})
test('偏好招式和保留绝技阈值实际改变自动选择',()=>{
  const battle=createBattle(config())
  const actor=fighterById(battle,battle.current)
  actor.rope='mount'
  actor.rage=65
  actor.build.strategy.hold=0
  assert.notEqual(decide(battle).command.move,'f-lin')
  actor.build.strategy.hold=100
  assert.equal(decide(battle).command.move,'f-lin')
  actor.build.strategy.rules=[{when:'always',action:'favorite',move:'1-cradle',threshold:0,weight:100}]
  assert.equal(decide(battle).command.move,'1-cradle')
})

test('本地进度、备份恢复、非法数据清洗和未完比赛续档',()=>{
  const storage=fakeStorage()
  const profile=loadProfile(storage).profile
  saveProfile(storage,profile)
  profile.credits=888
  saveProfile(storage,profile)
  assert.equal(loadProfile(storage).profile.credits,888)
  storage.setItem(profileKey,'{')
  const backup=loadProfile(storage)
  assert.equal(backup.recovered,true)
  assert.equal(backup.profile.credits,180)
  assert.throws(()=>parseProfile('{"version":2}'))
  profile.lineup=['__proto__','lin','lin']
  profile.builds.lin.moves=['bad','1-flare','1-flare']
  profile.builds.lin.training=101
  const clean=parseProfile(JSON.stringify(profile))
  assert.deepEqual(clean.lineup,['lin','su','qi'])
  assert.equal(clean.builds.lin.training,5)
  assert.deepEqual(clean.builds.lin.moves,['1-flare'])
  const cfg=config('relay')
  const partial=simulate(cfg,simulate(cfg).commands.slice(0,10))
  storage.setItem(checkpointKey,JSON.stringify({config:cfg,commands:partial.commands}))
  const restored=readCheckpoint(storage)
  assert.deepEqual(simulate(restored.config,restored.commands).fighters,partial.fighters)
  storage.setItem(checkpointKey,'null')
  assert.equal(readCheckpoint(storage),null)
})
test('六级联赛从初始存档到冠军，队伍自由换位，胜场和解锁只结算一次',()=>{
  let profile=loadProfile().profile
  assert.throws(()=>createLeagueMatch(profile,1,false))
  const orders=[['lin','su','qi'],['su','qi','lin'],['qi','lin','su'],['su','lin','qi'],['lin','qi','su'],['qi','su','lin']]
  for (const [i,league] of leagues.entries()){
    for (const heat of [0,1]){
      let winning
      for (const order of orders){
        profile.lineup=order
        const cfg=createLeagueMatch(profile,i,true)
        assert.equal(cfg.heat,heat)
        for(let n=0;n<10;n++){
          winning=simulate({...cfg,seed:192837*n})
          if(winning.winner===0)break
        }
        if(winning.winner===0)break
      }
      assert.equal(winning.winner,0,league.name+'第'+(heat+1)+'场')
      const reward=settle(profile,winning)
      assert.equal(reward.firstClear,heat===1)
      const credits=profile.credits
      assert.equal(settle(profile,winning),null)
      assert.equal(profile.credits,credits)
      assert.equal(profile.wins[league.id],heat+1)
      profile=parseProfile(JSON.stringify(profile))
    }
    assert.equal(completedLeagues(profile),i+1)
  }
  assert.equal(profile.record.won,12)
})
test('双方只防守时由裁判按剩余气势裁定',()=>{
  const b=createBattle(config('team'))
  while(b.winner===null){
    const actor=activeFighters(b).find(item=>item.id===b.current)
    play(b,actor.rope==='rest'?'relaunch':'brace')
  }
  assert.equal(b.actions.length,132)
  assert.equal(b.judged,true)
  assert.equal(b.winner,'draw')
})

test('低转速和压制下的失误能在出招前预判，熟练度可降低风险',()=>{
  const battle=createBattle(config())
  const actor=fighterById(battle,battle.current)
  actor.rope='cross'
  actor.spin=22
  actor.pressure=24
  actor.pressureTurns=2
  const before=choices(battle).find(item=>item.move.id==='1-flare')
  assert.ok(before.risk>0)
  actor.build.practice['1-flare']=3
  const after=choices(battle).find(item=>item.move.id==='1-flare')
  assert.ok(after.risk<before.risk)
  actor.build.practice['1-flare']=0
  battle.rng=0
  assert.equal(play(battle,'1-flare').grade,'失误')
  assert.equal(actor.stats.misses,1)
})
test('镜像自由竞技允许双方角色采用不同球体、策略和绝技开关',async()=>{
  const {createFreeMatch}=await import('../dist/js/progression/profile.js')
  const p=loadProfile().profile
  p.opponents.lin.yoyo='zenith'
  p.opponents.lin.signatureEnabled=false
  p.opponents.lin.strategy.hold=0
  const restored=parseProfile(JSON.stringify(p))
  const game=createBattle(createFreeMatch(restored,'duel','campus',7,['lin'],['lin'],false))
  assert.equal(game.fighters[0].build.yoyo,'flare')
  assert.equal(game.fighters[1].build.yoyo,'zenith')
  assert.equal(game.fighters[0].build.strategy.hold,65)
  game.current='1-0'
  assert.equal(choices(game).find(c=>c.move.id==='f-lin').reason,'未装备绝技')
})
test('过期指令被拒绝，五席底层仿真可运行',async()=>{
  const {acceptInput}=await import('../dist/js/battle/engine.js')
  const cfg=config('team')
  for (const team of cfg.teams) team.push(stockBuild('fang'),stockBuild('su'))
  const battle=createBattle(cfg)
  const input={actionIndex:0,actor:battle.current,command:decide(battle).command,beatOffsetMs:5}
  acceptInput(battle,input)
  assert.throws(()=>acceptInput(battle,input),/过期/)
  assert.equal(battle.commands.length,1)
  assert.ok(simulate(cfg).winner!==null)
})
test('内容包校验失败时不留下条目，合法球手可进入同一引擎',async()=>{
  const {registerPack}=await import('../dist/js/content/packs.js')
  const profile={...athletes[0],id:'test-runner',signature:'test-ultimate'}
  const kit={profile,yoyo:'flare',passive:'tempo',moves:['1-mount','1-cradle']}
  const pack={namespace:'test',athletes:[kit],yoyos:[],moves:[]}
  assert.throws(()=>registerPack(pack))
  assert.equal(athletes.length,6)
  pack.moves.push({...signatures[0],id:profile.signature})
  registerPack(pack)
  const cfg=config()
  cfg.teams[0][0]=stockBuild(profile.id)
  assert.ok(simulate(cfg).actions.length>0)
  assert.throws(()=>registerPack(pack))
})
