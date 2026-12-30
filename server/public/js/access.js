// The fragment never reaches the server. Exchange it before requesting the game.
async function open() {
  const fragment = location.hash
  history.replaceState(null, '', location.pathname)
  const code = new URLSearchParams(fragment.slice(1)).get('code')
  if (fragment && !code) return
  const response = await fetch('api/telegram/session', code ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  } : { headers: { 'X-Fliperama-Resume': '1' } })
  if (!response.ok) return
  // Don't loop in browsers that reject the cookie.
  const check = await fetch(location.href, { method: 'HEAD', cache: 'no-store' })
  if (check.ok && check.headers.has('X-Fliperama-Game')) location.reload()
}

window.addEventListener('hashchange', () => { if (location.hash) location.reload() })
open().catch(() => { /* Keep the link visible if the session cannot be confirmed. */ })
