import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'
import { DIFFICULTIES, MAX_GOALS, MAX_NAME, TOP, playerName, validGoals } from './public/js/score-rules.js'
import { json } from '../../server/http.js'

// One line per player: best match first, then wins on Difícil, Médio and Fácil.
// The latest match provides the name, because Telegram accounts can be renamed.
const RANKING = `
  WITH totals AS (
    SELECT player, MIN(id) AS first, MAX(id) AS last, MAX(goals) AS best,
      SUM(goals > conceded AND difficulty = 'facil') AS facil,
      SUM(goals > conceded AND difficulty = 'medio') AS medio,
      SUM(goals > conceded AND difficulty = 'dificil') AS dificil
    FROM matches GROUP BY player
  ), ranked AS (
    SELECT *, ROW_NUMBER() OVER (ORDER BY best DESC, dificil DESC, medio DESC, facil DESC, first ASC) AS position
    FROM totals
  )
  SELECT matches.name, ranked.* FROM ranked JOIN matches ON matches.id = ranked.last`

function openBoard(directory) {
  mkdirSync(directory, { recursive: true })
  const db = new sqlite.Database(join(directory, 'scores.sqlite'))
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS matches (
        id INTEGER PRIMARY KEY,
        run TEXT NOT NULL UNIQUE,
        player TEXT NOT NULL,
        name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND ${MAX_NAME}),
        goals INTEGER NOT NULL CHECK(goals BETWEEN 0 AND ${MAX_GOALS}),
        conceded INTEGER NOT NULL CHECK(conceded BETWEEN 0 AND ${MAX_GOALS}),
        difficulty TEXT NOT NULL CHECK(difficulty IN (${DIFFICULTIES.map(level => `'${level}'`).join(', ')}))
      ) STRICT;
      CREATE INDEX IF NOT EXISTS player_goals ON matches(player, goals);
    `)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

export function leaderboard(directory) {
  let db
  // An unavailable volume can be reopened without restarting the static game.
  const database = () => db ??= openBoard(directory)
  function standings(res, status = 200, player) {
    const scores = database().all(RANKING + ' ORDER BY position LIMIT ?', [TOP])
      .map(({ name, best, facil, medio, dificil }) =>
        ({ name, best, wins: { facil, medio, dificil } }))
    json(res, status, { player, scores })
  }
  function saved(res, status, id) {
    const match = database().get('SELECT player, goals FROM matches WHERE id = ?', [id])
    const { best, position } = database().get(RANKING + ' WHERE ranked.player = ?', [match.player])
    // Compare with earlier matches only, so a retry gives the same answer.
    const { previous } = database().get('SELECT COALESCE(MAX(goals), 0) AS previous FROM matches WHERE player = ? AND id < ?',
      [match.player, id])
    standings(res, status, { best, position, record: match.goals > previous })
  }
  // The Telegram account ID identifies the player and never leaves the server.
  function submit(res, { run, goals, conceded, difficulty }, rawName, telegramId) {
    const name = playerName(rawName)
    if (!name || !validGoals(goals) || !validGoals(conceded)) {
      return json(res, 400, { error: 'Nome ou placar inválidos.' })
    }
    if (!DIFFICULTIES.includes(difficulty)) return json(res, 400, { error: 'Dificuldade inválida.' })
    if (typeof run !== 'string' || !/^[a-f0-9]{32}$/.test(run)) {
      return json(res, 400, { error: 'Identificador de partida inválido.' })
    }
    const player = String(telegramId)
    const result = database().run(`INSERT INTO matches(run, player, name, goals, conceded, difficulty)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(run) DO NOTHING`, [run, player, name, goals, conceded, difficulty])
    if (result.changes) return saved(res, 201, result.lastInsertRowid)
    const previous = database().get('SELECT id, player, name, goals, conceded, difficulty FROM matches WHERE run = ?', [run])
    if (previous.player !== player || previous.goals !== goals || previous.conceded !== conceded ||
        previous.difficulty !== difficulty) {
      return json(res, 409, { error: 'Partida já registrada com outros dados.' })
    }
    saved(res, 200, previous.id)
  }
  return {
    close() { db?.close() },
    submit,
    own(res, telegramId) {
      const row = database().get(RANKING + ' WHERE ranked.player = ?', [String(telegramId)])
      standings(res, 200, row ? { best: row.best, position: row.position } : undefined)
    },
  }
}
