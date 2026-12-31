// The menu and the dive look into the same bay. Paint distant and near
// scenery once per size and palette, then composite on a square pixel grid.
const palettes = [
  {
    sky: ['#533c96', '#c25898', '#ff816e', '#ffbc77', '#ffe8aa'],
    cloud: ['#a25291', '#f68490', '#ffc692'], sun: '#fff7b4',
    coast: ['#df7883', '#945588', '#553e7a', '#26235b'],
    sea: ['#12c2c2', '#068aa8', '#095486', '#103170', '#100f42'],
    rock: ['#142052', '#0b1644', '#081337'], shine: '#ffac72',
  },
  {
    sky: ['#3e2d86', '#8946aa', '#d963a0', '#ff9391', '#ffce91'],
    cloud: ['#81429b', '#c46ca7', '#ff9f91'], sun: '#ffedaf',
    coast: ['#c76592', '#884a92', '#493378', '#291e57'],
    sea: ['#37b6d2', '#247fbc', '#24549c', '#222b77', '#191044'],
    rock: ['#361c5c', '#201544', '#120e34'], shine: '#ff95a9',
  },
  {
    sky: ['#141349', '#293183', '#404fae', '#8e81d5', '#efa7cc'],
    cloud: ['#37367c', '#5a61bc', '#b69ddd'], sun: '#eafcff',
    coast: ['#6663af', '#40478e', '#272b71', '#191949'],
    sea: ['#157fa7', '#0b548c', '#143378', '#171953', '#0c0a35'],
    rock: ['#21235a', '#181544', '#0c0c31'], shine: '#ef9fca',
  },
]

const round = Math.round, tau = Math.PI * 2
function layer(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}

function brush(g) {
  function dot(color, x, y, w = 1, h = 1) {
    g.fillStyle = color
    g.fillRect(round(x), round(y), round(w), round(h))
  }
  function line(color, x, y, u, v, size = 1) {
    const n = Math.ceil(Math.max(1, Math.abs(x - u), Math.abs(y - v)))
    for (let i = 0; i <= n; i++) dot(color, x + (u - x) * i / n, y + (v - y) * i / n, size, size)
  }
  function oval(color, x, y, rx, ry) {
    for (let i = -ry; i <= ry; i++) {
      const r = round(rx * Math.sqrt(1 - (i / (ry + .25)) ** 2))
      dot(color, x - r, y + i, r * 2 + 1)
    }
  }
  function ramp(y, height, colors) {
    const gradient = g.createLinearGradient(0, y, 0, y + height)
    colors.forEach((c, i) => gradient.addColorStop(i / (colors.length - 1), c))
    dot(gradient, 0, y, g.canvas.width, height)
  }
  // Independent of the simulation seed, even on resize and orientation changes.
  let seed = 164
  function rand(n) {
    seed = (seed * 16807) % 2147483647
    return Math.floor(n * seed / 2147483647)
  }
  return { dot, line, oval, ramp, rand }
}

