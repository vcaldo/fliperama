/* Telas, loop e ligação entre as partes. */
import { AI } from './ai.js'
import { config as C } from './config.js'
import { World } from './game.js'
import { HumanInput } from './input.js'
import { pickRanking, refreshRanking, resetResult, saveResult, setupLeaderboard } from './leaderboard.js'
import { multiplayer } from './multiplayer.js'
import { toBits } from './net.js'
import { Predictor } from './predict.js'
import { Renderer } from './renderer.js'
import { ROOM_DURATIONS } from './score-rules.js'
import { sound } from './sound.js'
import { arrival, openTelegram, reopen } from './telegram.js'

const $ = id => document.getElementById(id),
  stage = $('stage')
/* a versão muda junto com os padrões, para o volume e os tempos novos valerem para todos */
const PREFS = 'vestiario.prefs.2'
const prefs = {
  character: 'gilson',
  scene: 'gaivotas',
  difficulty: 'medio',
  duration: '60',
  roomDuration: '60',
  muted: false,
  music: 0.1,
  effects: 0.1,
  ...readPrefs(),
}
const view = new Renderer($('field')),
  human = new HumanInput()
const CPU = 'Máquina'
let world = null,
  chars = [],
  last = 0,
  acc = 0,
  countShown = 0,
  rankFrom = 'menu',
  /* partida online: previsão do estado do servidor; me é o lado em que a pessoa joga */
  online = null,
  me = 0,
  /* o nome vem da sessão do Telegram */
  player = ''

/* navegação privada e algumas WebViews bloqueiam o armazenamento: o jogo segue sem lembrar as preferências */
function readPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS))
  } catch {
    return null
  }
}
function savePrefs() {
  try {
    localStorage.setItem(PREFS, JSON.stringify(prefs))
  } catch {
    /* só nesta visita */
  }
}

/* ---------- telas ---------- */
function show(name) {
  stage.dataset.screen = name
  human.active = name === 'play' && me !== null
  human.clear()
  if (name === 'menu' || name === 'setup' || name === 'rooms') {
    world = null
    online = null
    note('')
    delete stage.dataset.hud
    view.reset()
    hush()
  }
  if (document.activeElement) document.activeElement.blur()
  if (name === 'menu') {
    rooms.close()
    rooms.peek()
  }
  if (name === 'rooms') rooms.open()
  if (name === 'ranking') refreshRanking()
  /* quem ainda está apertando Espaço para chutar não pode pedir revanche sem querer */
  if (name !== 'play' && !(name === 'result' && online)) {
    const el = $(name).querySelector('.btn.main') || $(name).querySelector('.btn')
    if (el) el.focus({ preventScroll: true })
  }
}

function fit() {
  const box = $('frame'),
    w = box.clientWidth,
    h = box.clientHeight,
    tall = h > w,
    before = stage.dataset.layout
  stage.dataset.layout = tall ? 'portrait' : 'landscape'
  let W = C.W,
    H = C.H,
    s
  if (tall) {
    /* retrato: placar, campo e botões empilhados em um palco de 756 de largura */
    W = 756
    H = Math.max(1140, (W * h) / w)
    s = Math.min(w / W, h / H)
    const field = Math.min(H - 220 - 340, 780),
      rest = H - 220 - field
    const button = Math.round(Math.max(162, Math.min(190, rest - 260)))
    stage.style.setProperty('--button', button + 'px')
    stage.style.setProperty('--field', field + 'px')
    stage.style.setProperty('--pad', Math.round(Math.max(24, (rest - button - 138) * 0.55)) + 'px')
    view.resize((s * field) / C.H, (W * C.H) / field)
  } else {
    s = Math.min(w / W, h / H)
    view.resize(s, C.W)
  }
  stage.style.width = W + 'px'
  stage.style.height = H + 'px'
  stage.style.transform = 'scale(' + s + ') translate(-50%, -50%)'
  if (before && before !== stage.dataset.layout && !online) pause()
}

function shout(text, seconds, size) {
  const el = $('shout')
  el.textContent = text
  el.style.fontSize = (size || 190) + 'px'
  el.classList.remove('pop')
  void el.offsetWidth
  el.style.setProperty('--t', seconds + 's')
  el.classList.add('pop')
}
function flash(side) {
  const e = $('s' + side)
  e.classList.remove('up')
  void e.offsetWidth
  e.classList.add('up')
}
/* aviso fixo no campo, enquanto durar o problema */
function note(text) {
  $('net-note').textContent = text
  $('net-note').hidden = !text
}
function hush() {
  $('shout').classList.remove('pop')
  $('shout').textContent = ''
}

