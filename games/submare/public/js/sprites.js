// Original pixel art. Rasterise the animation cels once, at integer scale, so the
// renderer can translate and bank them at subpixel positions without soft edges.
const ink = '#081541', white = '#fbfffe', ice = '#98faff', blue = '#1196e3'
const sun = '#fffba5', gold = '#ffcb13', amber = '#fc820c', rust = '#c23d23'
const red = '#ff3941', wine = '#a6153e', mint = '#47ffba', navy = '#193378'

function canvas(w, h) {
  const tile = document.createElement('canvas')
  tile.width = w
  tile.height = h
  return tile
}

function tile(w, h, draw) {
  const art = canvas(w, h)
  const g = art.getContext('2d')
  function box(color, x, y, width = 1, height = 1) {
    g.fillStyle = color
    g.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height))
  }
  function line(color, x, y, u, v, weight = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v))))
    for (let i = 0; i <= n; i++) box(color, x + (u - x) * i / n, y + (v - y) * i / n, weight, weight)
  }
  function ellipse(color, cx, cy, rx, ry) {
    for (let y = -ry; y <= ry; y++) {
      const dx = Math.round(rx * Math.sqrt(1 - (y / (ry + 0.3)) ** 2))
      box(color, cx - dx, cy + y, dx * 2 + 1)
    }
  }
  function fin(color, x, y, u, v, width) {
    const h = Math.abs(v - y)
    for (let i = 0; i < h; i++) {
      box(color, x + (u - x) * i / h, y + Math.sign(v - y) * i, Math.max(1, width * (1 - i / h)))
    }
  }

  draw({ box, line, ellipse, fin })
  const sprite = canvas(w * 3, h * 3)
  const ctx = sprite.getContext('2d')
  ctx.scale(3, 3)
  ctx.imageSmoothingEnabled = false
  for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) ctx.drawImage(art, x, y)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, w, h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.drawImage(art, 0, 0)
  return sprite
}

// Asherah, facing right. Each dot is transparent. The propeller moves separately.
const hullColors = {
  K: ink, N: navy, B: blue, C: '#30e6fc', I: ice, W: white,
  s: sun, h: '#ffe75c', y: gold, o: '#ffa013', a: amber, r: rust,
  m: '#842033', P: '#ff9383', R: red, V: wine,
}
const hull = [
  '................................NBBBNN..........',
  '...........................I..NBIWWIBBBNN.......',
  '...........................KNBIIBBBNNNNNNN......',
  '...........................NNNNNNNNNNNNNNNK.....',
  '...........................shsshhhhhhhhhyyy.....',
  '..........................syyyKKKKKKKKKKKKy.....',
  '..........................hyyyKIIIIIIIIIIKy.....',
  '........................yshyyyKCCCCCCCCCCKy.....',
  '......................ssyohyyyKBBBBBBBBBBKy.....',
  '.shhhhhh.........shhhshhohaaaaKKKKKKKKKKKKyhh...',
  '.hyyyyyyo....ssssshhhhhhohyyyyyyyyyyyyyyyyhhss..',
  '.hyyyyyyyoysshhhhhyyyyyyhsyyyyyyyyyyyyyyyhhhshh.',
  '.hyyyyyoohhhhhhyyyyyyyyyhyyyyyyyyyyyyyyyyyyyhhs.',
  '.hyyyoohhhhyyyyyyhhhhhhhhhhhhhhhyyyyyyyyyyyyyyhh',
  '.yyooohhhhhhhhhssssssWWWhsssshhhhhhyyyyyyyyyyyyh',
  '.oohhhhhhhhyyyyyyyyyyyyyhyyyyyyyyyyyyyyyyyyyyyyy',
  'yhhhhhhhhhhyyyyyyyyyyyyyoyKKKKKKKyyyyyoooooooooo',
  '.rrmmmmmrrroooooooooooooaoKIBKPWPRKooooooooooooa',
  '.aarrmrrroooooooaaaaaaaaraKNNKRRRRRKaaaaaaaaaar.',
  '.oaaarrrrraaaaaaaaaaaoooaaKKKKVVVVKaaaaaaaaaarr.',
  '.oaaaaarrrrraaaaaaaaaaaaraarrrKKKKrrrrrrrrrrrr..',
  '.oaaaaaaar.....rrrrrrrrmrrrrrrrrrrrrrrrrrrmm....',
  '.oaaaaaar...........rrrrKKKKKKKKKKKKKKKmmmm.....',
  '.rrrrrrr...............KhhhhhhhhhhhhhyyKmm......',
  '......................KssssWWssssssssohyK.......',
  '......................KyyyyyyyyyyyyyyoyoK.......',
  '.......................aoooooooooooooaar........',
  '........................rrrrrrrrrrrrrrr.........',
]

