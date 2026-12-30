import { playerName, validScore, TOP } from './score-rules.js'
import { skinById } from './skins.js'
import { api, reopen } from './telegram.js'

const get = id => document.getElementById(id)
const dialog = get('ranking')
const list = get('standings')
const status = get('ranking-status')
const feedback = get('save-status')
const retry = get('retry')
let currentRun
let savedId
let revision = 0

async function request(entry) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(new URL(entry ? 'telegram/scores' : 'scores', api), {
      signal: controller.signal,
      method: entry ? 'POST' : 'GET',
      headers: entry ? { 'Content-Type': 'application/json' } : {},
      body: entry && JSON.stringify(entry),
      keepalive: !!entry,
    })
    if (response.status === 401) throw new Error(reopen)
    if (!response.ok) throw new Error('Placar indisponível')
    const data = await response.json()
    if (!Array.isArray(data?.scores) || data.scores.length > TOP ||
        data.scores.some(row => !playerName(row?.name) || !validScore(row.score)) ||
        (entry && !Number.isSafeInteger(data.id))) throw new Error('Resposta inválida')
    return data
  } finally {
    clearTimeout(timeout)
  }
}

function render(scores) {
  list.replaceChildren()
  for (const [index, row] of scores.entries()) {
    const item = document.createElement('li')
    const place = document.createElement('span')
    const name = document.createElement('bdi')
    const points = document.createElement('span')
    place.textContent = index + 1
    name.textContent = row.name
    points.textContent = row.score
    if (row.id === savedId) item.setAttribute('aria-current', 'true')
    item.append(place)
    const skin = skinById(row.skin)
    if (skin) {
      const image = new Image()
      image.src = `assets/${skin.id}.webp`
      image.alt = 'Hugo ' + skin.label
      item.append(image)
    }
    item.append(name, points)
    list.append(item)
  }
  list.hidden = !scores.length
  status.hidden = !!scores.length
  status.textContent = scores.length ? '' : 'Nenhuma partida ainda. Seja o primeiro a jogar!'
}

async function refresh() {
  const version = ++revision
  list.hidden = true
  status.hidden = false
  status.textContent = 'Carregando placar…'
  try {
    const { scores } = await request()
    if (version === revision) render(scores)
  } catch {
    if (version === revision) status.textContent = 'Não foi possível carregar o placar. Verifique a conexão e tente atualizar.'
  }
}

async function send(entry) {
  feedback.textContent = 'Salvando…'
  retry.hidden = true
  try {
    const { id, scores } = await request(entry)
    if (entry !== currentRun) return
    savedId = id
    const place = scores.findIndex(row => row.id === id) + 1
    feedback.textContent = place ? `Salvo! ${place}º lugar` : 'Pontuação salva!'
    if (dialog.open) {
      revision++
      render(scores)
    }
  } catch (error) {
    if (entry !== currentRun) return
    feedback.textContent = error.message === reopen ? reopen : 'Sem conexão com o placar.'
    retry.hidden = false
  }
}

export function saveResult(score, skin) {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const run = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
  currentRun = { score, run, skin }
  savedId = null
  send(currentRun)
}

export function setupLeaderboard() {
  const open = () => {
    dialog.showModal()
    refresh()
  }
  const close = () => {
    dialog.close()
    // The browser restores focus synchronously. Space should fly/restart
    // immediately, even before the next animation frame dispatches "close".
    get('open-ranking').blur()
    get('over-ranking').blur()
  }
  get('open-ranking').onclick = open
  get('over-ranking').onclick = open
  get('close-ranking').onclick = close
  dialog.onclick = event => {
    if (event.target === dialog) close()
  }
  dialog.oncancel = event => {
    event.preventDefault()
    close()
  }
  get('refresh').onclick = refresh
  retry.onclick = () => send(currentRun)
}
