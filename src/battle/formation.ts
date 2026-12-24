import { styles } from '../core/model.js'
import type { Build, Mode, Style } from '../core/model.js'
import { equipment } from '../content/catalog.js'

export const experienceStep = 100
export const experienceCap = 900
export const level = (build:Build) => 1 + Math.floor((build.experience ?? 0) / experienceStep)

// 席位顺序与画面从己方底线到中线的三个落点一致。
const seats = [
  {name:'后排主攻',bonus:'招式伤害 +12%',power:12,rage:0,spirit:0},
  {name:'中场蓄势',bonus:'开场斗志 +20',power:0,rage:20,spirit:0},
  {name:'前排稳守',bonus:'气势上限 +36',power:0,rage:0,spirit:36},
]
export function position(mode:Mode, slot:number) {
  if (mode === 'team' && seats[slot]) return seats[slot]
  const name = mode==='duel' ? '首席' : mode==='relay' ? ['首发','接力','压轴'][slot] : '席位 '+(slot+1)
  return {name,bonus:'',power:0,rage:0,spirit:0}
}

export const beats = (style:Style) => styles[(styles.indexOf(style) + 1) % styles.length]
export const counterStyle = (style:Style) => styles[(styles.indexOf(style) + styles.length - 1) % styles.length]
export const styleOf = (build:Build) => equipment[build.yoyo].style
export function advantage(actor:Build,target:Build) {
  return beats(styleOf(actor)) === styleOf(target) ? 15 : 0
}

export function powerBonus(mode:Mode,slot:number,actor:Build,target:Build) {
  return position(mode,slot).power + level(actor) - 1 + advantage(actor,target)
}
