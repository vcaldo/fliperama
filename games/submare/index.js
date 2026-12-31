import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sqlite from 'node-sqlite3-wasm'
import { gameAccess } from '../../server/access.js'
import { json, readJson } from '../../server/http.js'
import { httpsOrigin, telegramName } from '../../server/telegram.js'
import { replay } from './replay.js'

const root = fileURLToPath(new URL('./public/', import.meta.url))
const ranked = `WITH ranked AS (
  SELECT player, name, best, ROW_NUMBER() OVER (ORDER BY best DESC, rowid ASC) AS position
  FROM scores
)`

function scoreboard(dir) {
  let db
  return {
    close() { db?.close() },
    read(player, total) {
      if (!db) {
        mkdirSync(dir, { recursive: true })
        db = new sqlite.Database(join(dir, 'scores.sqlite'))
        db.exec(`CREATE TABLE IF NOT EXISTS scores (
          player INTEGER NOT NULL UNIQUE,
          name TEXT NOT NULL,
          best INTEGER NOT NULL CHECK(best >= 0)
        ) STRICT`)
      }
      if (total !== undefined) {
        db.run(`INSERT INTO scores(player, name, best) VALUES (?, ?, ?)
          ON CONFLICT(player) DO UPDATE SET best = MAX(best, excluded.best), name = excluded.name`,
        [player.user_id, player.name, total])
      }
      return {
        total,
        player: db.get(ranked + ' SELECT position, name, best FROM ranked WHERE player = ?', player.user_id),
        scores: db.all(ranked + ' SELECT position, name, best FROM ranked ORDER BY position LIMIT 50'),
      }
    },
  }
}

export const submare = {
  id: 'submare',
  title: 'Submaré',
  create({ mount, env, dataDir, store }) {
    const origin = httpsOrigin(env.SUBMARE_ORIGIN || 'https://submare.fliperama.fun')
    const sessions = store?.sessions('submare')
    const access = gameAccess(env, 'submare', sessions, req => !req.headers.origin || req.headers.origin === origin)
    const board = scoreboard(join(dataDir, 'submare'))
    return {
      telegram: sessions && {
        command: 'submare',
        gameShortName: 'submare',
        launch(from) {
          const code = sessions.launch(from.id, telegramName(from))
          return origin + mount + '/telegram#code=' + code
        },
      },
      close: board.close,
      async handle(req, res, path, prefix) {
        if (path === '/api/telegram/session') return access.session(req, res, prefix)
        if (path !== '/api/telegram/scores') return access.page(req, res, root, path)
        if (req.method !== 'POST' && req.method !== 'GET') {
          res.setHeader('Allow', 'GET, POST')
          return json(res, 405, { error: 'Método inválido.' })
        }
        if (!access.sameOrigin(req)) return json(res, 403, { error: 'Origem inválida.' })
        const player = access.player(req)
        if (!player) return json(res, 401, { error: 'Volte ao Telegram e toque em Jogar para renovar a sessão.' })
        if (req.method === 'GET') return json(res, 200, board.read(player))
        const body = await readJson(req, res, 512 * 1024)
        if (!body) return
        // Identity comes exclusively from gameAccess, also in local dev mode.
        const { name, user_id, ...proof } = body
        const score = await replay(proof)
        if (score === undefined) return json(res, 400, { error: 'Partida inválida ou incompleta.' })
        if (player.expired?.()) return json(res, 401, { error: 'Sessão expirada.' })
        json(res, 200, board.read(player, score))
      },
    }
  },
}
