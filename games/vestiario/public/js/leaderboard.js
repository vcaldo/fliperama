import { DIFFICULTIES, TOP, playerName, validGoals } from './score-rules.js'
import { api, reopen } from './telegram.js'

const get = id => document.getElementById(id)
const body = get('rank-body')
const status = get('rank-status')
const feedback = get('res-rank')
const retry = get('retry')
let currentRun
let revision = 0

const validRow = row => playerName(row?.name) && validGoals(row.best) &&
  DIFFICULTIES.every(level => Number.isSafeInteger(row.wins?.[level]))

async function request(entry) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(new URL('telegram/scores', api), {
      signal: controller.signal,
      method: entry ? 'POST' : 'GET',
      headers: entry ? { 'Content-Type': 'application/json' } : {},
      body: entry && JSON.stringify(entry),
      keepalive: !!entry,
    })
    if (response.status === 401) throw new Error(reopen)
    if (!response.ok) throw new Error('Placar indisponível')
    const data = await response.json()
    if (!Array.isArray(data?.scores) || data.scores.length > TOP || !data.scores.every(validRow) ||
        (entry && !(validGoals(data.player?.best) && Number.isSafeInteger(data.player.position)))) {
      throw new Error('Resposta inválida')
    }
    return data
  } finally {
    clearTimeout(timeout)
  }
}

// Names can repeat, so the server says which line is yours.
function render({ scores, player: own }) {
  body.replaceChildren()
  for (const [index, { name, best, wins }] of scores.entries()) {
    const row = document.createElement('tr')
    for (const value of [index + 1, name, best, ...DIFFICULTIES.map(level => wins[level])]) {
      const cell = document.createElement('td')
      cell.textContent = value
      row.append(cell)
    }
    if (own?.position === index + 1) row.className = 'me'
    body.append(row)
  }
  get('rank-box').hidden = !scores.length
  status.hidden = !!scores.length
  status.textContent = scores.length ? '' : 'Ninguém balançou a rede ainda. Jogue uma partida e abra a contagem.'
}

export async function refreshRanking() {
  const version = ++revision
  get('rank-box').hidden = true
  status.hidden = false
  status.textContent = 'Carregando artilheiros…'
  try {
    const data = await request()
    if (version === revision) render(data)
  } catch (error) {
    if (version === revision) status.textContent = error.message === reopen ? reopen : 'Não foi possível carregar o ranking. Verifique a conexão e toque em Atualizar.'
  }
}

async function send(entry) {
  feedback.textContent = 'Salvando no ranking…'
  retry.hidden = true
  try {
    const { player } = await request(entry)
    if (entry !== currentRun) return
    const goals = player.best + (player.best === 1 ? ' gol' : ' gols')
    feedback.textContent = `${player.record ? 'Novo recorde' : 'Seu recorde'}: ${goals}. Posição no ranking: ${player.position}.`
  } catch (error) {
    if (entry !== currentRun) return
    feedback.textContent = error.message === reopen ? reopen : 'Sem conexão com o ranking.'
    retry.hidden = false
  }
}

export function saveResult({ goals, conceded, difficulty }) {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const run = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
  currentRun = { run, goals, conceded, difficulty }
  send(currentRun)
}

// A late answer from the previous match must not show up in the next result.
export function resetResult() {
  currentRun = undefined
}

export function setupLeaderboard() {
  get('refresh').onclick = () => refreshRanking()
  retry.onclick = () => send(currentRun)
}
