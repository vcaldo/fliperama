/* Constantes do jogo. Ajuste aqui para mudar a sensação da partida. */
export const config = {
  W: 1344,
  H: 756,
  GROUND: 650,
  STEP: 1 / 120,

  goal: {
    left: 171,
    right: 1173,
    height: 218,
    post: 8,
    back: 34,
    roofRise: 26,
    spriteScale: 0.54,
    spriteX: -50,
    spriteY: 409,
  },

  ball: { r: 21, gravity: 1350, bounce: 0.74, wall: 0.8, roll: 0.55, air: 0.3, max: 1150, superMax: 1750 },

  player: {
    speed: 350,
    accel: 3200,
    gravity: 2500,
    jump: 900,
    headR: 42,
    headY: 138,
    bodyR: 38,
    bodyY: 58,
    half: 42,
    kickTime: 0.17,
    kickCooldown: 0.36,
    superTime: 14,
  },

  match: { countdown: 2.4, celebration: 3.2, golden: 30, stuck: 4 },

  /* react: segundos entre decisões. error: erro de previsão em px. speed: fração da velocidade máxima. */
  difficulty: {
    facil: { label: 'Fácil', react: 0.42, error: 110, speed: 0.6, jump: 0.3, kick: 0.32, super: 0.12 },
    medio: { label: 'Médio', react: 0.17, error: 42, speed: 0.86, jump: 0.7, kick: 0.75, super: 0.6 },
    dificil: { label: 'Difícil', react: 0.06, error: 10, speed: 1, jump: 0.96, kick: 1, super: 1 },
  },

  /* pivô e escala em pixels das imagens de assets/ (414 x 678) */
  characters: {
    gilson: { name: 'Gilson LeitDepay', feet: 645, cx: 226, ankle: [205, 492], scale: 0.322 },
    sanches: { name: 'Mini Lucas Alberto', feet: 668, cx: 232, ankle: [212, 494], scale: 0.312 },
  },

  /* com dois ou mais cenários, a escolha aparece sozinha na tela Escalação */
  scenes: {
    gaivotas: { label: 'Gaivotas Fiéis', src: 'assets/cenario.webp' },
  },

  goalSounds: 6,
}
