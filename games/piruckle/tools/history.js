// Run on the operator's machine. No connection to an existing Postgres,
// mounted repository, or network. Only a verified group can leave on stdout.
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { sourceConfig } from '../source.js'

function docker(args, output = 'pipe') {
  const result = spawnSync('docker', args, {
    encoding: 'utf8', windowsHide: true, stdio: ['ignore', output, 'ignore'],
  })
  if (result.status !== 0) throw new Error('Falha no Docker ou na restauração do backup.')
  return result.stdout?.trim()
}

function history() {
  const [backup, expected, group] = process.argv.slice(2)
  if (!backup || (!!expected !== !!group) || (expected && process.stdout.isTTY)) {
    throw new Error('Uso: history.js arquivo.sql.gz [total grupo | destino]. Use um pipe para exportar.')
  }
  const file = realpathSync(backup)
  const { user, chat } = sourceConfig(process.env)
  const volume = docker(['volume', 'create'])
  let id
  try {
    id = docker(['run', '-d', '--network', 'none', '-e', 'POSTGRES_DB=piruckle',
      '-e', 'POSTGRES_HOST_AUTH_METHOD=trust',
      '--mount', 'type=volume,source=' + volume + ',target=/var/lib/postgresql/data',
      '--mount', 'type=bind,readonly,source=' + file + ',target=/backup.sql.gz',
      'postgis/postgis:17-3.4'])
    // The entrypoint uses only a Unix socket during initialization.
    docker(['exec', id, 'sh', '-ec', `
      for i in $(seq 1 90); do
        if pg_isready -h 127.0.0.1 -U postgres -d piruckle >/dev/null; then
          gzip -t /backup.sql.gz
          gzip -dc /backup.sql.gz | psql -Xq -v ON_ERROR_STOP=1 -U postgres -d piruckle >/dev/null
          exit
        fi
        sleep 1
      done
      exit 1`])
    const sql = query => ['exec', id, 'psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'piruckle', '-c', query]
    const allowed = `m.chat_id = ${chat} AND c.type IN ('group', 'supergroup')`
    const from = `FROM messages m LEFT JOIN chats c ON c.id = m.chat_id WHERE m.user_id = ${user}`
    const [total, permitted] = docker(sql(`SELECT count(*), count(*) FILTER(WHERE ${allowed}) ${from}`)).split('|')
    console.error(`Mensagens do usuário: ${total}. Mensagens do grupo: ${permitted}.`)
    if (!expected) return
    if (total !== expected || permitted !== group || Number(permitted) < 1) {
      throw new Error('Contagens divergentes. Exportação cancelada.')
    }
    docker(sql(`SELECT row_to_json(src) FROM (
      SELECT m.user_id, m.chat_id, c.type AS chat_type, m.message_id,
        floor(extract(epoch FROM m.date))::bigint AS date, m.text, m.caption
      ${from} AND ${allowed} ORDER BY m.date, m.message_id
    ) src`), 'inherit')
  } finally {
    if (id) docker(['rm', '-f', id])
    docker(['volume', 'rm', volume])
  }
}

try {
  history()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