function bay(g, p, w, water, sun, home) {
  const { dot, line, oval, ramp, rand } = brush(g)
  const night = p === palettes[2]
  const horizon = water - round(water * .16)
  const radius = Math.max(6, Math.min(round(horizon * .29), round(w * .065)))
  const y = home && water > w * .55 ? horizon - radius - 4 :
    horizon - radius - round(horizon * .09)
  ramp(0, water, p.sky)
  for (let i = 0; i < (night ? 65 : 16); i++) {
    dot('#ffefda99', rand(w), rand(horizon * .6))
  }
  for (let r = 3; r > 1; r -= .5) oval(p.sun + '10', sun, y, round(radius * r), round(radius * r))
  oval(p.sun, sun, y, radius, radius)
  // Scalloped cloud banks with a bright lower rim.
  for (let i = 0; i < 13; i++) {
    const cx = rand(w), cy = rand(horizon * .74) + 1
    const l = 9 + rand(37)
    const peaks = Array.from({ length: 5 }, () => [rand(l), 2 + rand(l / 6)])
    for (let j = 0; j < l; j++) {
      const depth = Math.max(0, ...peaks.map(([a, b]) => b - (a - j) ** 2 / (b * 2)))
      const x = cx + j
      if (Math.abs(x - sun) < radius && cy < y + radius / 2) continue
      dot(p.cloud[1], x, cy - depth, 1, depth + 1)
      if (depth > 3) dot(p.cloud[0], x, cy - depth, 1, depth - 2)
    }
    dot(p.cloud[2], cx - 3, cy + 1, l + 9)
    dot(p.cloud[1], cx + l * .72, cy + 3, rand(13) + 3)
  }
  for (let i = 0; i < 18; i++) dot(p.sun + '80', rand(w), horizon - rand(horizon / 3), rand(18) + 3)
  // Limestone pillars step back into the haze. Keep the centre open.
  for (let n = 0; n < 3; n++) {
    const peaks = Array.from({ length: 16 }, (_, i) => {
      const x = round((i + rand(9) / 10) * w / 16)
      const edge = Math.abs(x / w - .5) * 2
      const clear = Math.min(1, .2 + Math.abs(x - sun) / (radius * 3))
      const scale = Math.max(0, edge - n * .28) * (.28 + rand(42) / 100) * clear
      return [x, Math.min(horizon * scale, 56), 6 + rand(16)]
    })
    let last = 0
    for (let x = 0; x < w; x++) {
      const peak = Math.max(...peaks.map(([cx, h, r]) => h / (1 + ((x - cx) / r) ** 4)))
      const height = round(peak + Math.sin(x / 4) + rand(2))
      if (height > 0) {
        dot(p.coast[n], x, horizon - height, 1, height + 1)
        if (height > last) dot('#ffd4a328', x, horizon - height, 1, rand(height / 2) + 1)
      }
      last = height
    }
  }
  const dark = p.coast[3], roof = p.coast[2]
  const scale = Math.max(.56, Math.min(1.1, horizon / 67, w / 350))
  const quay = Math.min(w * .27, 105 * scale)
  const lights = []
  function lantern(x, y, size) {
    x = round(x)
    y = round(y)
    oval('#ff906733', x, y, size * 3, size * 3)
    dot(dark, x - size, y - size - 2, size * 2 + 1)
    oval('#f55060', x, y, size, size + 1)
    dot('#ffb34e', x - size + 1, y - size, size * 2 - 1, size * 2 + 1)
    dot('#ffef90', x, y - size, 1, size * 2)
    dot('#ff8155', x, y + size + 2, 1, 2)
    lights.push(x)
  }
  function pavilion(x, stories) {
    let base = horizon
    for (let i = 0; i < stories; i++) {
      const r = round((16 - i * 2) * scale), h = round(8 * scale)
      dot(dark, x - r, base - h, r * 2, h)
      for (let j = -r + 2; j < r - 2; j += 4) {
        dot(rand(4) ? '#c74753' : '#9d4c61', x + j, base - h + 1, 3, h - 2)
        dot('#ffdf72', x + j, base - h + 2, 2, Math.max(1, h - 4))
        if (h > 5) dot('#ff9852', x + j, base - 3, 2)
      }
      base -= h
      for (let u = -r - 5; u <= r + 5; u++) {
        const rise = round(6 * scale * (1 - Math.min(1, Math.abs(u) / r)) ** 2)
        const curl = Math.max(0, Math.abs(u) - r - 2)
        dot(dark, x + u, base - rise - curl - 3, 1, rise + 4)
        dot(roof, x + u, base - rise - curl - 3)
        dot('#e77367', x + u, base - curl)
      }
      base -= round(8 * scale)
    }
    dot(dark, x, base - 5, 1, 6)
    dot('#ffba71', x, base - 5)
  }
  pavilion(round(27 * scale), home && w > 330 ? 3 : 2)
  pavilion(round(58 * scale), 1)
  dot(dark, 0, horizon, quay + 3, 2)
  for (let x = 2; x < quay; x += 8) dot(dark, x, horizon, 2, water - horizon)
  for (const x of [quay - 2, quay - 24]) dot(dark, x, horizon - 14, 1, 16)
  for (let i = 0; i <= 22; i++) dot(dark, quay - 24 + i, horizon - 14 + 3 * Math.sin(i / 22 * Math.PI))
  for (const x of [5, 13, 21]) lantern(quay - x, horizon - (x === 13 ? 8 : 10), home ? 2 : 1)
  // The initials are painted on the pier, below its row of lanterns.
  if (home) {
    const x = quay - 17
    dot(dark, x - 2, horizon - 5, 11, 6)
    dot('#ffc874', x + 2, horizon - 4, 1, 4)
    dot('#ffc874', x, horizon - 1, 2)
    dot('#ffc874', x, horizon - 2)
    dot('#ffc874', x + 4, horizon - 4, 1, 4)
    dot('#ffc874', x + 5, horizon - 4, 2)
    dot('#ffc874', x + 6, horizon - 3)
    dot('#ffc874', x + 5, horizon - 2)
  }
  for (let x = w - 3; x > w * .84; x -= rand(5) + 2) {
    const h = Math.max(1, round((x / w - .84) * 54) + rand(5))
    dot(dark, x, horizon - h, 5, h + 1)
    dot(rand(3) ? '#ffb168' : '#ff7482', x + 1, horizon - h + 1, 2)
    if (rand(4) === 0) lights.push(x)
  }
  for (const dx of [-16, 0, 9]) {
    const x = sun - radius - 15 + dx, v = y - radius / 3 + dx % 7
    line(dark, x - 3, v - 1, x, v + 1)
    line(dark, x, v + 1, x + 3, v - 1)
  }
  dot(p.coast[1] + '8a', 0, horizon + 1, w, water - horizon)
  for (let i = 0; i < water - horizon; i += 2) {
    dot(dark + '50', 0, horizon + i, rand(8) + quay * (1 - i / (water - horizon) / 3))
    dot(p.shine + '77', w * .32 + rand(30), horizon + i, rand(w / 4))
  }
  for (let i = 0; i < w / 3; i++) {
    dot(i % 3 ? p.coast[2] + '77' : p.shine, rand(w), horizon + 1 + rand(water - horizon), rand(9) + 1)
  }
  return { lights, horizon }
}

