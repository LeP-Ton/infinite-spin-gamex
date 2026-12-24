import { advantage, experienceCap, experienceStep, level, position, styleOf } from '../battle/formation.js'
import { createBattle, turnOrder } from '../battle/engine.js'
import { equipment, leagues, modes, roster, ruleNames } from '../content/catalog.js'
import { techniques } from '../content/techniques.js'
import { targetPolicies } from '../ai/strategy.js'
import type { Build } from '../core/model.js'
import { availableAthletes, completedLeagues, createLeagueMatch, trainingCost } from '../progression/profile.js'
import { bar, disabled, heading, option, portrait, poseArt } from './html.js'
import type { ViewData } from './views.js'

export function growthLine(build:Build) {
  const xp = build.experience ?? 0
  const full = xp >= experienceCap
  return '<div class="experience"><b>等级 '+level(build)+'</b>'+bar(full ? experienceStep : xp%experienceStep,experienceStep,'ice')+
    '<small>'+(full ? '已满级' : '经验 '+xp%experienceStep+' / '+experienceStep)+'</small></div>'
}

export const cycleGuide = '<span class="cycle-guide">1A → 2A → 3A → 4A → 5A → 1A　顺箭头克制下一流派，招式伤害 +15%</span>'

export function formationView(view:ViewData) {
  const {profile,event,seat} = view
  const league = leagues[event]
  const config = createLeagueMatch(profile,event)
  const [ours,enemies] = config.teams
  const selected = ours[seat]
  const who = roster[selected.athlete]
  const preview = createBattle(config)
  const order = turnOrder(preview,preview.active.length)
  const rule = ruleNames[league.rule]
  const detail = league.id==='school' ? '校队开场行动条 +23%，气势归零的球手出局。' : rule.text
  const cost = trainingCost(selected)
  const full = selected.training >= 5
  const unlocked = availableAthletes(completedLeagues(profile))
  const side = (members:Build[],mine:boolean) => members.map((build,i)=>{
    const person = roster[build.athlete]
    const role = position(config.mode,i)
    const name = role.name+' · '+person.name
    const tag = mine ? 'button' : 'div'
    const action = mine ? ' data-action="seat" data-value="'+i+'" aria-pressed="'+(seat===i)+'" aria-label="'+name+'"' : ''
    return '<'+tag+' class="starter"'+action+' style="--athlete:'+person.color+'">'+
      '<small>'+role.name+'</small>'+poseArt(person,2)+
      '<span><b>'+person.name+'</b> '+styleOf(build)+' · 等级 '+level(build)+'</span>'+
      '<em>'+(role.bonus || equipment[build.yoyo].name)+'</em></'+tag+'>'
  }).join('')
  const pick = unlocked.map(id=>{
    const build = profile.builds[id]
    const index = ours.findIndex(item=>item.athlete===id)
    const matchups = enemies.filter(enemy=>advantage(build,enemy)).map(enemy=>roster[enemy.athlete].name)
    const threats = enemies.filter(enemy=>advantage(enemy,build)).map(enemy=>roster[enemy.athlete].name)
    const hint = [
      matchups.length ? '<span class="ally">克制'+matchups.join('、')+'</span>' : '',
      threats.length ? '<span class="enemy">受制于'+threats.join('、')+'</span>' : '',
    ].filter(Boolean).join(' · ')
    return '<button class="reserve" style="--athlete:'+roster[id].color+'" data-action="deploy" data-value="'+id+'" aria-pressed="'+(index===seat)+'">'+
      portrait(roster[id])+'<span><b>'+roster[id].name+' · '+styleOf(build)+'</b>　等级 '+level(build)+
      '<small>'+(hint || '无克制关系')+'</small></span>'+
      '<em>'+(index===seat?'已选':index>=0?'换位':'上场')+'</em></button>'
  }).join('')
  const hold = selected.strategy.hold
  const thresholds = [...new Set([100,65,30,0,hold])].sort((a,b)=>b-a)
  const priority = config.mode==='team'
    ? '<label>优先目标 <select data-field="policy">'+Object.entries(targetPolicies).map(([id,label])=>option(id,label,selected.strategy.target)).join('')+'</select></label>'
    : '<label>绝技时机 <select data-field="hold">'+thresholds.map(n=>option(n,n===100?'尽早释放':n===0?'斗志全满':'对手气势 ≤ '+n+'%',hold)).join('')+'</select></label>'
  const signature = techniques[who.signature]
  const special = selected.signatureEnabled===false ? '绝技已停用' : signature.style!==styleOf(selected) ? '流派不符，绝技不可用' : signature.name
  return '<main class="shell inner-page preparation">'+heading('战前布阵',league.name+' · 第 '+(config.heat!+1)+' 场　'+modes[config.mode].name+'　'+rule.name+' · '+detail,
    '<div class="prep-actions"><button class="btn ghost" data-nav="events">赛事列表</button><button class="btn primary" data-action="start-league">自动开赛 →</button></div>')+
    '<section class="face-off '+config.mode+'" style="--card:url(art/'+config.arena+'.jpg)"><div class="my-seats">'+side(ours,true)+'</div>'+
    '<strong>VS</strong><div class="their-seats">'+side(enemies,false)+'</div></section>'+
    '<div class="opening"><div>预计行动顺序　'+order.map(f=>'<b class="'+(f.side?'enemy':'ally')+'">'+roster[f.build.athlete].name+'</b>').join(' › ')+'</div>'+cycleGuide+'</div>'+
    '<div class="coach"><section><div class="section-title compact"><h2>选择'+position(config.mode,seat).name+'</h2><span>'+(ours.length===1?'选择本场出战球手':'先点上方席位，再选队员上场或换位')+'</span></div><div class="reserves">'+pick+'</div></section>'+
    '<section class="panel selected-player"><div class="section-title compact"><h2>'+who.name+'</h2><span>'+equipment[selected.yoyo].name+' · '+special+'</span></div>'+
    growthLine(selected)+'<div class="prep-actions">'+priority+
    '<button class="btn secondary" data-action="train"'+disabled(full||profile.credits<cost)+'>'+(full?'训练满级':'训练 '+selected.training+'/5 · '+cost+' 币')+'</button></div>'+
    '<div class="prep-actions">'+[['roster','培养球手'],['garage','改装球具'],['tactics','招式与策略']].map(([id,name])=>'<button class="text-button" data-action="prepare-edit" data-value="'+id+'">'+name+' ↗</button>').join('')+'</div></section></div></main>'
}
