import { LEFT, RIGHT, UP, DOWN, FIRE, STEP_MS } from '../public/js/dive.js'
import { course } from './course.js'

const keys = [[LEFT, 'ArrowLeft'], [RIGHT, 'ArrowRight'], [UP, 'ArrowUp'], [DOWN, 'ArrowDown'], [FIRE, 'Space']]

// Only control the clock and the initial seed. Drive the real page with keys.
export async function prepare(page, seed = course.seed) {
  // Pause in one operation before navigation. Separate install and pause
  // calls leave a variable offset on the 16 ms animation frame grid.
  await page.clock.pauseAt(Date.now() + 1000)
  await page.addInitScript(setSeed, seed)
}

export function setSeed(value) {
  const random = crypto.getRandomValues.bind(crypto)
  crypto.getRandomValues = target => {
    if (target instanceof Uint32Array && target.length === 1) return target.fill(value)
    return random(target)
  }
}

export async function elapse(page, ms) {
  while (ms > 0) {
    const chunk = Math.min(112, ms)
    await page.clock.fastForward(chunk)
    ms -= chunk
  }
}

export function pilot(page, inputs = course.inputs) {
  let ms = 0, index = 0, current = 0
  return async until => {
    while (index < inputs.length && inputs[index][0] * STEP_MS <= until) {
      const [at, next] = inputs[index++]
      await elapse(page, at * STEP_MS - ms)
      ms = at * STEP_MS
      for (const [mask, key] of keys) {
        if ((next ^ current) & mask) await page.keyboard[next & mask ? 'down' : 'up'](key)
      }
      current = next
    }
    await elapse(page, until - ms)
    ms = until
  }
}
