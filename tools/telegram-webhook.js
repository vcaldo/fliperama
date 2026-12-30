import { botRequest, telegramConfig, updates, WEBHOOK_PATH } from '../server/telegram.js'
import { sourceConfig } from '../games/piruckle/source.js'

// Run explicitly on the server. Keep credentials out of argv and stdout,
// including in the event of a network or Telegram error.
const command = process.argv[2]
if (!['set', 'info', 'piruckle'].includes(command)) {
  console.error('Uso: node tools/telegram-webhook.js set|info|piruckle')
  process.exitCode = 1
} else {
  try {
    const { token, username, origin, secret } = telegramConfig(process.env)
    const url = origin + WEBHOOK_PATH
    const bot = await botRequest(token, 'getMe', {})
    if (bot.username.toLowerCase() !== username) throw new Error()
    if (command === 'set') {
      await botRequest(token, 'setWebhook', {
        url, secret_token: secret, allowed_updates: updates, drop_pending_updates: false,
      })
    }
    if (command === 'piruckle') {
      const { chat } = sourceConfig(process.env)
      const member = await botRequest(token, 'getChatMember', { chat_id: chat, user_id: bot.id })
      const admin = ['administrator', 'creator'].includes(member.status)
      const present = member.status === 'member' || member.is_member === true
      const canCollect = admin || (present && bot.can_read_all_group_messages === true)
      console.log({ status: member.status, privacyDisabled: !!bot.can_read_all_group_messages, canCollect })
      if (!canCollect) process.exitCode = 1
    }
    const info = await botRequest(token, 'getWebhookInfo', {})
    const activeUpdates = info.allowed_updates || []
    console.log(JSON.stringify({
      bot: '@' + bot.username,
      url: info.url === url ? url : info.url ? 'Outra URL' : '',
      ip_address: info.ip_address,
      allowed_updates: activeUpdates,
      pending_update_count: info.pending_update_count,
      last_error_date: info.last_error_date,
    }, null, 2))
    if (info.url !== url || activeUpdates.length !== updates.length ||
        !updates.every(type => activeUpdates.includes(type))) process.exitCode = 1
  } catch {
    console.error('Não foi possível verificar o webhook. Confira TELEGRAM_*, o usuário do bot e a conexão.')
    process.exitCode = 1
  }
}
