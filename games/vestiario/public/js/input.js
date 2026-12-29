/* Teclado e toque, com a mesma interface da CPU: read() => {left,right,jump,kick,super}.
   Para um segundo jogador, crie outro HumanInput com outro mapa de teclas. */
const MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'kick',
  ShiftLeft: 'super',
  ShiftRight: 'super',
  ArrowDown: 'super',
  KeyS: 'super',
}

export class HumanInput {
  constructor(map) {
    this.map = map || MAP
    this.keys = new Set()
    this.touch = new Map()
    this.tapped = new Set()
    this.active = false
    this.state = {}
  }

  listen(touchRoot) {
    addEventListener('keydown', e => {
      if (!this.active || !this.map[e.code] || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      if (!e.repeat) this.tapped.add(this.map[e.code])
      this.keys.add(e.code)
    })
    addEventListener('keyup', e => this.keys.delete(e.code))
    addEventListener('blur', () => this.clear())
    const at = e => {
      const el = document.elementFromPoint(e.clientX, e.clientY)
      return el && el.closest('[data-act]')
    }
    const mark = () => {
      const on = new Set(this.touch.values())
      touchRoot.querySelectorAll('[data-act]').forEach(el => el.classList.toggle('on', on.has(el.dataset.act)))
    }
    touchRoot.addEventListener('pointerdown', e => {
      const el = at(e)
      if (!el) return
      e.preventDefault()
      this.touch.set(e.pointerId, el.dataset.act)
      this.tapped.add(el.dataset.act)
      mark()
    })
    /* deixa o dedo deslizar da seta esquerda para a direita */
    addEventListener('pointermove', e => {
      const now = this.touch.get(e.pointerId)
      if (now !== 'left' && now !== 'right') return
      const el = at(e)
      if (el && (el.dataset.act === 'left' || el.dataset.act === 'right')) {
        this.touch.set(e.pointerId, el.dataset.act)
        mark()
      }
    })
    const up = e => {
      if (this.touch.delete(e.pointerId)) mark()
    }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }

  clear() {
    this.keys.clear()
    this.touch.clear()
    this.tapped.clear()
  }

  read() {
    const s = { left: false, right: false, jump: false, kick: false, super: false }
    this.keys.forEach(k => {
      s[this.map[k]] = true
    })
    this.touch.forEach(a => {
      s[a] = true
    })
    /* um toque mais curto que um quadro ainda conta */
    this.tapped.forEach(a => {
      s[a] = true
    })
    this.tapped.clear()
    return s
  }
}
