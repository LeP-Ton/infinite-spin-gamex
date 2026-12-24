import { powerBonus } from '../battle/formation.js'
import type { Battle, Choice, Fighter } from '../battle/engine.js'
import { activeFighters, choices, fighterById } from '../battle/engine.js'
import { equipment, personalities, roster } from '../content/catalog.js'
import { commons, relaunch } from '../content/techniques.js'
import type { Command, StrategyAction, StrategyCondition, StrategyRule, TargetPolicy } from '../core/model.js'

export const conditions: Record<StrategyCondition,string> = {
  always:'始终',lowSpin:'自身转速 ≤ 百分比',finish:'对手气势 ≤ 百分比',
  combo:'当前可衔接技巧',allyDanger:'友方气势 ≤ 百分比',guarded:'对手处于防守',
}
export const priorities: Record<StrategyAction,string> = {
  relaunch:'收球重抛',combo:'连携 / 终结',ultimate:'专属绝技',
  attack:'压制对手',defend:'稳绳与反击',support:'支援队友',favorite:'指定招式',
}
export const targetPolicies: Record<TargetPolicy,string> = {weak:'锁定最低气势',threat:'锁定最快行动',front:'锁定最前席位'}
const characterWeights = {
  attack:{damage:1.36,link:.77,tempo:.75,defense:.47,spin:.65,risk:.8},
  combo:{damage:1,link:1.8,tempo:.78,defense:.65,spin:1.15,risk:1},
  safe:{damage:.96,link:1,tempo:1.1,defense:.9,spin:1.5,risk:1.62},
  counter:{damage:1,link:.82,tempo:.76,defense:1.82,spin:1.03,risk:1.02},
  burst:{damage:1.1,link:1.33,tempo:.68,defense:.56,spin:1.2,risk:.86},
  adapt:{damage:1.03,link:1,tempo:1.65,defense:.87,spin:1.08,risk:1.07},
}
function hasLink(actor: Fighter, choice: Choice) {
  return actor.rope !== 'free' && actor.rope !== 'rest' && choice.move.from !== 'any'
    && ['连携','攻势','干扰','绝技'].includes(choice.move.kind)
}
function matches(rule: StrategyRule, actor: Fighter, choice: Choice, target: Fighter, enemies: Fighter[], friends: Fighter[]) {
  const e = choice.move.effect
  const eligible: Record<StrategyAction, boolean> = {
    relaunch:choice.move === relaunch,combo:hasLink(actor,choice),ultimate:!!choice.move.signature,
    attack:!!e.power,defend:!!e.guard,support:choice.move.target === 'ally',favorite:choice.move.id === rule.move,
  }
  if (!eligible[rule.action]) return false
  const opponent = target.side === actor.side ? enemies[0] : target
  const friend = choice.move.target === 'ally' ? target : friends[0]
  const test: Record<StrategyCondition, boolean> = {
    always:true,lowSpin:actor.spin / actor.maxSpin * 100 <= rule.threshold,
    finish:!!opponent && opponent.spirit / opponent.maxSpirit * 100 <= rule.threshold,
    combo:actor.combo > 0 && actor.rope !== 'free' && actor.rope !== 'rest',
    allyDanger:!!friend && friend.spirit / friend.maxSpirit * 100 <= rule.threshold,
    guarded:!!opponent && opponent.guard > 0,
  }
  return test[rule.when]
}

export type SpecialPolicy = 'auto' | 'hold' | 'queue'

