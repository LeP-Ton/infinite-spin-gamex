import { advantage, level, position, powerBonus } from './formation.js'
import { clamp } from '../core/model.js'
import type { Build, Command, Grade, MatchConfig, Performance, Rope, Side, Technique, TurnInput } from '../core/model.js'
import { brace, relaunch, ropeNames, techniques } from '../content/techniques.js'
import { equipment, performance, roster } from '../content/catalog.js'

export interface Stats {
  actions: number
  damage: number
  counter: number
  assists: number
  spinSpent: number
  spinLost: number
  combos: number
  comboAttempts: number
  misses: number
  perfect: number
  used: Record<string, number>
}
export interface Fighter {
  id: string
  side: Side
  slot: number
  build: Build
  gear: Performance
  maxSpirit: number
  spirit: number
  maxSpin: number
  spin: number
  rage: number
  rope: Rope
  cycle: number
  gauge: number
  speed: number
  combo: number
  guard: number
  retort: number
  pressure: number
  pressureTurns: number
  renew: number
  focus: number
  partner?: string
  lastMove?: string
  stats: Stats
}
export interface Change {
  id: string
  spirit: number
  spin: number
  gauge: number
  rage: number
}
export interface Action {
  index: number
  actor: string
  move: string
  targets: string[]
  grade: Grade
  linked: boolean
  beforeRope: Rope
  afterRope: Rope
  rotation: number
  changes: Change[]
  notes: string[]
  joined: string[]
  exits: string[]
  tactic?: string
}
export interface Battle {
  config: MatchConfig
  fighters: Fighter[]
  active: string[]
  current: string | null
  rng: number
  actions: Action[]
  commands: Command[]
  winner: Side | 'draw' | null
  judged: boolean
}
export interface Choice {
  move: Technique
  targets: Fighter[]
  cost: number
  grade: Grade
  risk: number
  score: number
  reason: string
}

const gradeMultiplier: Record<Grade, number> = { 完美:1.21,优秀:1.09,成功:1,不稳定:.73,失误:.12 }
const gradeConviction: Record<Grade, number> = { 完美:18,优秀:15,成功:12,不稳定:7,失误:2 }
const comboKinds = new Set(['连携','攻势','干扰','绝技'])

function makeFighter(build: Build, side: Side, slot: number, cfg: MatchConfig): Fighter {
  const who = roster[build.athlete]
  const gear = performance(build)
  // 旧续档需要沿用原数值，保证已有指令仍能按原顺序复现。
  const seat = cfg.formation ? position(cfg.mode,slot) : undefined
  const growth = cfg.formation ? (level(build)-1)*2 : 0
  const maxSpirit = Math.round((cfg.mode === 'team' ? 194 : 263) + (who.composure - 70) * .65 + build.training * 3) + growth + (seat?.spirit ?? 0)
  const maxSpin = Math.round(clamp(79 + gear.spin * .26, 89, 111))
  return {
    id:side+'-'+slot,side,slot,build,gear,maxSpirit,spirit:maxSpirit,maxSpin,spin:maxSpin,
    rage:(cfg.rule === 'crowd' ? 20 : 0) + (seat?.rage ?? 0), rope:'free',cycle:1,
    gauge:15 + (cfg.event === 'school' && side === 0 ? 23 : 0) + (build.passive === 'footwork' ? 9 : 0) + (cfg.rule === 'fresh' ? 22 : 0) - slot * 3,
    speed:Math.max(35,who.speed + (gear.agility - 70) * .22),
    combo:0,guard:0,retort:0,pressure:cfg.rule === 'overtime' ? 12 : 0,
    pressureTurns:cfg.rule === 'overtime' ? 2 : 0, renew:0,focus:0,
    stats:{actions:0,damage:0,counter:0,assists:0,spinSpent:0,spinLost:0,combos:0,comboAttempts:0,misses:0,perfect:0,used:{}},
  }
}

export function createBattle(config: MatchConfig): Battle {
  const expected = config.mode === 'duel' ? 1 : config.mode === 'team' && config.teams[0]?.length === 5 ? 5 : 3
  if (config.teams.length !== 2 || config.teams.some(team => team.length !== expected)) throw new Error('赛制与阵容人数不符。')
  const cfg = structuredClone(config)
  const fighters = cfg.teams.flatMap((team, side) => team.map((build, slot) => makeFighter(build, side as Side, slot, cfg)))
  const active = fighters.filter(f => cfg.mode !== 'relay' || f.slot === 0).map(f => f.id)
  const battle: Battle = {config:cfg,fighters,active,current:null,rng:cfg.seed >>> 0,actions:[],commands:[],winner:null,judged:false}
  advance(battle)
  return battle
}

