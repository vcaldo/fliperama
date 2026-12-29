import { ATTEMPTS, HZ, points } from './flight.js'
import { confirm, match, tick } from './match.js'
import { names } from './poses.js'
import { homeBridge, loadArt } from './scenery.js'
import { renderer } from './renderer.js'
import { controls } from './input.js'
import { sound } from './audio.js'
import { identity, ranking, submit } from './telegram.js'

const $ = id => document.getElementById(id)
const show = (id, value) => { $(id).hidden = !value }
const text = (id, value) => { $(id).textContent = value }
let selected = 'bobeto'
let user, messages, display, game
let lastFrame, animation, remainder = 0

function row(table, cells) {
  const tr = $(table).insertRow()
  for (const value of cells) tr.insertCell().textContent = value
  return tr
}

function resize() {
  const viewport = window.visualViewport
  const root = document.documentElement.style
  root.setProperty('--vh', (viewport?.height ?? innerHeight) + 'px')
  root.setProperty('--vw', (viewport?.width ?? innerWidth) + 'px')
  display?.resize(Boolean(game))
  if (game) display.draw(game)
}
window.addEventListener('resize', resize)
window.visualViewport?.addEventListener('resize', resize)

function volumeButton() {
  $('sound').setAttribute('aria-pressed', String(sound.enabled))
  text('pause-sound', sound.enabled ? 'Desligar som' : 'Ligar som')
}
for (const id of ['sound', 'pause-sound']) {
  $(id).addEventListener('click', () => {
    sound.toggle()
    volumeButton()
  })
}

for (const button of document.querySelectorAll('[data-player]')) {
  button.addEventListener('click', () => {
    selected = button.dataset.player
    for (const b of document.querySelectorAll('[data-player]')) {
      b.setAttribute('aria-pressed', String(b === button))
    }
  })
}
for (const pair of points) row('rules', pair)
$('guide').onclick = () => $('how').showModal()
for (const button of document.querySelectorAll('.back')) {
  button.onclick = () => button.closest('dialog').close()
}

async function board() {
  $('rows').replaceChildren()
  show('board-table', false)
  show('board-message', true)
  text('board-message', 'Carregando…')
  $('board').showModal()
  try {
    const { scores, player } = await ranking()
    if (!scores.length) return text('board-message', 'Ainda não há partidas no ranking.')
    show('board-message', false)
    show('board-table', true)
    if (player && !scores.some(entry => entry.position === player.position)) scores.push(player)
    for (const entry of scores) {
      const tr = row('rows', [entry.position + 'º', entry.name, entry.best])
      if (player?.position === entry.position) tr.className = 'me'
    }
  } catch {
    text('board-message', 'Não foi possível carregar o ranking.')
  }
}
$('ranking').onclick = $('result-board').onclick = board

async function save(finished) {
  show('retry', false)
  show('result-bot', !user)
  if (!user) return text('position', 'Jogue pelo Telegram para entrar no ranking.')
  text('position', 'Consultando sua posição…')
  try {
    const { player } = await submit(finished)
    if (game !== finished) return
    text('position', player.position + 'º no ranking · Recorde de ' + player.best + ' pontos')
  } catch (error) {
    if (game !== finished) return
    const expired = error.cause === 401
    text('position', expired ? 'Volte ao Telegram e toque em Jogar.' : 'Não foi possível enviar a partida.')
    show('result-bot', expired)
    show('retry', !expired)
  }
}

function result() {
  cancelAnimationFrame(animation)
  text('total', game.total + ' pontos')
  $('summary').replaceChildren()
  game.results.forEach((value, i) => {
    const item = document.createElement('span')
    item.textContent = (i + 1) + 'ª · ' + value
    $('summary').append(item)
  })
  $('result').showModal()
  save(game)
}
$('retry').onclick = () => save(game)
$('result').addEventListener('cancel', event => event.preventDefault())

function bars() {
  for (const id of ['speed', 'angle']) {
    const percent = Math.round(game[id] * 1000) / 10
    const meter = $(id + '-meter')
    meter.style.setProperty('--value', percent + '%')
    meter.setAttribute('aria-valuenow', percent)
  }
}

