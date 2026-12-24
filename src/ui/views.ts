import { position } from '../battle/formation.js'
import { cycleGuide, growthLine } from './formation.js'
import { conditions, priorities, targetPolicies } from '../ai/strategy.js'
import type { ArenaId, Mode, ModuleSlot, Performance } from '../core/model.js'
import { arenas, athletes, equipment, leagues, modes, modules, passives, performance, performanceNames, personalities, roster, ruleNames, slots, yoyos } from '../content/catalog.js'
import { commons, ropeNames, styleGuide, techniques } from '../content/techniques.js'
import { availableAthletes, completedLeagues, learnCost, studyCost, techniqueTier, trainingCost } from '../progression/profile.js'
import type { Checkpoint, Profile } from '../progression/profile.js'
import { bar, checked, disabled, flow, gearArt, heading, option, portrait, poseArt } from './html.js'

export type Page = 'formation' | 'home' | 'events' | 'roster' | 'garage' | 'tactics' | 'free' | 'battle' | 'result'
export type Scope = 'league' | 'free' | 'opponent'
export interface LineupDraft { mode:Mode; arena:ArenaId; seed:number; left:string[]; right:string[]; auto:boolean }
export interface ViewData {
  profile: Profile
  scope: Scope
  athlete: string
  gear: string
  move: string
  tab: 'moves' | 'graph' | 'strategy'
  seat: number
  event: number
  free: LineupDraft
}

