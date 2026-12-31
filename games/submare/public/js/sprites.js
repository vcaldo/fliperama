// Original pixel art. Rasterise the animation cels once, at integer scale, so the
// renderer can translate and bank them at subpixel positions without soft edges.
const ink = '#081541', white = '#fbfffe', ice = '#98faff', blue = '#1196e3'
const sun = '#fffba5', gold = '#ffcb13', amber = '#fc820c', rust = '#c23d23'
const red = '#ff3941', wine = '#a6153e', navy = '#193378'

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
  draw({ box, line })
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

const enemyCycle = [0, 1, 2, 3, 4, 1, 0, 3]
const enemyColors = [
  ['#157b71', '#5adc9d'], ['#b58934', '#fee678'], ['#ae358a', '#ff84c7'],
  ['#c0413e', '#ff8b67'], ['#158065', '#48c88b'],
]

// Great white in profile. The jaw and near pectoral fin move independently.
const sharkBody = [
  '.......................CI...................................',
  '.......................TCII.................................',
  '........................TTCI................................',
  'I.......................TTTCC...............................',
  'CI......................TTTTCC..............................',
  'NCI.....................NTTTTCC.............................',
  'NTCI....................NTTTTTCC............................',
  '.TTCI..................NTTTTTTTCC...........................',
  '.NTTCI.................TTTTTTCIIIIIIIIIIIIIC................',
  '..NTTCC................TTTTTTTTTTTTTTTTTCCCCIIIC............',
  '..NTTTCC.....CI......CCCCCTTTTTTTTTTTTTCCTTTTTKCCCCC........',
  '...NTTTCC....TCCICCCCTTTTTTTTTTTTCCCCCCCCCCCCTKKKCCCC.......',
  '....NTTTCC...CCTTTTTTTTTTTTCCTCCCCCTCCTCCTCCTCTKKKKKKCC.....',
  '.....NTTTCCTTTTTTTTTCCCCCTCCCCCCCCNCCNCCNCCNCCCKSRRKKCCCC...',
  '.....NTTTTTTTTTCCCCCCCCCCCCCCCCCCCKCCKCCKCCKCCCCKRVKCCCKCCC.',
  '.....NTTCCCCCCCCCCCCCCCCCCCCCCCCCNCCNCCNCCNCCCCCCTTIIIWWWWWW',
  '....NTTTIIIIICCCCCCCCCCCCCCCCCCCCTCCTCCTCCTCCWWWWWWWWWWWWWCC',
  '....NTTTCIIIIIIIIIIICCCCCCCCCCCCCCCCCCCCCCWWKWWWWWWWWWWWKCC.',
  '...NTTCCC..IIIIIIIIWWWWWIIICCCCCCCCCCCCCCCCCCKWWWKWWKWWK....',
  '..NTTCCC.....NCIIIIIIIIIIWWWWWWWIIIIIIIIIIIIIKKWKKWKKWKK....',
  '.NTTCC.......NC....IIIIIIIIIIWWWWWWWWWWWWWWWWWKVVVVVRRK.....',
  '.NTCC..................IIIIIIIIIWWWWWWWWWWWWWWKVRRRRRR......',
  'NTCC.........................INNNNNNWWWWWWWWWWWWWWC.........',
  'NCC............................NTTTTNIWWWWWWIIIC............',
  'NC..............................NNNTTN......................',
  '..................................NNNNN.....................',
  '.....................................NNN....................',
]

