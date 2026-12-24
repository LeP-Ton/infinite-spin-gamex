import { arenas, defaultStrategy, equipment, leagues, modes, moduleById, passives, roster, slots } from './content/catalog.js'
import { commons, techniques } from './content/techniques.js'
import type { ArenaId, Command, MatchConfig, Mode, ModuleSlot, Passive, StrategyAction, StrategyCondition, TargetPolicy } from './core/model.js'
import { clamp } from './core/model.js'
import type { Battle } from './battle/engine.js'
import { simulate } from './simulation/run.js'
import { Sound } from './renderer/sound.js'
import {
  availableAthletes, checkpointKey, completedLeagues, createFreeMatch, createLeagueMatch, learnCost, loadProfile, newSeed,
  parseProfile, profileKey, readCheckpoint, saveProfile, settle, studyCost, swapYoyo, techniqueTier, trainingCost,
} from './progression/profile.js'
import type { Checkpoint, Profile, Reward } from './progression/profile.js'
import { MatchView, battleFrame, resultFrame } from './ui/battle-view.js'
import { formationView } from './ui/formation.js'
import { currentBuild, events, freeView, garageView, header, home, rosterView, tacticsView } from './ui/views.js'
import type { Page, Scope, ViewData } from './ui/views.js'
import { checked, disabled, option } from './ui/html.js'

function readStorage() {
  try {
    const storage = window.localStorage
    storage.getItem(profileKey)
    return storage
  } catch { return undefined }
}
const app = document.querySelector<HTMLDivElement>('#app')!
const dialog = document.querySelector<HTMLDialogElement>('#dialog')!
const toast = document.querySelector<HTMLDivElement>('#toast')!
const sound = new Sound()
const storage = readStorage()
const initial = loadProfile(storage)
const profileViews = ['home','events','roster','garage','tactics','free'] as const
const state:ViewData = {
  profile:initial.profile,scope:'league',athlete:'lin',gear:'flare',move:'1-mount',tab:'moves',
  seat:0,event:Math.min(leagues.length-1,completedLeagues(initial.profile)),
  free:{mode:'duel',arena:'campus',seed:newSeed(),left:['lin','su','qi'],right:['su','fang','bai'],auto:true},
}
let page:Page = 'home'
let checkpoint:Checkpoint|null = readCheckpoint(storage)
let match:MatchView | undefined
let preparing = false
let replaying = false
let pendingMatch:MatchConfig | undefined
let pendingImport:Profile | undefined
let result:{battle:Battle; reward:Reward|null; replay:boolean} | undefined
let dialogResume = false
let toastTimer = 0
let storageWarned = false

function message(text:string) {
  toast.textContent = text
  toast.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(()=>toast.classList.remove('visible'),2600)
}
function failedStorage() {
  if (storageWarned) return
  storageWarned = true
  message('浏览器暂时无法写入本地进度。可在设置中导出存档。')
}
function save() {
  if (!storage) { failedStorage(); return false }
  try { saveProfile(storage,state.profile); return true }
  catch { failedStorage(); return false }
}
function keep(battle:Battle) {
  if (replaying) return
  checkpoint = {config:battle.config,commands:[...battle.commands]}
  if (!storage) { failedStorage(); return }
  try { storage.setItem(checkpointKey,JSON.stringify(checkpoint)) } catch { failedStorage() }
}
function clearCheckpoint() {
  checkpoint = null
  try { storage?.removeItem(checkpointKey) } catch { failedStorage() }
}
function stopMatch() {
  match?.dispose()
  match = undefined
}
function navigate(next:Page) {
  if (!['formation','roster','tactics','garage'].includes(next)) preparing = false
  if (next === 'roster' && (page === 'events' || page === 'home')) pickScope('league')
  if (match) stopMatch()
  page = next
  render()
  window.scrollTo({top:0,behavior:'instant'})
}
function render() {
  const p = state.profile
  if (page === 'home') app.innerHTML = header(page,p)+home(p,checkpoint)
  if (page === 'formation') app.innerHTML = header(page,p)+formationView(state)
  if (page === 'events') app.innerHTML = header(page,p)+events(state)
  if (page === 'roster') app.innerHTML = header(page,p)+rosterView(state)
  if (page === 'garage') app.innerHTML = header(page,p)+garageView(state)
  if (page === 'tactics') app.innerHTML = header(page,p)+tacticsView(state)
  if (page === 'free') app.innerHTML = header(page,p)+freeView(state)
  if (preparing && page!=='formation') {
    app.querySelector('.page-title')?.insertAdjacentHTML('beforeend','<button class="btn primary" data-action="return-prep">返回布阵 →</button>')
  }
  if (page === 'result' && result) app.innerHTML = header(page,p)+resultFrame(result.battle,result.reward,result.replay)
}
function commit() { save(); render() }
function pickAthlete(id:string) {
  state.athlete = id
  state.gear = currentBuild(state).yoyo
  state.move = currentBuild(state).moves[0]
}
function pickScope(scope:Scope) {
  state.scope = scope
  const can = availableAthletes(completedLeagues(state.profile))
  pickAthlete(scope!=='league'||can.includes(state.athlete)?state.athlete:state.profile.lineup[0])
}

