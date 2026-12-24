import { decide } from '../ai/strategy.js'
import { applyCommand, createBattle } from '../battle/engine.js'
import type { Command, MatchConfig } from '../core/model.js'

export function simulate(config: MatchConfig, commands?: readonly Command[]) {
  const battle = createBattle(config)
  if (commands) {
    for (const command of commands) applyCommand(battle,command)
  } else {
    while (battle.winner === null) {
      const picked = decide(battle)
      applyCommand(battle,picked.command,picked.reason)
    }
  }
  return battle
}