function shark(phase, [top, flank]) {
  const colors = {
    T: top, C: flank, N: navy, K: ink, I: ice, W: white,
    S: sun, R: red, V: wine,
  }
  return tile(64, 32, ({ box }) => {
    function pixels(x, y, rows) {
      rows.forEach((row, i) => {
        for (let j = 0; j < row.length; j++) {
          if (row[j] !== '.') box(colors[row[j]], x + j, y + i)
        }
      })
    }
    // A wave travels from the midsection out to the tail.
    for (let x = 3; x < 63; x++) {
      const t = Math.max(0, 1 - x / 32)
      const sway = Math.round(3.2 * t * Math.sin(phase - 2.6 * t))
      const bend = Math.max(0, 1 - x / 13)
      const fold = Math.round(3 * bend * (1 + Math.cos(phase - 2)))
      for (let i = 0; i < sharkBody.length; i++) {
        const color = sharkBody[i][x - 3]
        if (color !== '.') box(colors[color], x + fold, i + 1 + sway)
      }
    }
    const lift = Math.round(Math.sin(phase + .5))
    pixels(23 + lift, 18, [
      '.........TTTTTCC', '........NTTTTTCC', '........NTTTTCC',
      '.......NTTTTCC', '.......NTTTCC', '......NTTTCC',
      '.....NTTTCC', '....NTTCC', '...NTCC', '..NTCC', 'NTCC',
    ])
    const gape = Math.round(1.5 + 1.5 * Math.cos(phase))
    pixels(48, 20 + gape, [
      '...VWVVWVVW', '.VKWWKWWKWW', '.IWWWWWWWWW', 'IIWWWWWWWI',
    ])
  })
}

// Attack submarine facing right. T and C share the shark palette.
const attackHull = [
  '.............................................I.........................',
  '.............................................I...W.....................',
  '.........................................H...I...H.....................',
  '.........................................H...H...H.....................',
  '.........................................I...H...H.....................',
  '.........................................I...H...H.....................',
  '........................................HIIIIIIIIH.....................',
  '........................................MDHHHHHHHCC....................',
  '........................................MDTTTTTTCCC....................',
  '........................................MDTTTTDKKKK....................',
  '........................................MDTTTTDRRSK....................',
  '......IIID..........................HHHHHIIIIIHHHHHHHH.................',
  '......CTTD...........................DDDDDDDDDDDDDDDKK.................',
  '......CTTD............................KKKKKKKDDDTTC....................',
  '......CTTDD.............................MDDTTTTTTTC...HHHH.............',
  '......CTTDD...........HHHHHHHHHHHHHHHHTMMTTTTTTTTTTIIIIIWII............',
  '......CTTDD......CIIIIIIIIIIIIIIIIIICCCCCCCCCCCCCCCCCCCCCWWWWIIC.......',
  '......CTTDD..IIIIIIICCCCCCCCCCCCCCTCCCCCCCCCCCCCCCCTCCCCCCCCTCCIIICTC..',
  '......DDDDICCTTTCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCMTCCCCCCCMTTTTCCTCT.',
  'IIHHHMDDICTTTTTTTTTTTTTTTTTTTTTTTTMTTTTTTTTTTTTTTTTMTTTTTTTTMTDDDDDDTTM',
  'GGGHHHHHHHHHHHMMTTTDDTDDTDDTDDTTTTMTTTTTTTTTTTTTTTTMHHHHHHTTMTKRRSKMMMM',
  'GGGDDDDDDDDDDDDDDMMMMMMMMMMMMMMMMMDMMMMMMMMMMMMMMMMDKKKKKKKMDMDDDDDDDDD',
  'MMDDKKKKKKKKKDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDKRRSKDDDM',
  '......DDDDDDDDDDDDDDDDMMMMMMMMMTTTTTTTTTTTTTMMMMMMMDMMMMMMMMDDKKKKKDDD.',
  '......DTDDD....KKKKKKKKKKKKKKDDDDDDDDDDDDDDDDDDDDDDDDDDDDDKKKKKKKKDK...',
  '......DTDD..........KKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKK........',
  '......DTDD...................KKKKKKKKKKKKKKKKKKKKKKKKKKKKK.............',
  '......DTDD.............................................................',
  '......DTDD.............................................................',
]

