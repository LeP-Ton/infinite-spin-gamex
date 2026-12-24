import { experienceCap, level } from '../battle/formation.js'
import { clamp } from '../core/model.js'
import type { ArenaId, Build, Command, MatchConfig, Mode, ModuleSlot, Passive, Strategy, StrategyRule } from '../core/model.js'
import type { Battle } from '../battle/engine.js'
import { arenas, athletes, defaultStrategy, equipment, leagues, modes, moduleById, passives, roster, ruleNames, slots, stockBuild } from '../content/catalog.js'
import { commons, techniques } from '../content/techniques.js'
import { conditions, priorities, targetPolicies } from '../ai/strategy.js'

export interface Settings { volume:number; motion:boolean; speed:number }
export interface Profile {
  version:1
  credits:number
  wins:Record<string,number>
  record:{won:number;lost:number;draw:number}
  lineup:string[]
  builds:Record<string,Build>
  freeBuilds:Record<string,Build>
  opponents:Record<string,Build>
  learned:string[]
  credited:string[]
  settings:Settings
}
export interface Checkpoint { config:MatchConfig; commands:Command[] }
export interface Growth { athlete:string; gained:number; before:number; after:number; experience:number }
export interface Reward { growth:Growth[]; credits:number; firstClear:boolean; title:string; unlocks:string; practice:string[] }
export const profileKey = 'gamex.infinite-spin.profile.v1'
export const checkpointKey = 'gamex.infinite-spin.match.v1'

const stockProfile = (): Profile => ({
  version:1,credits:180,wins:{},record:{won:0,lost:0,draw:0},lineup:['lin','su','qi'],
  builds:Object.fromEntries(athletes.map(athlete => [athlete.id,stockBuild(athlete.id)])),
  freeBuilds:Object.fromEntries(athletes.map(athlete => [athlete.id,stockBuild(athlete.id,true)])),
  opponents:Object.fromEntries(athletes.map(athlete => [athlete.id,stockBuild(athlete.id,true)])),
  learned:commons.filter(move => move.tier === 1).map(move => move.id),credited:[],
  settings:{volume:55,motion:true,speed:1},
})
const obj = (value:unknown): Record<string,unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string,unknown> : {}
const num = (value:unknown,lo:number,hi:number,fallback:number) => typeof value === 'number' && Number.isFinite(value) ? clamp(Math.round(value),lo,hi) : fallback
const ids = (value:unknown) => Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
const own = (table:object,id:unknown): id is string => typeof id === 'string' && Object.hasOwn(table,id)
const unique = (values:string[]) => [...new Set(values)]

export function cleanStrategy(value:unknown): Strategy {
  const entry = obj(value)
  const defaults = defaultStrategy()
  return {
    risk:num(entry.risk,0,100,defaults.risk),
    target:own(targetPolicies,entry.target) ? entry.target as Strategy['target'] : defaults.target,
    hold:num(entry.hold,0,100,defaults.hold),
    rules:Array.isArray(entry.rules) ? entry.rules.slice(0,6).map(obj).flatMap(rule => {
      if (!own(conditions,rule.when) || !own(priorities,rule.action)) return []
      return [{
        when:rule.when as StrategyRule['when'],action:rule.action as StrategyRule['action'],
        threshold:num(rule.threshold,0,100,25),weight:num(rule.weight,0,100,30),
        ...(own(techniques,rule.move) ? {move:rule.move} : {}),
      }]
    }) : defaults.rules,
  }
}

function cleanBuild(value:unknown,id:string, fallback:Build) {
  const entry = obj(value)
  const yoyo = own(equipment,entry.yoyo) ? entry.yoyo : fallback.yoyo
  const style = equipment[yoyo].style
  const mods = obj(entry.modules)
  const modules = Object.fromEntries(Object.keys(slots).flatMap(slot => {
    const mod = mods[slot]
    return own(moduleById,mod) && moduleById[mod].slot === slot ? [[slot,mod]] : []
  }))
  const owned = ids(entry.moves).filter(move => own(techniques,move) && techniques[move].style === style && !techniques[move].signature)
  const moves = unique(owned).slice(0,4)
  if (!moves.length) {
    const list = fallback.yoyo === yoyo ? fallback.moves : commons.filter(move => move.style === style && move.tier === 1).map(move => move.id)
    moves.push(...list.slice(0,4))
  }
  const practice = obj(entry.practice)
  return {
    athlete:id,yoyo,modules,moves,...(entry.signatureEnabled===false ? {signatureEnabled:false} : {}),passive:own(passives,entry.passive) ? entry.passive as Passive : fallback.passive,
    ...(entry.experience ? {experience:num(entry.experience,0,experienceCap,0)} : {}),
    training:num(entry.training,0,5,fallback.training),practice:Object.fromEntries(commons.flatMap(move => {
      const level = num(practice[move.id],0,3,0)
      return level > 0 ? [[move.id,level]] : []
    })),strategy:cleanStrategy(entry.strategy),
  } satisfies Build
}