function submarine(phase) {
  return tile(56, 32, ({ box }) => {
    const tip = Math.round(Math.sin(phase) * 6)
    for (const side of [-1, 1]) {
      const y = 18 + Math.min(0, side * tip)
      box(blue, 3, y, 2, Math.abs(tip) + 1)
      box(side > 0 ? white : ice, 3, y, 1, Math.abs(tip) + 1)
    }
    box(ink, 3, 16, 4, 5)
    box(amber, 3, 17, 4, 3)
    box(sun, 3, 17, 3)
    box(gold, 3, 18, 3)
    hull.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '.') box(hullColors[row[x]], x + 6, y + 2)
      }
    })
  })
}

const sharkColors = [
  ['#157b71', '#5adc9d'], ['#b58934', '#fee678'], ['#ae358a', '#ff84c7'],
  ['#c0413e', '#ff8b67'], ['#158065', '#48c88b'],
]

function shark(phase, palette) {
  return tile(53, 26, ({ box, line, ellipse, fin }) => {
    const [top, flank] = palette
    const wave = Math.sin(phase)
    const x = 5 + wave * 2
    fin(navy, 10, 13, x - 1, 3 + wave, 6)
    fin(flank, 10, 12, x, 4 + wave, 3)
    fin(top, 10, 13, x, 22 + wave, 6)
    line(top, 10, 12 + wave, 23, 10, 4)
    line(ice, 12, 14 + wave, 25, 15)
    fin(top, 23, 10, 25, 1, 12)
    fin(flank, 28, 9, 25, 2, 6)
    ellipse(top, 31, 13, 16, 6)
    ellipse(flank, 34, 13, 15, 5)
    box(flank, 43, 11, 7, 5)
    line(ice, 31, 8, 41, 9)
    ellipse(white, 36, 16, 12, 3)
    box(ink, 41, 15, 9, 2)
    box(wine, 43, 16, 5)
    for (const tx of [42, 45, 48]) box(white, tx, 15)
    line(ink, 40, 10, 44, 11, 2)
    box(red, 43, 11, 2)
    box(sun, 44, 11)
    for (const gill of [33, 35, 37]) line(navy, gill, 12, gill - 1, 14)
    fin(navy, 27, 16, 22 + wave, 23 + wave, 9)
    fin(top, 28, 15, 23 + wave, 22 + wave, 7)
  })
}

function hunter(phase) {
  return tile(52, 27, ({ box, line, ellipse, fin }) => {
    const violet = '#9840d4'
    const tip = Math.sin(phase) * 5
    line('#fab7fe', 3, 13 - tip, 4, 13 + tip, 2)
    box(navy, 4, 12, 11, 4)
    for (const sign of [-1, 1]) {
      fin(violet, 9, 14, 8, 14 + sign * 11, 14)
      fin('#ff5788', 10, 14, 8, 14 + sign * 10, 8)
    }
    box(navy, 23, 4, 12, 7)
    box('#e984ff', 24, 4, 10)
    box(red, 28, 2, 3, 2)
    ellipse('#32135d', 29, 14, 18, 8)
    ellipse(violet, 29, 12, 18, 6)
    box('#f69cff', 20, 7, 18)
    box(ink, 32, 10, 15, 6)
    box(red, 35, 11, 12, 3)
    box(sun, 38, 11, 8)
    for (let x = 19; x < 30; x += 4) line(ink, x, 11, x - 1, 14, 2)
    box(navy, 32, 17, 16, 4)
    box('#fa9bc2', 32, 17, 17)
    box(ink, 46, 17, 2, 4)
    box(red, 48, 18, 1, 2)
  })
}