function hunter(phase, [top, flank]) {
  const colors = {
    I: ice, C: flank, T: top, K: ink, W: white, G: gold, R: red, S: sun,
    D: '#21283f', H: '#506581', M: '#364563',
  }
  return tile(76, 32, ({ box, line }) => {
    for (let blade = 0; blade < 3; blade++) {
      const a = phase + blade * Math.PI * 2 / 3
      const tip = 21 + Math.sin(a) * 5
      const x = 3 + 1.4 * Math.cos(a)
      line(amber, 3, 21, x, tip, 2)
      line(blade === 0 ? white : Math.cos(a) > 0 ? sun : gold, 3, 21, x, tip)
    }
    attackHull.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '.') box(colors[row[x]], x + 3, y + 1)
      }
    })
  })
}

// Suit (A–D), fins (F/f/L), skin (S/s/P), hair (H/h/j).
const diverKits = {
  my: {
    A: '#1686ff', B: '#2345c4', C: '#7eedff', D: '#11286d',
    F: gold, f: amber, L: sun, S: '#ffa463', s: '#d55c37', P: '#ff8058',
    H: '#462046', h: '#a34650', j: '#ef7963',
  },
  cn: {
    A: red, B: '#ba113e', C: '#ff9684', D: '#680f43',
    F: gold, f: amber, L: sun, S: '#ffc286', s: '#e3744d', P: '#ff866d',
    H: '#301a48', h: '#783576', j: '#e37592',
  },
  jp: {
    A: white, B: '#91d7ff', C: white, D: '#4759ab',
    F: red, f: wine, L: '#ff9991', S: '#ffcc98', s: '#ed8362', P: '#ff857d',
    H: '#212059', h: '#4149aa', j: '#8e98ff',
  },
}

