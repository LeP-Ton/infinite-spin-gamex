import { beats, counterStyle, experienceCap, experienceStep, position, styleOf } from '../battle/formation.js'
import { decide } from '../ai/strategy.js'
import { activeFighters, acceptInput, choices, fighterById, turnOrder } from '../battle/engine.js'
import type { Action, Battle, Fighter } from '../battle/engine.js'
import { arenas, equipment, modes, roster } from '../content/catalog.js'
import { brace, relaunch, ropeNames, techniques } from '../content/techniques.js'
import type { Command } from '../core/model.js'
import { timeline } from '../animation/timeline.js'
import type { Timeline } from '../animation/timeline.js'
import { Arena, preload } from '../renderer/arena.js'
import type { Sound } from '../renderer/sound.js'
import type { Reward, Settings } from '../progression/profile.js'
import { bar, disabled, escapeHtml, flow, option, percent, portrait } from './html.js'

export function battleFrame(battle:Battle,replay:boolean) {
  const {config} = battle
  return '<main class="shell battle-shell"><div class="match-top"><div><b>'+arenas[config.arena].name+'</b><span>'+modes[config.mode].name+(replay?' · 回放':'')+
    '</span></div><div class="round-controls" id="round-controls"></div></div>'+
    '<section class="arena-frame" aria-label="竞技赛场"><canvas id="arena-canvas" aria-label="双方球手与悠悠球技巧演出"></canvas>'+
    '<div id="battle-hud" class="battle-hud"></div><div id="action-call" class="action-call" aria-live="polite"></div><div id="arena-caption" class="arena-caption"></div><div id="arena-pause" class="arena-pause" hidden></div></section>'+
    '<section id="command-panel" class="command-panel" aria-label="竞技指令"></section></main>'
}

function miniMeter(fighter:Fighter) {
  const who = roster[fighter.build.athlete]
  return '<div class="fighter-meter" style="--athlete:'+who.color+'">'+portrait(who)+'<div class="fighter-vitals"><div class="fighter-label"><b>'+who.name+'</b><span>'+equipment[fighter.build.yoyo].style+' · '+(fighter.spirit > 0 ? ropeNames[fighter.rope] : '出局')+(fighter.partner?' · 接拍':'')+'</span></div>'+
    '<div class="resource-line"><span>气势</span>'+bar(fighter.spirit,fighter.maxSpirit,'spirit')+'<b>'+fighter.spirit+'</b></div>'+
    '<div class="resource-line tiny"><span>旋转</span>'+bar(fighter.spin,fighter.maxSpin,'ice')+'<b>'+fighter.spin+'</b></div>'+
    '<div class="resource-line tiny"><span>斗志</span>'+bar(fighter.rage,100,'rage')+'<b>'+fighter.rage+'</b></div></div></div>'
}
function hud(battle:Battle) {
  const side = (value:0|1) => {
    const members = battle.fighters.filter(fighter=>fighter.side===value)
    const playing = members.filter(fighter=>battle.active.includes(fighter.id))
    const ready = playing.length ? playing : [members[members.length-1]]
    if (value===1 && battle.config.mode==='team') ready.reverse()
    return '<div class="battle-side side-'+value+'">'+ready.map(miniMeter).join('')+
      (battle.config.mode === 'relay' ? '<div class="relay-bench">'+members.map(item => '<span title="'+roster[item.build.athlete].name+'" class="'+(item.spirit===0?'out':'')+(battle.active.includes(item.id)?' live':'')+'">'+portrait(roster[item.build.athlete])+'</span>').join('')+'</div>' : '')+'</div>'
  }
  return side(0)+'<div class="queue"><span>行动顺序</span><div>'+turnOrder(battle,6).map((fighter,index) => '<i class="'+(fighter.side===0?'ally':'enemy')+(index===0?' immediate':'')+'" title="'+roster[fighter.build.athlete].name+'">'+portrait(roster[fighter.build.athlete])+'</i>').join('')+'</div><small>第 '+(battle.actions.length+Number(battle.winner===null))+' 手</small></div>'+side(1)
}
function actionLine(event:Action,battle:Battle) {
  const actor = fighterById(battle,event.actor)
  const who = roster[actor.build.athlete]
  const move = techniques[event.move]
  const damage = event.changes.reduce((sum,change) => sum + (change.id===actor.id ? 0 : Math.max(0,-change.spirit)),0)
  return '<span class="log-seat '+(actor.side?'enemy':'ally')+'">'+who.name+'</span><b>'+move.name+'</b><span>'+event.grade+(event.linked?' · 连携':'')+(damage?' · '+damage+' 气势':'')+'</span>'
}

