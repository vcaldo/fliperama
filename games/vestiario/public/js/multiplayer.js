/* Salas: lista, criação, espera e o que o servidor avisa durante a partida online. */
import { config as C } from './config.js'
import { connect } from './connection.js'
import { MAX_ROOMS } from './score-rules.js'
import { shareRoom } from './share.js'
import { api, reopen } from './telegram.js'

const $ = id => document.getElementById(id)
const other = key => Object.keys(C.characters).find(k => k !== key)
const FAILED = {
  session: reopen,
  replaced: 'O multiplayer foi aberto em outro lugar com a sua conta.',
  network: 'Não foi possível conectar às salas. Verifique a internet e tente de novo.',
}

/* game: { show, screen, begin, state, events, end, note, sleep } — o que a tela principal faz com cada aviso */
export function multiplayer(game) {
  let link = null,
    yours = null,
    rival = '',
    canceled = false,
    /* convite aceito, até a sala ser encontrada e o dono estar nela */
    code = null,
    wanted = null,
    /* sala assistida: se a conexão cair, volta para ela */
    watching = null,
    returning = false,
    share = null,
    list = [],
    failed = false

  function status(text, retry = false) {
    $('rooms-status').textContent = text
    $('rooms-status').hidden = !text
    $('rooms-retry').hidden = !retry
  }
  function closed(text) {
    watching = null
    link = null
    yours = null
    failed = true
    $('room-list').replaceChildren()
    status(text, true)
    if (game.screen() === 'result' || game.screen() === 'ranking') noRematch('')
    else game.show('rooms')
  }

  function open() {
    if (link || failed) return
    yours = null
    $('room-list').replaceChildren()
    status('Procurando salas…')
    link = connect({
      message: m => on[m.t] && on[m.t](m),
      lost() {
        returning = false
        const s = game.screen()
        if (s === 'play' || s === 'pause') game.note('Sem conexão. Tentando voltar…')
        else if (s === 'rooms') {
          $('room-list').replaceChildren()
          status('Sem conexão com as salas. Tentando de novo…')
        } else if (s === 'result' || s === 'ranking') noRematch('')
        game.sleep()
      },
      failed: reason => closed(FAILED[reason]),
    })
  }
  /* sair avisa o servidor: em jogo, vale derrota */
  function close() {
    failed = false
    code = wanted = watching = null
    if (!link) return
    link.send({ t: 'leave' })
    link.stop()
    link = null
    yours = null
  }
  function leave() {
    if (!link) return
    link.send({ t: 'leave' })
    yours = null
    code = wanted = watching = null
    canceled = true
  }

  function enter(room) {
    status('')
    canceled = false
    code = wanted = null
    link.send({ t: 'join', room })
  }
  function watch(room) {
    status('')
    canceled = false
    code = wanted = null
    link.send({ t: 'watch', room })
  }
  /* quem chegou por convite entra sozinho, assim que o dono da sala estiver de volta */
  function follow(rooms) {
    const room = rooms.find(({ id }) => id === wanted)
    if (!room) status('A sala do convite já fechou.')
    else if (room.state === 'waiting') return enter(room.id)
    else if (room.state === 'away') return status(room.names[0] + ' saiu por um instante. Você entra assim que a pessoa voltar.')
    else status('A sala do convite já está completa. Dá para assistir.')
    wanted = null
  }

  function slot(room) {
    const card = document.createElement('li'),
      text = document.createElement('div'),
      title = document.createElement('bdi'),
      info = document.createElement('small'),
      button = document.createElement('button')
    button.className = 'btn'
    button.type = 'button'
    text.append(title, info)
    card.append(text, button)
    if (!room) {
      card.className = 'free'
      title.textContent = 'Sala livre'
      info.textContent = 'Você escolhe o tempo e espera o rival.'
      button.textContent = 'Criar sala'
      button.dataset.go = 'create'
      return card
    }
    title.textContent = room.names.join(' x ')
    if (room.state === 'result') {
      info.textContent = 'Partida encerrada · podem pedir revanche'
      button.remove()
    } else if (room.state === 'playing') {
      info.textContent = 'Em jogo · ' + room.duration + ' s' + (room.watchers ? ' · ' + room.watchers + ' assistindo' : '')
      button.textContent = 'Assistir'
      button.onclick = () => watch(room.id)
    } else {
      const away = room.state === 'away'
      info.textContent =
        room.duration + ' s · ' + (away ? 'saiu por um instante' : 'você joga com ' + C.characters[other(room.character)].name)
      button.classList.add('main')
      button.textContent = 'Entrar'
      button.disabled = away
      button.onclick = () => enter(room.id)
    }
    return card
  }

  function noRematch(text) {
    $('again').hidden = true
    $('rematch').textContent = text
    $('rematch').hidden = !text
  }

  const on = {
    rooms(m) {
      const s = game.screen()
      yours = m.yours
      share = m.invite
      list = m.rooms
      const cards = m.rooms.map(slot)
      while (cards.length < MAX_ROOMS) cards.push(slot())
      $('room-list').replaceChildren(...cards)
      if ($('rooms-status').textContent.endsWith('…')) status('')
      if (yours) code = wanted = null
      else if (code) {
        link.send({ t: 'accept', code })
        code = null
      } else if (wanted) follow(m.rooms)
      const mine = m.rooms.find(room => room.id === yours)
      if (mine && ['waiting', 'away'].includes(mine.state)) {
        if (canceled) return
        $('waiting-info').textContent =
          'Partida de ' + mine.duration + ' segundos. Você joga com ' + C.characters[mine.character].name + '.'
        $('invite').dataset.seconds = mine.duration
        /* o servidor local não tem bot para entregar o convite */
        $('invite').hidden = $('copy-invite').hidden = !share
        if (s === 'rooms' || s === 'create') {
          $('invite-status').textContent = ''
          game.show('waiting')
        }
      } else if (!mine) {
        canceled = false
        if (s === 'waiting') game.show('rooms')
        /* voltou depois do prazo: a partida já foi encerrada */
        if ((s === 'play' || s === 'pause') && !m.watching) {
          const room = watching && m.rooms.find(({ id }) => id === watching)
          if (room && room.state === 'playing') {
            /* a lista pode chegar de novo antes da resposta */
            if (!returning) watch(room.id)
            returning = true
            return
          }
          watching = null
          status('A partida terminou enquanto você estava sem conexão.')
          game.show('rooms')
        }
      }
    },
    start(m) {
      if (canceled) return
      rival = m.side === null ? '' : m.names[1 - m.side]
      code = wanted = null
      watching = m.side === null ? m.room : null
      returning = false
      status('')
      $('rematch').hidden = true
      $('again').hidden = m.side === null
      game.begin(m)
    },
    invited(m) {
      wanted = m.room
      follow(list)
    },
    s: m => game.state(m),
    e: m => game.events(m.list),
    away: m => game.note('Esperando ' + m.name + ' voltar…'),
    end: m => game.end(m),
    again(m) {
      $('rematch').hidden = false
      $('rematch').textContent = m.mine ? 'Esperando ' + rival + ' aceitar…' : rival + ' quer revanche!'
      $('again').hidden = m.mine
    },
    closed(m) {
      yours = null
      watching = null
      const s = game.screen()
      if ((s === 'play' || s === 'pause') && m.reason !== 'left') {
        status(m.reason === 'gone' ? 'Os dois jogadores perderam a conexão.' : 'A partida foi encerrada por uma falha. Tente de novo.')
        game.show('rooms')
      } else if (s === 'result' || s === 'ranking') noRematch(m.name ? m.name + ' saiu da sala.' : 'A sala fechou por falta de resposta.')
      else if (m.reason === 'idle') status('A sala fechou porque ninguém entrou a tempo.')
    },
    error(m) {
      wanted = null
      returning = false
      if (watching) {
        watching = null
        if (['play', 'pause'].includes(game.screen())) game.show('rooms')
      }
      status(m.text)
      if (game.screen() === 'create') game.show('rooms')
    },
    pong: m => game.delay((performance.now() - m.n) / 1000),
  }

  $('cancel-room').addEventListener('click', () => {
    leave()
    game.show('rooms')
  })
  $('rooms-retry').addEventListener('click', () => {
    failed = false
    open()
  })

  for (const [id, copy] of [['invite', false], ['copy-invite', true]]) {
    $(id).addEventListener('click', async () => {
      if (!share) return
      $('invite-status').textContent = await shareRoom({ link: share, seconds: $('invite').dataset.seconds, copy })
    })
  }

  return {
    /* no menu, mostra se alguém já espera por um rival */
    async peek() {
      const names = await fetch(new URL('telegram/rooms', api), { cache: 'no-store' })
        .then(answer => (answer.ok ? answer.json() : {})).then(data => data.waiting || []).catch(() => [])
      $('room-hint').textContent = names.length > 1 ? names.length + ' salas esperando!' : names.length ? names[0] + ' espera um rival!' : ''
      $('room-hint').hidden = !names.length
    },
    accept(room) {
      code = room
    },
    open,
    close,
    leave,
    create(duration, character) {
      status('')
      canceled = false
      if (link) link.send({ t: 'create', duration, character })
      else game.show('rooms')
    },
    again: () => link && link.send({ t: 'again' }),
    input: k => link && link.send({ t: 'i', k }),
  }
}
