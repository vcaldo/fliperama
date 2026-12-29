import { fold } from './public/letters.js'

export const maxAttempts = length => length <= 6 ? 6 : 7

export function normalizeGuess(value, length) {
  if (typeof value !== 'string' || !/^(?:\p{L}\p{M}*)+$/u.test(value)) return
  const guess = fold(value)
  if (Array.from(guess).length === length) return guess
}

// Reserve exact matches before consuming the remaining copies left to right.
export function feedback(word, guess) {
  const letters = Array.from(guess)
  const left = new Map()
  for (let i = 0; i < word.length; i++) {
    if (word[i] !== letters[i]) left.set(word[i], (left.get(word[i]) || 0) + 1)
  }
  return letters.map((letter, i) => {
    if (letter === word[i]) return 'correct'
    if (!left.get(letter)) return 'absent'
    left.set(letter, left.get(letter) - 1)
    return 'present'
  })
}
