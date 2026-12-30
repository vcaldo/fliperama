import { createHash } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, renameSync, writeFileSync, copyFileSync, constants } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

// Mesma biblioteca PNG da oficina da V1, fixada no package-lock do Fliperama.
// Não importar estado.mjs da V1: ele troca o diretório e escreve na fila antiga.
const require = createRequire(import.meta.url)
const { PNG, yazl, yauzl } = require(join(dirname(require.resolve('playwright-core')), 'lib/utilsBundle.js'))
export { yazl, yauzl }
export const raiz = fileURLToPath(new URL('../', import.meta.url))
export const caminho = nome => resolve(raiz, nome)
export const existe = nome => existsSync(caminho(nome))
export const ler = nome => readFileSync(caminho(nome))
export const lerJSON = nome => JSON.parse(ler(nome))
export const hash = dados => createHash('sha256').update(dados).digest('hex')
export const sha = nome => hash(ler(nome))
export const imagem = (width, height) => ({ width, height, data: Buffer.alloc(4 * width * height) })
export const decodificar = dados => PNG.sync.read(dados, { checkCRC: true })
export const abrir = nome => decodificar(ler(nome))
export const codificar = img => PNG.sync.write(img, { colorType: 6, deflateLevel: 9 })
export const json = dado => JSON.stringify(dado, null, 2) + '\n'

function destino(nome) {
  const arquivo = caminho(nome)
  if (relative(raiz, arquivo).startsWith('..')) throw Error('Escrita fora da V2: ' + nome)
  mkdirSync(dirname(arquivo), { recursive: true })
  return arquivo
}

// Cada gravação fica visível de uma vez só, inclusive em caso de retomada.
export function gravar(nome, dados) {
  const arquivo = destino(nome)
  const tmp = arquivo + '.' + process.pid + '.tmp'
  writeFileSync(tmp, dados)
  renameSync(tmp, arquivo)
}

const revisao = new Date().toISOString().replaceAll(/[-.:]/g, '')
export function preservar(nome) {
  const copia = 'versoes/' + revisao + '/' + nome
  if (!existe(copia)) copyFileSync(caminho(nome), destino(copia), constants.COPYFILE_EXCL)
  if (sha(copia) !== sha(nome)) throw Error('Não foi possível preservar ' + nome)
  return copia
}

// Cópia exata de um retângulo RGBA, incluindo o alfa zero.
export function colar(alvo, fonte, x, y) {
  if (x < 0 || y < 0 || x + fonte.width > alvo.width || y + fonte.height > alvo.height)
    throw Error('Retângulo fora do atlas')
  for (let j = 0; j < fonte.height; j++) {
    const inicio = j * fonte.width * 4
    fonte.data.copy(alvo.data, ((j + y) * alvo.width + x) * 4, inicio, inicio + fonte.width * 4)
  }
  return alvo
}

export function ampliar(img, fator = 4) {
  const saida = imagem(img.width * fator, img.height * fator)
  for (let y = 0; y < saida.height; y++) {
    for (let x = 0; x < saida.width; x++) {
      const i = Math.floor(y / fator) * img.width + Math.floor(x / fator)
      saida.data.writeUInt32LE(img.data.readUInt32LE(4 * i), 4 * (y * saida.width + x))
    }
  }
  return saida
}