function canUseSpecial(fighter:Fighter) {
  const move = techniques[roster[fighter.build.athlete].signature]
  return fighter.build.signatureEnabled!==false && move.style===styleOf(fighter.build)
}

function watchBar(battle:Battle) {
  const buttons = battle.fighters.filter(f=>f.side===0).map(f=>{
    const who = roster[f.build.athlete]
    const special = techniques[who.signature]
    const queued = battle.config.queuedSpecials?.includes(f.id)
    const status = !f.spirit ? '已出局' : !battle.active.includes(f.id) ? '待上场' : !canUseSpecial(f) ? '未装备'
      : f.rage<60 ? '斗志 '+f.rage+'/60' : f.spin<special.min ? '等待续转'
      : special.from!=='any' && !special.from.includes(f.rope) ? '等待绳位' : '已就绪'
    return '<button data-action="queue-special" data-value="'+f.id+'" aria-pressed="'+!!queued+'" title="'+who.name+' · '+special.name+'，再次点击取消预约"'+disabled(!f.spirit||!canUseSpecial(f))+
      ' style="--athlete:'+who.color+'">'+portrait(who)+'<span><b>'+special.name+'</b><small>'+(queued && f.spirit?'已预约 · ':'')+status+'</small></span>'+bar(Math.min(60,f.rage),60,'rage')+'</button>'
  }).join('')
  return '<div class="watch-note"><b>'+(battle.config.holdSpecial?'仅放预约绝技':'自动释放绝技')+'</b><small>点选球手，满足条件时优先释放</small></div>'+buttons
}

export class MatchView {
  readonly battle:Battle
  private readonly arena:Arena
  private running = true
  private ready = false
  private loopId = 0
  private lastTime = 0
  private worldTime = 0
  private autoClock = 0
  private finishClock = 0
  private sequence:Timeline|null = null
  private before:Battle|null = null
  private paused = false
  private cinema = false
  private lastButtons = ''
  private lastBar = ''
  private target?:string
  private timeoutStatus = false
  private auto: boolean
  private speed: number
  private readonly replay?:Command[]