export const fighterById = (battle: Battle, id: string) => battle.fighters.find(fighter => fighter.id === id)!
export const activeFighters = (battle: Battle) => battle.fighters.filter(fighter => battle.active.includes(fighter.id) && fighter.spirit > 0)
const arrival = (fighter: Fighter) => Math.max(0, 100 - fighter.gauge) / fighter.speed

export function turnOrder(battle: Battle, limit = 7): Fighter[] {
  if (!battle.current) return []
  const active = activeFighters(battle).map(fighter => ({fighter, at:arrival(fighter)}))
  const order: Fighter[] = [fighterById(battle,battle.current)]
  const ready = active.find(entry => entry.fighter.id === battle.current)
  if (ready) ready.at = 100 / ready.fighter.speed
  while (order.length < limit && active.length) {
    active.sort((a,b) => a.at - b.at || compareFighters(a.fighter,b.fighter))
    const head = active[0]
    order.push(head.fighter)
    head.at += 100 / head.fighter.speed
  }
  return order
}
const compareFighters = (a: Fighter, b: Fighter) => b.speed - a.speed || a.side - b.side || a.slot - b.slot
function advance(battle: Battle) {
  const active = activeFighters(battle)
  active.sort((a,b) => arrival(a) - arrival(b) || compareFighters(a,b))
  const first = active[0]
  const dt = arrival(first)
  for (const fighter of active) fighter.gauge = Math.min(115, fighter.gauge + dt * fighter.speed)
  first.gauge = Math.max(100, first.gauge)
  battle.current = first.id
}
function nextRandom(battle: Battle) {
  // 普通线性同余生成器只服务于对局复现。
  battle.rng = (Math.imul(battle.rng,1664525) + 1013904223) >>> 0
  return battle.rng / 4294967296
}
function gradeFor(value: number): Grade {
  if (value >= 89) return '完美'
  if (value >= 77) return '优秀'
  if (value >= 61) return '成功'
  if (value >= 50) return '不稳定'
  return '失误'
}
function rotationLoss(actor: Fighter) {
  const airborne = actor.rope === 'off' || actor.rope === 'air'
  const base = Math.max(2,7 - Math.floor((actor.gear.spin - 53) / 12))
  return Math.max(1,base + (airborne ? 2 : 0) - (actor.renew > 0 ? 3 : 0) - (actor.build.passive === 'bearing' ? 2 : 0))
}
function costFor(actor: Fighter, move: Technique) {
  if (!move.cost) return 0
  return Math.max(1, move.cost - Math.max(0, Math.floor((actor.gear.agility - 68) / 12)))
}
function isLink(actor: Fighter, move: Technique) {
  return actor.combo > 0 && actor.rope !== 'free' && actor.rope !== 'rest' && comboKinds.has(move.kind)
}
function quality(battle: Battle, actor: Fighter, move: Technique) {
  if (move === relaunch || move === brace) return 88
  const who = roster[actor.build.athlete]
  const opposed = activeFighters(battle).filter(f => f.side !== actor.side)
  const adapted = who.trait === 'read' && opposed.some(f => f.lastMove && f.stats.used[f.lastMove] >= 2)
  const calibrated = who.trait === 'focus' && (actor.rope === 'dual' || actor.rope === 'cross')
  const familiar = who.style === equipment[actor.build.yoyo].style
  const pressure = actor.pressure * (actor.build.passive === 'poise' ? .45 : 1)
  return 75 + (who.technique - 65) * .42 + (who.control - 65) * .23 + (who.stability - 65) * .3
    + (actor.gear.stability - 70) * .34 + (actor.gear.control - 70) * .18
    + (actor.spin / actor.maxSpin - .5) * 28 + (familiar ? 3 : -5)
    + (isLink(actor,move) ? Math.min(9, actor.combo * 3 + 2) : 0)
    + (actor.focus > 0 ? 8 : 0) + (calibrated ? 7 : 0) + (adapted ? 5 : 0)
    + (actor.build.passive === 'firm' ? 4 : 0) + actor.build.training * 1.2 + (actor.build.practice[move.id] ?? 0) * 2
    - move.difficulty - pressure * (1 - who.composure * .003)
}

