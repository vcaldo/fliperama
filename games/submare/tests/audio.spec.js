import { test, expect } from '@playwright/test'
import { mount } from './fixture.js'
import { clips } from '../public/js/sound.js'
import { elapse, prepare } from './play.js'

// Mono samples at 44.1 kHz from the original effects. sounds.mjs checks
// that the re-encoded MP3s have the same gapless length as their sources.
const reference = {
  deliverDiver: { rms: .1100486, samples: 5504 },
  destroyEnemySub: { rms: .0898976, samples: 22564 },
  destroyPlayer: { rms: .0792871, samples: 65103 },
  destroyShark: { rms: .0487434, samples: 5896 },
  dropOxygen: { rms: .0832541, samples: 21006 },
  fireTorpedo: { rms: .0725782, samples: 17612 },
  lowOxygen: { rms: .0859316, samples: 23504 },
  refitOxygen: { rms: .0604082, samples: 92864 },
  rescueDiver: { rms: .0724941, samples: 16724 },
}

test('os nove MP3 trazem a redução de 70% e tocam sem atenuação adicional', async ({ page }) => {
  await page.goto(mount)
  await expect(page.locator('#start')).toBeEnabled()
  const result = await page.evaluate(async () => {
    const { clips, mixer } = await import('./js/sound.js')
    // Some mobile WebKit builds only implement HTMLAudioElement.
    const elements = []
    const NativeAudio = window.Audio
    window.Audio = class extends NativeAudio {
      constructor(...args) {
        super(...args)
        elements.push(this)
      }
    }
    const media = mixer(() => { throw new Error('Teste do reprodutor HTML') })
    media.unlock()
    window.Audio = NativeAudio
    const volumes = elements.map(el => el.volume)
    const levels = []
    if (typeof OfflineAudioContext !== 'undefined') {
      const decoder = new OfflineAudioContext(1, 1, 44100)
      const files = new Map()
      for (const [i, name] of clips.entries()) {
        const response = await fetch(elements[i].src)
        files.set(name, await decoder.decodeAudioData(await response.arrayBuffer()))
      }
      // Render just the samples into a private buffer. Never use the system output.
      for (const [name, sample] of files) {
        const ctx = new OfflineAudioContext(1, sample.length, sample.sampleRate)
        const audio = mixer(() => ctx, async (_, key) => files.get(key))
        audio.unlock()
        if (name === 'refitOxygen') audio.sync({ phase: 'fill', air: 0 })
        else if (name === 'dropOxygen') audio.sync({ phase: 'deliver', air: 40 })
        else if (name === 'lowOxygen') audio.sync({ phase: 'active', air: 16 })
        else if (name === 'destroyShark' || name === 'destroyEnemySub') audio.effect('hit', { armed: name === 'destroyEnemySub' })
        else audio.effect({ fireTorpedo: 'fire', rescueDiver: 'pickup', deliverDiver: 'land', destroyPlayer: 'crash' }[name])
        await new Promise(resolve => queueMicrotask(resolve))
        const original = sample.getChannelData(0)
        const rendered = (await ctx.startRendering()).getChannelData(0)
        let input = 0, output = 0
        for (let i = 0; i < original.length; i++) {
          input += original[i] ** 2
          output += rendered[i] ** 2
        }
        levels.push({ name, samples: original.length, energy: input, gain: Math.sqrt(output / input) })
      }
    } else {
      await Promise.all(elements.map(el => new Promise((resolve, reject) => {
        if (el.readyState >= 1) return resolve()
        el.onloadedmetadata = resolve
        el.onerror = () => reject(new Error('MP3 não carregado'))
      })))
    }
    return { names: elements.map(el => new URL(el.src).pathname.split('/').pop()), volumes, levels }
  })
  expect(result.names).toEqual(clips.map(name => name + '.mp3'))
  expect(result.volumes).toEqual(clips.map(() => 1))
  for (const { name, samples, energy, gain } of result.levels) {
    const source = reference[name]
    // WebKit on Linux can retain MP3 encoder delay and end padding. Compare
    // energy over the original duration, as in sounds.mjs. A decoded clip
    // must still fit within two extra MPEG-1 Layer III frames.
    expect(samples, name).toBeGreaterThanOrEqual(source.samples)
    expect(samples - source.samples, name).toBeLessThan(2 * 1152)
    expect(Math.sqrt(energy / source.samples) / source.rms, name).toBeCloseTo(.30, 2)
    expect(gain, name).toBeCloseTo(1, 5)
  }
})

