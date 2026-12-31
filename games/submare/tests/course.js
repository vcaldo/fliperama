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

// Guard the top lane long enough to exhaust the tank. The one-tick turns
// face each incoming group without leaving the lane or changing game state.
export const airCourse = {
  seed: 1,
  inputs: [
    [129, DOWN | FIRE], [149, FIRE],
    ...[150, 277, 561, 814, 977, 1230, 1514, 1767].flatMap((t, i) =>
      [[t, (i % 2 ? RIGHT : LEFT) | FIRE], [t + 1, FIRE]]),
  ],
}

// A run through ten full deliveries. Each number encodes tick * 32 + buttons,
// exactly as sent to the server. Release horizontal input at the old boundaries
// to follow the same route now that the player can travel farther on both sides.
const moves = [
  4146, 4922, 5689, 6449, 6834, 7224, 7609, 8757, 9526, 11442, 11833, 13361,
  14736, 15668, 17568, 27698, 28600, 30836, 32633, 33528, 33972, 34416, 36660, 37560, 38906, 39349,
  39796, 40696, 41140, 42040, 43828, 44278, 45170, 46518, 47392, 57402, 57880, 59641, 60534, 61424,
  63672, 64564, 65016, 66356, 67248, 68600, 70388, 71280, 72180, 72629, 73073, 74425,
  75317, 76244, 77536, 87096, 87990, 88433, 88880, 90232, 90682, 92017, 92466, 92918, 93813, 94714,
  96501, 97393, 98297, 98740, 100081, 100976, 101432, 102320, 102772, 103672, 104112, 105908, 106784,
  116792, 118580, 119482, 120824, 122166, 123961, 126198, 127545, 127988, 128880, 129336, 131125,
  132464, 132916, 134265, 134712, 135610, 136950, 137845, 138292, 138736, 139192, 139641, 140080, 140536,
  141428, 143218, 143673, 145013, 145460, 146800, 147258, 148153, 148600, 149050, 149493, 150388, 151280, 153524,
  153974, 154848, 163384, 165622, 167417, 169201, 169653, 170004, 170102, 170548, 171001, 171444, 172338,
  172792, 173684, 174129, 174576, 175034, 175920, 176376, 176821, 177270, 177713, 178612, 179062, 179513,
  179962, 181298, 181750, 183572, 183968, 193593, 195824, 196722, 198512, 199864, 200756, 201656, 202997,
  204785, 205242, 205688, 206130, 208373, 209273, 209717, 211488, 221241, 221816, 222138, 223033, 223926,
  224373, 224820, 225264, 227962, 229750, 230645, 231092, 231545, 232880, 233336, 233780, 234672, 235130,
  237364, 238256, 238712, 239605, 240497, 241844, 244064, 253498, 254390, 254834, 255289, 255736,
  256176, 257526, 258425, 259313, 260662, 261552, 262001, 263792, 265594, 266481, 266928, 269174, 269621,
  270065, 270512, 273210, 274101, 275000, 275444, 275888, 277220, 277664, 287282, 287738, 289529, 290426,
  292208, 293109, 294001, 294906, 295352, 295797, 296697, 297592, 298484, 298934, 299385, 299832, 300724, 301168,
  301626, 304756, 305208, 306548, 306997, 308337, 310116, 311456,
]

export const tour = { seed: 64, moves, inputs: moves.map(n => [n >> 5, n & 31]) }
