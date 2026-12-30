import { WebSocketServer } from 'ws'
import { parseMessage } from './messages.js'

const FRAME_MS = 1000 / 60
const HEARTBEAT_MS = 5000
const MAX_MESSAGES = 200 // per second; a player sends about 60
const MAX_PENDING = 64 * 1024
// Close codes the page tells apart from a network drop.
export const REPLACED = 4001

export function roomSockets({ telegram, rooms }) {
  const server = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
  let timer
  // The clock only ticks while someone is in a room.
  function wake() {
    timer ??= setInterval(() => {
      if (rooms.run()) return
      clearInterval(timer)
      timer = undefined
    }, FRAME_MS)
  }
  const heartbeat = setInterval(() => {
    for (const socket of server.clients) {
      if (!socket.alive) {
        socket.terminate()
        continue
      }
      socket.alive = false
      socket.ping()
    }
  }, HEARTBEAT_MS)
  heartbeat.unref()

  function accept(socket, { user_id, name, expired }) {
    socket.alive = true
    let received = 0
    let second = 0
    const seat = rooms.connect({ id: String(user_id), name, expired }, {
      send(message) {
        if (socket.readyState !== socket.OPEN) return
        // The next snapshot replaces this one, so a slow phone never piles them up.
        if (message.t === 's' && socket.bufferedAmount > MAX_PENDING) return
        socket.send(JSON.stringify(message))
      },
      replaced: () => socket.close(REPLACED),
    })
    socket.on('pong', () => { socket.alive = true })
    socket.on('error', () => socket.terminate())
    socket.on('close', () => seat.disconnect())
    socket.on('message', (data, binary) => {
      const time = Math.floor(performance.now() / 1000)
      if (time !== second) [second, received] = [time, 0]
      if (expired?.() || binary || ++received > MAX_MESSAGES) return socket.close(1008)
      const message = parseMessage(data)
      if (!message) return socket.close(1008)
      // A failure costs this connection, never the process and the other matches.
      try {
        seat.receive(message)
      } catch {
        console.error('Falha ao processar uma mensagem do multiplayer do Vestiário.')
        return socket.close(1011)
      }
      if (rooms.size) wake()
    })
    if (rooms.size) wake()
  }

  return {
    upgrade(req, socket, head) {
      const player = telegram.player(req)
      if (!player) {
        socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
        return true
      }
      server.handleUpgrade(req, socket, head, client => accept(client, player))
      return true
    },
    close() {
      clearInterval(timer)
      clearInterval(heartbeat)
      for (const socket of server.clients) socket.terminate()
      server.close()
    },
  }
}