function diver(phase, id) {
  const kit = diverKits[id]
  const colors = {
    ...kit, K: ink, W: white, I: ice, T: '#15e4f9', U: blue, N: navy,
    Y: gold, O: amber, Z: sun, R: red, V: wine,
  }
  // Symmetric margins keep the 52 × 26 swimmer centred at the original anchor.
  return tile(68, 68, draw => {
    const box = (c, x, y, w, h) => draw.box(c, x + 8, y + 21, w, h)
    const line = (c, x, y, u, v, w) => draw.line(c, x + 8, y + 21, u + 8, v + 21, w)
    function pixels(x, y, rows) {
      rows.forEach((row, i) => {
        for (let j = 0; j < row.length; j++)
          if (row[j] !== '.') box(colors[row[j]], x + j, y + i)
      })
    }
    const kick = Math.sin(phase)
    const reach = Math.cos(phase)
    // The thighs, calves and flippers pivot at different points in the kick.
    for (const side of [-1, 1]) {
      const near = side === 1
      const light = near ? kit.C : kit.A
      const base = near ? kit.A : kit.B
      const shade = near ? kit.B : kit.D
      const kx = 16 + Math.round(side * reach)
      const ky = 15 + Math.round(side * (kick * 2.6 + .4))
      const hx = 9 + Math.round(side * reach)
      const hy = 12 + Math.round(side * (kick * 6 - reach * 1.5))
      const tx = hx - 7
      const ty = hy + Math.round(side * (2 * kick - 2 * reach))
      // Flippers
      line(near ? kit.F : kit.f, hx, hy, tx, ty, 2)
      box(near ? kit.F : kit.f, tx, ty - 1, 2, 4)
      line(near ? kit.L : kit.F, hx - 1, hy, tx, ty - 1)
      line(near ? kit.f : kit.D, hx, hy + 2, tx, ty + 2)
      // Tapered neoprene panels
      for (let x = hx; x <= 24; x++) {
        const calf = x < kx
        const part = calf ? (x - hx) / (kx - hx) : (x - kx) / (24 - kx)
        const y = Math.round(calf ? hy + (ky - hy) * part : ky + (14 - ky) * part)
        const w = calf ? (part > .32 && part < .85 ? 4 : 3)
          : part > .68 ? 8 : part > .44 ? 7 : part > .23 ? 6 : 4
        const top = y - Math.floor(w / 2) - (!calf && part > .55 ? 1 : 0)
        box(ink, x, top, 1, w)
        box(shade, x, top, 1, w - 1)
        box(base, x, top, 1, w - 2)
        if (w >= 4) box(light, x, top)
        if (calf && x === hx + 1) box(kit.F, x, top, 1, 2)
        if (!calf && part > .33) box(kit.D, x, top + w - 2)
      }
    }
    // A short flexible mount clips onto the back of the cylinder.
    const tip = 19
    line(navy, 28, 6, tip, -12, 2)
    line(ice, 28, 6, tip, -12)
    box(gold, tip - 1, -14, 3, 2)
    box(sun, tip, -14)
    pennant(box, id, tip - 1, -12, phase)
    // The second arm is slightly farther forward and mostly hidden in profile.
    const sweep = Math.round(Math.sin(phase - .85))
    line(kit.D, 36, 13, 43, 17, 3)
    line(kit.B, 43, 17, 51, 16 + sweep, 2)
    line(kit.D, 43, 19, 51, 18 + sweep)
    pixels(51, 16 + sweep, ['ffsss..', 'ffSSSSs', '.fsss..'])
    // Hip, waist and upper body
    pixels(20, 8, [
      '..CCCC',
      '.CAAAAC.....KCCCC',
      'CAAAAAAC..KCAAAAAK',
      'AAAAAAAAYCAAAAAAAAK',
      'AAAABBBBYAAAAABBBAAK',
      'ABBBBDDDKBBBBBDDAAAK',
      'BBDDDDDKKDDDDDKDBAAK',
      'DDDDKKK....KKKKABBBK',
      'KKK...........KBBBK',
      '...............KDK',
    ])
    pixels(27, 4, [
      '.WWNWWWWN.',
      'ZLLKLLLLKL',
      'LFFKFFFFKFf',
      'fFFKFFFFKf',
      '.ffKffffK.',
    ])
    box(ink, 28, 9, 7)
    // Hair, mask and regulator
    if (id === 'my') {
      pixels(23, Math.round((Math.sin(phase - 1) + 1) * .5), [
        '......hhhhhh', '..h.hhjjHHHHh', '.hHHHHHHHKKHH', 'HHHKKKKK...KK',
      ])
      box(ink, 28, 4, 6)
      pixels(35, 4, ['.LY', 'LYY', 'YO', 'O'])
    } else if (id === 'cn') {
      pixels(31, 2, ['..hhh.', '.hjHHH', 'hjHHHHY', 'hHHHHYF', '.HHKYO', '..KKK'])
    } else {
      pixels(32, 5, ['....hh', '...hHH', '...jHH', '..hjHH', '..hHHH', '.HHHHH', 'hHHHHH', '.HHHK', 'HKK'])
    }
    pixels(35, 2, [
      '....hhhhhh',
      '..hhjjjHHHh',
      '.hhjHHHHHHHh',
      '.hHHHHHHhHHH',
      'HHHHHHHsSSHS',
      'KKKKKKFFFFFFF',
      'FFFLFKWWIIIIIT',
      'HHFFHKWIWIKKWT',
      'HHHKSKIWWWKKIT',
      '.HhsSKTIIIKNTT',
      '..HsPPKUUUUUK',
      '...KsSSSSSKLFK',
      '....KKssSKKfN',
    ])
    // Regulator hose
    pixels(39, 15, ['U....KUK', '.NUUUN'])
    if (id === 'jp') pixels(36, 5, ['.R.R', 'RWRR', '.VR.'])
    if (id === 'cn') pixels(36, 5, ['.Y.', 'YZY', '.O.'])
    if (id === 'my') pixels(36, 6, ['WWRR', 'RRWW'])
    // Relaxed glide with the forearm and palm aligned.
    const lift = Math.round(1.3 * Math.sin(phase - .6))
    const elbow = 18 + Math.round(.65 * Math.sin(phase - .35))
    const wrist = 19 + lift
    line(kit.B, 33, 13, 41, elbow, 3)
    line(kit.A, 33, 13, 41, elbow, 2)
    line(kit.C, 34, 13, 41, elbow)
    line(kit.B, 42, elbow, 49, wrist, 3)
    line(kit.A, 42, elbow, 49, wrist, 2)
    line(kit.C, 42, elbow, 49, wrist)
    pixels(49, wrist, ['LFSSSS.', 'FFSSSSS', 'ffsss..'])
    pixels(32, 12, ['.CCC.', 'CAAAC', 'AAABB', 'BBB'])
  })
}

