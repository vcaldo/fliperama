import { AIR, CREW, SURFACE } from './dive.js'

const $ = selector => document.querySelector(selector)
const hud = Object.fromEntries([...$('#hud').querySelectorAll('[id]'), $('#region'), $('#hint')].map(e => [e.id, e]))

function text(el, value) {
  if (el.textContent !== value) el.textContent = value
}

function hint(s) {
  if (s.phase === 'explosion') return {
    empty: 'Voltou sem mergulhadoras', air: 'Faltou oxigênio', crash: 'Submarino atingido',
  }[s.cause]
  if (s.phase === 'deliver') return s.air ? 'Tripulação completa' : 'Desembarcando'
  if (s.phase === 'fill' || s.sub.y === SURFACE) return 'Volte com seis a bordo'
  if (s.air <= AIR / 4) return 'Pouco oxigênio!'
  if (s.aboard === CREW) return 'Tripulação completa'
  return s.lanes.some(lane => lane.diver.active) ? 'Siga as setas verdes' : 'Abra caminho a tiros'
}

export function refresh(s) {
  text(hud.stage, String(s.level + 1))
  text(hud.score, String(s.score).padStart(6, '0'))
  hud.score.classList.toggle('long', s.score >= 1e6)
  hud.rescued.classList.toggle('long', s.rescued >= 1e4)
  hud.stage.classList.toggle('long', s.level >= 9999)
  hud.lives.classList.toggle('long', s.reserves >= 99)
  text(hud.crew, s.aboard + '/' + CREW)
  text(hud.rescued, String(s.rescued))
  text(hud.air, Math.ceil(s.air / AIR * 100) + '%')
  text(hud.region, ['Baía das Lanternas', 'Arcos de Coral', 'Fossa Lunar'][s.level % 3])
  text(hud.hint, hint(s))
  hud.level.style.transform = 'scaleX(' + s.air / AIR + ')'
  $('.oxygen').classList.toggle('low', s.phase === 'active' && s.air <= AIR / 4)
  $('.aboard').classList.toggle('full', s.aboard === CREW)
  text(hud.lives, String(Math.max(0, s.reserves + 1)))
  $('.lives').classList.toggle('last', s.reserves === 0)
}