function syncSound() {
  sound.configure(prefs)
  stage.classList.toggle('muted', prefs.muted)
  document.querySelectorAll('[data-sound]').forEach(b => {
    b.textContent = 'Som: ' + (prefs.muted ? 'desligado' : 'ligado')
  })
  $('sound-btn').setAttribute('aria-pressed', String(!prefs.muted))
}
function toggleSound() {
  prefs.muted = !prefs.muted
  savePrefs()
  syncSound()
}

/* ---------- preparar partida ---------- */
function options(box, group, items, current) {
  for (const [value, label, src] of items) {
    const l = document.createElement('label'),
      i = document.createElement('input'),
      s = document.createElement('span')
    l.className = 'opt'
    i.type = 'radio'
    i.name = group
    i.value = value
    i.checked = value === current
    if (src) {
      const m = new Image()
      m.src = src
      m.alt = ''
      s.append(m)
    }
    s.append(label)
    l.append(i, s)
    $(box).append(l)
  }
  if (!$(box).querySelector(':checked')) $(box).querySelector('input').checked = true
}
function buildSetup() {
  options(
    'characters',
    'character',
    Object.entries(C.characters).map(([k, c]) => [k, c.name, 'assets/' + k + '.webp']),
    prefs.character,
  )
  options(
    'scenes',
    'scene',
    Object.entries(C.scenes).map(([k, s]) => [k, s.label, s.src]),
    prefs.scene,
  )
  $('scene-box').hidden = Object.keys(C.scenes).length < 2
  options(
    'difficulties',
    'difficulty',
    Object.entries(C.difficulty).map(([k, d]) => [k, d.label]),
    prefs.difficulty,
  )
  options(
    'room-characters',
    'roomCharacter',
    Object.entries(C.characters).map(([k, c]) => [k, c.name, 'assets/' + k + '.webp']),
    prefs.character,
  )
  options(
    'room-durations',
    'roomDuration',
    ROOM_DURATIONS.map(n => [String(n), n + ' s']),
    prefs.roomDuration,
  )
  $('create').addEventListener('submit', e => {
    e.preventDefault()
    const f = new FormData(e.target)
    prefs.character = f.get('roomCharacter')
    prefs.roomDuration = f.get('roomDuration')
    savePrefs()
    rooms.create(+prefs.roomDuration, prefs.character)
  })
  options(
    'durations',
    'duration',
    [
      ['30', '30 s'],
      ['45', '45 s'],
      ['60', '60 s'],
    ],
    prefs.duration,
  )
  $('setup-form').addEventListener('submit', e => {
    e.preventDefault()
    const f = new FormData(e.target)
    for (const k of ['character', 'scene', 'difficulty', 'duration']) prefs[k] = f.get(k) ?? prefs[k]
    savePrefs()
    start()
  })
}

/* ---------- partida ---------- */
function start() {
  resetResult()
  const other = Object.keys(C.characters).find(k => k !== prefs.character)
  online = null
  world = new World({ duration: +prefs.duration, controllers: [human, new AI(prefs.difficulty)] })
  enter([prefs.character, other], [player, CPU], 0)
}
function enter(characters, names, side) {
  chars = characters
  me = side
  view.me = side
  view.tag = !!online && side !== null
  stage.classList.toggle('watching', side === null)
  stage.classList.toggle('online', !!online)
  sound.stopVoice()
  view.reset()
  hush()
  note('')
  chars.forEach((c, i) => {
    $('f' + i).src = $('g' + i).src = 'assets/' + c + '-pixel.png'
    $('c' + i).textContent = $('d' + i).textContent = C.characters[c].name
  })
  $('n0').textContent = names[0]
  $('n1').textContent = names[1]
  acc = 0
  countShown = 0
  stage.dataset.hud = '1'
  show('play')
  hud()
}
function pause() {
  if (stage.dataset.screen === 'play' && world && world.phase !== 'over') {
    if (!online) sound.stopVoice()
    $('pause-title').textContent = me === null ? 'Assistindo' : online ? 'O jogo continua!' : 'Pausa'
    $('quit').textContent = me === null ? 'Parar de assistir' : online ? 'Desistir da partida' : 'Sair para o menu'
    show('pause')
  }
}
function resume() {
  acc = 0
  show('play')
}

