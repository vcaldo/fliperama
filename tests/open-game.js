import { expect } from '@playwright/test'

// Changing the hash can resolve goto() before the access page even exchanges
// the code. Wait for the authenticated document and the game's own cookie
// check, excluding the HEAD and resume probes made by the access page.
export async function openGame(page, game, navigate) {
  const account = game === 'piruckle' ? '/api/game' : '/api/telegram/session'
  const [response, session] = await Promise.all([
    page.waitForResponse(r => r.request().isNavigationRequest() && r.headers()['x-fliperama-game'] !== undefined),
    page.waitForResponse(r => r.url().endsWith(account) && r.request().method() === 'GET' &&
      !r.request().headers()['x-fliperama-resume']),
    navigate(),
  ])
  expect(response.status()).toBe(200)
  expect(response.headers()['x-fliperama-game']).toBe(game)
  expect(session.status()).toBe(200)
}
