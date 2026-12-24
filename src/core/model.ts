export const styles = ['1A', '2A', '3A', '4A', '5A'] as const
export type Style = typeof styles[number]
export type Side = 0 | 1
export type Mode = 'duel' | 'team' | 'relay'
export type ArenaId = 'campus' | 'club' | 'stadium'
export type Rope = 'rest' | 'free' | 'mount' | 'cross' | 'wrap' | 'loop' | 'sync' | 'dual' | 'off' | 'air' | 'weight' | 'orbit'
export type Trait = 'press' | 'rhythm' | 'focus' | 'catch' | 'feint' | 'read'
export type Personality = 'attack' | 'combo' | 'safe' | 'counter' | 'burst' | 'adapt'
export type TechniqueKind = '基础' | '攻势' | '连携' | '续转' | '防守' | '干扰' | '支援' | '绝技'
export type Shape = 'throw' | 'sleeper' | 'triangle' | 'weave' | 'loop' | 'duet' | 'toss' | 'orbit' | 'recover' | 'guard' | 'finale'
export type Target = 'enemy' | 'all' | 'self' | 'ally'
export type Grade = '完美' | '优秀' | '成功' | '不稳定' | '失误'
export type ModuleSlot = 'shell' | 'bearing' | 'string' | 'weight' | 'response'
export type Passive = 'footwork' | 'bearing' | 'tempo' | 'firm' | 'poise'
export type MatchRule = 'standard' | 'fresh' | 'crowd' | 'overtime'
export type TargetPolicy = 'weak' | 'threat' | 'front'
export type StrategyCondition = 'always' | 'lowSpin' | 'finish' | 'combo' | 'allyDanger' | 'guarded'
export type StrategyAction = 'relaunch' | 'combo' | 'ultimate' | 'attack' | 'defend' | 'support' | 'favorite'

export interface Technique {
  id: string
  name: string
  style: Style | 'any'
  kind: TechniqueKind
  from: readonly Rope[] | 'any'
  to?: Rope
  min: number
  cost: number
  difficulty: number
  target: Target
  shape: Shape
  effect: {
    power?: number
    hits?: number
    spin?: number
    guard?: number
    retort?: number
    pressure?: number
    delay?: number
    advance?: number
    spinDrain?: number
    renew?: number
    relay?: number
    focus?: number
    punish?: number
    rage?: number
  }
  text: string
  tier?: number
  signature?: boolean
}
export interface Athlete {
  id: string
  name: string
  nickname: string
  style: Style
  color: string
  bio: string
  quote: string
  control: number
  technique: number
  burst: number
  speed: number
  stability: number
  composure: number
  trait: Trait
  talent: string
  talentText: string
  personality: Personality
  signature: string
}
export interface Performance {
  spin: number
  stability: number
  recovery: number
  control: number
  agility: number
  burst: number
}
export interface Yoyo {
  id: string
  name: string
  style: Style
  color: string
  performance: Performance
  text: string
  index: number
  unlock: number
}
export interface Module {
  id: string
  slot: ModuleSlot
  name: string
  text: string
  boost: Partial<Performance>
  unlock: number
}
export interface StrategyRule {
  when: StrategyCondition
  action: StrategyAction
  threshold: number
  weight: number
  move?: string
}
export interface Strategy {
  risk: number
  target: TargetPolicy
  hold: number
  rules: StrategyRule[]
}
export interface Build {
  athlete: string
  yoyo: string
  modules: Partial<Record<ModuleSlot, string>>
  moves: string[]
  signatureEnabled?: boolean
  passive: Passive
  experience?: number
  training: number
  practice: Record<string, number>
  strategy: Strategy
}
export interface MatchConfig {
  id: string
  seed: number
  mode: Mode
  arena: ArenaId
  rule: MatchRule
  teams: [Build[], Build[]]
  event?: string
  heat?: number
  auto?: boolean
  formation?: boolean
  holdSpecial?: boolean
  queuedSpecials?: string[]
}
// 联网指令可附带行动序号，节奏玩法可在输入层提供拍点。基础赛制只接收校验过的指令。
export interface TurnInput {
  actionIndex: number
  actor: string
  command: Command
  beatOffsetMs?: number
}
export interface Command {
  move: string
  target: string
}
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