const set = (id, v) => {
  const e = $(id)
  if (e.textContent !== v) e.textContent = v
}
function hud() {
  set('s0', String(world.score[0]))
  set('s1', String(world.score[1]))
  set('clock', String(Math.ceil(world.time)))
  const clock = $('clock').parentNode
  clock.classList.toggle('hurry', world.time <= 10 && !world.golden)
  clock.classList.toggle('golden', world.golden)
  world.players.forEach((p, i) => {
    $('e' + i).style.transform = 'scaleX(' + Math.floor(p.energy * 10 + 1e-6) / 10 + ')'
    $('e' + i).parentNode.classList.toggle('full', p.energy >= 1)
  })
  stage.classList.toggle('super-ready', me !== null && world.players[me].energy >= 1)
}

/* ---------- partida online ---------- */
const rooms = multiplayer({
  show,
  note,
  screen: () => stage.dataset.screen,
  begin({ side, names, characters, duration }) {
    online = new Predictor({ duration, side })
    world = online.view()
    enter(characters, names, side)
    shout(names[0] + ' x ' + names[1], 1.4, 84)
    sound.ready()
  },
  state(m) {
    if (!online) return
    online.receive(m, performance.now() / 1000)
    if (!m.f) note('')
  },
  events: list => online && playing() && list.forEach(handle),
  delay: seconds => online && online.delay(seconds),
  sleep() {
    if (online) online.frozen = true
  },
  end({ score, winner, rank }) {
    if (!online || !playing()) return
    sound.whistle('end')
    note('')
    const names = [$('n0').textContent, $('n1').textContent]
    result(me === null ? 'Fim de jogo' : winner < 0 ? 'Empate' : winner === me ? 'Vitória!' : 'Derrota', names, score)
    if (me === null) {
      $('again').hidden = true
      $('res-rank').textContent = winner < 0 ? 'A partida terminou empatada.' : names[winner] + ' venceu.'
      return show('result')
    }
    const wins = rank && rank.wins + (rank.wins === 1 ? ' vitória' : ' vitórias')
    $('res-rank').textContent =
      rank ? 'Player x Player: ' + rank.position + 'º lugar, ' + wins + '.' : 'Não foi possível salvar no ranking.'
    show('result')
  },
})
const playing = () => ['play', 'pause'].includes(stage.dataset.screen)

function result(title, names, score) {
  $('res-title').textContent = title
  names.forEach((n, i) => {
    $('res-' + i).textContent = n
  })
  $('res-score').textContent = score.join(' x ')
  $('retry').hidden = true
  $('again').hidden = false
  $('again').textContent = online ? 'Revanche' : 'Jogar de novo'
  $('rematch').hidden = true
  $('res-exit').textContent = online ? 'Voltar às salas' : 'Menu'
  $('res-exit').dataset.go = online ? 'rooms' : 'menu'
  pickRanking(online ? 'duels' : 'cpu')
}

function handle(e) {
  const A = sound
  switch (e.type) {
    case 'kickoff':
      human.tapped.clear()
      shout('Valendo!', 0.9)
      A.whistle('start')
      break
    case 'restart':
      human.tapped.clear()
      break
    case 'kick':
      A.kick()
      view.burst(e.x, e.y, 7, '#ffffff')
      break
    case 'touch':
      A.bounce(0.3 + e.power * 0.7)
      break
    case 'bounce':
      A.bounce(e.power)
      break
    case 'post':
      A.post(e.power)
      view.bump(5)
      break
    case 'super':
      A.super()
      view.bump(16)
      view.burst(e.x, e.y, 26, '#ffb52e')
      break
    case 'ready':
      if (e.side === me) A.ready()
      break
    case 'goal':
      flash(e.side)
      shout('Gooool!', 2.6)
      A.goal()
      view.bump(14)
      view.confetti(e.side)
      break
    case 'golden':
      shout('Gol de ouro!', 1.8, 150)
      A.whistle('start')
      break
    case 'dropball':
      shout('Bola ao chão', 1.1, 110)
      break
    case 'end':
      /* online, o servidor manda o resultado já salvo */
      if (!online) finish()
      break
  }
}

function finish() {
  sound.whistle('end')
  const [a, b] = world.score
  result(a > b ? 'Vitória!' : a < b ? 'Derrota' : 'Empate', [player, CPU], [a, b])
  hud()
  saveResult({ goals: a, conceded: b, difficulty: prefs.difficulty })
  show('result')
}

