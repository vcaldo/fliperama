import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Always start with the supplied ZIP. Refuse previously attenuated game assets.
const originals = {
  deliverDiver: '5422109a9cb77d30cf7a01b138d24256a2d93c56d0723f790bb9eaf5174deacf',
  destroyEnemySub: '0ab436b7d77d92f824ab4502fc7e874acfa6d88a5ffb54d2a4238955524a47e9',
  destroyPlayer: '3630900c182e5bb3914f9f77c8b32bd2f30e192878b21078f3cec4b24bdfe1b7',
  destroyShark: '899b646526d70830000574943f61548c30b615213077eb7084322456ac4bee2c',
  dropOxygen: '89eae7b8ab72b1af6ffcf68d6db6f68436b22668c78b58d6a2f8fe3577a088f5',
  fireTorpedo: '3b581e9e3d0b56be7e9eae6af32999ca3f53f4ed47f26d2b2f2c1de216765265',
  lowOxygen: 'b8b245bb2012ad027ab97e506f37e3544e82beef8918562c625441ecaf73dfea',
  refitOxygen: 'd7cd079d80c65c30d30b988ec4cb994e7229375e7fcda0b234499eb73aeece32',
  rescueDiver: '3cb0802b7386b36680c3e9225e8e8031d0b760d2e1324ba6ae0b0fefa506bf31',
}

if (!process.argv[2]) throw new Error('Informe a pasta sounds extraída do arquivo original.')
const sources = Object.keys(originals).map(name => {
  const path = resolve(process.argv[2], name + '.mp3')
  if (createHash('sha256').update(readFileSync(path)).digest('hex') !== originals[name]) {
    throw new Error('O arquivo de entrada não é o MP3 original do ZIP. Confira ' + name)
  }
  return { path, target: fileURLToPath(new URL('../public/sounds/' + name + '.mp3', import.meta.url)) }
})

function measure(path) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ar', '44100', '-ac', '1', '-f', 'f32le', 'pipe:1'])
  let power = 0
  for (let i = 0; i < pcm.length; i += 4) power += pcm.readFloatLE(i) ** 2
  return { samples: pcm.length / 4, power }
}

for (const { path, target } of sources) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path, '-map', '0:a:0', '-af', 'volume=0.30:precision=double',
    '-c:a', 'libmp3lame', '-q:a', '0', '-ar', '44100', '-ac', '1', '-map_metadata', '-1', target])
  const original = measure(path), result = measure(target)
  const ratio = Math.sqrt(result.power / original.power)
  if (original.samples !== result.samples || !(Math.abs(ratio - .30) < .003)) throw new Error('Confira ' + target)
  console.log(target.split(/[\\/]/).pop(), result.samples, (ratio * 100).toFixed(2) + '% RMS')
}
