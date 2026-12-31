import { setImmediate } from 'node:timers/promises'
import { SESSION_SECONDS } from '../../server/telegram-store.js'
import { HZ, mission, step } from './public/js/dive.js'

// One integer per input change, at most one per tick. The last 5 bits are buttons.
// Limit the server's work to the lifetime of a session, without a gameplay timer.
export async function replay(body) {
  const { seed, ticks, moves } = body
  if (Object.keys(body).length !== 3 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff ||
      !Number.isInteger(ticks) || ticks < 1 || ticks > SESSION_SECONDS * HZ ||
      !Array.isArray(moves) || moves.length > ticks) return
  let last = -1, input = 0
  for (const move of moves) {
    if (!Number.isInteger(move) || move < 0 || move >= ticks * 32 || (move >> 5) <= last ||
        (move & 31) === input || (move & 3) === 3 || (move & 12) === 12) return
    last = move >> 5
    input = move & 31
  }
  const s = mission(seed)
  input = 0
  let cursor = 0
  while (s.tick < ticks && !s.end) {
    if (cursor < moves.length && (moves[cursor] >> 5) === s.tick) input = moves[cursor++] & 31
    step(s, input)
    if (s.tick % 8192 === 0) await setImmediate()
  }
  if (s.end && s.tick === ticks) return s.score
}
