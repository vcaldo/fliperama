import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import sqlite from 'node-sqlite3-wasm'
import { MAX_NAME, MAX_SCORE, TOP, playerName, validScore } from './public/js/score-rules.js'
import { skinById } from './public/js/skins.js'
import { json } from '../../server/http.js'

function openBoard(directory) {
  mkdirSync(directory, { recursive: true })
  const db = new sqlite.Database(join(directory, 'scores.sqlite'))
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY,
        run TEXT UNIQUE,
        name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND ${MAX_NAME}),
        score INTEGER NOT NULL CHECK(score BETWEEN 0 AND ${MAX_SCORE}),
        skin TEXT
      ) STRICT;
      CREATE INDEX IF NOT EXISTS ranking ON scores(score DESC, id ASC);
    `)
    // Older runs have no known outfit. Keep their IDs and original tie order.
    if (!db.all('PRAGMA table_info(scores)').some(column => column.name === 'skin')) {
      db.exec('ALTER TABLE scores ADD COLUMN skin TEXT')
    }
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
  function standings(res, status = 200, id) {
    const scores = database().all('SELECT id, name, score, skin FROM scores ORDER BY score DESC, id ASC LIMIT ?', [TOP])
    for (const row of scores) if (row.skin === null) delete row.skin
    json(res, status, { id, scores })
  }
  function submit(res, { score, run, skin }, rawName) {
    const name = playerName(rawName)
    if (!name || !validScore(score)) return json(res, 400, { error: 'Nome ou pontuação inválidos.' })
    if (skin !== undefined && !skinById(skin)) return json(res, 400, { error: 'Hugo inválido.' })
    if (typeof run !== 'string' || !/^[a-f0-9]{32}$/.test(run)) {
      return json(res, 400, { error: 'Identificador de partida inválido.' })
    }
    // Both entry points share the same unique run and tie-breaking order.
    const result = database().run('INSERT INTO scores(run, name, score, skin) VALUES (?, ?, ?, ?) ON CONFLICT(run) DO NOTHING',
      [run, name, score, skin ?? null])
    if (result.changes) return standings(res, 201, result.lastInsertRowid)
    const previous = database().get('SELECT id, name, score, skin FROM scores WHERE run = ?', [run])
    if (previous.name !== name || previous.score !== score || previous.skin !== (skin ?? null)) {
      return json(res, 409, { error: 'Partida já registrada com outros dados.' })
    }
    standings(res, 200, previous.id)
  }
  return {
    close() { db?.close() },
    submit,
    async handle(req, res) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        res.setHeader('Allow', 'GET, HEAD')
        return json(res, 405, { error: 'Método inválido.' })
      }
      return standings(res)
    },
  }
}