export function parseProfile(data:string): Profile {
  const value:unknown = JSON.parse(data)
  const entry = obj(value)
  if (entry.version !== 1 || !entry.builds || !entry.lineup || typeof entry.credits !== 'number') throw new Error('无法识别这份无限火力存档。')
  const base = stockProfile()
  const record = obj(entry.record)
  const wins = obj(entry.wins)
  const settings = obj(entry.settings)
  const leagueWins = Object.fromEntries(leagues.map(league => [league.id,num(wins[league.id],0,league.opponents.length,0)]))
  const rank = leagues.findIndex(league => leagueWins[league.id] < league.opponents.length)
  if (rank >= 0) {
    for (const future of leagues.slice(rank+1)) leagueWins[future.id] = 0
  }
  const completed = rank === -1 ? leagues.length : rank
  const allowed = availableAthletes(completed)
  const lineup = unique([...ids(entry.lineup).filter(id => allowed.includes(id)),...base.lineup]).slice(0,3)
  const learned = unique([...base.learned,...ids(entry.learned).filter(id => {
    const move = Object.hasOwn(techniques,id) ? techniques[id] : undefined
    return move?.tier && move.tier <= techniqueTier(completed)
  })])
  const builds = Object.fromEntries(athletes.map(who => {
    const build = cleanBuild(obj(entry.builds)[who.id],who.id,base.builds[who.id])
    if (equipment[build.yoyo].unlock > completed) swapYoyo(build,base.builds[who.id].yoyo,learned)
    for (const [slot,mod] of Object.entries(build.modules)) {
      if (moduleById[mod].unlock > completed) delete build.modules[slot as ModuleSlot]
    }
    build.moves = build.moves.filter(id => learned.includes(id))
    if (!build.moves.length) swapYoyo(build,build.yoyo,learned)
    return [who.id,build]
  }))
  return {
    version:1,credits:num(entry.credits,0,999999,180),wins:leagueWins,lineup,learned,builds,
    record:{won:num(record.won,0,99999,0),lost:num(record.lost,0,99999,0),draw:num(record.draw,0,99999,0)},
    freeBuilds:Object.fromEntries(athletes.map(who => [who.id,cleanBuild(obj(entry.freeBuilds)[who.id],who.id,base.freeBuilds[who.id])])),
    credited:ids(entry.credited).slice(-40),
    opponents:Object.fromEntries(athletes.map(who => {
      const saved = obj(entry.opponents ?? entry.freeBuilds)[who.id]
      return [who.id,cleanBuild(saved,who.id,base.opponents[who.id])]
    })),
    settings:{volume:num(settings.volume,0,100,55),motion:typeof settings.motion === 'boolean' ? settings.motion : true,
      speed:[1,2,3].includes(Number(settings.speed)) ? Number(settings.speed) : 1},
  }
}
export function loadProfile(storage: Storage | undefined) {
  if (!storage) return {profile:stockProfile(),recovered:false}
  for (const key of [profileKey,profileKey + '.backup']) {
    const data = storage.getItem(key)
    if (!data) continue
    try { return {profile:parseProfile(data),recovered:key !== profileKey} } catch { /* 先尝试上一份可读存档。 */ }
  }
  return {profile:stockProfile(),recovered:false}
}
export function saveProfile(storage: Storage, profile: Profile) {
  const value = JSON.stringify(profile)
  const previous = storage.getItem(profileKey)
  if (previous && previous !== value) {
    try {
      parseProfile(previous)
      storage.setItem(profileKey + '.backup',previous)
    } catch { /* 损坏的主档无需进入备份。 */ }
  }
  storage.setItem(profileKey,value)
}

export const completedLeagues = (profile:Profile) => {
  const rank = leagues.findIndex(league => (profile.wins[league.id] ?? 0) < league.opponents.length)
  return rank === -1 ? leagues.length : rank
}
export const availableAthletes = (rank:number) => ['lin','su','qi',...['fang','bai','ye'].slice(0,Math.max(0,rank - 1))]
export const techniqueTier = (rank:number) => 1 + Number(rank >= 2) + Number(rank >= 3)
export const trainingCost = (build:Build) => 45 + build.training * 25
export const studyCost = (build:Build, move:string) => 26 + (build.practice[move] ?? 0) * 21
export const learnCost = (tier:number) => tier === 2 ? 45 : 70

export function swapYoyo(build:Build, id:string, learned:string[]) {
  const style = equipment[id].style
  const compatible = build.moves.filter(move => techniques[move].style === style && learned.includes(move))
  build.yoyo = id
  build.moves = compatible.length ? compatible
    : commons.filter(move => move.style === style && learned.includes(move.id)).slice(0,4).map(move => move.id)
}
export const newSeed = () => Math.floor(Math.random() * 4294967296)
function matchId(seed:number) { return Date.now().toString(36) + '-' + seed.toString(36) + '-' + Math.random().toString(36).slice(2,7) }

