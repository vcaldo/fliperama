import assert from 'node:assert/strict'
import { abrir, imagem, ler } from './arquivos.mjs'

const assinatura = Buffer.from('89504e470d0a1a0a', 'hex')
const pixel = (img, x, y) => img.data.readUInt32LE(4 * (y * img.width + x))

export function validarPNG(nome, largura, altura) {
  const b = ler(nome)
  assert(b.subarray(0, 8).equals(assinatura), nome + ': assinatura')
  assert.equal(b[24], 8, nome + ': profundidade')
  assert.equal(b[25], 6, nome + ': exige RGBA')
  assert.equal(b.toString('ascii', b.length - 8, b.length - 4), 'IEND', nome + ': PNG incompleto')
  const img = abrir(nome)
  assert.equal(img.width, largura, nome + ': largura')
  assert.equal(img.height, altura, nome + ': altura')
  let opacos = 0
  for (let i = 3; i < img.data.length; i += 4) {
    const alfa = img.data[i]
    if (alfa === 255) opacos++
    else if (alfa !== 0 || img.data.readUInt32LE(i - 3) !== 0) assert.fail(nome + ': alfa ou RGB residual em ' + (i >> 2))
  }
  assert(opacos > 0 && opacos < largura * altura, nome + ': figura ou transparência ausente')
  return img
}

export function validarBlocos(grande, pequeno, nome) {
  assert.equal(grande.width, pequeno.width * 4)
  assert.equal(grande.height, pequeno.height * 4)
  for (let y = 0; y < grande.height; y++) for (let x = 0; x < grande.width; x++) {
    if (pixel(grande, x, y) !== pixel(pequeno, x >> 2, y >> 2))
      assert.fail(nome + ': bloco 4 × 4 divergente em ' + [x, y])
  }
}

export function comparar(a, b, titulo) {
  assert.equal(a.width, b.width)
  assert.equal(a.height, b.height)
  if (a.data.equals(b.data)) return
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    if (pixel(a, x, y) !== pixel(b, x, y)) assert.fail(titulo + ': divergência em ' + [x, y])
  }
}
export function compor(base, ...camadas) {
  const img = { ...base, data: Buffer.from(base.data) }
  for (const camada of camadas) {
    assert.equal(camada.data.length, img.data.length)
    for (let i = 0; i < img.data.length; i += 4)
      if (camada.data[i + 3]) img.data.writeUInt32LE(camada.data.readUInt32LE(i), i)
  }
  return img
}
export function espelhar(img) {
  const r = imagem(img.width, img.height)
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++)
    r.data.writeUInt32LE(pixel(img, img.width - x - 1, y), 4 * (img.width * y + x))
  return r
}

export function validarQuadro(q, original, anterior) {
  const { nativo, quadro, peca } = q.arquivos
  const pequeno = validarPNG(nativo, 16, 24)
  const grande = validarPNG(quadro, 64, 96)
  comparar(pequeno, original, nativo)
  validarBlocos(grande, pequeno, quadro)
  if (peca) {
    const roupa = validarPNG(peca, 64, 96)
    comparar(compor(anterior, roupa), grande, peca)
    comparar(compor(espelhar(anterior), espelhar(roupa)), espelhar(grande), peca + ' em flipX')
  }
  return grande
}