test('ligar ou desligar o som durante a partida não pausa o jogo e a escolha fica salva', async ({ page, isMobile }) => {
  await prepare(page)
  await page.addInitScript(() => {
    window.sounds = []
    function track(proto, method, event) {
      const original = proto[method]
      proto[method] = function (...args) {
        window.sounds.push(event)
        return original.apply(this, args)
      }
    }
    track(HTMLMediaElement.prototype, 'play', 'start')
    track(HTMLMediaElement.prototype, 'pause', 'stop')
    if (window.AudioBufferSourceNode) {
      track(AudioBufferSourceNode.prototype, 'start', 'start')
      track(AudioBufferSourceNode.prototype, 'stop', 'stop')
    }
  })
  const press = selector => isMobile ? page.tap(selector) : page.click(selector)
  const sounds = () => page.evaluate(() => window.sounds)
  const check = async (selector, enabled) => {
    const button = page.locator(selector + ' .sound')
    await expect(button).toBeInViewport()
    await expect(button).toHaveAttribute('aria-label', enabled ? 'Desligar som' : 'Ligar som')
    await expect(button).toHaveAttribute('aria-pressed', String(enabled))
    await expect(button.locator('use')).toHaveAttribute('href', enabled ? '#volume' : '#mute')
  }
  await page.goto(mount)
  await check('#home', true)
  await expect(page.locator('input[type="range"]')).toHaveCount(0)
  await press('#start')
  await elapse(page, 512)
  await expect(page.locator('#air')).toHaveText('25%')
  await expect.poll(sounds).toEqual(['start'])
  await check('#hud', true)
  await press('#hud .sound')
  await check('#hud', false)
  await expect.poll(sounds).toEqual(['start', 'stop'])
  await elapse(page, 512)
  await expect(page.locator('#air')).toHaveText('50%')
  await expect(page.locator('#paused')).toBeHidden()
  await press('#hud .sound')
  await elapse(page, 32)
  await check('#hud', true)
  await expect.poll(sounds).toEqual(['start', 'stop', 'start'])
  await press('#pause')
  await check('#paused', true)
  await press('#paused .sound')
  await check('#paused', false)
  await press('#resume')
  await elapse(page, 128)
  await check('#hud', false)
  await expect.poll(sounds).toEqual(['start', 'stop', 'start', 'stop'])
  await press('#pause')
  await press('#paused .home-button')
  await check('#home', false)
  await page.reload()
  await check('#home', false)
  await press('#home .sound')
  await check('#home', true)
  await press('#start')
  await check('#hud', true)
  await expect.poll(sounds).toEqual(['start'])
})

test('soltar o disparo após tocar no alto-falante mantém o jogo em silêncio', async ({ page, isMobile }) => {
  await prepare(page)
  await page.goto(mount)
  await page.click('#start')
  await elapse(page, 2160)
  await page.keyboard.down('Space')
  await elapse(page, 80)
  const speaker = page.locator('#hud .sound')
  if (isMobile) await speaker.tap()
  else await speaker.click()
  await expect(speaker).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.up('Space')
  await elapse(page, 120)
  await expect(speaker).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#paused')).toBeHidden()
  await speaker.press('Enter')
  await expect(speaker).toHaveAttribute('aria-pressed', 'true')
})