  constructor(battle:Battle,private sound:Sound,private settings:Settings,
    private saved:(battle:Battle) => void,private done:(battle:Battle) => void,replay?:Command[]) {
    this.battle = battle
    this.replay = replay
    this.speed = settings.speed
    this.auto = !!battle.config.event || battle.config.auto !== false
    const canvas = document.querySelector<HTMLCanvasElement>('#arena-canvas')!
    this.arena = new Arena(canvas)
    canvas.addEventListener('pointerup',event=>{
      if (this.sequence || this.paused || this.auto || this.replay) return
      const selected = this.arena.targetAt(event,this.battle)
      if (selected) this.setTarget(selected)
    })
    void this.prepareArena()
  }
  private async prepareArena() {
    const overlay = document.querySelector<HTMLElement>('#arena-pause')!
    overlay.hidden = false
    overlay.innerHTML = '<div class="pause-panel"><h2>球手入场</h2><span role="status"></span>'+
      '<button class="btn secondary" data-action="leave-match">返回大厅</button></div>'
    const status = overlay.querySelector('span')!
    try {
      await preload(this.battle,(done,total)=>{
        status.textContent = '正在加载赛场和球手 · '+done+' / '+total
      })
    } catch {
      if (!this.running) return
      const message = document.createElement('span')
      message.textContent = '加载失败，请检查网络连接'
      const retry = document.createElement('button')
      retry.className = 'btn primary'
      retry.textContent = '重新加载'
      retry.onclick = ()=>void this.prepareArena()
      status.replaceWith(message,retry)
      return
    }
    if (!this.running) return
    this.ready = true
    this.sound.arena(this.battle.config.arena)
    this.update(true)
    this.loopId = requestAnimationFrame(this.loop)
  }
  get isPaused() { return this.paused }
  dispose() {
    this.running = false
    cancelAnimationFrame(this.loopId)
    this.arena.dispose()
    this.sound.arena()
  }
  setTarget(id:string) {
    if (!activeFighters(this.battle).some(fighter=>fighter.id===id)) return
    this.target = id
    this.update(false)
  }
  queueSpecial(id:string) {
    const cfg = this.battle.config
    const fighter = this.battle.fighters.find(f=>f.id===id && f.side===0)
    if (!this.auto || this.replay || this.battle.winner!==null || !fighter?.spirit || !canUseSpecial(fighter)) return
    const queue = cfg.queuedSpecials ?? []
    cfg.queuedSpecials = queue.includes(id) ? queue.filter(entry=>entry!==id) : [...queue,id]
    this.saved(this.battle)
    this.update(false)
  }
  toggleSpecial() {
    if (this.replay || this.battle.winner!==null || !this.auto) return
    const cfg = this.battle.config
    cfg.holdSpecial = !cfg.holdSpecial
    this.saved(this.battle)
    this.update(false)
  }
  toggleAuto() {
    if (this.battle.config.event) return
    if (this.replay || this.battle.winner !== null) return
    this.cinema = false
    this.auto = !this.auto
    this.battle.config.auto = this.auto
    this.saved(this.battle)
    this.autoClock = 0
    this.update(false)
  }
  toggleCinema() {
    if (!this.auto && !this.replay) return
    this.cinema = !this.cinema
    this.update(false)
  }
  toggleSpeed() {
    this.speed = this.speed === 3 ? 1 : this.speed + 1
    this.update(false)
  }
  setSpeed(value:number) { this.speed = value; this.update(false) }
  setPause(value:boolean) {
    this.paused = value
    this.update(false)
  }
  command(id:string) {
    if (this.sequence || this.paused || this.auto || this.replay || this.battle.winner !== null) return
    if (!this.battle.current || fighterById(this.battle,this.battle.current).side !== 0) return
    const choice = choices(this.battle).find(item => item.move.id === id)
    if (!choice || choice.reason) return
    const selected = choice.targets.find(fighter => fighter.id === this.target)
    if (choice.move.target === 'ally' && !selected && choice.targets.length > 1) {
      const friend = [...choice.targets].sort((a,b) => a.spirit/a.maxSpirit-b.spirit/b.maxSpirit)[0]
      this.setTarget(friend.id)
      const preview = document.querySelector('#move-preview')
      if (preview) preview.textContent = '已选择 '+roster[friend.build.athlete].name+'，可以更换目标。再次选择该招式确认支援。'
      return
    }
    const target = selected ?? choice.targets[0]
    this.apply({move:id,target:target.id})
  }
  key(key:string) {
    if (!this.ready) return false
    if (key === 'Escape' || key === ' ') { this.setPause(!this.paused); return true }
    if (key === 'a') { this.auto ? this.toggleSpecial() : this.toggleAuto(); return true }
    if (key === 'h') { this.toggleCinema(); return true }
    if (key === 's') { this.toggleSpeed(); return true }
    if (key === 'q') { this.command(brace.id); return true }
    if (key === 'r') { this.command(relaunch.id); return true }
    if (!this.battle.current) return false
    const actor = fighterById(this.battle,this.battle.current)
    if (key === '5') { this.command(roster[actor.build.athlete].signature); return true }
    if (['1','2','3','4'].includes(key)) {
      this.command(actor.build.moves[Number(key)-1] ?? '')
      return true
    }
    return false
  }
  inspect(id:string) {
    const view = document.querySelector('#move-preview')
    const choice = choices(this.battle).find(item => item.move.id === id)
    if (!view || !choice || this.sequence) return
    const move = choice.move
    view.innerHTML = flow(move)+'<span class="preview-text">'+move.text+' · 最低 '+move.min+' 转 · 消耗 '+choice.cost+' 转'+
      (choice.reason?' <strong>'+choice.reason+'</strong>':' · 预估 '+choice.grade+(choice.risk?' · 失误率 '+Math.round(choice.risk)+'%':''))+'</span>'
  }
  private apply(command:Command,reason?:string) {
    this.before = {
      ...this.battle,fighters:structuredClone(this.battle.fighters),active:[...this.battle.active],actions:[...this.battle.actions],
    }
    const event = acceptInput(this.battle,{
      actor:this.battle.current!,
      actionIndex:this.battle.actions.length,
      command,
    },reason)
    this.sequence = timeline(event,!this.motion,fighterById(this.before,event.actor))
    this.sound.release(!!techniques[event.move].signature)
    this.saved(this.battle)
    this.target = undefined
    this.update(false)
  }
  private get motion() {
    return this.settings.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches
  }
  private loop = (now:number) => {
    if (!this.running) return
    const delta = this.lastTime ? Math.min(.05,(now-this.lastTime)/1000) : 0
    this.lastTime = now
    if (!this.paused && !document.hidden) {
      const scaled = delta*this.speed
      this.worldTime += this.motion ? scaled : 0
      if (this.sequence) {
        const phase = this.sequence.at / this.sequence.length
        const decisive = this.sequence.shape === 'finale' || this.sequence.event.exits.length>0
        const slowMotion = this.motion && decisive && Math.abs(phase-this.sequence.impact)<.075
        this.sequence.at += scaled * (slowMotion ? .56 : 1)
        if (!this.sequence.sounded && this.sequence.at >= this.sequence.length*this.sequence.impact) {
          this.sequence.sounded = true
          const evt = this.sequence.event
          const move = techniques[evt.move]
          if (move.effect.power) this.sound.hit(!!move.signature,evt.grade !== '失误')
          this.update(true)
        }
        if (this.sequence.at >= this.sequence.length) {
          this.sequence = null
          this.before = null
          this.autoClock = 0
          this.update(true)
          if (this.battle.winner !== null) this.sound.result(this.battle.winner === 0)
        }
      } else if (this.battle.winner !== null) {
        this.finishClock += delta
        if (this.finishClock > (this.motion ? 1.28 : .29)) {
          this.done(this.battle)
          return
        }
      } else if (this.battle.current) {
        const actor = fighterById(this.battle,this.battle.current)
        if (this.auto || actor.side === 1 || this.replay) {
          this.autoClock += scaled
          if (this.autoClock > (this.replay ? .17 : .20)) {
            const recorded = this.replay?.[this.battle.actions.length]
            if (recorded) this.apply(recorded)
            else if (this.replay) {
              if (!this.timeoutStatus) {
                this.timeoutStatus = true
                const call = document.querySelector('#action-call')
                if (call) call.textContent = '回放记录结束'
              }
            } else {
              const picked = decide(this.battle)
              this.apply(picked.command,picked.reason)
            }
          }
        }
      }
    }
    this.arena.render(this.before ?? this.battle,this.sequence,this.worldTime,this.target,this.motion,this.battle,this.finishClock)
    this.loopId = requestAnimationFrame(this.loop)
  }
  private hint(actor:Fighter) {
    if (actor.rope === 'rest') return '悠悠球已失速。按 R 收球重抛，补满旋转值并清除压制。'
    if (actor.build.athlete==='lin' && ['1-mount','1-cradle','1-flare'].every(move=>actor.build.moves.includes(move))) {
      const guide:Record<string,string> = {
        free:'先用飞跃搭绳进入线上状态，再用摇篮回摆交叉搭绳。气势先归零的一方出局。',
        mount:'摇篮回摆可以接续当前绳位。连携越顺，斗志积累越快。',
        cross:'三角飞焰后可以接绝技。斗志达到 60 且旋转充足时，按 5 发动。',
        wrap:'留意旋转值。按 5 尝试发动绝技，按 R 可以开始新的旋转周期。',
      }
      if (guide[actor.rope]) return guide[actor.rope]
    }
    return '悬停查看完成度 · 支援时先选我方队员 · 1–4 招式 / 5 绝技 / Q 防守 / R 重抛'
  }
  private update(refreshHud:boolean) {
    if (!this.ready) return
    const battle = this.battle
    const bHud = document.querySelector<HTMLElement>('#battle-hud')!
    const panel = document.querySelector<HTMLElement>('#command-panel')!
    const pause = document.querySelector<HTMLDivElement>('#arena-pause')!
    const call = document.querySelector<HTMLElement>('#action-call')!
    const caption = document.querySelector<HTMLElement>('#arena-caption')!
    const controls = document.querySelector<HTMLElement>('#round-controls')!
    const previous = this.before ?? battle
    if (refreshHud) bHud.innerHTML = hud(this.sequence?.sounded ? battle : previous)
    const winner = battle.winner
    const moving = !!this.sequence
    const actor = previous.current ? fighterById(previous,previous.current) : undefined
    const manual = !!actor && actor.side === 0 && !this.auto && !moving && !this.paused && !this.replay
    if (actor && !this.target && manual) this.target = activeFighters(battle).filter(fighter => fighter.side !== actor.side)[0]?.id
    const watching = this.auto || !!this.replay
    panel.className = watching ? 'watch-bar' : 'command-panel'
    panel.hidden = !!this.replay || this.cinema
    bHud.hidden = caption.hidden = call.hidden = this.cinema
    panel.closest('main')!.classList.toggle('watching',watching)
    const buttons = (!this.replay && !battle.config.event ? '<button class="btn small secondary" data-action="auto"'+disabled(winner!==null)+'>'+(this.auto?'切至手动':'切至自动')+'</button>' : '')+
      (this.auto && !this.replay ? '<button class="btn small secondary" data-action="special-mode" aria-pressed="'+!battle.config.holdSpecial+'"'+disabled(winner!==null)+'>'+(battle.config.holdSpecial?'绝技预约':'绝技自动')+'</button>' : '')+
      (watching ? '<button class="btn small secondary" data-action="cinema" aria-pressed="'+this.cinema+'">'+(this.cinema?'显示界面':'专注观战')+'</button>' : '')+
      '<button class="btn small secondary" data-action="speed" aria-label="切换战斗倍速">'+this.speed+'×</button>'+
      '<button class="btn small secondary" data-action="pause">'+(this.paused?'继续':'暂停')+'</button>'
    if (this.lastButtons !== buttons) {
      this.lastButtons = buttons
      controls.innerHTML = buttons
    }
    pause.hidden = !this.paused
    pause.innerHTML = this.paused ? '<div class="pause-panel"><h2>比赛暂停</h2><button class="btn primary" data-action="pause">继续比赛</button><button class="btn secondary" data-action="leave-match">'+(this.replay?'退出回放':'保存并返回大厅')+'</button></div>' : ''
    const event = this.sequence?.event
    const exits = this.sequence?.sounded && event?.exits.length ? event.exits.map(id=>roster[fighterById(battle,id).build.athlete].name).join('、')+' 出局' : ''
    call.classList.toggle('highlight',!!exits || !!event && !!techniques[event.move].signature)
    call.innerHTML = exits ? '<strong>'+exits+'</strong><span>'+techniques[event!.move].name+'</span>' : event ? '<strong>'+techniques[event.move].name+'</strong><span>'+ (this.sequence!.sounded ? event.grade+(event.linked?' · 连携':'') : roster[fighterById(battle,event.actor).build.athlete].name) +'</span>'
      : winner !== null ? '<strong>'+ (winner===0?'我方获胜':winner===1?'对手获胜':'平局') +'</strong>' : ''
    const portrait=this.motion && this.sequence?.shape==='finale' && !this.sequence.sounded
    call.classList.toggle('on',!portrait && (!!event || winner!==null))
    const last = (this.sequence && !this.sequence.sounded ? previous : battle).actions.at(-1)
    caption.innerHTML = last ? actionLine(last,battle)+(last.notes.length?'<small>'+last.notes[0]+'</small>':'')
      : '<span>双方已完成开场出球</span><small>搭绳与连携会积累斗志</small>'
    if (watching) {
      // 命中帧才揭示结算，避免绝技栏提前泄露淘汰结果。
      const shown = this.sequence && !this.sequence.sounded ? previous : battle
      const content = this.replay ? '' : watchBar(shown)
      if (this.lastBar !== content) {
        this.lastBar = content
        panel.innerHTML = content
      }
      return
    }
    this.lastBar = ''
    const options = actor ? choices(previous) : []
    if (!actor) {
      panel.innerHTML = '<div class="command-head"><strong>等待赛事结算</strong></div>'
      return
    }
    const who = roster[actor.build.athlete]
    const color = who.color
    const arenaFighters = activeFighters(previous)
    const target = arenaFighters.find(fighter=>fighter.id===this.target)
    const states = [
      actor.pressure > 0 ? '压制 −'+actor.pressure : '',
      actor.guard > 0 ? '防守 '+actor.guard+'%' : '',
      actor.renew > 0 ? '续转 '+actor.renew+' 手' : '',
      actor.focus > 0 ? '专注 '+actor.focus+' 手' : '',
      actor.combo > 0 ? actor.combo+' 连' : '',
    ].filter(Boolean)
    const note = moving ? '演出中' : actor.side === 1 ? '对手行动' : '选择招式'
    const equipped = actor.build.moves.map((id,i) => [id,String(i+1)] as const)
    const shortcuts = [...equipped,[who.signature,'5'],[brace.id,'Q'],[relaunch.id,'R']]
    panel.innerHTML = '<div class="command-head"><div><span class="command-dot" style="--athlete:'+color+'"></span><b>'+who.name+'</b><span class="tag line">'+note+'</span><span class="muted command-rope">'+ropeNames[actor.rope]+' · 第 '+actor.cycle+' 周期'+(states.length ? ' · '+states.join(' · ') : '')+'</span></div>'+
      '<label class="target-control">目标 <select id="battle-target" data-field="battle-target"'+disabled(!manual)+'>'+arenaFighters.map(item=>option(item.id,(item.side===actor.side?'我方 · ':'')+roster[item.build.athlete].name,target?.id)).join('')+'</select></label></div>'+
      '<div class="command-grid">'+shortcuts.map(([id,key])=>{
        const c = options.find(choice=>choice.move.id===id)
        if (!c) return ''
        const blocked = !!c.reason
        const move = c.move
        return '<button class="skill-button type-'+move.shape+(move.signature?' ultimate':'')+(blocked?' locked':'')+'" data-action="command" data-value="'+id+'" data-inspect="'+id+'" aria-disabled="'+(!manual || blocked)+'" title="'+escapeHtml(c.reason||move.text)+'"><span class="skill-key">'+key+'</span><span class="tech-icon type-'+(move.signature ? who.id : move.shape)+'" aria-hidden="true"></span><strong>'+move.name+'</strong><small>'+ (blocked ? c.reason : move===relaunch?'补满转速':move===brace?'30% 防守':c.cost+' 旋转'+(move.signature?' · 60 斗志':'')) +'</small></button>'
      }).join('')+'</div><div id="move-preview" class="move-preview">'+(manual ? this.hint(actor) : '空格暂停 · A 自动 · Q 防守 · R 重抛')+'</div>'
  }
}

