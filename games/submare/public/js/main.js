import { AIR, CREW, SURFACE } from './dive.js'
import { run } from './clock.js'
import { renderer } from './renderer.js'
import { controls } from './controls.js'
import { soundButtons } from './sound.js'

const $ = selector => document.querySelector(selector)
const home = $('#home'), game = $('#game'), paused = $('#paused'), board = $('#board'), result = $('#result')
const start = $('#start'), status = $('#status')
const hud = Object.fromEntries([...$('#hud').querySelectorAll('[id]'), $('#region'), $('#hint')].map(e => [e.id, e]))
const hearts = document.querySelectorAll('.lives svg')
const audio = soundButtons()
const hands = controls({ active: () => running, pause, beforeChange: () => advance(performance.now()) })
let view, current, running = false, callback, lastFraction = 0

async function request(path, body) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(9000) }
  if (body) Object.assign(options, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const response = await fetch('api/telegram/' + path, options)
  if (!response.ok) throw new Error('Falha ao consultar o jogo.', { cause: response.status })
  return response.json()
}

async function identify() {
  const code = new URLSearchParams(location.hash.slice(1)).get('code')
  if (location.hash) history.replaceState(null, '', location.pathname)
  if (code !== null) await request('session', { code })
  const { name } = await request('session')
  $('#name').textContent = name
}

function text(el, value) {
  if (el.textContent !== value) el.textContent = value
}

function hint(s) {
  if (s.phase === 'explosion') return {
    empty: 'Voltou sem mergulhadoras', air: 'Faltou oxigênio', crash: 'Submarino atingido',
  }[s.cause]
  if (s.phase === 'deliver') return s.air ? 'Tripulação completa' : 'Desembarcando'
  if (s.phase === 'fill' || s.sub.y === SURFACE) return 'Volte com seis a bordo'
  if (s.aboard === CREW) return 'Tripulação completa'
  if (s.air <= AIR / 4) return 'Pouco oxigênio!'
  return s.lanes.some(lane => lane.diver.active) ? 'Siga as setas verdes' : 'Abra caminho a tiros'
}

function refresh(s) {
  text(hud.stage, String(s.level + 1))
  text(hud.score, String(s.score).padStart(6, '0'))
  text(hud.crew, s.aboard + '/' + CREW)
  text(hud.rescued, String(s.rescued))
  text(hud.air, Math.ceil(s.air / AIR * 100) + '%')
  text(hud.region, ['Baía Azul', 'Arcos de Coral', 'Fossa Lunar'][s.level % 3])
  text(hud.hint, hint(s))
  hud.level.style.transform = 'scaleX(' + s.air / AIR + ')'
  $('.oxygen').classList.toggle('low', s.phase === 'active' && s.air <= AIR / 4)
  const reserves = Math.max(0, s.reserves)
  const lives = reserves + (reserves === 1 ? ' vida extra' : ' vidas extras')
  if (hearts[0].parentNode.getAttribute('aria-label') !== lives) {
    hearts[0].parentNode.setAttribute('aria-label', lives)
    hearts.forEach((heart, i) => heart.classList.toggle('lost', i >= reserves))
    hud.extra.hidden = reserves <= 3
    if (reserves > 3) text(hud.extra, '+' + (reserves - 3))
  }
}

function event(kind, target, value) {
  view.effect(kind, target, value, current.state.tick)
  audio.effect(kind, target)
}

// Finish the elapsed ticks with the old buttons before a key or finger changes.
// Only paint inside the animation loop, even if several inputs arrive together.
function advance(ms) {
  const { state } = current
  const tick = state.tick
  lastFraction = current.frame(ms, hands.read(), event)
  if (state.tick !== tick) hands.consumed()
}

function draw(ms) {
  if (!running) return
  const { state } = current
  advance(ms)
  audio.sync(state)
  view.paint(state, lastFraction)
  refresh(state)
  if (state.end) finish()
  else callback = requestAnimationFrame(draw)
}

function resize() {
  if (game.hidden || !view) return
  view.resize()
  view.paint(current.state, lastFraction)
}

function play() {
  audio.silence()
  audio.unlock()
  if (result.open) result.close()
  hands.clear()
  current = run(crypto.getRandomValues(new Uint32Array(1))[0])
  view.reset()
  home.hidden = true
  game.hidden = false
  start.blur()
  running = true
  lastFraction = 0
  refresh(current.state)
  resize()
  draw(performance.now())
}

function pause() {
  if (!running) return
  running = false
  hands.clear()
  current.freeze()
  audio.silence()
  cancelAnimationFrame(callback)
  paused.showModal()
}

function resume() {
  if (!paused.open) return
  paused.close()
  audio.unlock()
  $('#pause').blur()
  hands.clear()
  running = true
  draw(performance.now())
}