function chooseSeat(index:number) {
  state.seat = index
  pickScope('league')
  pickAthlete(state.profile.lineup[index])
}
function prepare(index:number,seat=0) {
  if (!leagues[index] || index>completedLeagues(state.profile)) return
  preparing = true
  state.event = index
  chooseSeat(leagues[index].mode==='duel' ? 0 : seat)
  navigate('formation')
}
function complete(battle:Battle) {
  const isReplay = replaying
  const reward = isReplay ? null : settle(state.profile,battle)
  if (!isReplay) {
    if (!reward || save()) clearCheckpoint()
    else checkpoint = null
  }
  if (battle.config.event) {
    const index = leagues.findIndex(league=>league.id===battle.config.event)
    state.event = Math.min(leagues.length-1,index+Number(!!reward?.firstClear))
  }
  result = {battle,reward,replay:isReplay}
  navigate('result')
}
function openMatch(config:MatchConfig,previous:Command[] = [],recorded?:Command[]) {
  // 预约是当前意图，恢复已完成的历史指令时不消费新预约。
  const battle = simulate({...config,queuedSpecials:[]},previous)
  if (!recorded) battle.config.queuedSpecials = [...(config.queuedSpecials ?? [])]
  closeDialog()
  stopMatch()
  replaying = !!recorded
  if (battle.winner !== null) { complete(battle); return }
  preparing = false
  page = 'battle'
  toast.classList.remove('visible')
  app.innerHTML = header('battle',state.profile)+battleFrame(battle,replaying)
  if (!replaying) keep(battle)
  match = new MatchView(battle,sound,state.profile.settings,keep,complete,recorded)
  window.scrollTo({top:0,behavior:'instant'})
}
function launch(config:MatchConfig) {
  if (checkpoint) {
    pendingMatch = config
    showDialog('<h2 id="dialog-title">有一场未完成的比赛</h2><p class="muted">继续原比赛，或结束原比赛并开始 '+modes[config.mode].name+'。</p><div class="dialog-actions"><button class="btn primary" data-action="resume">继续比赛</button><button class="btn secondary" data-action="replace-match">放弃旧比赛并开赛</button><button class="btn ghost" data-action="close-dialog">返回</button></div>')
  } else openMatch(config)
}
function closeDialog() { if(dialog.open) dialog.close() }
function showDialog(content:string) {
  if (!dialog.open) {
    dialogResume = !!match && !match.isPaused
    if (dialogResume) match?.setPause(true)
  }
  dialog.innerHTML = '<div class="dialog-body">'+content+'</div>'
  if(!dialog.open)dialog.showModal()
}
dialog.addEventListener('close',()=>{
  if (dialogResume) match?.setPause(false)
  dialogResume=false
  pendingImport = undefined
})
function settings() {
  const data = state.profile.settings
  const options = [1,2,3].map(speed=>option(speed,speed+'×',data.speed)).join('')
  let backup = false
  try { backup = !!storage?.getItem(profileKey+'.backup') } catch { /* 存储权限变化时仍可修改设置。 */ }
  showDialog('<div class="section-title compact"><h2 id="dialog-title">游戏设置</h2><button class="btn ghost icon-only" data-action="close-dialog" aria-label="关闭设置">×</button></div>'+
    '<div class="settings-grid"><label>竞技音量 <output id="volume-read">'+data.volume+'%</output><input aria-label="竞技音量" type="range" min="0" max="100" data-field="volume" value="'+data.volume+'"></label>'+
    '<label class="check-label"><input data-field="motion" type="checkbox"'+checked(data.motion)+'> 动态镜头和招式演出</label><label>默认战斗倍速<select data-field="settings-speed">'+options+'</select></label></div>'+
    '<div class="save-controls"><h3>本地存档</h3><p class="muted">赛事、构筑与当前对局自动保存到此浏览器。导出文件可以备份训练和赛事进度。</p>'+
    '<div class="dialog-actions"><button class="btn secondary" data-action="export">导出进度</button><button class="btn secondary" data-action="import"'+disabled(!!match)+'>导入进度</button><button class="btn ghost" data-action="backup"'+disabled(!backup||!!match)+'>恢复上一份存档</button><input id="save-file" type="file" accept=".json,application/json" hidden></div></div>'+
    '<div class="shortcut-note"><strong>战斗快捷键</strong><span>空格 暂停 · S 倍速 · H 隐藏界面 · A 切换绝技托管 · 点击球手预约绝技<br>自由竞技可切换手动，1–4 招式 / 5 绝技 / Q 防守 / R 重抛</span></div>')
}
function exportFile() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state.profile,null,2)],{type:'application/json'}))
  const a = document.createElement('a')
  a.href = url
  a.download = '无限火力-进度.json'
  a.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function importDraft(profile:Profile) {
  pendingImport = profile
  const rank = completedLeagues(profile)
  showDialog('<h2 id="dialog-title">确认恢复进度</h2><p class="muted">存档包含 '+profile.credits+' 训练币、'+rank+' 届赛事通关和 '+profile.record.won+' 个胜场。<br>当前进度会保留为上一份存档，未打完的对局会结束。</p>'+
    '<div class="dialog-actions"><button class="btn primary" data-action="apply-import">恢复这份进度</button><button class="btn ghost" data-action="settings">返回设置</button></div>')
}
function seatChange(lineup:string[],index:number,id:string) {
  const other = lineup.indexOf(id)
  if (other >= 0 && other!==index) lineup[other] = lineup[index]
  lineup[index] = id
}

