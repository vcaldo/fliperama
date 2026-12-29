import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const spell = createRequire(import.meta.url)('./hunspell.node')
if (!spell('você') || !spell('hello')) throw new Error('Dicionários do Piruckle indisponíveis.')

export function accepted(word) {
  return spell(word) || spell(word[0].toUpperCase() + word.slice(1))
}

export function dictionary() {
  const accented = new Set(readFileSync(new URL('./accents.txt', import.meta.url), 'utf8').trim().split('\n'))
  return word => accepted(word) || accented.has(word)
}
