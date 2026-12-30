// Exportação local. Apenas as fontes e entregas desta edição entram no ZIP.
import assert from 'node:assert/strict'
import { buffer } from 'node:stream/consumers'
import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { caminho, existe, gravar, ler, lerJSON, preservar, sha, yazl, yauzl } from './arquivos.mjs'
import { validar } from './validar.mjs'

const prefixo = 'fafaz-sprites-v2/'
const nome = 'fafaz-v2.zip'
export function conteudo() {
  const d = lerJSON('progresso.json')
  const arquivos = ['README.md', 'manifesto.json', 'progresso.json',
    ...d.quadros.flatMap(q => Object.values(q.arquivos)), ...Object.keys(d.folhas),
    ...Object.keys(lerJSON('revisao/navegadores.json').previa),
    ...['leitura.json', 'inventario.json', 'estudo.md', 'navegadores.json', 'jogador.json',
      'jogador.png', 'visualizador.png', 'celular.png', 'trocas.png'].map(f => 'revisao/' + f),
  ]
  for (const dir of ['src', 'testes']) {
    for (const f of readdirSync(caminho(dir))) if (f.endsWith('.mjs')) arquivos.push(dir + '/' + f)
  }
  assert.equal(arquivos.length, new Set(arquivos).size)
  for (const n of arquivos) {
    assert(!n.includes('..') && /^[a-zA-Z0-9._/-]+$/.test(n) && !n.startsWith('/'), n)
    assert(existe(n), n)
  }
  return arquivos.sort()
}
export async function verificarZip(dados, arquivos) {
  const zip = await yauzl.fromBufferPromise(dados, { lazyEntries: true, strictFileNames: true })
  const faltam = new Set(arquivos.map(n => prefixo + n))
  try {
    for await (const entrada of zip.eachEntry()) {
      const n = entrada.fileName
      assert(faltam.delete(n), 'Entrada inesperada ou duplicada: ' + n)
      const arquivo = ler(n.slice(prefixo.length))
      assert.equal(entrada.uncompressedSize, arquivo.length, n)
      const extraido = await buffer(await zip.openReadStreamPromise(entrada))
      assert(extraido.equals(arquivo), 'Conteúdo divergente em ' + n)
    }
  } finally { zip.close() }
  assert.deepEqual([...faltam], [], 'Arquivos ausentes do pacote')
}
export async function empacotar() {
  validar()
  const d = lerJSON('progresso.json')
  assert(d.conferenciaFinal, 'O pacote exige a revisão desta edição')
  const arquivos = conteudo()
  const zip = new yazl.ZipFile()
  const saida = buffer(zip.outputStream)
  for (const n of arquivos) {
    // Metadados fixos para que a mesma edição produza o mesmo arquivo.
    zip.addBuffer(ler(n), prefixo + n, { mtime: new Date(2000, 0, 1), forceDosTimestamp: true })
  }
  zip.end()
  const dados = await saida
  await verificarZip(dados, arquivos)
  if (!existe(nome) || !ler(nome).equals(dados)) {
    if (existe(nome)) preservar(nome)
    gravar(nome, dados)
  }
  await verificarZip(ler(nome), arquivos)
  console.log(arquivos.length, 'arquivos conferidos no pacote', nome, sha(nome))
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await empacotar()
