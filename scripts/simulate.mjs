import { simulate } from '../dist/js/simulation/run.js'
import { modes, athletes, stockBuild, yoyos } from '../dist/js/content/catalog.js'
import { commons } from '../dist/js/content/techniques.js'
import { swapYoyo } from '../dist/js/progression/profile.js'

const count = Number(process.argv[2] ?? 300)
if (!Number.isInteger(count) || count < 1 || count > 50000) throw Error('请提供 1 至 50000 的整数')
const learned=commons.map(item=>item.id)
for (const [mode,record] of Object.entries(modes)){
  const size=mode==='duel'?1:3
  const stats={我方胜:0,对手胜:0,平局:0,裁定:0,行动:0,重抛:0,绝技:0,失误:0}
  for (let index=0;index<count;index++){
    const teams=[0,1].map(side=>Array.from({length:size},(_,slot)=>{
      const who=athletes[(index+side*3+slot)%athletes.length]
      const build=stockBuild(who.id,true)
      if(index%3===1)swapYoyo(build,yoyos[(index*7+side*4+slot)%yoyos.length].id,learned)
      return build
    }))
    const game=simulate({id:'sim-'+index,mode,seed:(index*16483)>>>0,arena:record.arena,rule:'standard',formation:true,teams})
    stats[game.winner==='draw'?'平局':game.winner===0?'我方胜':'对手胜']++
    stats.裁定+=Number(game.judged)
    stats.行动+=game.actions.length
    stats.绝技+=game.actions.filter(item=>item.move.startsWith('f-')).length
    stats.重抛+=game.actions.filter(item=>item.move==='relaunch').length
    stats.失误+=game.actions.filter(item=>item.grade==='失误').length
  }
  console.log(record.name,count+' 场',stats)
}