function goHome() {
  audio.silence()
  paused.close()
  result.close()
  home.hidden = false
  game.hidden = true
  current = undefined
  start.focus({ preventScroll: true })
}

function finish() {
  running = false
  hands.clear()
  const { rescued, score, level } = current.state
  $('#ending').textContent = 'Fim de jogo'
  $('#summary').textContent = 'Nível ' + (level + 1) + ' · ' + rescued + (rescued === 1 ? ' resgate' : ' resgates')
  $('#total').textContent = score + ' pontos'
  result.showModal()
  save()
}

async function save() {
  const attempt = current
  $('#retry').hidden = true
  $('#result .open-bot').hidden = true
  status.textContent = 'Conferindo partida…'
  try {
    const { player } = await request('scores', attempt.record())
    if (attempt === current) status.textContent = player.position + 'º no ranking · Recorde de ' + player.best + ' pontos'
  } catch (error) {
    if (attempt !== current) return
    if (error.cause === 401) {
      status.textContent = 'Sessão expirada. Abra o jogo novamente pelo Telegram.'
      $('#result .open-bot').hidden = false
    } else {
      status.textContent = 'Falha ao salvar. Sua partida ainda está aqui.'
      $('#retry').hidden = false
    }
  }
}

let boardRequest = 0
async function showBoard() {
  const serial = ++boardRequest
  if (!board.open) board.showModal()
  const rows = $('#rows'), message = $('#board-status')
  rows.replaceChildren()
  $('#board table').hidden = true
  $('#board-retry').hidden = true
  message.textContent = 'Buscando os recordes…'
  try {
    const { scores, player } = await request('scores')
    if (!board.open || serial !== boardRequest) return
    message.textContent = player ? 'Seu recorde · ' + player.best + ' pontos' :
      scores.length ? 'Melhores pontuações' : 'Complete uma partida para entrar no ranking.'
    if (player && player.position > scores.length) scores.push(player)
    for (const score of scores) {
      const row = rows.insertRow()
      if (score.position === player?.position) row.setAttribute('aria-current', 'true')
      for (const cell of [score.position + 'º', score.name, score.best]) row.insertCell().textContent = cell
    }
    $('#board table').hidden = !scores.length
    $('.scroll:has(#rows)').scrollTop = 0
  } catch (error) {
    if (serial !== boardRequest) return
    message.textContent = error.cause === 401 ? 'Sessão expirada. Volte ao Telegram e toque em Jogar.' : 'Falha ao carregar o ranking.'
    $('#board-retry').hidden = error.cause === 401
  }
}

for (let i = 0; i < 19; i++) {
  const b = document.createElement('i')
  b.style.left = (i * 43.7) % 98 + '%'
  b.style.setProperty('--size', (i % 6) * 2 + 5 + 'px')
  b.style.setProperty('--speed', (i % 8) + 8 + 's')
  b.style.setProperty('--delay', -(i * 13.41 % 19) + 's')
  $('#bubbles').append(b)
}

if (document.fullscreenEnabled) {
  $('#fullscreen').hidden = false
  $('#fullscreen').onclick = () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    change.catch(() => {})
  }
  document.addEventListener('fullscreenchange', () => {
    $('#fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia')
  })
}

for (const el of document.querySelectorAll('.back')) el.onclick = () => el.closest('dialog').close()
for (const el of document.querySelectorAll('.home-button')) el.onclick = goHome
for (const el of document.querySelectorAll('.ranking')) el.onclick = showBoard
$('#board-retry').onclick = showBoard
$('#help-button').onclick = () => $('#instructions').showModal()
$('#pause').onclick = pause
$('#resume').onclick = resume
$('#again').onclick = play
$('#retry').onclick = save
$('#reload').onclick = () => location.reload()
start.onclick = play
result.oncancel = e => { e.preventDefault(); goHome() }
paused.oncancel = e => { e.preventDefault(); resume() }
window.addEventListener('keydown', e => {
  if (e.code === 'KeyP' && !e.repeat && paused.open && !e.defaultPrevented) resume()
})
window.addEventListener('hashchange', () => { if (location.hash) location.reload() })
window.addEventListener('blur', pause)
window.addEventListener('pagehide', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
new ResizeObserver(resize).observe($('#viewport'))

const reef = new Image()
reef.src = 'assets/recife.webp'
try {
  await Promise.all([identify(), reef.decode(), document.fonts.load('24px Jersey')])
  view = renderer($('canvas'), reef)
  start.disabled = false
} catch (error) {
  $('#load-error').hidden = false
  if (error.cause === 401) {
    $('#load-error p').textContent = 'Sessão expirada. Volte ao Telegram e toque em Jogar.'
    $('#load-error .open-bot').hidden = false
    $('#reload').hidden = true
  }
}
