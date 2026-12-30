import { RULES, gateSpacing } from './game.js'

// Horizontal anchors in the full drawings. Crop each sky around its light
// and keep near objects to the sides of the landmark on a narrow phone.
export const SCENES = [
  { id: 'rio', label: 'Rio de Janeiro', focus: .523, sky: .63, water: true },
  { id: 'unb', label: 'UnB', focus: .426, sky: .31, near: .46, water: true },
  { id: 'itau', label: 'Itaú', focus: .50, sky: .39 },
  { id: 'maracana', label: 'Maracanã', focus: .50, sky: .61 },
  { id: 'hugos-mansion', label: "Hugo's Mansion", focus: .502, sky: .39, water: true },
  { id: 'quarto', label: 'Quarto', focus: .528, sky: .645 },
  { id: 'podcast', label: 'Podcast', focus: .652, sky: .76, near: .59 },
]

export function sceneForLevel(level) {
  return SCENES[(level - 1) % SCENES.length]
}

// Each join contains 48 px of both neighbours and 192 new pixels.
// Its three rows use the same baseline as the corresponding scene files.
export const INSET = 48
export const BODY = 864 - 2 * INSET
export const JOIN = 288
export const LAYERS = [
  { key: 'sky', row: 0, height: 288, width: 850, pan: 42, margin: 42, limit: .09 },
  { key: 'landmark', row: 288, height: 288, width: 1152, pan: 136, margin: 190, limit: .18 },
  { key: 'near', row: 576, height: 72, width: 1650, pan: 450, margin: 635 },
]

const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
// Allow for the last physics step after crossing the previous scoring line.
const crossing = RULES.minSpacing - RULES.maxSpeed * RULES.step

// Travel one spacing on either side of the scoring line. Use the actual
// gate on approach, so the join is centred as the level counter advances,
// even when the first gate or the spacing changes.
export function sceneFrame(game, menu, reduced) {
  if (!game) return { scene: menu, pan: .5 }
  const { level, distance, levelStart, gates, score } = game
  const scene = sceneForLevel(level)
  if (reduced) return { scene, pan: .5 }
  const travel = distance - levelStart
  if (level > 1 && travel < crossing) {
    return { scene: sceneForLevel(level - 1), next: scene, progress: .5 + travel / (2 * crossing) }
  }
  const gate = gates.find(gate => !gate.passed)
  let remaining = gate.x + RULES.gateWidth / 2 + RULES.radius - distance
  for (let i = score + 1; i < level * RULES.gatesPerLevel; i++) remaining += gateSpacing(i)
  if (remaining < crossing) {
    return { scene, next: sceneForLevel(level + 1), progress: .5 - remaining / (2 * crossing) }
  }
  const past = level === 1 ? travel : travel - crossing
  return { scene, pan: past / (past + remaining - crossing) }
}

// Work in canvas pixels. Snap lengths and anchors once, before moving the
// camera, so the incoming scene starts on the pixel where the join leaves it.
export function layerFrame(layer, frame, width, scale = 1) {
  const { scene, next, pan, progress } = frame
  const w = Math.ceil(Math.max(layer.width * scale, width + layer.margin * scale))
  const span = Math.round(Math.min(layer.pan * scale, width * (layer.limit ?? Infinity)))
  const offset = (place, t) => {
    const focus = layer.key === 'landmark' ? place.focus : place[layer.key] ?? .5
    const anchor = (focus * (BODY + 2 * INSET) - INSET) / BODY
    const start = (width + span) / 2 - w * anchor
    return clamp(Math.round(start), width + span - w, 0) - t * span
  }
  // On ultrawide displays up to 48 transparent rows above the landmarks
  // can leave the viewport before we need to scale horizontally.
  const floor = Math.ceil(RULES.floor * scale)
  const maxHeight = layer.key === 'near' ? floor * .45 : floor * 288 / (288 - 48)
  const h = layer.key === 'sky' ? floor : Math.min(maxHeight, w * layer.height / BODY)
  if (!next) return { x: offset(scene, pan), w, h }
  // Ease in and out of the faster pan. At the scoring line, all three
  // strips meet at the centre, regardless of either landmark's position.
  const join = Math.round(w * JOIN / BODY)
  const center = (width - join) / 2 - w
  const delta = 2 * progress - 1
  const end = delta < 0 ? offset(scene, 1) : offset(next, 0) - w - join
  const t = Math.abs(delta)
  // Match the velocity on both sides of the centre. The longer approach to
  // an off-centre landmark shouldn't whip the join past a narrow screen.
  const x = center + (end - center) * t * t * (3 - 2 * t) - delta * (1 - t) ** 2 * join * 1.35
  return { x, w, h, join }
}