// Broken silhouettes below the surface. The arch is a gap cut through the
// middle ridge, so the more distant pillars can be seen through it.
function depths(g, p, w, h, water, near) {
  const { dot, line, rand } = brush(g)
  const d = h - water
  const shade = p.rock[near ? 1 : 0]
  const pillars = Array.from({ length: 10 }, (_, i) =>
    [w * (i + rand(6) * .1) / 10, d * (.1 + rand(46) / 100), 7 + rand(28)])
  const arch = w * .73, r = Math.min(d * .14, w * .125)
  let chip = 0, last = h
  for (let x = 0; x < w; x++) {
    const edge = Math.abs(x / w * 2 - 1)
    const far = Math.max(...pillars.map(([cx, height, radius]) =>
      height / (1 + ((x - cx) / radius) ** 4)))
    const ledge = .145 * d + edge ** 4 * .37 * d + Math.sin(x / 8) * 3 + Math.sin(x / 14) * 7
    const u = (x - arch) / r
    if (!rand(5)) chip = rand(6) - 3
    let top = round(h - (near ? ledge : far + .14 * d) + chip)
    let bottom = h
    if (near && Math.abs(u) < 1.65) {
      top = Math.min(top, round(h - .24 * d - r * Math.sqrt(1.65 ** 2 - u ** 2)) + chip)
      if (Math.abs(u) < 1) bottom = round(h - .24 * d - r * Math.sqrt(1 - u ** 2)) + rand(3)
    }
    dot(shade, x, top, 1, bottom - top)
    if (top < last) dot('#194472', x, top, 1, Math.min(bottom - top, 2 + rand(5)))
    if (top > last) dot(p.rock[2], x, top, 1, Math.min(bottom - top, rand(13)))
    last = top
    if (!rand(11)) {
      for (let j = -2; j < 3; j++) {
        const height = 3 + rand(near ? 11 : 6)
        line(shade, x, top, x + j * 2, top - height, 2)
        line(shade, x + j * 2, top - height, x + j * 2 + 1, top - height - 2)
      }
    }
  }
}

