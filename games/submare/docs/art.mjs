import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('.', import.meta.url))
const assets = '../public/assets/'
function convert(name, output, ...options) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'matrizes/' + name + '.png',
    ...options, '-frames:v', '1', output], { cwd, stdio: 'inherit' })
}

for (const name of ['abertura', 'vertical', 'tablet', 'recife']) {
  convert(name, assets + name + '.webp', '-c:v', 'libwebp', '-quality', '94', '-compression_level', '6')
}
convert('logo', assets + 'logo.png', '-vf', 'scale=1280:-1:flags=lanczos,setsar=1,format=rgba')
const emblem = 'crop=920:920:697:0,scale='
convert('abertura', assets + 'icone.png', '-vf', emblem + '96:96:flags=lanczos,setsar=1')
convert('abertura', 'avatar.png', '-vf', emblem + '1024:1024:flags=lanczos,setsar=1')
convert('abertura', 'capa.png', '-i', 'matrizes/logo.png', '-filter_complex',
  '[0]scale=640:360:flags=lanczos,setsar=1[bg];[1]scale=291:-1:flags=lanczos,setsar=1[title];' +
  '[bg][title]overlay=14:125:format=rgb,format=rgb24')
