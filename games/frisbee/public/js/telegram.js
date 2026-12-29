async function request(path, data) {
  const options = { cache: 'no-store', signal: AbortSignal.timeout(9000) }
  if (data) Object.assign(options, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const response = await fetch('api/telegram/' + path, options)
  if (!response.ok) throw new Error('Telegram', { cause: response.status })
  return response.json()
}

export async function identity() {
  const params = new URLSearchParams(location.hash.slice(1))
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  if (params.has('code')) {
    const { name } = await request('session', { code: params.get('code') })
    const session = await request('session')
    if (!name || name !== session.name) throw new Error('Sessão inválida')
    return name
  }
  return (await request('session')).name
}

export const ranking = () => request('scores')
export const submit = game => request('scores', { launcher: game.launcher, attempts: game.attempts })