function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.1, (now - last) / 1000 || 0)
  last = now
  if (!world) return
  const screen = stage.dataset.screen
  if (screen === 'play' || (online && screen === 'pause')) {
    if (online) {
      online.advance(dt, now / 1000, () => toBits(human.read()))
      if (online.out.length) rooms.input(online.out.splice(0))
      world = online.view()
    } else {
      acc += dt
      while (acc >= C.STEP) {
        world.step(C.STEP)
        acc -= C.STEP
      }
    }
    if (world.phase === 'countdown' && !(online && online.frozen)) {
      const n = Math.ceil(world.phaseT / (C.match.countdown / 3))
      if (n !== countShown && n > 0) {
        countShown = n
        shout(String(n), 0.8, 260)
        sound.beep(false)
      }
    }
    if (!online) world.events.splice(0).forEach(handle)
    if (world && playing()) hud()
  }
  if (screen !== 'ranking') view.draw(world, chars, prefs.scene, screen === 'pause' && !online ? 0 : dt)
}

/* ---------- eventos da página ---------- */
document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]'),
    snd = e.target.closest('[data-sound], [data-sound-icon]')
  if (snd) {
    toggleSound()
    if (stage.dataset.screen === 'play') snd.blur()
  }
  if (!go) return
  if (go.dataset.go === 'ranking') rankFrom = 'menu'
  const back = stage.dataset.screen === 'ranking' && go.dataset.go === 'menu' && rankFrom === 'result'
  if (go.closest('#result') && go.dataset.go === 'rooms') rooms.leave()
  show(back ? 'result' : go.dataset.go)
})
$('pause-btn').addEventListener('click', pause)
$('resume').addEventListener('click', resume)
$('restart').addEventListener('click', start)
$('again').addEventListener('click', () => (online ? rooms.again() : start()))
$('quit').addEventListener('click', () => {
  if (online) rooms.leave()
  show(online ? 'rooms' : 'menu')
})
$('see-rank').addEventListener('click', () => {
  rankFrom = 'result'
  show('ranking')
})
for (const [id, key] of [
  ['vol-music', 'music'],
  ['vol-effects', 'effects'],
]) {
  $(id).value = prefs[key]
  $(id).addEventListener('input', e => {
    prefs[key] = +e.target.value
    savePrefs()
    syncSound()
  })
}
addEventListener('keydown', e => {
  if (e.repeat) return
  const s = stage.dataset.screen
  if (e.code === 'KeyM') toggleSound()
  else if (e.code === 'KeyP' || e.code === 'Escape') {
    if (s === 'play') pause()
    else if (s === 'pause') resume()
    else if (e.code !== 'Escape' || s === 'loading') return
    else if (s === 'waiting') $('cancel-room').click()
    else if (s === 'create') show('rooms')
    else if (s === 'result' && online) $('res-exit').click()
    else show(s === 'ranking' && rankFrom === 'result' ? 'result' : 'menu')
  }
})
const unlock = () => sound.unlock()
addEventListener('pointerup', unlock)
addEventListener('keydown', unlock)
addEventListener('blur', () => {
  if (!online) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !online) pause()
  /* online o jogo não para: solta os botões antes de o navegador congelar esta página */
  if (document.hidden && online) {
    human.clear()
    online.release()
    rooms.input(online.out.splice(0))
  }
  sound.suspend(document.hidden)
})
addEventListener('contextmenu', e => {
  if (stage.dataset.screen === 'play') e.preventDefault()
})
addEventListener('resize', fit)
fitViewport()
if (matchMedia('(pointer: coarse)').matches) stage.classList.add('has-touch')
addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') stage.classList.add('has-touch')
})

/* no Telegram, a área visível pode encolher sem mudar o tamanho da janela */
function fitViewport() {
  const area = window.visualViewport
  if (!area) return
  const sync = () => {
    const clipped = Math.abs(area.scale - 1) < 0.01 && area.height < innerHeight - 1
    const root = document.documentElement.style
    root.setProperty('--view-height', clipped ? area.height + 'px' : '100dvh')
    root.setProperty('--view-top', clipped ? area.offsetTop + 'px' : '0px')
    fit()
  }
  area.addEventListener('resize', sync)
  area.addEventListener('scroll', sync)
}

async function init() {
  player = await openTelegram().catch(() => null)
  if (!player) {
    $('loading-text').textContent = reopen
    $('open-bot').hidden = false
    return
  }
  $('telegram-name').textContent = player
  human.listen($('touch'))
  buildSetup()
  setupLeaderboard()
  syncSound()
  const [room] = await Promise.all([arrival(), view.load()])
  show('menu')
  if (room) {
    rooms.accept(room)
    show('rooms')
  }
  requestAnimationFrame(frame)
}

fit()
init().catch(error => {
  $('loading-text').textContent = 'Falha ao carregar o jogo. Recarregue a página para tentar de novo.'
  console.error(error)
})
