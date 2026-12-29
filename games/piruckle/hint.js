import { messageTokens, reduceRuns } from './extract.js'
import { fold } from './public/letters.js'

const size = 15
const common = new Set('a as o os um uma uns umas ao aos de da do das dos e em na no nas nos que com por pra para'.split(' '))

// Prefer nearby content words, then give their neighbours a bonus to keep phrases together.
function context(tokens, target, word) {
  const candidates = new Map()
  for (const [index, [text]] of tokens.entries()) {
    const raw = fold(text)
    if (index === target || !/^[a-z]+$/.test(raw) || raw.includes(word) || reduceRuns(raw).includes(word)) continue
    const weight = common.has(raw) ? 0 : Math.min(raw.length, 6)
    candidates.set(index, weight - Math.abs(index - target) / 2)
  }
  const visible = new Set()
  while (candidates.size && visible.size < Math.round(tokens.length * .4)) {
    let best
    for (const [index, score] of candidates) {
      if (best === undefined || score > candidates.get(best)) best = index
    }
    visible.add(best)
    candidates.delete(best)
    for (const neighbour of [best - 1, best + 1]) {
      if (candidates.has(neighbour)) candidates.set(neighbour, candidates.get(neighbour) + 2)
    }
  }
  return visible
}

export function hint(text, original, word) {
  const tokens = [...messageTokens(text)]
  const target = tokens.findIndex(match => match[0] === original)
  if (target < 0) return '████'
  const start = Math.max(0, Math.min(target - Math.floor(size / 2), tokens.length - size))
  const excerpt = tokens.slice(start, start + size)
  const visible = context(excerpt, target - start, word)
  const words = excerpt.map((match, index) => {
    const after = match.input.slice(match.index + match[0].length)
    const punctuation = after.match(/^[.,!?;:…]+/)?.[0] ?? ''
    return (visible.has(index) ? match[0] : '████') + punctuation
  })
  if (start) words.unshift('…')
  if (start + size < tokens.length) words.push('…')
  return words.join(' ')
}
