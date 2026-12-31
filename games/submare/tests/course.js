// Recorded control changes. Each entry starts before the given 16 ms update.
// Both the browser demo and the simulation use only player input.
import { DOWN, FIRE, LEFT, RIGHT, UP } from '../public/js/dive.js'

export const course = {
  seed: 64,
  inputs: [
    [129, RIGHT | FIRE], [153, DOWN | RIGHT | FIRE], [177, DOWN | LEFT | FIRE],
    [201, LEFT | FIRE], [213, RIGHT | FIRE], [225, DOWN | FIRE], [237, DOWN | LEFT | FIRE],
    [273, UP | LEFT | FIRE], [297, UP | RIGHT | FIRE], [357, RIGHT | FIRE],
    [369, DOWN | LEFT | FIRE], [417, LEFT | FIRE], [460, FIRE], [489, UP | FIRE], [549, 0],
  ],
}

export const defeat = { seed: 1, ticks: 1833, moves: [DOWN | FIRE] }

// Two single-passenger returns, then wait at the surface for the boat.
export const boatCourse = {
  seed: 100,
  inputs: [
    [129, DOWN | FIRE], [142, FIRE], [363, UP | FIRE], [376, 0],
    [390, DOWN | FIRE], [403, FIRE], [815, UP | FIRE], [828, 0],
  ],
}