export function choices(battle: Battle): Choice[] {
  if (!battle.current || battle.winner !== null) return []
  const actor = fighterById(battle,battle.current)
  const active = activeFighters(battle)
  const gear = equipment[actor.build.yoyo]
  const special = roster[actor.build.athlete].signature
  const configured = actor.build.moves.filter(id => techniques[id]?.tier)
  const moves = [...new Set([...configured,special,brace.id,relaunch.id])].map(id => techniques[id]).filter(Boolean)
  return moves.map(move => {
    const cost = costFor(actor,move)
    const score = quality(battle,actor,move)
    const risk = move === relaunch || move === brace ? 0 : clamp((58 - score) / 16 * 100, 0, 100)
    const targets = move.target === 'self' ? [actor]
      : active.filter(f => move.target === 'ally' ? f.side === actor.side : f.side !== actor.side)
    let reason = ''
    if (move.style !== 'any' && move.style !== gear.style) reason = '当前悠悠球流派不兼容'
    else if (actor.rope === 'rest' && move !== relaunch) reason = '旋转耗尽，请收球重抛'
    else if (move.signature && actor.build.signatureEnabled === false) reason = '未装备绝技'
    else if (move.signature && actor.rage < 60) reason = '需要 60 点斗志'
    else if (move.from !== 'any' && !move.from.includes(actor.rope)) reason = '需要 ' + move.from.map(rope => ropeNames[rope]).join(' / ')
    else if (actor.spin < Math.max(move.min,cost)) reason = '需要 ' + Math.max(move.min,cost) + ' 点转速'
    return {move,targets,cost,grade:gradeFor(score),risk,score,reason}
  })
}
function makeRows(battle: Battle): Change[] {
  return battle.fighters.map(f => ({id:f.id,spirit:f.spirit,spin:f.spin,gauge:f.gauge,rage:f.rage}))
}
function loseSpin(fighter: Fighter, amount: number) {
  fighter.spin = Math.max(0,fighter.spin - amount)
  if (fighter.spin === 0) {
    fighter.rope = 'rest'
    fighter.combo = 0
  }
}
function addRage(fighter: Fighter, amount: number) {
  fighter.rage = clamp(fighter.rage + amount, 0, 100)
}
function spiritLoss(fighter: Fighter, amount: number) {
  const loss = Math.min(fighter.spirit,Math.max(0,Math.round(amount)))
  fighter.spirit -= loss
  return loss
}
function applyGuard(actor: Fighter, target: Fighter, strike: number, battle: Battle, notes: string[]) {
  const received = strike * (1 - target.guard / 100)
  if (target.retort > 0 && target.spin > 0 && actor.spirit > 0) {
    const talented = roster[target.build.athlete].trait === 'catch'
    const counter = spiritLoss(actor,target.retort + (talented ? 7 : 0))
    loseSpin(target,Math.min(4,target.spin))
    target.stats.damage += counter
    target.stats.counter += counter
    addRage(target,talented ? 11 : 7)
    notes.push(roster[target.build.athlete].name + ' 反击，削弱 ' + counter + ' 气势')
  } else if (target.guard > 0) {
    notes.push(roster[target.build.athlete].name + ' 的稳绳减轻了压制')
  }
  if (target.guard > 0 || target.retort > 0) {
    target.guard = 0
    target.retort = 0
  }
  if (battle.config.mode === 'team' && received > 0) {
    const linkedAlly = activeFighters(battle).find(fighter => fighter.side === target.side && fighter.id !== target.id && fighter.focus > 0)
    if (linkedAlly) addRage(linkedAlly,2)
  }
  return received
}

