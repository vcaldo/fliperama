import { STEP_MS, mission, step } from './dive.js'

// Consume complete simulation steps only. Paint between the last two positions,
// including on 90/144 Hz displays. Discard wall time when the game is paused.
export function run(seed) {
  const state = mission(seed)
  const moves = []
  let previous, fraction = 0, last = 0
  return {
    state,
    record: () => ({ seed, ticks: state.tick, moves }),
    freeze() { previous = undefined },
    frame(ms, input, event) {
      if (previous !== undefined) fraction += Math.max(0, Math.min(125, ms - previous)) / STEP_MS
      // Input is sampled at performance.now(). An animation callback can then
      // arrive with a timestamp slightly older than that input.
      previous = Math.max(previous ?? ms, ms)
      while (fraction + 1e-9 >= 1 && !state.end) {
        if (input !== last) {
          moves.push(state.tick * 32 + input)
          last = input
        }
        step(state, input, event)
        fraction -= 1
      }
      return state.end ? 1 : Math.max(0, fraction)
    },
  }
}

export const interpolate = (before, now, fraction) => before + (now - before) * fraction