function rays(g, w, water, h, sun) {
  const { dot, rand } = brush(g)
  const d = h - water
  for (let i = 0; i < 29; i++) {
    const x = rand(w + 40), width = 2 + rand(i % 3 ? 9 : 26)
    const tilt = (x - sun) * .0014 - .19
    const length = d * (.34 + rand(58) / 100)
    for (let j = 0; j < length; j++) {
      g.globalAlpha = (.035 + (i % 3) * .023) * (1 - j / length) ** 2
      dot('#b2fff7', x + tilt * j, water + j, width * (1 + 1.4 * j / d))
    }
  }
  g.globalAlpha = 1
  // Small broken facets just under the surface.
  for (let i = 0; i < w; i++) {
    const depth = rand(19)
    dot(depth > 9 ? '#aaffef16' : '#cafff83a', rand(w), water + depth, rand(12) + 1)
  }
}

function reef(g, w, h, home, table) {
  const { dot, line, oval, rand } = brush(g)
  const ink = '#080e32'
  const floor = x => h - round((home ? 6 : 4) + (home ? 51 : 13) *
    Math.abs(x / w * 2 - 1) ** 4 + Math.sin(x / 13) * 2 + Math.cos(x / 8) * 2)
  function stone(x, y, r) {
    const tint = rand(3) ? ['#103b64', '#0b2551', '#1d7181'] : ['#393070', '#1c1c50', '#645099']
    let chip = 0
    for (let j = -r; j <= r; j++) {
      if (!rand(4)) chip = rand(4)
      const top = y - Math.sqrt(r * r - j * j) * .59 + chip
      dot(ink, x + j, top, 1, h - top)
      dot(tint[1], x + j, top, 1, 3 + rand(4) + (j < 0 ? 2 : 0))
      if (j < r * .8) dot(tint[0], x + j, top, 1, 2 + rand(3))
      if (rand(6) && j < r * .4) dot(tint[2], x + j, top)
    }
  }
  function fan(x, y, length, angle, order, colors) {
    const u = round(x + length * Math.sin(angle)), v = round(y - length * Math.cos(angle))
    line(colors[0], x, y, u, v, order + 1)
    line(colors[1], x, y, u, v, Math.max(1, order))
    if (order) {
      for (const dir of [-1, 1]) {
        fan(u, v, length * (.62 + rand(22) / 100), angle * .72 + dir * (.3 + rand(46) / 100), order - 1, colors)
      }
    } else dot(colors[2], u, v, 2)
  }
  function tubes(x, y) {
    for (let j = 0; j < 4; j++) {
      const u = x + j * 4, v = y - rand(9) - 3
      dot('#55367d', u, v, 5, y - v + 3)
      dot('#ae52b2', u + 1, v, 2, y - v)
      dot('#ff98c2', u, v, 5, 2)
      dot('#482356', u + 1, v, 3)
    }
  }
  const kelp = []
  for (let x = -6; x <= w + 9; x += 3) {
    const y = floor(x)
    dot(ink, x, y, 4, h - y)
    if (x % 9 === 0) stone(x, y, 5 + rand(10))
  }
  if (home) {
    // A projecting shelf joins the oyster to the right-hand reef.
    for (let i = 0; i < 6; i++) {
      const x = table.x + 10 + i * 11
      stone(x, table.y + 10 + i * 2, 18)
      if (i > 2) tubes(x - 1, table.y + 11 + i * 2)
    }
    for (let i = 0; i < 14; i++) {
      const x = table.x + 5 + rand(42)
      const y = table.y + 12 + rand(30)
      line('#123257', x, y, x + 3, y + rand(23), 3)
    }
    tubes(table.x - 6, table.y + 15)
    for (const dir of [-1, 1]) {
      fan(table.x + 34, table.y + 10, 9, dir * .4, 3, ['#a33371', '#f65986', '#ffbc87'])
      for (let i = 0; i < 4; i++) kelp.push([table.x + 35 + dir * i, table.y + 14, 14 + rand(18)])
    }
  }
  const pink = ['#7f235e', '#e34b76', '#ff977f'], peach = ['#93264a', '#f87455', '#ffcc78']
  for (let x = 8; x < w - 4; x += rand(19) + 12) {
    const edge = Math.abs(x / w * 2 - 1)
    const y = floor(x) - 1
    const size = edge > .78 ? home ? 11 : 5 : edge > .42 ? home ? 6 : 3 : 2
    if (size > 2 && !rand(2)) tubes(x, y)
    if (size > 2) {
      const colors = rand(2) ? pink : peach
      for (const a of [-.8, 0, .8]) fan(x, y, size, a, size > 4 ? 3 : 2, colors)
    }
    if (edge > .45) {
      for (let i = 0; i < 4; i++) kelp.push([x + rand(10) - 5, y, size * (1.3 + rand(27) / 10)])
    }
    stone(x, y + 5, 6 + rand(7))
    for (let j = 0; j < 5; j++) dot('#2e7791', x + rand(16) - 6, y + rand(6), 2)
  }
  return (dot, time) => {
    for (const [x, y, length] of kelp) {
      const lean = Math.sin(time + x) * 2.4
      for (let i = 0; i < length; i++) {
        const u = x + (Math.sin(i * .32 + x + time) * 2.5 + lean) * i / length
        const width = round(3 * Math.sin(Math.PI * i / length)) + 1
        dot('#12677a', u, y - i, width)
        dot('#25b6a4', u, y - i)
        if (i > length * .7) dot('#70e4b7', u, y - i)
      }
    }
  }
}

