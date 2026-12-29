import { playerName } from './score-rules.js'

export const api = new URL('../api/', import.meta.url)
// The bot's link opens /telegram. Any other address only shows the way to the bot.
export const viaTelegram = location.pathname === new URL('../telegram', import.meta.url).pathname
export const invite = 'Este jogo só abre pelo Telegram. Envie o cartão do jogo em uma conversa e toque em Jogar.'
export const reopen = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'

// Use the URL only once, before waiting for images or the first frame.
// Reloads may use the HttpOnly cookie. A bad code must never silently
// select an earlier player who used this WebView.
export async function openTelegram() {
  const fragment = location.hash
  history.replaceState(null, '', location.pathname)
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  const request = options => fetch(new URL('telegram/session', api), {
    cache: 'no-store', signal: controller.signal, ...options,
  })
  try {
    if (fragment) {
      const code = new URLSearchParams(fragment.slice(1)).get('code')
      if (!code) return null
      const response = await request({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      if (!response.ok) return null
    }
    // Confirm the WebView actually accepted the cookie before starting a run.
    const response = await request()
    return response.ok ? playerName((await response.json()).name) : null
  } finally {
    clearTimeout(timeout)
  }
}