function diver(phase) {
  return tile(36, 22, ({ box, line, ellipse }) => {
    const kick = Math.sin(phase) * 4
    const stretch = Math.cos(phase) * 2
    for (const side of [-1, 1]) {
      const knee = 11 + side * stretch
      const foot = 11 + side * kick
      line(ink, 15, 10, knee, foot, 3)
      line(ink, knee, foot, 7, foot - 1, 3)
      line(side === 1 ? mint : '#0db995', 7, foot, 2, foot + side * 2, 2)
      line(white, 6, foot, 3, foot + side * 2)
    }
    ellipse(ink, 19, 11, 7, 4)
    box(mint, 14, 9, 3, 5)
    box('#15bc9e', 17, 11, 6, 3)
    box(amber, 14, 5, 9, 4)
    box(sun, 14, 5, 9)
    box(ink, 16, 5, 1, 4)
    line(ink, 20, 12, 23, 15 + stretch, 2)
    line(mint, 23, 15 + stretch, 30, 13 + stretch, 2)
    ellipse(ink, 26, 8, 5, 5)
    box(mint, 23, 4, 6)
    box(sun, 26, 6, 6, 4)
    box(ice, 27, 7, 4, 2)
    box(white, 27, 6, 2, 2)
    box(mint, 30, 11, 3, 2)
    box(white, 32, 4 - stretch)
  })
}

function ship(phase) {
  return tile(101, 43, ({ box, line, ellipse, fin }) => {
    // Bridge, radio mast and fluttering pennant.
    box(navy, 47, 3, 2, 23)
    box(white, 47, 3, 1, 16)
    box(ink, 42, 11, 13)
    for (let i = 0; i < 13; i++) {
      const y = 4 + Math.sin(phase - i * 0.4)
      box(i > 6 ? '#ff7d32' : red, 49 + i, y, 1, 6)
      box(sun, 49 + i, y)
    }
    box(navy, 27, 18, 48, 11)
    box(white, 30, 15, 36, 14)
    box(red, 28, 14, 40, 2)
    box(ice, 33, 17, 30, 6)
    for (let x = 34; x <= 60; x += 7) {
      box(navy, x, 17, 5, 5)
      line(blue, x + 1, 21, x + 4, 18)
    }
    box(ice, 31, 24, 39, 3)
    line(navy, 80, 14, 90, 29, 2)
    line(navy, 20, 23, 12, 27)
    box(navy, 16, 24, 69, 5)
    box(white, 6, 26, 88, 6)
    for (let i = 0; i < 9; i++) {
      box(i > 6 ? wine : red, 7 + i, 30 + i, 86 - i * 2)
    }
    box(white, 12, 33, 77, 2)
    box(navy, 19, 38, 63, 2)
    for (const x of [19, 24, 72, 77, 82]) box(ink, x, 28, 2, 2)
    ellipse(ink, 50, 30, 6, 6)
    ellipse(white, 50, 30, 5, 5)
    box(red, 45, 29, 11, 3)
    box(red, 49, 25, 3, 11)
    ellipse(navy, 50, 30, 2, 2)
  })
}

export function sprites() {
  const sequence = (make, length) => Array.from({ length }, (_, i) => make(Math.PI * 2 * i / length))
  return {
    sub: sequence(submarine, 12), diver: sequence(diver, 20),
    sharks: sharkColors.map(colors => sequence(phase => shark(phase, colors), 20)),
    hunter: sequence(hunter, 12), boat: sequence(ship, 12),
  }
}
