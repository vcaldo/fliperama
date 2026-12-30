// Gerado de src/catalogo.mjs.
window.FAFAZ = {
  "estilo": "B · V2 · pixel art nativa 16 × 24",
  "formato": {
    "nativo": [
      16,
      24
    ],
    "ampliacao": 4,
    "celula": [
      64,
      96
    ],
    "folha": [
      512,
      288
    ],
    "colunas": 8,
    "linhas": 3,
    "ancora": [
      32,
      48
    ],
    "escala": 1,
    "colisao": [
      40,
      92
    ],
    "apoio": 96,
    "esquerda": "flipX",
    "reservadas": [
      19,
      20,
      21,
      22,
      23
    ],
    "cor": "RGBA8"
  },
  "animacoes": {
    "idle": {
      "nome": "Repouso",
      "indices": [
        0,
        1,
        2,
        3
      ],
      "fps": 4,
      "loop": true
    },
    "run": {
      "nome": "Corrida",
      "indices": [
        4,
        5,
        6,
        7,
        8,
        9
      ],
      "fps": 14,
      "loop": true
    },
    "jump": {
      "nome": "Salto",
      "indices": [
        10
      ],
      "fps": 0,
      "loop": false
    },
    "fall": {
      "nome": "Queda",
      "indices": [
        11
      ],
      "fps": 0,
      "loop": false
    },
    "hurt": {
      "nome": "Dano",
      "indices": [
        12
      ],
      "fps": 0,
      "loop": false
    },
    "celebrate": {
      "nome": "Comemoração",
      "indices": [
        13,
        14,
        17,
        18
      ],
      "fps": 5,
      "loop": true
    },
    "skid": {
      "nome": "Freada",
      "indices": [
        15
      ],
      "fps": 0,
      "loop": false
    },
    "land": {
      "nome": "Pouso",
      "indices": [
        16
      ],
      "fps": 0,
      "loop": false
    }
  },
  "visuais": [
    {
      "id": "00",
      "nome": "Baile",
      "arquivo": "sheets/visuais/00.png",
      "base": "00",
      "camadas": [],
      "referencia": "../fafaz-assets/00-idle-01.png"
    },
    {
      "id": "01",
      "nome": "Coturnos",
      "arquivo": "sheets/visuais/01.png",
      "base": "00",
      "camadas": [
        "skirt"
      ],
      "referencia": "../fafaz-assets/01-idle-01.png"
    },
    {
      "id": "02",
      "nome": "Jeans e corrente",
      "arquivo": "sheets/visuais/02.png",
      "base": "00",
      "camadas": [
        "skirt",
        "bodice"
      ],
      "referencia": "../fafaz-assets/02-idle-01.png"
    },
    {
      "id": "03",
      "nome": "Morcego",
      "arquivo": "sheets/visuais/03.png",
      "base": "00",
      "camadas": [
        "skirt",
        "bodice",
        "necklace"
      ],
      "referencia": "../fafaz-assets/03-idle-01.png"
    },
    {
      "id": "04",
      "nome": "Bandana e munhequeiras",
      "arquivo": "sheets/visuais/04.png",
      "base": "00",
      "camadas": [
        "skirt",
        "bodice",
        "necklace",
        "crown"
      ],
      "referencia": "../fafaz-assets/04-idle-01.png"
    },
    {
      "id": "05",
      "nome": "Metaleiro",
      "arquivo": "sheets/visuais/05.png",
      "base": "00",
      "camadas": [
        "skirt",
        "bodice",
        "necklace",
        "crown",
        "cape"
      ],
      "referencia": "../fafaz-assets/05-idle-01.png"
    },
    {
      "id": "06",
      "nome": "Irmão Fafaz",
      "arquivo": "sheets/visuais/06.png",
      "base": "06",
      "camadas": [],
      "referencia": "../fafaz-assets/06-idle-01.png"
    }
  ],
  "camadas": [
    {
      "chave": "skirt",
      "nome": "Coturnos",
      "visual": "01",
      "arquivo": "sheets/camadas/skirt.png"
    },
    {
      "chave": "bodice",
      "nome": "Jeans com corrente",
      "visual": "02",
      "arquivo": "sheets/camadas/bodice.png"
    },
    {
      "chave": "necklace",
      "nome": "Camiseta de morcego",
      "visual": "03",
      "arquivo": "sheets/camadas/necklace.png"
    },
    {
      "chave": "crown",
      "nome": "Bandana e duas munhequeiras",
      "visual": "04",
      "arquivo": "sheets/camadas/crown.png"
    },
    {
      "chave": "cape",
      "nome": "Colete aberto",
      "visual": "05",
      "arquivo": "sheets/camadas/cape.png"
    }
  ],
  "quadros": [
    {
      "indice": 0,
      "pose": "idle-01",
      "x": 0,
      "y": 0
    },
    {
      "indice": 1,
      "pose": "idle-02",
      "x": 64,
      "y": 0
    },
    {
      "indice": 2,
      "pose": "idle-03",
      "x": 128,
      "y": 0
    },
    {
      "indice": 3,
      "pose": "idle-04",
      "x": 192,
      "y": 0
    },
    {
      "indice": 4,
      "pose": "run-01",
      "x": 256,
      "y": 0
    },
    {
      "indice": 5,
      "pose": "run-02",
      "x": 320,
      "y": 0
    },
    {
      "indice": 6,
      "pose": "run-03",
      "x": 384,
      "y": 0
    },
    {
      "indice": 7,
      "pose": "run-04",
      "x": 448,
      "y": 0
    },
    {
      "indice": 8,
      "pose": "run-05",
      "x": 0,
      "y": 96
    },
    {
      "indice": 9,
      "pose": "run-06",
      "x": 64,
      "y": 96
    },
    {
      "indice": 10,
      "pose": "jump",
      "x": 128,
      "y": 96
    },
    {
      "indice": 11,
      "pose": "fall",
      "x": 192,
      "y": 96
    },
    {
      "indice": 12,
      "pose": "hurt",
      "x": 256,
      "y": 96
    },
    {
      "indice": 13,
      "pose": "celebrate-01",
      "x": 320,
      "y": 96
    },
    {
      "indice": 14,
      "pose": "celebrate-02",
      "x": 384,
      "y": 96
    },
    {
      "indice": 15,
      "pose": "skid",
      "x": 448,
      "y": 96
    },
    {
      "indice": 16,
      "pose": "land",
      "x": 0,
      "y": 192
    },
    {
      "indice": 17,
      "pose": "celebrate-03",
      "x": 64,
      "y": 192
    },
    {
      "indice": 18,
      "pose": "celebrate-04",
      "x": 128,
      "y": 192
    }
  ]
}