// A tiny supper for two, just off the main route, only on the title screen.
function date(g, x, y, phase) {
  const { line, dot, oval } = brush(g)
  for (let i = -3; i <= 3; i++) {
    const a = i * .31
    const u = x + 24 * Math.sin(a), v = y - 22 * Math.cos(a)
    line('#712660', x, y, u, v, 7)
    line('#ca548b', x, y, u, v, 5)
    line('#ffac9e', x + 2, y, u + 2, v, 2)
    oval('#ffb491', u + 3, v, 3, 2)
  }
  oval('#762e68', x + 3, y + 1, 25, 6)
  oval('#ffa599', x + 3, y, 25, 3)
  oval('#ffe0ac', x + 3, y - 1, 22, 2)
  x += 3
  for (const dir of [-1, 1]) {
    const u = x + dir * 12
    dot('#441f54', u - 3, y - 6, 7, 2)
    dot('#441f54', u + dir * 3, y - 12, 2, 12)
    dot('#441f54', u - dir * 3, y - 5, 2, 5)
    dot('#fff8dc', x + dir * 5 - 1, y - 12, 3, 2)
    dot('#fff8dc', x + dir * 5, y - 11, 1, 3)
  }
  dot('#792553', x - 1, y - 8, 3, 8)
  dot('#dd325f', x - 8, y - 8, 17, 4)
  dot('#fffde3', x - 9, y - 9, 19, 2)
  dot('#fff6ac', x, y - 14, 2, 5)
  oval('#ffcb6d55', x, y - 16, 5, 5)
  dot('#ffdb48', x, y - 17, 2, 3)
  dot('#ffffb5', x + Math.cos(phase * 5), y - 18, 1, 3)
  // Two butterflyfish swim in, then send up a single heart-shaped bubble.
  for (const side of [-1, 1]) {
    const u = x + side * (17 + 10 * Math.cos(phase)), v = y - 34 + 2 * Math.sin(2 * phase + side)
    const color = side > 0 ? '#ff7992' : '#ffba59'
    oval(color, u, v, 5, 4)
    dot(color, u + side * 6 - 1, v - 2, 3, 5)
    dot('#ffe7bd', u + side, v - 3, 2, 7)
    dot('#271945', u - side * 3, v - 1, 2, 2)
  }
  const t = phase / tau
  if (t > .4) {
    g.globalAlpha = Math.min(1, (t - .4) * 12, (1 - t) * 8)
    const r = y - 42 - (t - .4) * 32
    for (const side of [-1, 1]) {
      line('#ff96b8', x, r + 5, x + 4 * side, r + 1)
      dot('#ff96b8', x + side * 4, r - 1, 1, 3)
      dot('#ff96b8', x + side * 2 - 1, r - 2, 3)
    }
    dot('#ffe9eb', x, r - 1)
    g.globalAlpha = 1
  }
}

