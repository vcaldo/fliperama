import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { basename, dirname, join } from 'node:path'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, statSync, unlinkSync } from 'node:fs'
import { abrir, caminho, codificar, gravar, ler, lerJSON, sha } from '../src/arquivos.mjs'
import { validar, validarFolha } from '../src/validar.mjs'
import { compor, comparar, validarBlocos, validarPNG } from '../src/conferencia.mjs'
import { poses } from '../src/poses.mjs'
import { matriz } from '../src/desenho.mjs'
import { verificarRevisao } from '../src/revisao.mjs'
import { verificarZip } from '../src/pacote.mjs'
import { buffer } from 'node:stream/consumers'
import { yazl } from '../src/arquivos.mjs'

function temporario(t) {
  const pai = realpathSync(caminho('revisao'))
  const dir = mkdtempSync(join(pai, '.teste-v2-'))
  t.after(() => {
    const real = realpathSync(dir)
    assert.equal(dirname(real), pai)
    assert(basename(real).startsWith('.teste-v2-'))
    rmSync(real, { recursive: true })
  })
  return dir
}

test('133 quadros, atlas, fontes e integração', validar)

test('a conferência visual vale apenas para os desenhos e os relatórios revisados', () => {
  const m = lerJSON('manifesto.json'), d = lerJSON('progresso.json')
  const outro = structuredClone(m)
  outro.caminhos.jogador = 'revisao/inventario.json'
  assert.throws(() => verificarRevisao(d, outro, false), /Testar o jogador/)
  if (d.conferenciaFinal) {
    assert.equal(d.conferenciaFinal.manifesto, sha('manifesto.json'))
    delete d.quadros[132].revisao.visual
    assert.throws(() => verificarRevisao(d, m, false), /06\/celebrate-04/)
  }
})

test('o ZIP preserva cada byte e rejeita itens extras, faltantes ou diferentes', async () => {
  const nome = 'sheets/visuais/06.png'
  function arquivo(conteudo) {
    const zip = new yazl.ZipFile()
    const saida = buffer(zip.outputStream)
    zip.addBuffer(conteudo, 'fafaz-sprites-v2/' + nome)
    zip.end()
    return saida
  }
  const dados = await arquivo(ler(nome))
  await verificarZip(dados, [nome])
  await assert.rejects(verificarZip(dados, []), /inesperada/)
  await assert.rejects(verificarZip(dados, [nome, 'manifesto.json']), /ausentes/)
  const errado = ler(nome)
  errado[100] ^= 1
  await assert.rejects(verificarZip(await arquivo(errado), [nome]), /divergente/)
})

test('o validador reprova erros de alfa, dimensão, reserva e retorno', t => {
  const nome = join(temporario(t), 'defeito.png')
  function adulterar(i, valor) {
    const img = abrir('sheets/visuais/00.png')
    img.data.writeUInt32LE(valor, i * 4)
    gravar(nome, codificar(img))
  }
  adulterar(0, 0x7f102030)
  assert.throws(() => validarFolha(nome), /alfa/)
  adulterar(0, 0x00102030)
  assert.throws(() => validarFolha(nome), /residual/)
  adulterar(512 * 192 + 3 * 64, 0xff102030)
  assert.throws(() => validarFolha(nome), /reservada/)
  adulterar(0, 0xff102030)
  assert.throws(() => validarFolha(nome), /bloco/)
  assert.throws(() => validarPNG(nome, 64, 96), /largura/)
  const img = abrir('sheets/visuais/00.png')
  for (let y = 0; y < 4; y++) img.data.fill(255, (y * 512 + 192) * 4, (y * 512 + 196) * 4)
  gravar(nome, codificar(img))
  assert.throws(() => validarFolha(nome), /repouso/)
})

test('nenhum subpixel ou resto da camada inferior é aceito', () => {
  const n = abrir('nativos/00/run-01.png')
  const f = abrir('frames/00/run-01.png')
  f.data[4 * 383 + 3] = 255
  assert.throws(() => validarBlocos(f, n, 'teste'), /bloco/)
  const botina = abrir('pecas/skirt/run-01.png')
  botina.data.fill(0)
  assert.throws(() => comparar(compor(abrir('frames/00/run-01.png'), botina),
    abrir('frames/01/run-01.png'), 'teste'), /divergência/)
})

test('apoio alternado, mão da frente, inspiração e ápice da comemoração', () => {
  for (const [k, perto, longe] of [[1,22,20], [2,22,20], [3,21,20], [4,20,22], [5,20,22], [6,20,21]]) {
    const p = poses['run-0' + k]
    assert.equal(p.pernas[0].pe.y, perto)
    assert.equal(p.pernas[1].pe.y, longe)
    const horizontal = p.pernas[0].pe.x - p.pernas[1].pe.x
    assert(Math.sign(horizontal) === -Math.sign(p.bracos[0].mao[0] - p.bracos[1].mao[0]))
  }
  for (const v of ['00','01','02','03','04','05']) {
    const p = poses['run-04']
    const [x,y] = p.bracos[0].mao
    const m = matriz(v, 'run-04')
    assert.equal(m[y][x], 's')
    assert.equal(m[y-1][x], '#')
    assert.equal(m[14][7], 's')
  }
  assert(poses['idle-01'].cabeca[1] > poses['idle-02'].cabeca[1])
  assert.deepEqual(poses['idle-04'], poses['idle-01'])
  assert(poses['celebrate-03'].bracos.every(b => b.mao[1] <= 3))
  assert(poses.land.quadril[1] > poses['idle-01'].quadril[1])
  assert(poses.skid.cabeca[0] < poses.skid.quadril[0])
})