const arrow = '<span aria-hidden="true" class="arrow">↗</span>'
const buttonArrow = '<span aria-hidden="true" class="button-arrow">→</span>'
const stageList = Object.entries(modes) as [Mode,typeof modes[Mode]][]
export function header(page:Page,profile:Profile) {
  const game = page === 'battle'
  const nav:[Page,string][] = [['home','竞技大厅'],['events','赛事'],['roster','球手与战队'],['garage','球具工坊'],['tactics','技巧战术']]
  return '<header class="topbar"><div class="top-inner"><button class="brand" data-nav="home" aria-label="返回竞技大厅"><i class="brand-mark" aria-hidden="true"></i><span><strong>无限火力</strong><small>LABX / GAMEX</small></span></button>'+
    (game ? '<span class="header-battle">竞技进行中</span>' : '<nav aria-label="游戏导航">'+nav.map(([route,label]) => '<button data-nav="'+ route +'" class="nav-item'+(page===route?' is-active':'')+'"'+(page===route?' aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav>')+
    '<div class="top-tools"><span class="credits" title="训练币"><i aria-hidden="true"></i><strong>'+profile.credits.toLocaleString('zh-CN')+'</strong><span>训练币</span></span><button type="button" data-action="settings" class="setting-btn" aria-label="游戏设置" title="游戏设置"><span aria-hidden="true">⚙︎</span></button></div></div></header>'
}
export function home(profile:Profile,checkpoint:Checkpoint | null) {
  const rank = completedLeagues(profile)
  const next = leagues[Math.min(leagues.length - 1,rank)]
  const current = profile.wins[next.id] ?? 0
  return '<main class="shell lobby"><section class="home-hero" aria-labelledby="game-title">'+
    '<div class="hero-copy"><span class="hero-kicker"><i></i>悠悠球 · 自动回合制养成</span><h1 id="game-title">无限<span>火力</span></h1><div class="en-title" lang="en">INFINITE SPIN</div>'+
    '<div class="hero-season"><strong>'+ (rank === leagues.length ? '冠军赛已通关' : next.name) +'</strong><span>'+ (rank === leagues.length ? '可再次挑战全部赛区' : '赛事进度 ' + current + ' / ' + next.opponents.length) +'</span></div>'+
    '<div class="hero-actions"><button class="btn primary" data-action="'+ (checkpoint ? 'resume' : 'quick') +'">'+(checkpoint ? '继续比赛':'战前布阵')+buttonArrow+'</button><button class="btn secondary" data-nav="free">自由竞技'+arrow+'</button></div></div>'+
    '<div class="hero-athletes"><span><i></i>林燃 <em>1A</em></span><span><i></i>苏翎 <em>2A</em></span></div></section>'+
    '<section class="lobby-modes" aria-labelledby="modes-title"><div class="section-title"><h2 id="modes-title">自由竞技模式</h2><button class="text-button" data-nav="roster">球手养成 '+arrow+'</button></div><div class="mode-grid">'+
    stageList.map(([id,mode]) => '<button class="mode-card '+id+'" style="--card:url(art/'+mode.arena+'.jpg)" data-action="free-mode" data-value="'+id+'"><span class="mode-pill">'+mode.short+'</span><span class="mode-copy"><strong>'+mode.name+'</strong><small>'+mode.text+'</small></span><span class="mode-arrow" aria-hidden="true">→</span></button>').join('')+'</div></section>'+
    '<footer class="lobby-footer"><span>LABX <b>/</b> GAMEX</span><span>联赛战绩 <b>'+profile.record.won+'</b> 胜 · '+profile.record.lost+' 负</span></footer></main>'
}
export function events(view:ViewData) {
  const {profile} = view
  const rank = completedLeagues(profile)
  const current = leagues[view.event]
  const won = profile.wins[current.id] ?? 0
  const locked = view.event > rank
  const stage = Math.min(won,current.opponents.length-1)
  const opponents = current.opponents[stage]
  return '<main class="shell inner-page">'+heading('赛事巡回','从南桥校园出发，争夺职业赛区的冠军。')+
    '<div class="events-layout"><div class="events-list" aria-label="赛事列表">'+leagues.map((league,index) => {
      const count = profile.wins[league.id] ?? 0
      const status = index < rank ? '已通关' : index === rank ? '开放报名' : '待解锁'
      return '<button aria-pressed="'+(index===view.event)+'" class="event-row'+(index===view.event?' is-active':'')+'" data-action="event" data-value="'+index+'"><span class="event-threshold'+(index<rank?' cleared':'')+'">'+(index < rank ? '✓' : '0'+(index+1))+'</span><span><strong>'+league.name+'</strong><small>'+modes[league.mode].short+' · '+arenas[league.arena].short+'</small></span><span class="event-status">'+status+'<small>'+count+' / '+league.opponents.length+'</small></span></button>'
    }).join('')+'</div><article class="event-feature panel"><div class="event-art" style="--card:url(art/'+current.arena+'.jpg)">'+
    '<span class="tag">'+modes[current.mode].name+'</span><h2>'+current.name+'</h2><p>'+arenas[current.arena].name+'</p></div><div class="event-detail"><p>'+current.text+'</p><div class="event-meta"><span><small>本轮赛规</small><strong>'+ruleNames[current.rule].name+'</strong></span><span><small>胜场训练币</small><strong>+'+(won >= current.opponents.length ? Math.round(current.credits*.62) : current.credits)+'</strong></span><span><small>通关解锁</small><strong>'+current.unlocks+'</strong></span></div>'+
    '<p class="muted small">'+ruleNames[current.rule].text+'</p><h3>'+ (won===current.opponents.length?'重赛对手':'下一轮对手') +'</h3><div class="mini-team">'+opponents.map(id => '<span class="mini-person" style="--athlete:'+roster[id].color+'">'+portrait(roster[id])+'<span><b>'+roster[id].name+'</b><small>'+roster[id].style+' · '+personalities[roster[id].personality]+'</small></span></span>').join('')+'</div>'+
    '<div class="row-actions"><button class="btn primary" data-action="enter-event" data-value="'+view.event+'"'+disabled(locked)+'>'+(locked?'尚未开放':won===current.opponents.length?'重赛布阵':'战前布阵')+buttonArrow+'</button><button class="btn secondary" data-nav="roster">调整战队</button></div></div></article></div></main>'
}
function scopeSwitch(scope:Scope) {
  return '<div class="segments" aria-label="构筑范围"><button data-action="scope" data-value="league" aria-pressed="'+(scope==='league')+'">联赛</button><button data-action="scope" data-value="free" aria-pressed="'+(scope==='free')+'">自由 · 我方</button><button data-action="scope" data-value="opponent" aria-pressed="'+(scope==='opponent')+'">自由 · 对手</button></div>'
}
function unlocked(view:ViewData) {
  return view.scope !== 'league' ? athletes.map(athlete => athlete.id) : availableAthletes(completedLeagues(view.profile))
}
function fighterStrip(view:ViewData,lockedVisible=false) {
  const open = unlocked(view)
  return '<div class="fighter-strip" aria-label="球手">'+athletes.filter(who => lockedVisible || open.includes(who.id)).map(who => '<button class="fighter-tab" aria-pressed="'+(view.athlete === who.id)+'" data-action="athlete" data-value="'+who.id+'"'+disabled(!open.includes(who.id))+' style="--athlete:'+who.color+'">'+portrait(who)+'<span><b>'+who.name+'</b><small>'+(open.includes(who.id) ? who.style : '待解锁')+'</small></span></button>').join('')+'</div>'
}
export function currentBuild(view:ViewData) {
  const builds = {league:view.profile.builds,free:view.profile.freeBuilds,opponent:view.profile.opponents}
  return builds[view.scope][view.athlete]
}

export function rosterView(view:ViewData) {
  const who = roster[view.athlete]
  const build = currentBuild(view)
  const item = equipment[build.yoyo]
  const profile = view.profile
  const skills = [['控制',who.control],['技巧',who.technique],['爆发',who.burst],['反应',who.speed],['稳定',who.stability],['心理',who.composure]] as const
  const growth = view.scope==='league' ? growthLine(build)+'<p class="small muted">联赛出场积累经验。每级增加 2 点气势上限和 1% 招式伤害。每次训练增加 3 点气势上限和 1.2 点技巧评分。</p>' : ''
  return '<main class="shell inner-page">'+heading('球手与战队','训练球手，安排登场顺序，规划每位选手的构筑。',scopeSwitch(view.scope))+fighterStrip(view,true)+
    '<div class="profile-layout"><article class="profile-art panel" style="--athlete:'+who.color+'">'+poseArt(who,2)+'<div><span class="tag">'+who.style+' · '+styleGuide[who.style].title+'</span><h2>'+who.name+'</h2><p>'+who.nickname+'</p></div></article><article class="profile-info panel">'+
    '<div class="section-title compact"><h2>球手档案</h2><span class="tag line">'+personalities[who.personality]+'</span></div>'+growth+'<p class="quote">「'+who.quote+'」</p><p class="muted">'+who.bio+'</p><div class="profile-stats">'+skills.map(([name,value])=>'<div><span>'+name+'</span>'+bar(value,100,'ice')+'<b>'+value+'</b></div>').join('')+
    '</div><dl class="detail-list"><div><dt>专属天赋</dt><dd><strong>'+who.talent+'</strong><span>'+who.talentText+'</span></dd></div><div><dt>专属绝技</dt><dd><strong>'+techniques[who.signature].name+'</strong><span>'+techniques[who.signature].text+'</span></dd></div><div><dt>装备球体</dt><dd><strong>'+item.name+' · '+item.style+'</strong><span>'+item.text+'</span></dd></div></dl>'+
    '<div class="row-actions"><button data-action="train" class="btn primary"'+disabled(build.training>=5 || (view.scope==='league' && profile.credits<trainingCost(build)))+'>'+(build.training>=5?'训练满级':'训练 +1 · '+(view.scope==='league' ? trainingCost(build)+' 币' : '自由构筑'))+'</button><span class="muted">训练 '+build.training+' / 5</span><button class="btn ghost" data-nav="garage">打开工坊 '+arrow+'</button></div></article></div>'+
    (view.scope === 'league' ? '<section class="panel lineup-panel"><div class="section-title compact"><h2>联赛出场顺序</h2><span>单人赛由首席出战</span></div><div class="lineup-grid">'+profile.lineup.map((id,index) => '<label class="lineup-slot">'+portrait(roster[id])+'<span><small>'+(index===0?'首席':'席位 '+(index+1))+'</small><select aria-label="联赛席位 '+(index+1)+'" data-field="lineup" data-index="'+index+'">'+unlocked(view).map(key => option(key,roster[key].name,id)).join('')+'</select></span></label>').join('')+'</div></section>'
    : '<section class="panel lineup-panel"><div class="section-title compact"><h2>自由竞技</h2><button class="btn secondary" data-nav="free">编辑双方阵容 '+arrow+'</button></div></section>')+'</main>'
}
export function garageView(view:ViewData) {
  const build = currentBuild(view)
  const rank = completedLeagues(view.profile)
  const candidate = equipment[view.gear] ?? equipment[build.yoyo]
  const worn = equipment[build.yoyo]
  const result = performance({...build,yoyo:candidate.id})
  const existing = performance(build)
  const available = view.scope !== 'league' || candidate.unlock <= rank
  return '<main class="shell inner-page">'+heading('球具工坊','比较十二款球体，借助轴承、球绳与其他部件调整出招节奏。',scopeSwitch(view.scope))+fighterStrip(view)+
    '<div class="garage-layout"><div class="gear-grid" aria-label="悠悠球图鉴">'+yoyos.map(item => {
      const locked = view.scope === 'league' && item.unlock > rank
      return '<button class="gear-tile" style="--athlete:'+item.color+'" aria-pressed="'+(candidate.id===item.id)+'" data-action="gear" data-value="'+item.id+'"><span class="gear-tag">'+item.style+'</span>'+gearArt(item)+'<strong>'+item.name+'</strong><small>'+(item.id===worn.id?'已装备':locked?'通关解锁':styleGuide[item.style].title)+'</small></button>'
    }).join('')+'</div><article class="panel gear-focus" style="--athlete:'+candidate.color+'"><div class="gear-showcase">'+gearArt(candidate)+'<span class="tag">'+candidate.style+'</span></div><div class="gear-detail"><div class="section-title compact"><h2>'+candidate.name+'</h2><span class="tag line">'+(candidate.id===worn.id?'当前装备':available?'可装备':'未解锁')+'</span></div><p class="muted">'+candidate.text+'</p><div class="profile-stats">'+(Object.keys(performanceNames) as (keyof Performance)[]).map(key=>{
      const delta = result[key]-existing[key]
      return '<div><span>'+performanceNames[key]+'</span>'+bar(result[key],115,'ice')+'<b>'+result[key]+(delta?'<small class="'+(delta>0?'plus':'minus')+'">'+(delta>0?'+':'')+delta+'</small>':'')+'</b></div>'
    }).join('')+'</div>'+
    (candidate.id === worn.id ? '<h3>配件改装</h3><div class="module-grid">'+(Object.keys(slots) as ModuleSlot[]).map(slot=>'<label><span>'+slots[slot]+'</span><select data-field="module" data-value="'+slot+'">'+option('','原装',build.modules[slot]??'')+modules.filter(mod=>mod.slot===slot).map(mod=>option(mod.id,mod.name+(view.scope==='league' && mod.unlock>rank?'（待解锁）':''),build.modules[slot],view.scope==='league'&&mod.unlock>rank)).join('')+'</select><small>'+ (modules.find(mod => mod.id === build.modules[slot])?.text ?? '保留原装性能') +'</small></label>').join('')+'</div>' :
    '<div class="row-actions"><button data-action="equip" data-value="'+candidate.id+'" class="btn primary"'+disabled(!available)+'>装备给'+roster[build.athlete].name+buttonArrow+'</button><small class="muted">'+(available ? candidate.style===worn.style?'保留现有招式配置':'切换流派后载入兼容招式' : '完成「'+leagues[candidate.unlock-1].name+'」后获取')+'</small></div>')+'</div></article></div></main>'
}
export function tacticsView(view:ViewData) {
  const build = currentBuild(view)
  const who = roster[build.athlete]
  const style = equipment[build.yoyo].style
  const learned = view.scope !== 'league' ? commons.map(move=>move.id) : view.profile.learned
  const list = commons.filter(move => move.style === style)
  const tab = view.tab
  const move = list.find(item => item.id === view.move) ?? list[0]
  const canLearn = move.tier! <= techniqueTier(completedLeagues(view.profile))
  const own = learned.includes(move.id)
  const fitted = build.moves.includes(move.id)
  const tabs = (view.scope!=='league' ? '<button class="btn secondary return-free" data-nav="free">返回自由竞技</button>' : '')+'<div class="segments tactic-tabs" aria-label="战术分类">'+([['moves','招式配置'],['graph','连携关系'],['strategy','自动策略']] as const).map(([id,name])=>'<button data-action="tactic-tab" data-value="'+id+'" aria-pressed="'+(tab===id)+'">'+name+'</button>').join('')+'</div>'
  const slotList = '<div class="equipped-strip">'+[0,1,2,3].map(index => '<span><small>槽位 '+(index+1)+'</small><b>'+ (techniques[build.moves[index]]?.name ?? '空槽位') +'</b></span>').join('')+'</div>'
  const graph = '<section class="panel path-view"><div class="section-title compact"><h2>'+style+'连携关系</h2><span>'+styleGuide[style].title+'</span></div><p class="muted">'+styleGuide[style].text+'</p><div class="flow-lanes">'+
    [...new Set(list.flatMap(item=>item.from==='any'?[]:item.from))].map(state=>'<div class="flow-lane"><span class="rope-node">'+ropeNames[state]+'</span><div class="lane-techniques">'+list.filter(item=>item.from !== 'any' && item.from.includes(state)).map(item=>'<button data-action="move-info" data-value="'+item.id+'" aria-pressed="'+(item.id===move.id)+'"><strong>'+item.name+'</strong><span>→ '+(item.to?ropeNames[item.to]:'保持绳位')+'</span></button>').join('')+'</div></div>').join('')+'</div></section>'
  const config = '<section class="panel move-library"><div class="section-title compact"><h2>'+style+'招式库</h2><span>已装备 '+build.moves.length+' / 4</span></div>'+slotList+
    '<div class="moves-list">'+list.map(item=>'<button data-action="move-info" data-value="'+item.id+'" aria-pressed="'+(item.id===move.id)+'"><span class="tech-icon type-'+item.shape+'" aria-hidden="true"></span><span><b>'+item.name+'</b><small>'+item.kind+' · '+item.cost+' 转耗</small></span><span class="move-state">'+(build.moves.includes(item.id)?'已装备':learned.includes(item.id)?'已学会':'可研习')+'</span></button>').join('')+'</div></section>'
  const details = '<article class="panel move-detail"><span class="tag">'+move.kind+' · '+style+'</span><h2>'+move.name+'</h2><p class="muted">'+move.text+'</p>'+flow(move)+
    '<div class="event-meta"><span><small>最低旋转</small><strong>'+move.min+'</strong></span><span><small>旋转消耗</small><strong>'+move.cost+'</strong></span><span><small>基础压制</small><strong>'+ (move.effect.power ?? '—') +'</strong></span></div><div class="row-actions">'+(own ?
    '<button class="btn '+(fitted?'secondary':'primary')+'" data-action="toggle-move" data-value="'+move.id+'"'+disabled(fitted&&build.moves.length===1 || !fitted&&build.moves.length>=4)+'>'+(fitted?'卸下招式':'配置到空槽')+'</button>'+
    '<button class="btn ghost" data-action="practice" data-value="'+move.id+'"'+disabled((build.practice[move.id]??0)>=3 || view.scope==='league'&&view.profile.credits<studyCost(build,move.id))+'>' + ((build.practice[move.id]??0)>=3?'熟练度已满':'练习 · '+(view.scope==='league'?studyCost(build,move.id)+' 币':'免费'))+'</button>'
    : '<button class="btn primary" data-action="learn" data-value="'+move.id+'"'+disabled(!canLearn || view.profile.credits<learnCost(move.tier!))+'>'+(canLearn?'研习 · '+learnCost(move.tier!)+' 币':'需提高赛事等级')+'</button>')+
    '</div><p class="muted small">技巧熟练度 '+(build.practice[move.id]??0)+' / 3'+ (!fitted&&own&&build.moves.length>=4?' · 卸下一个招式后可配置':'')+'</p><hr><label class="field-inline"><span>被动技巧</span><select data-field="passive">'+Object.entries(passives).map(([key,value])=>option(key,value.name,build.passive)).join('')+'</select></label><p class="muted small">'+passives[build.passive].text+'</p><div class="signature-note"><small>专属绝技'+(style!==who.style?' · 当前流派不兼容':'')+'</small><strong>'+techniques[who.signature].name+'</strong><p>'+techniques[who.signature].text+'</p>'+flow(techniques[who.signature])+'<small>最低 '+techniques[who.signature].min+' 转 · 消耗 '+techniques[who.signature].cost+' 转</small><label class="check-label"><input type="checkbox" data-field="signature"'+checked(build.signatureEnabled!==false)+'> 装备绝技</label></div></article>'
  const strategy = build.strategy
  const strategyView = '<article class="panel strategy-panel"><div class="section-title compact"><h2>'+who.name+'的自动策略</h2><span class="tag line">'+personalities[who.personality]+'</span></div><p class="muted">基础性格负责评估球路。满足条件的规则会按优先级加分，且需要通过招式条件。</p><div class="strategy-settings"><label>目标选择<select data-field="policy">'+Object.entries(targetPolicies).map(([key,name])=>option(key,name,strategy.target)).join('')+'</select></label><label>风险偏好 <small>越高越愿意尝试不稳定技巧</small><input aria-label="风险偏好" data-field="risk" type="number" min="0" max="100" value="'+strategy.risk+'"></label><label>绝技释放气势线 <small>对方气势比例，斗志满时可提前释放</small><input aria-label="绝技释放气势线" data-field="hold" type="number" min="0" max="100" value="'+strategy.hold+'"></label></div><div class="strategy-rules">'+
    strategy.rules.map((rule,index) => '<div class="rule-row"><div class="rule-index">'+(index+1)+'</div><label>条件<select data-field="strategy-when" data-index="'+index+'">'+Object.entries(conditions).map(([key,name])=>option(key,name,rule.when)).join('')+'</select></label><label>阈值 %<input aria-label="规则 '+(index+1)+' 阈值" data-field="strategy-threshold" data-index="'+index+'" type="number" min="0" max="100" value="'+rule.threshold+'"'+disabled(!['lowSpin','finish','allyDanger'].includes(rule.when))+'></label><label>指令<select data-field="strategy-action" data-index="'+index+'">'+Object.entries(priorities).map(([key,name])=>option(key,name,rule.action)).join('')+'</select></label>'+
    (rule.action==='favorite'?'<label>招式<select data-field="strategy-move" data-index="'+index+'">'+option('','选择招式',rule.move??'')+build.moves.map(id=>option(id,techniques[id].name,rule.move)).join('')+'</select></label>':'')+
    '<label>优先级<input aria-label="规则 '+(index+1)+' 优先级" data-field="strategy-weight" data-index="'+index+'" type="number" min="0" max="100" value="'+rule.weight+'"></label><button class="btn ghost icon-only" aria-label="移除规则 '+(index+1)+'" data-action="remove-rule" data-value="'+index+'">×</button></div>').join('')+
    '</div><div class="row-actions"><button class="btn secondary" data-action="add-rule"'+disabled(strategy.rules.length>=6)+'>＋ 添加规则</button><button class="btn ghost" data-action="reset-strategy">还原默认策略</button></div></article>'
  return '<main class="shell inner-page">'+heading('技巧战术','编排招式、研究绳位衔接，设置自动竞技的决策偏好。',scopeSwitch(view.scope))+fighterStrip(view)+tabs+
    (tab==='strategy'?strategyView:'<div class="tactic-layout">'+(tab==='graph'?graph:config)+details+'</div>')+'</main>'
}
export function freeView(view:ViewData) {
  const free = view.free
  const grid = (side:'left'|'right') => {
    const player = side === 'left'
    return '<section class="panel free-team '+side+'"><div class="section-title compact"><h2>'+(player?'我方阵容':'对手阵容')+'</h2><button class="text-button" data-action="free-edit" data-value="'+side+'">调整构筑 '+arrow+'</button></div><div class="free-fighters">'+free[side].slice(0,free.mode==='duel'?1:3).map((id,index)=>{
      const build = (player ? view.profile.freeBuilds : view.profile.opponents)[id]
      return '<label class="lineup-slot" style="--athlete:'+roster[id].color+'">'+portrait(roster[id])+'<span><small>'+ position(free.mode,index).name+' · '+equipment[build.yoyo].style+'</small><select aria-label="'+(player?'我方':'对手')+'席位 '+(index+1)+'" data-field="free-'+side+'" data-index="'+index+'">'+athletes.map(who=>option(who.id,who.name,id)).join('')+'</select><small>'+(position(free.mode,index).bonus || equipment[build.yoyo].name)+'</small></span></label>'
    }).join('')+'</div></section>'
  }
  return '<main class="shell inner-page">'+heading('自由竞技','自由选择双方球手、场地和随机种子。')+
    '<div class="segments free-modes" aria-label="赛制">'+stageList.map(([id,mode])=>'<button data-action="pick-mode" data-value="'+id+'" aria-pressed="'+(free.mode===id)+'">'+mode.short+' · '+mode.name+'</button>').join('')+'</div>'+
    '<div class="free-stage" style="--card:url(art/'+free.arena+'.jpg)"><div><span class="tag">'+modes[free.mode].short+'</span><h2>'+arenas[free.arena].name+'</h2><p>'+modes[free.mode].text+'</p></div><label>竞技场<select data-field="free-arena">'+Object.entries(arenas).map(([id,arena])=>option(id,arena.name,free.arena)).join('')+'</select></label></div>'+
    cycleGuide+'<div class="free-grid">'+grid('left')+grid('right')+'</div><div class="free-bottom"><label>随机种子<input aria-label="随机种子" type="number" min="0" max="4294967295" data-field="free-seed" value="'+free.seed+'"></label><button class="btn ghost" data-action="new-seed">生成种子</button><label class="check-label"><input type="checkbox" data-field="free-auto"'+checked(free.auto)+'> 自动对战</label><button class="btn primary" data-action="start-free">开始自由竞技 '+buttonArrow+'</button></div></main>'
}