const canton = ['..........', '..YYY.....', '.YY....Y..', '.YY...YYY.', '.YY....Y..', '..YYY.....', '..........']
const stars = ['..........', '...Y...Y..', '...Y......', '.YYYYY...Y', '..YYY.....', '..Y.Y....Y', '.......Y..']

// The hoist is on the right, and the renderer mirrors everything for leftward swimming.
function pennant(box, id, x, y, phase) {
  const yellow = '#ffed34', scarlet = '#fc1734', cobalt = '#142774'
  for (let u = 0; u < 16; u++) {
    const wave = Math.sin(phase - u * .30)
    const rise = Math.round(wave * Math.max(0, u - 8) / 6)
    for (let v = 0; v < 10; v++) {
      let color
      if (id === 'my') {
        color = v % 2 ? white : scarlet
        if (u < 10 && v < 7) {
          color = canton[v][u] === 'Y' ? yellow : cobalt
        }
      } else if (id === 'cn') {
        color = stars[v]?.[u] === 'Y' ? yellow : scarlet
      } else {
        color = Math.hypot(u - 7.5, v - 4.5) <= 3 ? scarlet : white
      }
      if (wave < -.81 || v === 9) {
        if (color === white) color = '#b7e7ff'
        if (color === scarlet) color = '#d6103f'
      }
      box(color, x - u, y + v + rise)
    }
  }
}