test('o lenço não se funde ao punho e o cotovelo não ganha uma ponta na comemoração', () => {
  for (const pose of ['celebrate-01', 'celebrate-02', 'celebrate-03', 'celebrate-04']) {
    const [perto, longe] = poses[pose].bracos
    for (const v of ['04', '05']) {
      const m = matriz(v, pose)
      const [x, y] = perto.mao
      assert.equal(m[y - 1].slice(x, x + 2), '##', v + '/' + pose + ' contorno da mão')
      assert.equal(m[y][x + 2], '#', v + '/' + pose + ' lenço junto à mão')
      assert.equal(m[perto.pulso[1]][perto.pulso[0]], 'w')
      assert.equal(m[longe.pulso[1]][longe.pulso[0]], 'v')
    }
    for (const v of ['00', '01', '02', '03', '04', '05', '06']) {
      const m = matriz(v, pose)
      const [x, y] = longe.ombro
      assert.equal(m[y][x + 4], '.', v + '/' + pose + ' cotovelo')
    }
  }
})

test('geração limpa, idempotência, interrupção e proteção de arte editada', t => {
  const raiz = temporario(t)
  const v2 = join(raiz, 'fafaz-sprites-v2')
  const arq = n => join(v2, n)
  function copiar(n) {
    mkdirSync(dirname(arq(n)), { recursive: true })
    copyFileSync(caminho(n), arq(n))
  }
  // Somente cópias descartáveis. Não é feita nenhuma gravação nas fontes externas.
  for (const n of Object.keys(lerJSON('revisao/inventario.json').arquivos)) copiar(n)
  for (const n of readdirSync(caminho('src')).filter(n => n.endsWith('.mjs'))) copiar('src/' + n)
  const progresso = arq('progresso.json')
  function gerar(...args) {
    const r = spawnSync(process.execPath, ['src/gerar.mjs', ...args], { cwd: v2, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    return r.stdout
  }
  function recusar(msg, ...args) {
    const r = spawnSync(process.execPath, ['src/gerar.mjs', ...args], { cwd: v2, encoding: 'utf8' })
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, msg)
  }
  gerar('--prova')
  assert.equal(lerJSON(progresso).resumo.validados, 5)
  gerar()
  assert.deepEqual(lerJSON(progresso).folhas, lerJSON('manifesto.json').folhasSHA256)
  assert.equal(sha(arq('manifesto.json')), sha('manifesto.json'))
  const registro = sha(progresso)
  const fixo = arq('frames/05/idle-01.png')
  const anterior = statSync(fixo).mtimeMs
  assert.match(gerar(), /0 atualizadas/)
  assert.equal(sha(progresso), registro)
  const ausente = 'frames/04/jump.png'
  const truncado = 'nativos/02/run-01.png'
  unlinkSync(arq(ausente))
  gravar(arq(truncado), 'PNG incompleto')
  assert.match(gerar(), /2 atualizadas/)
  for (const n of [ausente, truncado]) assert.equal(sha(arq(n)), sha(n))
  assert.equal(statSync(fixo).mtimeMs, anterior)
  gravar(progresso, '{"interrompido":')
  gerar()
  assert.equal(lerJSON(progresso).resumo.validados, 133)
  const copias = readdirSync(arq('versoes'), { recursive: true })
  assert(copias.some(n => n.endsWith('progresso.json') && ler(arq('versoes/' + n)).toString() === '{"interrompido":'))
  const item = 'nativos/00/idle-01.png'
  const manual = abrir(arq(item))
  manual.data[4 * (10 * 16 + 7)]++
  gravar(arq(item), codificar(manual))
  const editado = sha(arq(item))
  recusar(/Edição externa preservada/, '--prova', '--revisar')
  assert.equal(sha(arq(item)), editado)
  assert.equal(lerJSON(progresso).proximaAcao, 'Validar 00-idle-01')
  copiar(item)
  gerar('--prova')
  const fonte = arq('src/paleta.mjs')
  gravar(fonte, ler(fonte).toString().replace('edb09b', 'ecb09b'))
  recusar(/--revisar/, '--prova')
  gerar('--revisar', '--prova')
  assert.notEqual(sha(arq(item)), sha(item))
  const versoes = readdirSync(arq('versoes'), { recursive: true })
  assert(versoes.some(n => n.replaceAll('\\', '/').endsWith(item) && sha(arq('versoes/' + n)) === sha(item)))
  assert(!readdirSync(v2, { recursive: true }).some(n => n.endsWith('.tmp')))
})
