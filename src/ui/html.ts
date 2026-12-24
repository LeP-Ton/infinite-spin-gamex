import { equipment, roster } from '../content/catalog.js'
import type { Athlete, MatchConfig, Yoyo } from '../core/model.js'
import { ropeNames } from '../content/techniques.js'
import type { Technique } from '../core/model.js'

export const escapeHtml = (value:unknown) => String(value).replace(/[&<>"']/g,char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!))
export const selected = (yes:boolean) => yes ? ' selected' : ''
export const disabled = (yes:boolean) => yes ? ' disabled' : ''
export const checked = (yes:boolean) => yes ? ' checked' : ''
export const option = (value:string | number,label:string,current:unknown,locked=false) => '<option value="' + escapeHtml(value) + '"' + selected(value === current) + disabled(locked) + '>' + escapeHtml(label) + '</option>'
export const percent = (value:number,total:number) => total > 0 ? Math.round(value/total*100) : 0
export const poseArt = (who:Athlete,frame:number,className='') => '<img draggable="false" class="' + className + '" src="art/' + who.id + '-' + frame + '.png" alt="' + who.name + '">'
export const portrait = (who:Athlete,className='') => '<img draggable="false" class="' + className + '" src="art/' + who.id + '-portrait.png" alt="">'
export const gearArt = (gear:Yoyo,className='') => '<img draggable="false" class="' + className + '" src="art/gear-' + gear.index + '.png" alt="' + gear.name + '">'
export const bar = (value:number,max:number,kind:string) => '<span class="meter '+ kind +'"><i style="--value:' + percent(value,max) + '%"></i></span>'

export function flow(move:Technique) {
  const from = move.from === 'any' ? '任意绳位' : move.from.map(state => ropeNames[state]).join(' / ')
  return '<span class="flow"><span>'+ from +'</span><b aria-hidden="true">→</b><span>'+ (move.to ? ropeNames[move.to] : '保持绳位') +'</span></span>'
}
export function heading(title:string, text:string, actions='') {
  return '<header class="page-title"><div><h1>'+title+'</h1><p>'+text+'</p></div>'+actions+'</header>'
}
export function matchTeam(config:MatchConfig,side:0|1) {
  return '<div class="mini-team">'+config.teams[side].map(build => '<span class="mini-person" style="--athlete:'+roster[build.athlete].color+'">'+portrait(roster[build.athlete])+'<span><b>'+roster[build.athlete].name+'</b><small>'+equipment[build.yoyo].style+' · '+equipment[build.yoyo].name+'</small></span></span>').join('')+'</div>'
}
