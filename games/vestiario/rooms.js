import { randomBytes, randomInt } from 'node:crypto'
import { config } from './public/js/config.js'
import { World } from './public/js/game.js'
import { ALL_BITS, MAX_LEAD, Remote, TICK } from './public/js/net.js'
import { MAX_ROOMS, ROOM_DURATIONS } from './public/js/score-rules.js'

const characters = Object.keys(config.characters)
const WAITING_MS = 10 * 60_000 // an open room nobody joined
const RESULT_MS = 60_000 // both decide on a rematch
const LOBBY_AWAY_MS = 3 * 60_000 // the host went to the chat to call someone
const AWAY_MS = 15_000 // per player and match, so dropping is never a free pause
const HOLD_MS = 1500 // time to look at the field before the ball moves
const SNAPSHOT_STEPS = 4 // 30 per second
const MAX_WATCHERS = 20
const MAX_QUEUE = 64
const MAX_STEPS = TICK / 2 // after a stall, skip time instead of rushing through it

// The match runs here, so neither player can invent a result. Clients send
// only the commands they pressed. No sockets or timers: tests own the clock.
export function createRooms({ save, now = () => performance.now(), log = console.error, invite = code => code }) {
  const rooms = new Map()
  const links = new Map() // player id → live connection
  let lastId = 0

  const send = (player, message) => links.get(player.id)?.send(message)
  const both = (room, message) => room.players.forEach(player => send(player, message))
  const everyone = (room, message) => {
    both(room, message)
    room.watchers.forEach(watcher => send(watcher, message))
  }
  const roomOf = id => [...rooms.values()].find(room => room.players.some(player => player.id === id))
  const watched = id => [...rooms.values()].find(room => room.watchers.has(id))
  const online = player => links.has(player.id)

  function lobby() {
    return [...rooms.values()].map(({ id, players, duration, state, watchers }) => ({
      id, duration, watchers: watchers.size,
      names: players.map(player => player.name),
      character: players[0].character,
      state: state !== 'waiting' ? state : online(players[0]) ? 'waiting' : 'away',
    }))
  }
  function status(id, list = lobby()) {
    const own = roomOf(id)
    return {
      t: 'rooms', rooms: list, yours: own?.id ?? null, watching: watched(id)?.id ?? null,
      // Only who owns the room can invite, and only while there is a seat.
      invite: own?.state === 'waiting' ? invite(own.code) : null,
    }
  }
  function announce() {
    const list = lobby()
    for (const [id, link] of links) link.send(status(id, list))
  }
  function drop(room, reason) {
    rooms.delete(room.id)
    if (reason) everyone(room, { t: 'closed', reason })
  }

  function start(room) {
    room.state = 'playing'
    room.controls = [new Remote(), new Remote()]
    room.world = new World({ duration: room.duration, controllers: room.controls, seed: randomInt(1, 2 ** 31) })
    room.tick = 0
    room.time = now()
    room.debt = 0
    room.holdUntil = now() + HOLD_MS
    room.outcome = undefined
    for (const player of room.players) Object.assign(player, { queue: [], away: 0, again: false })
    room.players.forEach((player, side) => describe(room, player, side))
    room.watchers.forEach(watcher => describe(room, watcher, null))
  }
  // side is null for who only watches.
  function describe(room, player, side) {
    send(player, {
      t: 'start', room: room.id, side, duration: room.duration,
      names: room.players.map(p => p.name), characters: room.players.map(p => p.character),
    })
    send(player, state(room))
  }
  const frozen = room => room.players.some(player => !online(player)) || now() < room.holdUntil
  const state = room => ({
    t: 's', n: room.tick, w: room.world.snapshot(), b: room.controls.map(c => c.bits), f: Number(frozen(room)),
  })

  function finish(room, winner, walkover = false) {
    const score = [...room.world.score]
    let ranks
    try {
      if (!room.players.some(player => player.expired?.())) ranks = save({
        players: room.players.map(({ id, name }) => ({ id, name })), score, winner, walkover, duration: room.duration,
      })
    } catch {
      log('Falha ao salvar uma partida online do Vestiário.')
    }
    room.state = 'result'
    room.since = now()
    room.outcome = side => ({ t: 'end', score, winner, walkover, rank: ranks?.[side] ?? null })
    room.players.forEach((player, side) => send(player, room.outcome(side)))
    room.watchers.forEach(watcher => send(watcher, room.outcome(null)))
  }

  function leave(id) {
    if (watched(id)?.watchers.delete(id)) announce()
    const room = roomOf(id)
    if (!room) return
    const side = room.players.findIndex(player => player.id === id)
    const player = room.players[side]
    if (room.state === 'playing') finish(room, 1 - side, true)
    drop(room)
    for (const other of [...room.players, ...room.watchers.values()]) if (other !== player) send(other, { t: 'closed', reason: 'left', name: player.name })
    announce()
  }

  function step(room) {
    const { world, controls, players } = room
    room.tick++
    players.forEach((player, side) => {
      // One change per step keeps a quick tap alive even when both halves arrive late.
      if (player.queue.length && player.queue[0][0] <= room.tick) controls[side].bits = player.queue.shift()[1]
    })
    world.step(1 / TICK)
  }

  function advance(room, elapsed) {
    if (frozen(room)) {
      for (const player of room.players) if (!online(player)) player.away += elapsed
      const gone = room.players.map(player => !online(player) && player.away >= AWAY_MS)
      if (gone[0] && gone[1]) return drop(room, 'gone')
      // With both away nobody wins by outlasting the other.
      const side = room.players.some(online) ? gone.indexOf(true) : -1
      if (side >= 0) {
        finish(room, 1 - side, true)
        drop(room)
        everyone(room, { t: 'closed', reason: 'left', name: room.players[side].name })
      } else everyone(room, state(room))
      return
    }
    room.debt = Math.min(MAX_STEPS, room.debt + elapsed * TICK / 1000)
    let due = false
    while (room.debt >= 1 && room.world.phase !== 'over') {
      room.debt--
      step(room)
      due ||= room.tick % SNAPSHOT_STEPS === 0
    }
    const events = room.world.events.splice(0)
    if (due || events.length) everyone(room, state(room))
    if (events.length) everyone(room, { t: 'e', list: events })
    if (room.world.phase === 'over') {
      const [a, b] = room.world.score
      finish(room, a === b ? -1 : a > b ? 0 : 1)
      announce()
    }
  }

  const actions = {
    create(player, { duration, character }) {
      if (roomOf(player.id)) return 'Você já está em uma sala.'
      if (!ROOM_DURATIONS.includes(duration) || !characters.includes(character)) return 'Configuração inválida.'
      if (rooms.size >= MAX_ROOMS) return 'As salas estão todas ocupadas. Entre em uma ou espere vagar.'
      watched(player.id)?.watchers.delete(player.id)
      rooms.set(++lastId, {
        id: lastId, code: randomBytes(6).toString('hex'), watchers: new Map(), duration, state: 'waiting', since: now(), players: [{ ...player, character }],
      })
      announce()
    },
    join(player, { room: id }) {
      if (roomOf(player.id)) return 'Você já está em uma sala.'
      const room = rooms.get(id)
      if (!room) return 'Esta sala foi fechada.'
      if (room.state !== 'waiting') return 'Esta sala já está completa.'
      if (!online(room.players[0])) return 'O dono da sala está sem conexão. Tente de novo em instantes.'
      watched(player.id)?.watchers.delete(player.id)
      room.players.push({ ...player, character: characters.find(key => key !== room.players[0].character) })
      start(room)
      announce()
    },
    // An invitation only finds the room. The page joins once the host is there.
    accept(player, { code }) {
      const room = [...rooms.values()].find(each => each.code === code)
      if (!room) return 'A sala do convite já fechou.'
      send(player, { t: 'invited', room: room.id })
    },
    watch(player, { room: id }) {
      if (roomOf(player.id)) return 'Você já está em uma sala.'
      const room = rooms.get(id)
      if (room?.state !== 'playing') return 'Esta partida já terminou.'
      if (room.watchers.size >= MAX_WATCHERS) return 'A plateia desta sala está cheia.'
      watched(player.id)?.watchers.delete(player.id)
      room.watchers.set(player.id, player)
      describe(room, player, null)
      announce()
    },
    leave: player => leave(player.id),
    again(player) {
      const room = roomOf(player.id)
      if (room?.state !== 'result') return
      room.players.find(({ id }) => id === player.id).again = true
      if (room.players.every(p => p.again)) {
        start(room)
        return announce()
      }
      for (const p of room.players) send(p, { t: 'again', mine: p.again })
    },
    i(player, { k }) {
      const room = roomOf(player.id)
      // Both devices start over when the ball moves again, so nothing pressed before then counts.
      if (room?.state !== 'playing' || frozen(room) || !Array.isArray(k)) return
      const { queue } = room.players.find(({ id }) => id === player.id)
      for (const item of k) {
        const [tick, bits] = Array.isArray(item) ? item : []
        if (!Number.isSafeInteger(tick) || !Number.isSafeInteger(bits) || bits < 0 || bits > ALL_BITS) return
        // Never reorder: a command from the past simply applies now.
        const from = Math.max(tick, queue.at(-1)?.[0] ?? 0)
        if (from <= room.tick + MAX_LEAD && queue.length < MAX_QUEUE) queue.push([from, bits])
      }
    },
    ping: (player, { n }) => send(player, { t: 'pong', n }),
  }

  return {
    // One connection per account. Opening the game elsewhere, or coming back
    // after a drop, takes over the same seat.
    connect(player, link) {
      const previous = links.get(player.id)
      links.set(player.id, link)
      previous?.replaced()
      // The page that was watching is gone. The new one asks again if it wants to.
      watched(player.id)?.watchers.delete(player.id)
      const room = roomOf(player.id)
      if (room) room.players.find(p => p.id === player.id).expired = player.expired
      if (room && room.state !== 'waiting') {
        const side = room.players.findIndex(({ id }) => id === player.id)
        // The device starts over at the current step. Old commands no longer apply.
        for (const each of room.players) each.queue = []
        if (room.controls) room.controls[side].bits = 0
        if (room.state === 'playing') {
          room.holdUntil = now() + HOLD_MS
          // The pause after coming back counts too, or reconnecting in a loop would stall the match.
          room.players[side].away += HOLD_MS
        }
        describe(room, room.players[side], side)
        if (room.state === 'result') link.send(room.outcome(side))
      }
      announce()
      return {
        receive(message) {
          if (links.get(player.id) !== link || !Object.hasOwn(actions, message?.t)) return
          const error = actions[message.t](player, message)
          if (error) {
            link.send({ t: 'error', text: error })
            link.send(status(player.id))
          }
        },
        disconnect() {
          if (links.get(player.id) !== link) return
          links.delete(player.id)
          watched(player.id)?.watchers.delete(player.id)
          const room = roomOf(player.id)
          if (room) {
            room.awaySince = now()
            const side = room.players.findIndex(({ id }) => id === player.id)
            if (room.controls) room.controls[side].bits = 0
            if (room.state === 'result') return leave(player.id)
            if (room.state === 'playing') {
              for (const each of room.players) each.queue = []
              everyone(room, { t: 'away', name: player.name })
            }
          }
          announce()
        },
      }
    },
    // Called about 60 times a second while there is a room.
    run() {
      for (const room of [...rooms.values()]) {
        if (room.state === 'playing') {
          const time = now()
          const elapsed = Math.max(0, time - room.time)
          room.time = time
          // One broken match must not take the other down.
          try {
            advance(room, elapsed)
          } catch {
            log('Falha em uma partida online do Vestiário. A sala foi fechada.')
            drop(room, 'error')
          }
          if (!rooms.has(room.id)) announce()
          continue
        }
        const waiting = room.state === 'waiting'
        const idle = now() - room.since >= (waiting ? WAITING_MS : RESULT_MS)
        const lost = waiting && !online(room.players[0]) && now() - room.awaySince >= LOBBY_AWAY_MS
        if (idle || lost) {
          drop(room, 'idle')
          announce()
        }
      }
      return rooms.size > 0
    },
    // The room someone goes back to when they open the game again.
    codeOf: id => roomOf(id)?.code,
    waiting: id => lobby().filter(room => room.state === 'waiting' && room.id !== roomOf(id)?.id).map(room => room.names[0]),
    get size() { return rooms.size },
  }
}
