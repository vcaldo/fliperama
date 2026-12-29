import { fold } from './public/letters.js'

// Remove the entire token before splitting. A path or the body of a mention
// must not turn into a playable word.
const addresses = /(?:\b(?:[a-z]+:\/\/|www\.)|[\w.+-]+@|(?:[\p{L}\d-]+\.)+[\p{L}]{2,}\b)\S*/giu
const tags = /[@#][\p{L}\p{M}\d_]+|(?<![\p{L}\d])\/\w+(?:@\w+)?/gu
const runs = /([a-z])\1{2,}/g

export function messageTokens(text) {
  return text.replace(addresses, ' ').replace(tags, ' ').matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)
}

export function reduceRuns(raw) {
  return raw.replace(runs, '$1')
}

// Reduce each long run independently: "pesssoooa" also needs the mixed
// variant "pessoa". At most eight runs survive the length check.
function knownReduction(raw, known) {
  const run = /([a-z])\1{2,}/.exec(raw)
  if (!run) return known(raw)
  const before = raw.slice(0, run.index)
  const after = raw.slice(run.index + run[0].length)
  return knownReduction(before + run[1] + after, known) ||
    knownReduction(before + run[1] + run[1] + after, known)
}

export function extract(text, known) {
  const words = []
  const tokens = Array.from(messageTokens(text), match => match[0])
  for (const original of new Set(tokens)) {
    const raw = fold(original)
    if (!/^[a-z]+$/.test(raw) || new Set(raw).size < 3) continue
    if (/^[aehikrsu]+$/.test(raw) && /h.*h|k.*k/.test(raw)) continue

    const word = reduceRuns(raw)
    if (word.length < 4 || word.length > 8 || knownReduction(raw, known)) continue
    words.push({ word, original })
  }
  return words
}
