// Executado apenas na página virtual do ensaio. Os imports são resolvidos
// pelo Playwright. Nenhum módulo do jogo é escrito no projeto.
import { k } from '/src/kaplayCtx.js'
import { ASSETS, PHYSICS } from '/src/config.js'
import { ANIMATED_SPRITES, SHEET, ANIMS } from '/src/animspec.js'
import { loadAssets } from '/src/assets.js'
import { getInput, resetInput } from '/src/controls.js'
import { makePlayer, syncSkins } from '/src/entities/player.js'

const { visuais, camadas } = await (await fetch('/manifesto.json')).json()
const chave = id => 'fafaz_' + id
const itens = [...visuais, ...camadas].map(f => [f.chave || chave(f.id), '/' + f.arquivo])
// Catálogo descartável do ensaio, sem fontes, sons, mapas, personagens ou níveis do jogo.
Object.assign(ASSETS, { sprites: Object.fromEntries(itens), fonts: {}, backgrounds: {}, tiles: null, sounds: {} })
ANIMATED_SPRITES.push(...visuais.map(v => chave(v.id)))
loadAssets()

const x = i => 136 + 168 * i
const pares = []
let ator
const validar = (ok, msg) => { if (!ok) throw Error(msg) }
function verificarFilhos(p) {
  for (const filho of p.skinLayers) {
    validar(filho.frame === p.frame, 'Índice de peça divergente')
    validar(!!filho.flipX === !!p.flipX, 'Direção de peça divergente')
    validar(filho.pos.x === 0 && filho.pos.y === 0 && filho.anchor === 'center', 'Pivô divergente')
  }
}
function criar(v, px, py, montar) {
  const sprite = chave(montar ? v.base : v.id)
  const p = makePlayer({ sprite }, k.vec2(px, py), montar ? v.camadas : [])
  validar(p.anchor === 'center' && p.skinLayers.length === (montar ? v.camadas.length : 0), 'Centro e pilha')
  return p
}
function quadro(indice, esquerda) {
  for (const p of pares) {
    p.frame = indice
    p.flipX = esquerda
    syncSkins(p)
    verificarFilhos(p)
  }
}
const evidencia = { porVisual: {}, verificacoes: 0 }
function partida({ id, destino }) {
  // Kaplay resolve width e height ao desenhar o primeiro quadro da textura.
  if (pares.length) {
    for (const p of pares) {
      validar(p.width === 64 && p.height === 96 && p.scale.x === 1 && p.scale.y === 1,
        'Recorte do ator ' + [p.width, p.height, p.scale.x, p.scale.y])
      k.destroy(p)
    }
    pares.length = 0
    document.querySelectorAll('.cartela').forEach(el => el.remove())
    k.setGravity(PHYSICS.GRAVITY)
    k.add([k.rect(1280, 100), k.pos(0, 554), k.area(), k.body({ isStatic: true }), k.color(48, 52, 79)])
  }
  // O controle do jogo consome o salto uma única vez. Ensaiar um ator por vez.
  resetInput()
  if (ator) k.destroy(ator)
  const v = visuais.find(item => item.id === id)
  const p = ator = criar(v, 640, 490, true)
  p.facing = destino === 'E' ? 1 : -1
  const item = evidencia.porVisual[v.id] ??= { chaves: p.skinKeys.slice(), trajetos: {} }
  const ficha = item.trajetos[destino] = { vistos: {}, salto: false, pouso: false }
  p.onUpdate(() => {
    verificarFilhos(p)
    evidencia.verificacoes++
    if (p.curAnim() === 'jump' && p.scale.y > 1.01) ficha.salto = true
    if (ficha.salto && p.curAnim() === 'land' && p.scale.y < 0.99) ficha.pouso = true
    const nome = p.curAnim() + (p.flipX ? '-E' : '-D')
    const vistos = ficha.vistos[nome] ??= []
    if (!vistos.includes(p.frame)) vistos.push(p.frame)
  })
}
function mover(tecla) {
  resetInput()
  if (tecla === 'salto') Object.assign(getInput(), { jump: true, jumpHeld: true })
  else if (tecla === 'hurt' || tecla === 'celebrate') ator.setAnim(tecla)
  else if (tecla) getInput()[tecla] = true
}
k.onLoad(() => {
  k.add([k.rect(1280, 360), k.pos(0, 360), k.color(56, 53, 89), k.z(-5)])
  for (const [i, v] of visuais.entries()) {
    for (const [y, emPilha] of [[198, false], [558, true]]) {
      const p = criar(v, x(i), y, emPilha)
      p.paused = true
      pares.push(p)
    }
  }
  quadro(0, false)
  window.ensaio = { quadro, partida, mover, evidencia, recorte: SHEET, animacoes: ANIMS }
})