// Surface cruiser facing right. The radar turns above the bridge.
const cruiserColors = {
  K: ink, D: '#1e3155', N: '#344869', S: '#546e90', M: '#7997b5', L: '#b3d1e2',
  H: '#def4ff', W: white, I: ice, R: red, V: wine, O: '#f77648', Y: sun,
}
const cruiser = [
  '.................................................................................................',
  '.................................................H...............................................',
  '.................................................H...............................................',
  '.................................................H...............................................',
  '.................................................H...............................................',
  '............................................L....H...............................................',
  '............................................L....H...M...........................................',
  '............................................S...HLH..S...........................................',
  '............................................H..SMLL..S...........................................',
  '..........................................HLHMMLHHHHLLHHH........................................',
  '.........................................DNNN..NNML..SNSDD.......................................',
  '......................R......................SSDMSLL.M...........................................',
  '......................H..I...................SNLMLHHH............................................',
  '....................LLLMMH......IIHHH......WLLLLWWLLLLHH.........................................',
  '....................DSSSDH.....KKKKKK......DDDDLLLLMHHHH.........................................',
  '......................NSM......MNNSMM.......NHHHLLHHHHHLH........................................',
  '.....................SMMMH.....NNNNSM......SMMMLNMMMMLLLSN.......................................',
  '...................HHHWMMMMS...SLMHHL....HHHHHHHLLLLLHHHHHHH.....................................',
  '.....................SHMNH....NSSSSML...DMSDDDDDDKKKKKKKKKK....WH................................',
  '....................NMN.MMH...NDSDSML.HLLLSMMNNNNIKIIKIIKII...WLLM...............................',
  '...H................SHHHHLM..NNDSDSML.MMMSSMMLLLLLLLLLLLHHHH..HMMN......HHHH.....................',
  'RRRY.........LLH...SSSDNMMML.NNSSSMMMMMNSSNNDDDMSSSMMMLLLH.....NM......MLLLLH.......HH...........',
  'VRRHSS.HHHHHMLLLH..NNDDNSSLHMDDLHMSHLHMHMLMLSSNNNNSMLDKDKDK...SMMN....SMMMLLLM..HHHHNN...........',
  '...H.......DNSSSMLLLLLLLLLDNNDHDNNHLDNNLNDNNNDDNNNSMDSDDSSHMLMMMSL....DSSMMMLLHHNNNN.............',
  '...H........DDDDMMMNNNNSSSSSSSMMKSMMKNMMMMDDDNNNHSMMMSSSSSMHHMSSMMS...NDDSSSSNNNN................',
  '...H...LLM....SSSSKDSSSKDSSSKDNKSKNKSSNDDDKKKNSSMSMSSDDMMLLLHNNNDDS...DSSSSHMM.....LM....HH..LLLH',
  '...HSSSSSSSSSLLLDDDDLLLDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDNNDDDS.NNNNNNNNNNNMLSSSMMMLLHHHHHHHH',
  '.LLLLLLLLMSSHHMMLLHHHHLLMMMMMMMMMMMMMMMMMMMLLLMMMMMMMMMMMMMMMMMMMOOOOOOOOOOLMMMMHLLLLLLHHHHHHHHHH',
  '.NNDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDNNNNNNNNNNNNNSSSSSSSLL.',
  '.MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMLLLLLLLLMMLLLLLLLLLLMMMMMMMMMMMLLLLLMMMMMMMMMMMMMMMMMMMMMMMSDDSS.',
  '.SSSSNNSNNNKKNNKNNNNKNNNNNNNNNNNNNNNNNNNNNSSSSSSSSSSSSSSSSSSSSSSSSSSSSHSSHHHSHHHSSSSSMMMMMSDDKN..',
  '.SSSSNNNNNNNDNNNDNNNDNNNDNNNDNNNDSSSDSSSDSSSDSSSDDSSDSDDDSKSDNSSSSSSSHHSSHSSSHSHSSSSMMMMMDDKNS...',
  '..SSSSSNNNNNNNNNNNNNNNNNNNSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHSSHHHSHSHSSSMMMMMMNSMS....',
  '..SSSSSSNNNNNNNNSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSHSSSSHSHSHSSSSSSSSSSSS.....',
  '...NNNNNNNDDDDDDDDDDDDDDDDDDDDNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNHHHNHHHNHHHSSSSSSSSSNN......',
  '...NNNNNDNNNNDDDDDDDDDDDDDDDDDDDDDDNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNMMSMSSSSSSSSNN.......',
  '....NNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNNDDDDDSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSSNNNNNNNNNNNNNNN........',
  '....DDDDDKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKKDDDDDDDDDDKKD..........',
  '....VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV...........',
  '.....RRRRRRRRRRRVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVRRRRRRRRRRR............',
]

function ship(phase) {
  return tile(101, 43, ({ box }) => {
    cruiser.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '.') box(cruiserColors[row[x]], x + 2, y + 1)
      }
    })
    const offset = Math.round(5 * Math.cos(phase))
    const width = Math.abs(offset)
    const x = 51 - width
    box(cruiserColors.D, x, 3, 2 * width + 1, 4)
    box(cruiserColors.L, x, 3, 2 * width + 1)
    for (let i = x; i <= 51 + width; i += 2) box(cruiserColors.M, i, 4, 1, 2)
    box(white, 51 + offset, 3, 1, 2)
    box(Math.sin(phase) > .3 ? sun : red, 51, 1)
  })
}

export function sprites() {
  const sequence = (make, length) => Array.from({ length }, (_, i) => make(Math.PI * 2 * i / length))
  const enemies = enemyColors.map(colors => ({
    shark: sequence(phase => shark(phase, colors), 20),
    hunter: sequence(phase => hunter(phase, colors), 12),
  }))
  return {
    sub: sequence(submarine, 12),
    divers: Object.keys(diverKits).map(id => sequence(phase => diver(phase, id), 20)),
    enemies: level => enemies[enemyCycle[level % enemyCycle.length]],
    boat: sequence(ship, 12),
  }
}
