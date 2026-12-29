import { fold } from './letters.js'

const $ = id => document.getElementById(id)
const board = $('board')
const keyboard = $('keyboard')
const gate = $('gate')
const game = $('game')
const labels = { correct: 'no lugar certo', present: 'em outro lugar', absent: 'ausente' }
const priority = ['absent', 'present', 'correct']
const reopen = 'Volte ao Telegram e toque em Jogar para abrir o Piruckle.'
const dayLabel = (day, options) => new Date(day + 'T12:00Z')
  .toLocaleDateString('pt-BR', { timeZone: 'UTC', ...options })
let state, busy = false, draft = [], timer, dayOnDevice

async function request(path, body) {
  const response = await fetch('api/' + path, {
    method: body ? 'POST' : 'GET', cache: 'no-store', redirect: 'error',
    headers: body && { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Falha na requisição', { cause: response.status })
  return response.json()
}

function closePanel() {
  document.querySelector('dialog[open]')?.close()
}

function message(text, retry = false) {
  closePanel()
  game.hidden = true
  gate.hidden = false
  $('notice').textContent = text
  $('retry').hidden = !retry
}

function action(key, label, icon) {
  const button = document.createElement('button')
  button.id = key
  button.className = 'action'
  button.setAttribute('aria-label', label)
  button.innerHTML = `<svg aria-hidden="true"><use href="#${icon}"/></svg>`
  button.onclick = () => press(key)
  return button
}

function createKeyboard() {
  for (const keys of ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']) {
    const row = document.createElement('div')
    row.className = 'keys'
    if (keys[0] === 'z') row.append(action('back', 'Apagar letra', 'erase'))
    for (const letter of keys) {
      const key = document.createElement('button')
      key.dataset.letter = letter
      key.textContent = letter.toUpperCase()
      key.onclick = () => press(letter)
      row.append(key)
    }
    if (keys[0] === 'z') row.append(action('enter', 'Enviar palpite', 'check'))
    keyboard.append(row)
  }
}

function status(text) {
  clearTimeout(timer)
  $('status').classList.toggle('warn', !!text)
  $('status').textContent = text || (state.result ? 'Desafio concluído' :
    `Tentativa ${state.guesses.length + 1} de ${state.limit}`)
  if (text) timer = setTimeout(() => status(), 3000)
}

function drawDraft(pop) {
  const active = board.querySelector('.active')
  if (!active) return
  const cells = [...active.children]
  cells.forEach((cell, i) => {
    cell.textContent = draft[i]?.toUpperCase() ?? ''
    cell.classList.toggle('next', i === draft.length)
    cell.classList.toggle('pop', pop && i === draft.length - 1)
  })
  active.setAttribute('aria-label', `Palpite de ${state.length} letras: ${draft.join(' ') || 'em branco'}`)
}

function drawBoard(animate) {
  const { guesses, limit, length, result } = state
  const best = new Map()
  board.style.setProperty('--cols', length)
  board.style.setProperty('--rows', limit)
  board.replaceChildren()
  for (let i = 0; i < limit; i++) {
    const row = document.createElement('div')
    const entry = guesses[i]
    const letters = Array.from(entry?.guess ?? '')
    row.className = 'row'
    row.setAttribute('role', 'listitem')
    if (entry) {
      row.setAttribute('aria-label', letters.map((l, j) => l + ' ' + labels[entry.feedback[j]]).join(', '))
    } else if (i === guesses.length && !result) row.classList.add('active')
    else row.setAttribute('aria-hidden', 'true')
    for (let j = 0; j < length; j++) {
      const cell = document.createElement('b')
      if (entry) {
        const letter = letters[j]
        const mark = entry.feedback[j]
        cell.textContent = letter.toUpperCase()
        cell.dataset.mark = mark
        if (animate && i === guesses.length - 1) {
          cell.className = 'reveal'
          cell.style.setProperty('--i', j)
        }
        if (priority.indexOf(mark) > priority.indexOf(best.get(letter))) best.set(letter, mark)
      }
      row.append(cell)
    }
    board.append(row)
  }
  drawDraft()
  for (const key of keyboard.querySelectorAll('[data-letter]')) {
    const mark = best.get(key.dataset.letter)
    if (mark) key.dataset.mark = mark
    else delete key.dataset.mark
    key.setAttribute('aria-label', key.textContent + (mark ? ', ' + labels[mark] : ''))
  }
  keyboard.hidden = !!result
  $('hint').hidden = !state.hint
  $('finished').hidden = !result
  status()
}

function showHint() {
  const quote = $('hint-text')
  quote.replaceChildren()
  for (const part of state.hint.split(/(████)/)) {
    if (part !== '████') {
      quote.append(part)
      continue
    }
    const block = document.createElement('span')
    block.setAttribute('role', 'img')
    block.setAttribute('aria-label', 'palavra oculta')
    block.textContent = part
    quote.append(block)
  }
  $('no-context').hidden = /\p{L}/u.test(state.hint)
  $('hint-panel').showModal()
}

function showResult() {
  closePanel()
  const { result, guesses, limit, timeZone } = state
  const { score, word, original, text, date } = result
  $('result-title').textContent = score ? 'Acertou!' : 'Foi por pouco!'
  $('score').textContent = `${guesses.length}/${limit} tentativas · ${score} ${score === 1 ? 'ponto' : 'pontos'}`
  $('answer').textContent = word.toUpperCase()
  $('original').textContent = '“' + original + '”'
  $('source').textContent = text
  const sent = new Date(date * 1000)
  $('source-date').dateTime = sent.toISOString()
  $('source-date').textContent = sent.toLocaleDateString('pt-BR', { timeZone, dateStyle: 'long' })
  $('result-panel').showModal()
}

function render(next, animate = false) {
  const changed = state && state.day !== next.day
  if (changed || next.guesses?.length !== state?.guesses?.length) draft = []
  state = next
  dayOnDevice = new Intl.DateTimeFormat('sv-SE', { timeZone: state.timeZone }).format()
  if (state.unavailable) return message('O desafio de hoje está indisponível. Tente novamente mais tarde.', true)
  gate.hidden = true
  game.hidden = false
  $('name').textContent = state.name
  $('today').dateTime = state.day
  $('today').textContent = dayLabel(state.day, { day: 'numeric', month: 'short' })
  $('size').textContent = state.length
  $('limit').textContent = state.limit
  drawBoard(animate)
  if (changed) status('Novo desafio do dia!')
  if (state.result) showResult()
}

async function start(code) {
  if (busy) return
  busy = true
  closePanel()
  try {
    if (code !== undefined) await request('telegram/session', { code })
    // This GET also confirms that the WebView accepted the session cookie.
    render(await request('game'))
  } catch (error) {
    if (code !== undefined || error.cause === 401) message(reopen)
    else message('Não foi possível carregar a partida.', true)
  } finally {
    busy = false
  }
}

async function submit() {
  if (draft.length !== state.length) {
    board.querySelector('.active')?.animate?.(
      [{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '0' }],
      { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180 })
    return status(`Complete as ${state.length} letras.`)
  }
  busy = true
  const entry = { day: state.day, attempt: state.guesses.length + 1, guess: draft.join('') }
  try {
    const next = await request('guesses', entry)
    render(next, true)
  } catch (error) {
    if (error.cause === 401) return message(reopen)
    if (error.cause === 409) {
      busy = false
      return await start()
    }
    status('Não foi possível enviar. Tente de novo.')
  } finally {
    busy = false
  }
}

function press(key) {
  if (game.hidden || busy || state.result || document.querySelector('dialog[open]')) return
  if (key === 'enter') return submit()
  if (key === 'back') draft.pop()
  else if (draft.length < state.length) draft.push(key)
  status()
  drawDraft(key !== 'back')
}

async function ranking() {
  closePanel()
  const panel = $('ranking-panel')
  const rows = $('scores')
  rows.replaceChildren()
  $('ranking-date').textContent = dayLabel(state.day, { dateStyle: 'long' })
  $('ranking-status').textContent = 'Carregando…'
  $('refresh').disabled = true
  panel.showModal()
  try {
    const { day, scores } = await request('ranking')
    if (!panel.open) return
    if (day !== state.day) return start()
    $('ranking-status').textContent = scores.length ? '' : 'Ninguém terminou o desafio ainda.'
    scores.forEach(({ name, score, mine }, i) => {
      const li = document.createElement('li')
      if (mine) li.setAttribute('aria-current', 'true')
      const rank = document.createElement('span')
      rank.textContent = (i + 1) + 'º'
      const player = document.createElement('bdi')
      player.textContent = name
      const points = document.createElement('b')
      points.textContent = score + (score === 1 ? ' pt' : ' pts')
      li.append(rank, player, points)
      rows.append(li)
    })
  } catch (error) {
    if (error.cause === 401) return message(reopen)
    $('ranking-status').textContent = 'Não foi possível carregar o ranking.'
  } finally {
    $('refresh').disabled = false
  }
}

function checkDay() {
  if (document.hidden || !state || busy) return
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: state.timeZone }).format()
  if (today !== dayOnDevice) start()
}

document.addEventListener('keydown', event => {
  if (game.hidden || state.result || event.metaKey || event.ctrlKey || event.altKey || event.isComposing ||
      document.querySelector('dialog[open]')) return
  if (event.key === 'Enter' && !draft.length && event.target.matches('button:focus-visible')) return
  const letter = fold(event.key)
  if (/^\p{L}$/u.test(letter)) press(letter)
  else if (event.key === 'Backspace') press('back')
  else if (event.key === 'Enter' && !event.repeat) press('enter')
  else return
  event.preventDefault()
})

$('help').onclick = () => $('help-panel').showModal()
$('hint').onclick = showHint
$('retry').onclick = () => start()
$('summary').onclick = showResult
$('ranking').onclick = $('show-ranking').onclick = $('standings').onclick = $('refresh').onclick = ranking
document.addEventListener('visibilitychange', checkDay)
// A Telegram WebView may reuse this page, changing only the launch fragment.
window.addEventListener('hashchange', () => { if (location.hash) location.reload() })
setInterval(checkDay, 15000)
createKeyboard()
const fragment = location.hash
history.replaceState(null, '', location.pathname)
start(fragment ? new URLSearchParams(fragment.slice(1)).get('code') : undefined)