function applyTechnique(battle: Battle, actor: Fighter, selected: Choice, targets: Fighter[], grade: Grade, linked: boolean, notes: string[]) {
  const {move,cost} = selected
  const effect = move.effect
  const who = roster[actor.build.athlete]
  const factor = gradeMultiplier[grade]
  const failure = grade === '失误'
  const spinBefore = actor.spin
  const wear = Math.min(spinBefore,rotationLoss(actor))
  actor.stats.spinSpent += Math.min(spinBefore,cost)
  actor.stats.spinLost += Math.min(Math.max(0,spinBefore - cost),wear)
  actor.spin = Math.max(0,spinBefore - cost - wear)
  if (move.to && !failure) actor.rope = move.to
  if (failure) {
    actor.rope = 'free'
    if (equipment[actor.build.yoyo].style === '4A') actor.spin = 0
    else actor.spin = Math.max(0,actor.spin - 6)
    notes.push(who.name + ' 的绳位脱落，连携中断')
  }
  if (move === brace) actor.pressure = Math.max(0,actor.pressure - 12)
  if (effect.renew && !failure) actor.renew = Math.max(actor.renew,effect.renew + 1)
  if (effect.advance && !failure) actor.gauge = Math.min(99,actor.gauge + Math.round(effect.advance * Math.min(factor,1)))
  if (who.trait === 'rhythm' && (effect.hits ?? 0) > 1 && !failure) actor.gauge = Math.min(99,actor.gauge + 5)
  if (effect.guard && !failure) actor.guard = Math.round(effect.guard * Math.min(1,factor))
  if (effect.retort && !failure) actor.retort = effect.retort
  if (effect.focus && move.target !== 'ally' && !failure) actor.focus = effect.focus + 1
  if (effect.spin && move.target !== 'ally' && !failure) actor.spin = Math.min(actor.maxSpin,actor.spin + effect.spin)
  if (move.target === 'ally' && !failure) {
    const target = targets[0]
    const improvement = Math.round((effect.relay ?? 0) * Math.min(1,factor))
    target.gauge = Math.min(112,target.gauge + improvement)
    if (target.rope !== 'rest') target.spin = Math.min(target.maxSpin,target.spin + (effect.spin ?? 0))
    target.focus = Math.max(target.focus,(effect.focus ?? 0) + (target.id === actor.id ? 1 : 0))
    if (actor.id !== target.id) target.partner = actor.id
    actor.stats.assists += 1
    notes.push(roster[target.build.athlete].name + ' 接到节拍，行动条推进 ' + improvement + '%')
  }
  if (effect.power) {
    for (const target of targets) {
      const guardPenalty = !failure && target.guard > 0 ? effect.punish ?? 0 : 0
      const bonus = linked && !failure ? Math.min(9,actor.combo * (who.trait === 'press' ? 3 : 2)) : 0
      const strike = (effect.power + bonus) * factor * (1 + (who.burst + actor.gear.burst - 140) * .0028) + guardPenalty
      const boost = battle.config.formation ? powerBonus(battle.config.mode,actor.slot,actor.build,target.build) : 0
      const hit = strike * (1 + boost / 100)
      if (battle.config.formation && advantage(actor.build,target.build)) notes.push('流派克制 · 对'+roster[target.build.athlete].name+'伤害 +15%')
      const received = failure ? hit : applyGuard(actor,target,hit,battle,notes)
      const damage = spiritLoss(target,received)
      actor.stats.damage += damage
      // 接拍后首次成功进攻会触发一次耗转追击，队友出局或失速即失效。
      if (!failure && actor.partner && target.spirit > 0) {
        const partner = fighterById(battle,actor.partner)
        actor.partner = undefined
        if (partner.spirit > 0 && partner.spin >= 6 && partner.side === actor.side) {
          const bonus = spiritLoss(target,linked ? 21 : 14)
          loseSpin(partner,6)
          partner.stats.spinSpent += 6
          partner.stats.damage += bonus
          addRage(partner,5)
          notes.push(roster[partner.build.athlete].name + ' 接拍追击，削弱 ' + bonus + ' 气势')
        }
      }
      if (!failure && damage > 0) addRage(target,Math.min(8,Math.floor(damage / 7)))
      if (!failure) {
        if (effect.delay) target.gauge = Math.max(0,target.gauge - Math.round((effect.delay + (who.trait === 'feint' ? 5 : 0)) * Math.min(1,factor)))
        if (effect.spinDrain) loseSpin(target,Math.round(effect.spinDrain * Math.min(1,factor)))
        if (effect.pressure) {
          target.pressure = Math.min(24,Math.max(effect.pressure,target.pressure) + (grade === '完美' ? 3 : 0))
          target.pressureTurns = 2
        }
      }
    }
  }
  if (actor.renew > 0) actor.renew -= 1
  if (actor.focus > 0) actor.focus -= 1
  if (actor.pressureTurns > 0) {
    actor.pressureTurns -= 1
    if (!actor.pressureTurns) actor.pressure = 0
    else if (actor.build.passive === 'poise') actor.pressure = Math.max(0,actor.pressure - 6)
  }
  if (actor.spin === 0) {
    actor.rope = 'rest'
    notes.push(who.name + ' 的旋转周期结束')
  }
}