export function resultFrame(battle:Battle,reward:Reward|null,replay:boolean) {
  const won = battle.winner === 0
  const draw = battle.winner === 'draw'
  const announce = won ? '竞技胜利' : draw ? '势均力敌' : '本场惜败'
  const exception = battle.actions.filter(event=>event.notes.length || event.grade==='失误' || event.linked || techniques[event.move].signature)
  const featured = exception.slice(-6).reverse()
  const mine = battle.fighters.filter(f => f.side === 0)
  const mistakes = mine.reduce((sum,f) => sum+f.stats.misses,0)
  const threat = battle.fighters.filter(f=>f.side===1).sort((a,b)=>b.stats.damage-a.stats.damage)[0]
  const counter = mine.find(f=>beats(styleOf(f.build))===styleOf(threat.build))
  const matchup = battle.config.formation && threat.stats.damage > 0
    ? '对方的'+roster[threat.build.athlete].name+'造成了 '+threat.stats.damage+' 点伤害。'+
      (counter ? roster[counter.build.athlete].name+'的流派克制这位对手。' : '可尝试用 '+counterStyle(styleOf(threat.build))+' 流派克制这位对手。')
    : ''
  const review = battle.judged ? '到达行动上限，按全队剩余气势比例裁定。'
    : mistakes ? '我方有 '+mistakes+' 次失误。低转速、高难度及对方压制都会影响完成度，可为球手配置稳定部件或提升招式熟练度。'
    : mine.some(f=>f.rage>=60 && f.spirit===0) ? '有队员带着足够发动绝技的斗志出局。提前进入绝技所需的绳位，可以更早把握机会。'
    : mine.some(f=>f.rope==='rest' && f.spirit===0) ? '有队员在失速后出局。预留重抛窗口或配置高回收球体可更快恢复旋转。'
    : '我方剩余气势耗尽。对照对局日志中的最后一次压制，尝试在自动策略里提高防守优先级，或用干扰招式推迟对手行动。'
  const score = [0,1].map(side=>battle.fighters.filter(f=>f.side===side).reduce((sum,f)=>sum+f.spirit,0))
  const star = [...mine].sort((a,b)=>b.stats.damage-a.stats.damage || b.stats.assists-a.stats.assists)[0]
  const identity = star.build.athlete
  const growth = reward?.growth.map(g=>{
    const full = g.experience>=experienceCap
    const change = g.before!==g.after ? '等级 '+g.before+' → '+g.after : '等级 '+g.after
    return '<button data-action="grow" data-value="'+g.athlete+'">'+portrait(roster[g.athlete])+
      '<span><b>'+roster[g.athlete].name+'　'+change+'</b><small>'+(g.gained?'经验 +'+g.gained+'　':'')+(full?'已满级': '下一级 '+g.experience%experienceStep+'/'+experienceStep)+'</small></span>培养 ↗</button>'
  }).join('')
  return '<main class="shell inner-page results"><section class="result-hero '+(won?'win':'loss')+'" style="--card:url(art/'+battle.config.arena+'.jpg)">'+
    '<img src="art/'+identity+'-'+(won?5:4)+'.png" alt=""><div><span class="tag">'+(replay?'赛事回放':modes[battle.config.mode].name)+'</span><h1>'+announce+'</h1><p>'+ (reward?.title ?? arenas[battle.config.arena].name) +' · '+battle.actions.length+' 手'+(battle.judged?' · 裁判判定':'')+'</p><div class="result-score"><span>'+score[0]+'</span><b>总气势</b><span>'+score[1]+'</span></div></div></section>'+
    '<div class="result-actions"><button class="btn primary" data-action="result-next">'+ (battle.config.event&&!replay?(won?'继续布阵':'调整阵容'):'返回大厅') +' <span>→</span></button><button class="btn secondary" data-action="replay">回放本场</button><span>种子 <b>'+battle.config.seed+'</b></span></div>'+
    (reward?'<section class="panel reward"><div><small>训练币</small><strong>+'+reward.credits+'</strong></div>'+(reward.firstClear?'<div><small>通关解锁</small><strong>'+reward.unlocks+'</strong></div>':'')+(reward.practice.length?'<div><small>熟练度提升</small><strong>'+[...new Set(reward.practice)].join('、')+'</strong></div>':'')+'</section>':'')+
    (growth ? '<section class="growth-rewards">'+growth+'</section>' : '')+
    (!won ? '<section class="panel reward"><p>'+matchup+review+'</p></section>' : '')+
    '<section class="panel result-stats"><div class="section-title compact"><h2>策略分析</h2><span>旋转效率按压制气势 ÷ 技巧转耗计算</span></div><div class="table-wrap"><table><thead><tr><th>球手</th><th>行动</th><th>伤害</th><th>支援</th><th>连携</th><th>失误率</th><th>转耗 / 空转衰减</th><th>旋转效率</th></tr></thead><tbody>'+
    battle.fighters.map(f=>'<tr><td><span class="stat-side '+(f.side?'enemy':'ally')+'">'+(f.side?'对手':'我方')+'</span>'+roster[f.build.athlete].name+(battle.config.formation && battle.config.mode==='team'?' · '+position('team',f.slot).name:'')+'</td><td>'+f.stats.actions+'</td><td>'+f.stats.damage+'</td><td>'+f.stats.assists+'</td><td>'+(f.stats.comboAttempts?percent(f.stats.combos,f.stats.comboAttempts)+'% · '+f.stats.combos+'/'+f.stats.comboAttempts:'—')+'</td><td>'+percent(f.stats.misses,f.stats.actions)+'%</td><td>'+f.stats.spinSpent+' / '+f.stats.spinLost+'</td><td>'+(f.stats.spinSpent? (f.stats.damage/f.stats.spinSpent).toFixed(2):'—')+'</td></tr>').join('')+
    '</tbody></table></div><div class="usage-list">'+battle.fighters.filter(f=>f.stats.actions).map(f=>'<details><summary>'+roster[f.build.athlete].name+' · 招式次数</summary><div>'+Object.entries(f.stats.used).map(([id,n])=>'<span>'+techniques[id].name+' <b>×'+n+'</b></span>').join('')+'</div></details>').join('')+'</div></section>'+
    '<div class="analysis-grid"><section class="panel result-stats"><h2>关键决策</h2>'+ (featured.length?featured.map(evt=>'<article class="decision"><small>第 '+evt.index+' 手</small><div>'+actionLine(evt,battle)+'</div><p>'+escapeHtml([evt.tactic,...evt.notes].filter(Boolean).join(' · ') || (evt.linked?'成功接续前一绳位':'消耗斗志发动绝技'))+'</p></article>').join(''):'<p class="muted">本场以基础攻防结算。</p>')+'</section>'+
    '<section class="panel result-stats"><h2>对局日志</h2><ol class="results-log">'+battle.actions.map(evt=>'<li>'+actionLine(evt,battle)+'</li>').join('')+'</ol></section></div></main>'
}