export function specialPolicy(battle:Battle):SpecialPolicy {
  if (!battle.current || fighterById(battle,battle.current).side !== 0) return 'auto'
  if (battle.config.queuedSpecials?.includes(battle.current)) return 'queue'
  return battle.config.holdSpecial ? 'hold' : 'auto'
}
export function decide(battle: Battle, policy:SpecialPolicy = specialPolicy(battle)): {command: Command; reason: string} {
  const actor = fighterById(battle,battle.current!)
  const who = roster[actor.build.athlete]
  const weights = characterWeights[who.personality]
  const strategy = actor.build.strategy
  const participants = activeFighters(battle)
  const enemies = participants.filter(item => item.side !== actor.side).sort((a,b) => a.spirit - b.spirit || a.slot - b.slot)
  const friends = participants.filter(item => item.side === actor.side).sort((a,b) => a.spirit - b.spirit || a.slot - b.slot)
  const threats = [...enemies].sort((a,b) => (100-a.gauge)/a.speed - (100-b.gauge)/b.speed || a.slot - b.slot)
  const reverse = battle.config.formation && battle.config.mode === 'team'
  const primary = strategy.target === 'weak' ? enemies[0] : strategy.target === 'threat' ? threats[0] : [...enemies].sort((a,b) => reverse ? b.slot-a.slot : a.slot-b.slot)[0]
  const ratio = actor.spin / actor.maxSpin
  const repeatTurns = battle.actions.filter(event => event.actor === actor.id).slice(-3)
  const aggressiveEnemy = battle.actions.filter(event => enemies.some(item => item.id === event.actor))
    .slice(-5).filter(event => event.changes.some(delta => delta.id === actor.id && delta.spirit < -20)).length
  const legal = choices(battle).filter(choice => !choice.reason)
  // 预约不跳过绳位、斗志或旋转校验。未就绪时继续走普通球路。
  const force = policy === 'queue' && legal.some(choice=>choice.move.signature)
  const candidates = legal.filter(({move})=>force ? move.signature : policy !== 'hold' || !move.signature).flatMap(choice => {
    return choice.targets.map(target => {
      const {move} = choice
      const effect = move.effect
      const link = hasLink(actor,choice)
      const expected = choice.grade === '完美' ? 1.16 : choice.grade === '优秀' ? 1.06 : choice.grade === '成功' ? .99 : choice.grade === '不稳定' ? .70 : .30
      const pack = move.target === 'all' ? choice.targets.length : 1
      const guard = target.side !== actor.side && target.guard > 0 ? 1 - target.guard / 120 : 1
      const boost = battle.config.formation ? powerBonus(battle.config.mode,actor.slot,actor.build,target.build) : 0
      const power = (effect.power ?? 0) * expected * guard * (1 + boost / 100)
      let value = power * (1 + (pack - 1) * .48) * weights.damage
      let reason = personalities[who.personality] + '按压制与后续球路评分'
      if (power >= target.spirit && target.side !== actor.side) {
        value += 42
        reason = '压制足以让当前对手出局'
      }
      if (target.id === primary?.id) value += 10
      if (link) value += (8 + Math.min(actor.combo,3) * 2) * weights.link
      if (move.to && move.to !== 'free') {
        const future = commons.filter(item => item.style === equipment[actor.build.yoyo].style && actor.build.moves.includes(item.id)
          && item.from !== 'any' && item.from.includes(move.to!) && item.min <= actor.spin - choice.cost - 3)
        value += Math.min(15,future.length * 5) * weights.link
      }
      value += ((effect.delay ?? 0) * .55 + (effect.advance ?? 0) * .72 + (effect.relay ?? 0) * (target.id === actor.id ? .55 : .9)) * weights.tempo
      value += (effect.spinDrain ?? 0) * (who.personality === 'adapt' && target.spin < 40 ? 1.7 : .5)
      if (effect.guard) value += (effect.guard * .26 + (effect.retort ?? 0) * .9 + aggressiveEnemy * 3.5) * weights.defense
      if (effect.spin) value += (effect.spin * (ratio < .4 ? 1.55 : .32)) * weights.spin
      if (effect.renew) value += (ratio < .55 ? 8 : 3) * weights.spin
      if (effect.focus && target.side === actor.side) value += 10 + (target.gear.stability < 76 ? 5 : 0)
      value -= choice.cost * (ratio > .5 ? .32 : .68) * weights.spin
      value -= choice.risk * (.6 + (100 - strategy.risk) / 85) * weights.risk
      value -= repeatTurns.filter(event => event.move === move.id).length * (move.kind === '防守' ? 29 : 5)
      if (move === relaunch) {
        value += (1 - ratio) ** 2 * 79 + actor.gear.recovery * .12 + actor.pressure * .65 - actor.combo * 3
        if (ratio > .7) value -= 45
        if (actor.rope === 'rest') value += 68
        reason = '当前转速与压制使重抛更有收益'
      }
      if (move.signature && actor.rage < 100 && target.spirit / target.maxSpirit * 100 > strategy.hold) {
        value -= 1000
      }
      if (move.signature && who.personality === 'burst') value += actor.rage >= 85 ? 16 : 2
      if (who.personality === 'adapt' && target.side !== actor.side && target.guard > 0) value += (effect.punish ?? 0) * 1.35
      const rule = strategy.rules.filter(item => matches(item,actor,choice,target,enemies,friends)).sort((a,b) => b.weight - a.weight)[0]
      if (rule && (move !== relaunch || ratio < .86)) {
        value += rule.weight
        reason = '策略命中「' + conditions[rule.when] + '」→ ' + priorities[rule.action]
      }
      return {command:{move:move.id,target:target.id},value,reason}
    })
  })
  candidates.sort((a,b) => b.value - a.value || a.command.move.localeCompare(b.command.move) || a.command.target.localeCompare(b.command.target))
  const chosen = candidates[0]
  return {command:chosen.command,reason:force ? '执行预约绝技' : chosen.reason}
}
