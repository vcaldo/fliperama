/* Convite para a sala. Cada aplicativo do Telegram tem um jeito de escolher a conversa sem fechar o jogo. */
const phone = /Android|iPhone|iPad|iPod/i

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    /* algumas WebViews só aceitam o jeito antigo */
    const box = document.createElement('textarea')
    box.value = text
    box.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'
    document.body.append(box)
    box.select()
    const done = document.execCommand('copy')
    box.remove()
    return done
  }
}

/* devolve o que dizer a quem convidou */
export async function shareRoom({ link, seconds, copy }) {
  const text = `Bora jogar Um Dia no Vestiário? Estou te esperando na minha sala, partida de ${seconds} segundos.`
  if (copy) {
    return (await copyText(text + ' ' + link)) ? 'Convite copiado. Cole em uma conversa.' : 'Não deu para copiar. O link é ' + link
  }
  const proxy = window.TelegramWebviewProxy
  /* No celular, abrir um link fecharia o jogo. O aplicativo oferece o cartão do jogo por cima da partida. */
  if (proxy && phone.test(navigator.userAgent)) {
    proxy.postEvent('share_game', '{}')
    return 'Quem receber toca em Jogar e entra pela sua sala, em Jogar multiplayer.'
  }
  const path = `/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`
  if (proxy) proxy.postEvent('web_app_open_tg_link', JSON.stringify({ path_full: path }))
  else window.open('https://t.me' + path, '_blank', 'noopener')
  return 'Escolha a conversa no Telegram. O link leva direto para a sua sala.'
}
