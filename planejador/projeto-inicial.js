const colunas = 'abcdefgh';
const fileiraPrincipal = [
  ['torre', 1], ['cavalo', 1], ['bispo', 1], ['dama', 1],
  ['rei', 1], ['bispo', 2], ['cavalo', 2], ['torre', 2],
];

const medidas = {
  rei: { altura: 95, base: 38 },
  dama: { altura: 85, base: 36 },
  bispo: { altura: 70, base: 33 },
  cavalo: { altura: 62, base: 33 },
  torre: { altura: 55, base: 33 },
  peao: { altura: 48, base: 28 },
};

function criarPeca(time, tipo, numero, casa) {
  return {
    id: `time${time}-${tipo}${numero}`,
    time, tipo, numero, casa,
    nome: '',
    ideia: '',
    etapa: 'ideia',
    arquivo: null,
    modoSvg: 'placa',
    altura: medidas[tipo].altura,
    base: medidas[tipo].base,
    usarBase: true,
    alturaBase: 4,
    espessura: 8,
    rotacao: { x: 0, y: 0, z: 0 },
    giro: 0,
  };
}

function criarTime(time) {
  const linhaPrincipal = time === 1 ? 1 : 8;
  const linhaPeoes = time === 1 ? 2 : 7;
  return [
    ...fileiraPrincipal.map(([tipo, numero], i) => criarPeca(time, tipo, numero, colunas[i] + linhaPrincipal)),
    ...[...colunas].map((coluna, i) => criarPeca(time, 'peao', i + 1, coluna + linhaPeoes)),
  ];
}

export function criarProjeto() {
  return {
    tabuleiro: { casa: 50, corClara: '#d8c8a8', corEscura: '#5c6f68' },
    times: [
      { id: 1, nome: 'Time 1', cor: '#f1ece1' },
      { id: 2, nome: 'Time 2', cor: '#343a3f' },
    ],
    pecas: [...criarTime(1), ...criarTime(2)],
  };
}