function settleLineup(battle: Battle, action: Action) {
  const previouslyActive = battle.active.map(id => fighterById(battle,id))
  action.exits = previouslyActive.filter(fighter => fighter.spirit <= 0).map(fighter => fighter.id)
  battle.active = previouslyActive.filter(fighter => fighter.spirit > 0).map(fighter => fighter.id)
  for (const side of [0,1] as const) {
    if (battle.config.mode !== 'relay' || activeFighters(battle).some(fighter => fighter.side === side)) continue
    const next = battle.fighters.find(fighter => fighter.side === side && fighter.spirit > 0)
    if (!next) continue
    next.gauge = Math.max(next.gauge,58)
    battle.active.push(next.id)
    action.joined.push(next.id)
    action.notes.push(roster[next.build.athlete].name + ' 接替登场')
  }
  const alive = ([0,1] as const).map(side => battle.fighters.some(fighter => fighter.side === side && fighter.spirit > 0))
  if (!alive[0] || !alive[1]) battle.winner = alive[0] === alive[1] ? 'draw' : alive[0] ? 0 : 1
  const limit = battle.config.mode === 'duel' ? 72 : 132
  if (battle.winner === null && battle.actions.length >= limit) {
    const scores = [0,1].map(side => battle.fighters.filter(f => f.side === side).reduce((total,f) => total + f.spirit / f.maxSpirit,0))
    battle.winner = Math.abs(scores[0] - scores[1]) < .001 ? 'draw' : scores[0] > scores[1] ? 0 : 1
    battle.judged = true
    action.notes.push('到达行动上限，裁判按全队剩余气势比例判定')
  }
  if (battle.winner === null) advance(battle)
  else battle.current = null
}

export function acceptInput(battle: Battle, input: TurnInput, tactic?: string) {
  if (input.actionIndex !== battle.actions.length || input.actor !== battle.current) {
    throw new Error('这条指令已过期。')
  }
  return applyCommand(battle,input.command,tactic)
}

export function applyCommand(battle: Battle, command: Command, tactic?: string): Action {
  const selected = choices(battle).find(choice => choice.move.id === command.move)
  if (!selected || selected.reason || !selected.targets.some(target => target.id === command.target)) {
    throw new Error(selected?.reason || '当前指令或目标无效。')
  }
  const actor = fighterById(battle,battle.current!)
  const move = selected.move
  const targets = move.target === 'all' ? selected.targets : selected.targets.filter(target => target.id === command.target)
  const before = makeRows(battle)
  const linked = isLink(actor,move)
  const grade = move === relaunch || move === brace ? '成功' : gradeFor(selected.score + (nextRandom(battle) - .5) * 16)
  const notes: string[] = []
  const beforeRope = actor.rope
  actor.gauge = Math.max(0,actor.gauge - 100)
  actor.guard = 0
  actor.retort = 0
  actor.stats.actions += 1
  actor.stats.used[move.id] = (actor.stats.used[move.id] ?? 0) + 1
  if (linked) actor.stats.comboAttempts += 1
  if (grade === '失误') actor.stats.misses += 1
  if (grade === '完美') actor.stats.perfect += 1
  if (move.signature) {
    actor.rage -= 60
    if (battle.config.queuedSpecials) battle.config.queuedSpecials = battle.config.queuedSpecials.filter(id=>id!==actor.id)
  }
  if (move === relaunch) {
    actor.spin = actor.maxSpin
    actor.rope = 'free'
    actor.combo = 0
    actor.pressure = 0
    actor.pressureTurns = 0
    actor.partner = undefined
    actor.focus = 0
    actor.renew = 0
    actor.cycle += 1
    actor.gauge += clamp(Math.round((actor.gear.recovery - 52) * .76),0,43)
    notes.push('开启第 ' + actor.cycle + ' 个旋转周期')
  } else {
    applyTechnique(battle,actor,selected,targets,grade,linked,notes)
    const comboSuccess = linked && grade !== '失误' && grade !== '不稳定'
    if (comboSuccess) actor.stats.combos += 1
    if (move.to && actor.rope !== 'rest' && grade !== '失误' && grade !== '不稳定') actor.combo += 1
    if (actor.rope === 'free' || actor.rope === 'rest' || grade === '不稳定' || grade === '失误') actor.combo = 0
    addRage(actor, move === brace ? 8 : (move.signature ? 0 : gradeConviction[grade]) + (comboSuccess ? actor.build.passive === 'tempo' ? 9 : 5 : 0) + (move.effect.rage ?? 0))
  }
  actor.lastMove = move.id
  const after = makeRows(battle)
  const action: Action = {
    index:battle.actions.length + 1,actor:actor.id,move:move.id,targets:targets.map(target => target.id),grade,
    linked:linked && grade !== '失误' && grade !== '不稳定',beforeRope,afterRope:actor.rope,rotation:actor.spin,
    changes:after.map((row,i) => ({id:row.id,spirit:row.spirit-before[i].spirit,spin:row.spin-before[i].spin,gauge:row.gauge-before[i].gauge,rage:row.rage-before[i].rage})),
    notes,joined:[],exits:[],tactic,
  }
  battle.actions.push(action)
  battle.commands.push({...command})
  settleLineup(battle,action)
  return action
}

