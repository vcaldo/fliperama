// Coordinates in the supplied sheets, from the top left of each frame.
// The anchor is at the feet. The throw sheet has no separate left version.
// Each contact is [palm x, palm y, radius], measured on the right-facing art.
const bobeto = {
  ready:   { frame: 0, height: 412, hands: [[461, 282, 20]], throw: true },
  back:    { frame: 1, height: 403, hands: [[209, 196, 21]], throw: true },
  push:    { frame: 2, height: 396, hands: [[298, 152, 21]], throw: true },
  release: { frame: 3, height: 361, hands: [[564, 272, 21]], throw: true },
  follow:  { frame: 4, height: 371, hands: [[493, 397, 20]], throw: true },
  wait:    { frame: 0, height: 412, hands: [[461, 282, 20]] },
  high:    { frame: 2, height: 411, hands: [[427, 113, 25]] },
  dive:    { frame: 3, height: 176, hands: [[562, 267, 21], [570, 305, 17]] },
  land:    { frame: 4, height: 158, hands: [[578, 487, 21], [560, 517, 19]] },
  run: [
    [370, 331, 210], [366, 312, 236], [377, 327, 196], [325, 344, 174],
    [373, 332, 204], [366, 317, 233], [373, 329, 200], [329, 341, 170],
  ],
}

const rotario = {
  ready:   { frame: 0, height: 413, hands: [[454, 265, 20]], throw: true },
  back:    { frame: 1, height: 402, hands: [[171, 190, 21]], throw: true },
  push:    { frame: 2, height: 391, hands: [[300, 146, 21]], throw: true },
  release: { frame: 3, height: 368, hands: [[570, 265, 21]], throw: true },
  follow:  { frame: 4, height: 374, hands: [[474, 412, 20]], throw: true },
  wait:    { frame: 0, height: 413, hands: [[454, 265, 20]] },
  high:    { frame: 2, height: 416, hands: [[438, 100, 28]] },
  dive:    { frame: 3, height: 166, hands: [[571, 263, 21], [577, 300, 17]] },
  land:    { frame: 4, height: 156, hands: [[585, 478, 21], [568, 510, 19]] },
  run: [
    [360, 329, 210], [353, 312, 235], [368, 327, 192], [318, 342, 174],
    [361, 332, 207], [351, 314, 234], [367, 330, 195], [318, 342, 173],
  ],
}

const sheets = {
  run: { width: 480, height: 480, columns: 4, anchorX: 225, anchorY: 442 },
  other: { width: 672, height: 576, columns: 5, anchorX: 336, anchorY: 538 },
}

export const names = { bobeto: 'Bobeto', rotario: 'Rotário' }
export const BOBETO_HEIGHT = 128
const scale = BOBETO_HEIGHT / bobeto.wait.height

function frameData(rig, action, frame) {
  if (action !== 'run') return rig[action]
  const [height, x, y] = rig.run[frame]
  return { frame, height, hands: [[x, y, 16]] }
}

// The same transform positions the image, the release point and the contact
// circles. Frame padding is excluded from the height ratio, even mid-stride.
export function pose(id, x, direction, action = 'wait', frame = 0, lift = 0) {
  const running = action === 'run'
  const { width, height, columns, anchorX, anchorY } = running ? sheets.run : sheets.other
  const reference = frameData(bobeto, action, frame)
  const data = id === 'bobeto' ? reference : frameData(rotario, action, frame)
  const factor = id === 'bobeto' ? scale : scale * reference.height / (2 * data.height)
  const left = direction < 0
  const image = id + (data.throw ? '-arremesso' : running ? '-corrida' : '-recepcao') +
    (left && !data.throw ? '-esquerda' : '')
  const offset = lift * factor
  return {
    id, x, direction, action, image, frame: data.frame, scale: factor,
    mirror: left && Boolean(data.throw),
    sx: data.frame % columns * width, sy: Math.floor(data.frame / columns) * height, width, height,
    left: x - (left ? width - anchorX : anchorX) * factor,
    top: anchorY * factor + offset,
    head: (data.height + (action === 'dive' ? (id === 'bobeto' ? 184 : 186) :
      running && frame % 4 === 3 ? 52 : 0)) * factor + offset,
    hands: data.hands.map(([px, py, radius]) => ({
      x: x + direction * (px - anchorX) * factor,
      y: (anchorY - py) * factor + offset,
      radius: radius * factor,
    })),
  }
}
