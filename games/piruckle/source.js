// Both the webhook and the writer enforce the source, including for imports.
export function sourceConfig(env) {
  const user = Number(env.PIRUCKLE_SOURCE_USER_ID)
  const chat = Number(env.PIRUCKLE_SOURCE_CHAT_ID)
  if (!Number.isSafeInteger(user) || user <= 0 || !Number.isSafeInteger(chat) || chat >= 0) {
    throw new Error('Configure o usuário e o grupo de origem do Piruckle.')
  }
  return { user, chat }
}

export function eligible(source, message) {
  return source && message?.user_id === source.user && message.chat_id === source.chat &&
    ['group', 'supergroup'].includes(message.chat_type) &&
    Number.isSafeInteger(message.message_id) && message.message_id > 0 &&
    Number.isSafeInteger(message.date) && message.date > 0 &&
    [message.text, message.caption].some(value => typeof value === 'string' && value.trim() &&
      !/^\s*\/\w+(?:@\w+)?\s*$/.test(value))
}

export function fromTelegram(source, message) {
  if (!message || message.from?.is_bot) return
  const row = {
    user_id: message.from?.id, chat_id: message.chat?.id, chat_type: message.chat?.type,
    message_id: message.message_id, date: message.date,
    text: message.text, caption: message.caption,
  }
  if (eligible(source, row)) return row
}
