import { ALL_BITS } from './public/js/net.js'

const whole = value => Number.isSafeInteger(value)
const MAX_COMMANDS = 64
// Every field of every message. Anything else, extra fields included, is refused before it reaches a room.
const shapes = {
  create: { duration: whole, character: value => typeof value === 'string' && value.length <= 32 },
  join: { room: whole },
  watch: { room: whole },
  accept: { code: value => typeof value === 'string' && /^[a-f0-9]{12}$/.test(value) },
  leave: {},
  again: {},
  i: {
    k: value => Array.isArray(value) && value.length > 0 && value.length <= MAX_COMMANDS && value.every(item =>
      Array.isArray(item) && item.length === 2 && whole(item[0]) && item[0] >= 0 &&
      whole(item[1]) && item[1] >= 0 && item[1] <= ALL_BITS),
  },
  ping: { n: value => typeof value === 'number' && Number.isFinite(value) },
}

// Returns the message, or undefined when the text is not exactly one of the shapes above.
export function parseMessage(text) {
  let message
  try {
    message = JSON.parse(text)
  } catch {
    return
  }
  if (!message || typeof message !== 'object' || Array.isArray(message)) return
  const { t, ...fields } = message
  if (typeof t !== 'string' || !Object.hasOwn(shapes, t)) return
  const shape = shapes[t]
  const names = Object.keys(shape)
  if (Object.keys(fields).length !== names.length) return
  if (names.every(name => Object.hasOwn(fields, name) && shape[name](fields[name]))) return message
}
