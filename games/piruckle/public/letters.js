export function fold(text) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