function phaseChanged() {
  const { phase, field } = game
  input.clear()
  $('game').dataset.phase = phase
  show('throw-controls', ['speed', 'angle', 'windup'].includes(phase))
  show('receive-controls', phase === 'flight')
  show('outcome', phase === 'outcome' || phase === 'result')
  text('attempt', game.number + '/' + ATTEMPTS)
  text('score', String(game.total).padStart(4, '0'))
  text('receiver', names[field.receiver.id])
  $('map').setAttribute('aria-label', 'Minimapa · Bobeto 7 · Rotário 11 · Recebe ' + names[field.receiver.id])
  for (const id of ['speed', 'angle']) {
    $(id).disabled = phase !== id
    $(id).classList.toggle('active', phase === id)
    $(id).classList.toggle('locked', phase === 'windup' || (id === 'speed' && phase === 'angle'))
  }
  bars()
  if (phase === 'flight') sound.flight()
  if (phase === 'outcome') {
    sound.finish(field.points > 0, field.receiver.action === 'dive')
    text('catch-type', points.find(([, score]) => score === field.points)[0])
    text('gain', '+' + field.points)
    text('next', game.number === ATTEMPTS ? 'Resultado' : 'Próxima')
  }
  if (phase === 'result') result()
}

function activePhase() {
  if (game && !$('paused').open && game.phase !== 'result') return game.phase
}

function advance() {
  if (!activePhase()) return
  confirm(game)
  phaseChanged()
  display.draw(game)
}

const input = controls(activePhase, advance, pause)
$('next').onclick = advance

function cycle(now) {
  if (!activePhase()) return
  remainder += Math.min(100, Math.max(0, now - lastFrame)) * HZ / 1000
  lastFrame = now
  const initial = game.phase
  while (remainder >= 1) {
    const action = game.field.receiver.action
    tick(game, input.read())
    remainder--
    if (action === 'dive' && game.field.receiver.action === 'land' && !game.field.points) sound.land()
    if (initial !== game.phase) {
      phaseChanged()
      break // Show the exact release and contact frames even on a slow device.
    }
  }
  if (initial !== game.phase || initial === 'flight' || initial === 'windup') display.draw(game)
  else if (initial === 'speed' || initial === 'angle') bars()
  if (activePhase()) animation = requestAnimationFrame(cycle)
}

function start() {
  $('result').close()
  game = match(selected, messages)
  show('home', false)
  show('game', true)
  sound.home(false)
  phaseChanged()
  resize()
  remainder = 0
  lastFrame = performance.now()
  animation = requestAnimationFrame(cycle)
}
$('start').onclick = $('replay').onclick = start

function pause() {
  if (!activePhase()) return
  cancelAnimationFrame(animation)
  sound.pause(true)
  input.clear()
  $('paused').showModal()
}
$('pause-game').onclick = pause
$('resume').onclick = () => $('paused').close()
$('paused').addEventListener('close', () => {
  if (!game) return
  sound.pause(false)
  lastFrame = performance.now()
  animation = requestAnimationFrame(cycle)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})

function home() {
  game = null
  cancelAnimationFrame(animation)
  $('paused').close()
  $('result').close()
  show('game', false)
  show('home', true)
  sound.home(true)
  sound.pause(false)
  resize()
}
for (const button of document.querySelectorAll('.home-button')) button.onclick = home

async function init() {
  volumeButton()
  resize()
  const bridge = homeBridge()
  const account = identity().catch(() => {
    text('open-bot', 'Voltar ao Telegram')
    return null
  })
  const pairs = fetch('mensagens.json', { cache: 'no-store' }).then(response => response.json())
  const [art, list] = await Promise.all([loadArt(bridge), pairs])
  display = renderer(art, bridge)
  resize()
  user = await account
  show('name', Boolean(user))
  text('name', user ?? '')
  show('open-bot', !user)
  if (!Array.isArray(list) || !list.length) throw new Error('Lista de mensagens vazia.')
  messages = list
  $('start').disabled = false
}

init().catch(() => {
  text('notice', 'Falha ao carregar o jogo. Reabra a página.')
  show('notice', true)
})