app.addEventListener('pointerover',event => {
  const item = (event.target as HTMLElement).closest<HTMLElement>('[data-inspect]')
  if(item?.dataset.inspect) match?.inspect(item.dataset.inspect)
})
app.addEventListener('focusin',event => {
  const item = (event.target as HTMLElement).closest<HTMLElement>('[data-inspect]')
  if(item?.dataset.inspect) match?.inspect(item.dataset.inspect)
})
document.addEventListener('click',event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
  if (!button || button.disabled) return
  const {nav,action,value=''} = button.dataset
  if (!nav && !action) return
  try { sound.open(); sound.select() } catch { /* 无声环境仍可完整游玩。 */ }
  if (nav && match) { navigate('home'); return }
  if (nav && profileViews.includes(nav as typeof profileViews[number])) {
    navigate(nav as Page)
    return
  }
  const p = state.profile
  const build = currentBuild(state)
  const rank = completedLeagues(p)
  const free = state.scope!=='league'
  switch(action) {
    case 'settings': settings(); break
    case 'close-dialog': closeDialog(); break
    case 'export': exportFile(); break
    case 'import': dialog.querySelector<HTMLInputElement>('#save-file')?.click(); break
    case 'backup': {
      const data = storage?.getItem(profileKey+'.backup')
      if (data) try { importDraft(parseProfile(data)) } catch { message('上一份存档无法读取。') }
      break
    }
    case 'apply-import': {
      if (!pendingImport || match) break
      state.profile = pendingImport
      sound.setVolume(state.profile.settings.volume)
      save()
      clearCheckpoint()
      pickScope('league')
      state.event = Math.min(leagues.length-1,completedLeagues(state.profile))
      closeDialog()
      navigate('home')
      message('存档已恢复')
      break
    }
    case 'scope': pickScope(value as Scope); render(); break
    case 'athlete': pickAthlete(value); render(); break
    case 'event': state.event = Number(value); render(); break
    case 'quick': prepare(Math.min(leagues.length-1,rank)); break
    case 'enter-event': prepare(Number(value)); break
    case 'return-prep': prepare(state.event,state.seat); break
    case 'seat': chooseSeat(Number(value)); render(); break
    case 'deploy':
      if (!availableAthletes(rank).includes(value)) break
      seatChange(p.lineup,state.seat,value)
      chooseSeat(state.seat)
      commit()
      break
    case 'prepare-edit':
      state.tab='moves'
      navigate(value as Page)
      break
    case 'start-league': launch(createLeagueMatch(p,state.event)); break
    case 'special-mode': match?.toggleSpecial(); break
    case 'queue-special': match?.queueSpecial(value); break
    case 'cinema': match?.toggleCinema(); break
    case 'grow':
      preparing = true
      state.seat = Math.max(0,p.lineup.indexOf(value))
      pickScope('league')
      pickAthlete(value)
      navigate('roster')
      break
    case 'resume': if (checkpoint) {
      try { openMatch(checkpoint.config,checkpoint.commands) }
      catch { clearCheckpoint(); closeDialog(); navigate('home'); message('该对局记录无法复现，已保留赛事进度。') }
    } break
    case 'replace-match': if(pendingMatch) { openMatch(pendingMatch); pendingMatch=undefined } break
    case 'gear': state.gear=value; render(); break
    case 'equip': {
      const gear = equipment[value]
      if (!gear || !free && gear.unlock > rank) break
      swapYoyo(build,value,free ? commons.map(move=>move.id) : p.learned)
      state.move=build.moves[0]
      commit(); message('已装备 '+gear.name)
      break
    }
    case 'train': {
      const cost = trainingCost(build)
      if (build.training>=5 || !free&&p.credits<cost) break
      if (!free) p.credits-=cost
      build.training+=1
      commit(); message(roster[build.athlete].name+' 的训练等级提高')
      break
    }
    case 'tactic-tab': state.tab=value as ViewData['tab']; render(); break
    case 'move-info': state.move=value; render(); break
    case 'toggle-move': {
      if (techniques[value]?.style!==equipment[build.yoyo].style || !free&&!p.learned.includes(value)) break
      if (build.moves.includes(value) && build.moves.length>1) build.moves=build.moves.filter(id=>id!==value)
      else if (!build.moves.includes(value) && build.moves.length<4) build.moves.push(value)
      commit()
      break
    }
    case 'learn': {
      const move=techniques[value]
      if (!move?.tier || move.tier>techniqueTier(rank) || p.learned.includes(value)) break
      const cost=learnCost(move.tier)
      if (p.credits<cost) break
      p.credits-=cost; p.learned.push(value)
      commit(); message('已学会 '+move.name)
      break
    }
    case 'practice': {
      const cost=studyCost(build,value)
      if (!techniques[value]?.tier || !free&&(!p.learned.includes(value)||p.credits<cost) || (build.practice[value]??0)>=3) break
      if (!free) p.credits-=cost
      build.practice[value]=(build.practice[value]??0)+1
      commit(); message('熟练度提升')
      break
    }
    case 'add-rule': if(build.strategy.rules.length<6) {
      build.strategy.rules.push({when:'always',action:'attack',threshold:25,weight:20})
      commit()
    } break
    case 'remove-rule': build.strategy.rules.splice(Number(value),1); commit(); break
    case 'reset-strategy': build.strategy=defaultStrategy(); commit(); break
    case 'free-edit':
      pickScope(value==='right'?'opponent':'free')
      pickAthlete(value==='right'?state.free.right[0]:state.free.left[0])
      navigate('tactics')
      break
    case 'free-mode':
    case 'pick-mode': {
      const mode = value as Mode
      state.free.mode=mode
      state.free.arena=modes[mode].arena
      if(page==='free') render()
      else navigate('free')
      break
    }
    case 'new-seed': state.free.seed=newSeed(); render(); break
    case 'start-free': {
      const field = app.querySelector<HTMLInputElement>('[data-field="free-seed"]')
      if (field && field.value!=='' && Number.isFinite(field.valueAsNumber)) state.free.seed=clamp(Math.trunc(field.valueAsNumber),0,4294967295)
      const {mode,arena,seed,left,right,auto}=state.free
      launch(createFreeMatch(p,mode,arena,seed,left,right,auto))
      break
    }
    case 'speed': match?.toggleSpeed(); break
    case 'auto': match?.toggleAuto(); break
    case 'pause': if(match) match.setPause(!match.isPaused); break
    case 'leave-match': navigate('home'); break
    case 'command': match?.command(value); break
    case 'result-next': {
      if (result?.battle.config.event && !result.replay) prepare(state.event)
      else navigate('home')
      break
    }
    case 'replay': if(result) {
      openMatch(result.battle.config,[],result.battle.commands)
      break
    }
  }
})
document.addEventListener('input',event => {
  const input=event.target as HTMLInputElement
  if(input.dataset.field==='volume') {
    const volume = Number(input.value)
    state.profile.settings.volume=volume
    sound.setVolume(volume)
    const read = dialog.querySelector('#volume-read')
    if(read) read.textContent=volume+'%'
  }
})
document.addEventListener('change',event => {
  const input=event.target as HTMLInputElement | HTMLSelectElement
  if(input.id==='save-file' && input instanceof HTMLInputElement && input.files?.[0]) {
    const file=input.files[0]
    if(file.size>1024*1024) { message('存档文件过大。'); return }
    void file.text().then(data=>importDraft(parseProfile(data))).catch(()=>message('无法读取这份无限火力存档。'))
    return
  }
  const {field,index,value:key}=input.dataset
  if(!field) return
  const value=input.value
  const n=Number(index)
  const build=currentBuild(state)
  const p=state.profile
  const count=clamp(Math.round(Number(value)||0),0,100)
  const check = input instanceof HTMLInputElement && input.checked
  switch(field) {
    case 'volume': save(); return
    case 'motion': p.settings.motion=check; save(); return
    case 'settings-speed': p.settings.speed=Number(value); match?.setSpeed(p.settings.speed); save(); return
    case 'lineup': seatChange(p.lineup,n,value); break
    case 'module': if(key&&Object.hasOwn(slots,key)) {
      const slot=key as ModuleSlot
      const mod=moduleById[value]
      if(!value)delete build.modules[slot]
      else if(mod?.slot===slot && (state.scope!=='league'||mod.unlock<=completedLeagues(p)))build.modules[slot]=value
    } break
    case 'signature': build.signatureEnabled=check; break
    case 'passive': if(Object.hasOwn(passives,value))build.passive=value as Passive; break
    case 'policy': build.strategy.target=value as TargetPolicy; break
    case 'risk': build.strategy.risk=count; break
    case 'hold': build.strategy.hold=count; break
    case 'strategy-when': build.strategy.rules[n].when=value as StrategyCondition; break
    case 'strategy-action': build.strategy.rules[n].action=value as StrategyAction; break
    case 'strategy-threshold': build.strategy.rules[n].threshold=count; break
    case 'strategy-weight': build.strategy.rules[n].weight=count; break
    case 'strategy-move': build.strategy.rules[n].move=value||undefined; break
    case 'free-left': seatChange(state.free.left,n,value); render(); return
    case 'free-right': seatChange(state.free.right,n,value); render(); return
    case 'free-arena': if(Object.hasOwn(arenas,value))state.free.arena=value as ArenaId; render(); return
    case 'free-auto': state.free.auto=check; return
    case 'free-seed': state.free.seed=clamp(Math.trunc(Number(value)||0),0,4294967295); input.value=String(state.free.seed); return
    case 'battle-target': match?.setTarget(value); return
    default:return
  }
  commit()
})
window.addEventListener('keydown',event => {
  if (!match || dialog.open || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
  if ((event.target as HTMLElement | null)?.closest('select,input,textarea') && event.key !== 'Escape') return
  if (match.key(event.key === 'Escape' ? 'Escape' : event.key.toLowerCase())) event.preventDefault()
})
window.addEventListener('visibilitychange',()=>{
  if(document.hidden && match && !match.isPaused) match.setPause(true)
})
sound.setVolume(state.profile.settings.volume)
render()
if(initial.recovered) message('已从上一份有效存档恢复。')
