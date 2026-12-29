// At image build time, expand the affixes too: stripping only dictionary
// stems would miss inflections such as "corações". unmunch can overgenerate,
// so confirm each accented candidate with the same Hunspell as the game.
import { createInterface } from 'node:readline'
import { writeFileSync } from 'node:fs'
import { accepted } from './index.js'
import { fold } from '../public/letters.js'

const accents = new Set()
for await (const line of createInterface({ input: process.stdin })) {
  if (line.length < 4 || line.length > 16 || !/[^\x00-\x7f]/.test(line)) continue
  const word = fold(line)
  // The second reduction of an elongated token can have up to eight pairs.
  if (!/^[a-z]+$/.test(word) || word.replace(/([a-z])\1/g, '$1').length > 8) continue
  if (!accents.has(word) && accepted(line.toLowerCase())) accents.add(word)
}
if (!accents.has('voce') || !accents.has('coracoes')) throw new Error('Expansão dos dicionários incompleta.')
writeFileSync(new URL('./accents.txt', import.meta.url), [...accents].join('\n'))
