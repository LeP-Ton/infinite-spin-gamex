import test from 'node:test'
import assert from 'node:assert/strict'
import { decide } from '../dist/js/ai/strategy.js'
import { createBattle, applyCommand, fighterById } from '../dist/js/battle/engine.js'
import { advantage, level, powerBonus } from '../dist/js/battle/formation.js'
import { stockBuild } from '../dist/js/content/catalog.js'
import { techniques } from '../dist/js/content/techniques.js'
import { createFreeMatch, createLeagueMatch, loadProfile, parseProfile, readCheckpoint, settle } from '../dist/js/progression/profile.js'
import { simulate } from '../dist/js/simulation/run.js'

const fresh = () => loadProfile().profile
const school = p => ({...createLeagueMatch(p,0),seed:2})
const restore = data => readCheckpoint({getItem:()=>JSON.stringify(data)})

test('联赛开场即三人自动竞技，自由对局默认自动且保留手动入口',()=>{
  const p = fresh()
  const cfg = school(p)
  assert.equal(cfg.auto,true)
  assert.equal(cfg.mode,'team')
  assert.deepEqual(cfg.teams.map(team=>team.length),[3,3])
  const free = [p,'team','club',81,p.lineup,p.lineup]
  assert.equal(createFreeMatch(...free).auto,true)
  assert.equal(createFreeMatch(...free,false).auto,false)
  const b = simulate(cfg)
  assert.equal(b.winner,0)
  assert.ok(b.actions.some(e=>e.actor.startsWith('0') && techniques[e.move].signature))
  assert.deepEqual(simulate(cfg,b.commands).fighters,b.fighters)
})

test('团体站位与球体流派改变实际开场资源和命中伤害，旧规则数值保留',()=>{
  const cfg = school(fresh())
  const next = createBattle(cfg)
  const old = createBattle({...cfg,formation:false})
  for (const side of [0,1]) {
    assert.equal(fighterById(next,side+'-1').rage,20)
    assert.equal(fighterById(next,side+'-2').spirit-fighterById(old,side+'-2').spirit,36)
  }
  const lin = stockBuild('lin')
  const su = stockBuild('su')
  assert.equal(advantage(lin,su),15)
  assert.equal(advantage(su,lin),0)
  assert.equal(advantage({...lin,yoyo:'atlas'},su),0)
  assert.equal(powerBonus('team',0,lin,su),27)
  assert.equal(powerBonus('relay',0,lin,su),15)
  const attack = {move:'2-pulse',target:'1-2'}
  assert.equal(next.current,'0-1')
  const hit = applyCommand(next,attack)
  const base = applyCommand(old,attack)
  assert.equal(hit.grade,base.grade)
  assert.ok(hit.changes.at(-1).spirit<base.changes.at(-1).spirit)
})

test('保留绝技只约束我方，预约按球手独立消费并遵循绳位和斗志条件',()=>{
  const cfg = school(fresh())
  cfg.holdSpecial=true
  const b = createBattle(cfg)
  const actor = fighterById(b,b.current)
  b.config.queuedSpecials=['0-0',actor.id]
  assert.equal(actor.build.athlete,'su')
  assert.ok(!techniques[decide(b).command.move].signature)
  actor.rage=100
  assert.ok(!techniques[decide(b).command.move].signature)
  actor.rope='loop'
  actor.build.signatureEnabled=false
  assert.ok(!techniques[decide(b).command.move].signature)
  actor.build.signatureEnabled=true
  const chosen = decide(b)
  assert.equal(chosen.command.move,'f-su')
  assert.ok(!techniques[decide(b,'hold').command.move].signature)
  applyCommand(b,chosen.command)
  assert.deepEqual(b.config.queuedSpecials,['0-0'])
  assert.equal(actor.rage,40)
  const game = simulate(cfg)
  assert.ok(!game.actions.some(e=>e.actor.startsWith('0') && techniques[e.move].signature))
  assert.ok(game.actions.some(e=>e.actor.startsWith('1') && techniques[e.move].signature))
})

test('经验只结算一次，等级与气势同步提升，未上场的擂台队员不获经验',()=>{
  const p = fresh()
  const cfg = school(p)
  const b = simulate(cfg)
  const reward = settle(p,b)
  assert.equal(reward.growth.length,3)
  assert.equal(level(p.builds.lin),2)
  assert.equal(level(p.builds.ye),1)
  assert.equal(settle(p,b),null)
  const copy = parseProfile(JSON.stringify(p))
  assert.equal(copy.builds.lin.experience,100)
  const next = createBattle(school(copy))
  assert.equal(next.fighters[0].maxSpirit,b.fighters[0].maxSpirit+2)
  copy.builds.lin.experience=890
  const relay = createBattle({...cfg,mode:'relay',id:'relay-loss'})
  relay.fighters[0].stats.actions=1
  relay.winner=1
  const loss = settle(copy,relay)
  assert.deepEqual(loss.growth.map(g=>g.gained),[10])
  assert.equal(level(copy.builds.lin),10)
  assert.equal(copy.builds.su.experience,100)
  assert.equal(settle(copy,simulate(createFreeMatch(copy,'duel','club',5,['lin'],['su']))),null)
})

test('旧版校园单挑能恢复，新版保留站位、经验、绝技预约和已执行指令',()=>{
  const p = fresh()
  p.builds.lin.experience=300
  const cfg = school(p)
  const partial = simulate(cfg,simulate(cfg).commands.slice(0,4))
  const saved = restore({config:{...cfg,holdSpecial:true,queuedSpecials:['0-1','1-2','0-1']},commands:partial.commands})
  assert.deepEqual(saved.config.queuedSpecials,['0-1'])
  assert.equal(saved.config.holdSpecial,true)
  assert.deepEqual(simulate(saved.config,saved.commands).fighters,partial.fighters)
  const legacy = {...cfg,mode:'duel',teams:[[stockBuild('lin')],[stockBuild('su')]],auto:false}
  delete legacy.formation
  const before = simulate(legacy,simulate(legacy).commands.slice(0,5))
  const checkpoint = restore({config:legacy,commands:before.commands})
  assert.equal(checkpoint.config.formation,false)
  assert.equal(checkpoint.config.auto,true)
  assert.deepEqual(simulate(checkpoint.config,checkpoint.commands).fighters,before.fighters)
})
