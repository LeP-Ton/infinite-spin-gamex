import type { Athlete, Passive, Technique, Yoyo } from '../core/model.js'
import { athletes, equipment, roster, stockKits, yoyos } from './catalog.js'
import { commons, signatures, techniques } from './techniques.js'

// 构建时注入内容包。包内立绘与球体使用与首发资源一致的文件命名和挂点格式。
export interface ContentPack {
  namespace: string
  athletes: Array<{profile:Athlete; yoyo:string; passive:Passive; moves:string[]}>
  yoyos: Yoyo[]
  moves: Technique[]
}

export function registerPack(pack:ContentPack) {
  const prefix = pack.namespace + '-'
  const ids = new Set([...Object.keys(roster),...Object.keys(equipment),...Object.keys(techniques)])
  const assets = new Set(yoyos.map(ball=>ball.index))
  if (!/^[a-z][a-z0-9-]+$/.test(pack.namespace)) throw new Error('内容包命名空间无效')
  for (const item of [...pack.athletes.map(entry=>entry.profile),...pack.yoyos,...pack.moves]) {
    if (!item.id.startsWith(prefix) || ids.has(item.id) || !/^[a-z0-9-]+$/.test(item.id)) throw new Error('资源编号冲突或缺少包前缀')
    ids.add(item.id)
  }
  for (const ball of pack.yoyos) {
    if (!Number.isInteger(ball.index) || ball.index < 0 || assets.has(ball.index)) throw new Error('球体贴图编号冲突')
    assets.add(ball.index)
  }
  const balls = {...equipment,...Object.fromEntries(pack.yoyos.map(item=>[item.id,item]))}
  const moves = {...techniques,...Object.fromEntries(pack.moves.map(item=>[item.id,item]))}
  for (const kit of pack.athletes) {
    const signature = moves[kit.profile.signature]
    const style = kit.profile.style
    if (balls[kit.yoyo]?.style !== style || !signature?.signature || signature.style !== style ||
        !kit.moves.length || kit.moves.length > 4 || kit.moves.some(id=>moves[id]?.style !== style || !moves[id]?.tier)) {
      throw new Error('球手初始球体、绝技或招式不兼容')
    }
  }
  // 全包校验完成后才变更全局表，避免中途失败残留部分内容。
  for (const gear of pack.yoyos) {
    yoyos.push(gear)
    equipment[gear.id] = gear
  }
  for (const move of pack.moves) {
    const collection = move.signature ? signatures : commons
    collection.push(move)
    techniques[move.id] = move
  }
  for (const {profile,...kit} of pack.athletes) {
    athletes.push(profile)
    roster[profile.id] = profile
    stockKits[profile.id] = kit
  }
}
