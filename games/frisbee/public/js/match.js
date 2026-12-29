import { ATTEMPTS, HZ, THROWER, marker, players, release, step } from './flight.js'
import { pose } from './poses.js'

const foods = ['🍕', '🍔', '🍉', '🍣', '🍝', '🌮', '🍜', '🍟', '🍗', '🥪', '🥗', '🍩']
const choose = (items, random) => items[Math.floor(random() * items.length)]

export function answer(pair, random = Math.random) {
  if (typeof pair.resposta === 'string') return pair.resposta
  if (pair.resposta.tipo === 'emoji_comida_aleatorio') return choose(foods, random)
}

export function match(launcher, messages, random = Math.random) {
  const game = { launcher, messages, random, attempts: [], results: [], total: 0 }
  prepare(game)
  return game
}

function prepare(game) {
  game.number = game.attempts.length + 1
  game.pair = choose(game.messages, game.random)
  game.reply = null
  game.field = players(game.launcher)
  game.phase = 'speed'
  game.speed = game.angle = game.time = 0
}

export function confirm(game) {
  if (game.phase === 'speed') game.phase = 'angle'
  else if (game.phase === 'angle') {
    game.phase = 'windup'
    game.field.launcher = pose(game.launcher, THROWER, 1, 'back')
  } else if (game.phase === 'outcome') {
    if (game.number === ATTEMPTS) game.phase = 'result'
    else prepare(game)
  } else return
  game.time = 0
}

export function tick(game, input = 0) {
  game.time++
  switch (game.phase) {
    case 'speed':
    case 'angle':
      game[game.phase] = marker(game.time)
      break
    case 'windup':
      // Timing from the supplied five-frame preview. Frame 3 (zero-based)
      // is shared by the visible sprite, the plane origin and the hand-off.
      if (game.time === Math.round(HZ * .235)) game.field.launcher = pose(game.launcher, THROWER, 1, 'push')
      if (game.time >= Math.round(HZ * .37)) {
        game.field = release(game.launcher, game.speed, game.angle)
        game.attempts.push(game.field.trace)
        game.phase = 'flight'
        game.time = 0
      }
      break
    case 'flight':
      if (game.time === Math.round(HZ * .14)) game.field.launcher = pose(game.launcher, THROWER, 1, 'follow')
      if (game.time === Math.round(HZ * .665)) game.field.launcher = pose(game.launcher, THROWER, 1)
      step(game.field, input)
      if (game.field.points !== undefined) {
        game.total += game.field.points
        game.results.push(game.field.points)
        if (game.field.points) game.reply = answer(game.pair, game.random)
        game.phase = 'outcome'
        game.time = 0
      }
      break
    case 'outcome':
      if (game.time >= (game.reply ? 2.8 : 1.8) * HZ) confirm(game)
      break
  }
}

// A caption exists from the first released frame, including a failed throw.
// Keep the camera with the sender long enough to read it.
export function speech(game) {
  if (game.phase === 'flight' && game.time < HZ * 1.35) {
    return { speaker: game.field.launcher, text: game.pair.mensagem }
  }
  if (game.phase === 'outcome' && game.reply) {
    return { speaker: game.field.receiver, text: game.reply }
  }
}