export function landscape(aspect, region, home = false) {
  const p = palettes[region]
  const w = Math.max(270, round(270 * Math.min(2.5, aspect)))
  const h = round(w / aspect)
  const water = round(h * (home ? .355 : 82 / 540))
  const sun = round(w * (home ? (aspect < .58 ? .68 : .86) : region === 1 ? .31 : .78))
  const table = { x: round(w * .86), y: round(h * (aspect < .9 ? .61 : .84)) }
  const base = layer(w, h), mid = layer(w + 12, h), front = layer(w + 20, h)
  const { lights, horizon } = bay(base, p, w, water, sun, home)
  brush(base).ramp(water, h - water, p.sea)
  const far = layer(w, h)
  depths(far, p, w, h, water, false)
  base.globalAlpha = .26
  base.drawImage(far.canvas, 0, 0)
  base.globalAlpha = 1
  depths(mid, p, w + 12, h, water, true)
  const light = layer(w + 12, h)
  rays(light, w + 12, water, h, sun)
  const sway = reef(front, w + 20, h, home, table)
  const view = layer(w, h)
  const { dot } = brush(view)
  function draw(time, pan = 0) {
    const phase = (time % 4) * tau / 4
    view.drawImage(base.canvas, 0, 0)
    view.globalAlpha = .42
    view.drawImage(mid.canvas, round(-6 + pan * 3), 0)
    view.globalAlpha = 1
    view.drawImage(light.canvas, round(-6 + Math.sin(phase) * 2), 0)
    for (const x of [...lights, sun]) {
      for (let j = 1; j < water - horizon; j++) {
        const r = x === sun ? 6 + j * .6 : 1
        const u = x + Math.sin(j * 33 + phase * 2) * r / 2
        dot(j % 3 ? p.sun + 'aa' : p.shine, u - r, horizon + j, 2 * r + Math.cos(j + phase * 3) * r)
      }
    }
    for (let x = 0; x < w; x += 6) {
      const v = Math.sin(x * .19 + phase * 2)
      dot('#c4fffa', x, water + v, 6, 2)
      dot('#85f9ef99', x + 3, water + 4 + v * 2, 4 + 3 * v)
    }
    // A distant shoal moves together in the lee of the arch.
    for (let i = 0; i < 9; i++) {
      const x = w * .19 + Math.cos(i * 4) * 21 + Math.sin(phase) * 6
      const y = water + (h - water) * .46 + Math.sin(phase * 2 + i) * 3 + i * 2
      dot('#05184353', x, y, 4, 2)
      dot('#05184353', x - 1, y - 1, 1, 3)
      dot('#05184353', x + 4, y)
    }
    for (let i = 0; i < (home ? 75 : 40); i++) {
      const t = (i * .318 + time * .25) % 1
      const x = (i * 181) % w + Math.sin(phase + i) * 4
      const y = water + (h - water) * (1 - t)
      view.globalAlpha = Math.sin(t * Math.PI) * .53
      dot('#bcffef', x, y)
      if (i % 5 === 0) {
        dot('#a8ffff', x + 1, y - 1, 2)
        dot('#a8ffff', x + 3, y, 1, 2)
        dot('#a8ffff', x + 1, y + 2, 2)
      }
    }
    view.globalAlpha = 1
    view.save()
    view.translate(round(-10 + pan * 8), 0)
    view.drawImage(front.canvas, 0, 0)
    sway(dot, phase)
    view.restore()
    if (home) date(view, table.x, table.y, phase)
    return view.canvas
  }
  return { draw }
}
