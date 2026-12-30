import { playerName } from './score-rules.js'

export const api = new URL('../api/', import.meta.url)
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

// The room of the invitation that led to this opening, or your own when you left it to call someone.
export async function arrival() {
  try {
    const response = await fetch(new URL('telegram/arrival', api), { method: 'POST', signal: AbortSignal.timeout(5000) })
    return response.ok ? (await response.json()).room : null
  } catch {
    return null
  }
}