export function createLeagueMatch(profile:Profile, index:number, auto = true): MatchConfig {
  const league = leagues[index]
  if (!league || index > completedLeagues(profile)) throw new Error('请先取得前一届赛事资格。')
  const heat = Math.min(profile.wins[league.id] ?? 0,league.opponents.length - 1)
  const seed = newSeed()
  const opponent = league.opponents[heat].map(id => {
    const build = stockBuild(id,index >= 2)
    if (index >= 3) build.experience = (index-2)*200
    build.training = Math.min(3,Math.floor(index / 2))
    if (index >= 3) build.modules.bearing = 'bearing-ceramic'
    build.strategy.rules = index === 0 && heat === 0
      ? [{when:'lowSpin', action:'relaunch', threshold:44, weight:83}]
      : []
    if (index === 0 && heat === 1 && id === 'fang') build.moves = ['3-frame','3-lattice','3-reseat','3-ribbon']
    return build
  })
  const ours = profile.lineup.slice(0,league.mode === 'duel' ? 1 : 3).map(id => profile.builds[id])
  return {id:matchId(seed),seed,mode:league.mode,rule:league.rule,arena:league.arena,teams:[ours,opponent],event:league.id,heat,auto,formation:true}
}

export function createFreeMatch(profile:Profile, mode:Mode, arena:ArenaId, seed:number, left:string[], right:string[], auto = true): MatchConfig {
  const size = mode === 'duel' ? 1 : 3
  return {
    id:matchId(seed),seed,mode,rule:'standard',arena,
    teams:[left.slice(0,size).map(id => profile.freeBuilds[id]),right.slice(0,size).map(id => profile.opponents[id])],auto,formation:true,
  }
}

export function settle(profile:Profile,battle:Battle): Reward | null {
  const event = leagues.find(league => league.id === battle.config.event)
  if (!event || battle.winner === null || profile.credited.includes(battle.config.id)) return null
  const won = battle.winner === 0
  const filled = profile.wins[event.id] ?? 0
  const advancing = won && filled < event.opponents.length && filled === battle.config.heat
  const firstClear = advancing && filled + 1 === event.opponents.length
  if (advancing) profile.wins[event.id] = filled + 1
  profile.record[won ? 'won' : battle.winner === 'draw' ? 'draw' : 'lost'] += 1
  const credits = won ? Math.round(event.credits * (advancing ? 1 : .62)) + (firstClear ? 45 : 0) : Math.round(event.credits * .27)
  profile.credits = Math.min(999999,profile.credits + credits)
  const practice:string[] = []
  const growth:Growth[] = []
  for (const fighter of battle.fighters.filter(item => item.side === 0)) {
    const build = profile.builds[fighter.build.athlete]
    if (fighter.stats.actions || fighter.spirit < fighter.maxSpirit) {
      const before = level(build)
      const old = build.experience ?? 0
      build.experience = Math.min(experienceCap,old + (won ? (advancing ? 100 : 60) : 40))
      growth.push({athlete:build.athlete,gained:build.experience-old,before,after:level(build),experience:build.experience})
    }
    for (const [id, count] of Object.entries(fighter.stats.used)) {
      if (!techniques[id].tier || count < 2 || (build.practice[id] ?? 0) >= 3) continue
      build.practice[id] = (build.practice[id] ?? 0) + 1
      practice.push(techniques[id].name)
    }
  }
  profile.credited = [...profile.credited.slice(-39),battle.config.id]
  return {growth,credits,firstClear,title:event.name,unlocks:firstClear ? event.unlocks : '',practice}
}

export function readCheckpoint(storage:Storage | undefined): Checkpoint | null {
  if (!storage) return null
  const text = storage.getItem(checkpointKey)
  if (!text) return null
  try {
    const saved = obj(JSON.parse(text))
    const raw = obj(saved.config)
    const id = raw.id
    if (typeof id !== 'string' || !own(modes,raw.mode) || !own(arenas,raw.arena) || !own(ruleNames,raw.rule) ||
      !Array.isArray(raw.teams) || raw.teams.length !== 2 || !Array.isArray(saved.commands) || saved.commands.length > 132) return null
    const mode = raw.mode as Mode
    const teams = raw.teams.map(team => {
      if (!Array.isArray(team) || team.length !== (mode === 'duel' ? 1 : 3)) throw new Error()
      return team.map(entry => {
        const value = obj(entry)
        if (!own(roster,value.athlete)) throw new Error()
        return cleanBuild(value,value.athlete,stockBuild(value.athlete))
      })
    }) as MatchConfig['teams']
    const commands = saved.commands.map(entry => {
      const value = obj(entry)
      if (!own(techniques,value.move) || typeof value.target !== 'string' || !/^[01]-[0-2]$/.test(value.target)) throw new Error()
      return {move:value.move,target:value.target}
    })
    const event = leagues.some(item => item.id === raw.event) ? String(raw.event) : undefined
    return {config:{id,mode,teams,arena:raw.arena as ArenaId,rule:raw.rule as MatchConfig['rule'],
      seed:num(raw.seed,0,4294967295,0),event,heat:num(raw.heat,0,1,0),auto:event ? true : raw.auto !== false,
      formation:raw.formation === true,holdSpecial:raw.holdSpecial === true,
      queuedSpecials:unique(ids(raw.queuedSpecials)).filter(id=>/^0-[0-2]$/.test(id))},commands}
  } catch { return null }
}
