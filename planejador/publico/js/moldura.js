import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fundoDoLado, furo, placa, simples, torno } from './geometria.js';

const folga = 0.3;
const faixaLetras = 12;
const beirada = { avanco: 10, altura: 3 };
export const dente = { comprimento: 8, pescoco: 4, cabeca: 6, folga: 0.2 };
const nomesDosLados = ['lado-branco', 'lado-esquerdo', 'lado-preto', 'lado-direito'];
const nomesDosCantos = ['canto-h1', 'canto-a1', 'canto-a8', 'canto-h8'];
const lugares = {
  a1: [-1, 1], h1: [1, 1], a8: [-1, -1], h8: [1, -1],
  branco: [0, 1], preto: [0, -1], esquerdo: [-1, 0], direito: [1, 0],
};
const tracos = {
  a: [[[0, 0], [2, 6], [4, 0]], [[0.8, 2.2], [3.2, 2.2]]],
  b: [[[0, 0], [0, 6], [2.6, 6], [3.6, 5.2], [3.6, 3.9], [2.6, 3.2], [0, 3.2]], [[2.6, 3.2], [4, 2.3], [4, 0.9], [2.8, 0], [0, 0]]],
  c: [[[4, 5], [3, 6], [1.2, 6], [0, 4.8], [0, 1.2], [1.2, 0], [3, 0], [4, 1]]],
  d: [[[0, 0], [0, 6], [2.4, 6], [4, 4.6], [4, 1.4], [2.4, 0], [0, 0]]],
  e: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3.1], [3, 3.1]]],
  f: [[[4, 6], [0, 6], [0, 0]], [[0, 3.1], [3, 3.1]]],
  g: [[[4, 5], [3, 6], [1.2, 6], [0, 4.8], [0, 1.2], [1.2, 0], [3, 0], [4, 1], [4, 2.8], [2.4, 2.8]]],
  h: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3.1], [4, 3.1]]],
  1: [[[0.8, 4.8], [2.2, 6], [2.2, 0]], [[0.8, 0], [3.6, 0]]],
  2: [[[0, 4.8], [1.2, 6], [2.8, 6], [4, 4.9], [4, 3.9], [0, 0], [4, 0]]],
  3: [[[0, 6], [4, 6], [1.8, 3.6], [3, 3.6], [4, 2.6], [4, 1.1], [2.8, 0], [1.2, 0], [0, 1]]],
  4: [[[3, 0], [3, 6], [0, 1.8], [4, 1.8]]],
  5: [[[4, 6], [0.4, 6], [0, 3.3], [2.6, 3.6], [4, 2.5], [4, 1.1], [2.8, 0], [1.2, 0], [0, 0.9]]],
  6: [[[3.6, 6], [1.2, 4.4], [0, 2.4], [0, 1], [1.2, 0], [2.8, 0], [4, 1], [4, 2.3], [2.8, 3.3], [1.2, 3.3], [0, 2.4]]],
  7: [[[0, 6], [4, 6], [1.4, 0]]],
  8: [[[2, 3.2], [0.4, 4.2], [0.4, 5.1], [1.4, 6], [2.6, 6], [3.6, 5.1], [3.6, 4.2], [2, 3.2], [0, 2.2], [0, 0.9], [1.2, 0], [2.8, 0], [4, 0.9], [4, 2.2], [2, 3.2]]],
};

function criarEnfeite(tipo, numero) {
  return {
    id: `time3-${tipo}-${numero}`,
    time: 3, tipo, numero,
    ligado: tipo === 'canto',
    nome: '', ideia: '', etapa: 'ideia',
    arquivo: null, modoSvg: 'placa',
    altura: 80, base: 32, usarBase: true, alturaBase: 4, espessura: 8,
    rotacao: { x: 0, y: 0, z: 0 }, giro: 0,
  };
}

export function completarProjeto(projeto) {
  projeto.moldura = {
    ligada: true, largura: 50, espessura: 12, alturaPes: 30,
    cor: '#1c1f21', corLetras: '#f4f4f2',
    enfeites: { id: 3, nome: 'Enfeites', cor: '#f4f4f2' },
    ...projeto.moldura,
  };
  projeto.enfeites ??= [
    ...['a1', 'h1', 'a8', 'h8'].map((numero) => criarEnfeite('canto', numero)),
    ...['branco', 'preto', 'esquerdo', 'direito'].map((numero) => criarEnfeite('lado', numero)),
  ];
  for (const peca of [...projeto.pecas, ...projeto.enfeites]) {
    peca.moverX ??= 0;
    peca.moverZ ??= 0;
    peca.afundar ??= 1;
  }
  return projeto;
}

function medidasDe({ tabuleiro: { casa }, moldura: { largura, espessura } }) {
  const dentro = casa * 4 + folga;
  return { casa, largura, espessura, dentro, fora: dentro + largura, meio: dentro + largura / 2, emenda: casa * 1.75 };
}

export function tamanhoDasPartes(projeto) {
  const { dentro, fora, emenda } = medidasDe(projeto);
  const canto = Math.max(fora - emenda + dente.comprimento, fora - dentro + beirada.avanco);
  return { total: fora * 2, maior: Math.max(emenda * 2, canto) };
}

export const alturaDoChao = ({ moldura }) => moldura.espessura + beirada.altura + moldura.alturaPes;

export function espacoDoEnfeite({ tipo }, projeto) {
  const { largura } = projeto.moldura;
  const fora = tipo === 'canto' ? largura / 2 : (largura - faixaLetras) / 2;
  return { fora, dentro: largura - fora };
}

export function posicaoDoEnfeite(enfeite, projeto) {
  const { fora } = medidasDe(projeto);
  const distancia = fora - espacoDoEnfeite(enfeite, projeto).fora;
  const [x, z] = lugares[enfeite.numero];
  return new THREE.Vector3(x * distancia, 0, z * distancia);
}

const girar = ([x, z], voltas) => {
  for (let i = 0; i < voltas; i++) [x, z] = [-z, x];
  return [x, z];
};

function contornos(projeto, avanco = 0) {
  const { dentro, fora, meio, emenda } = medidasDe(projeto);
  const { comprimento: c, pescoco: p, cabeca: h, folga: f } = dente;
  const e = emenda - 0.1;
  const d = dentro - avanco;
  const lado = [
    [-e, d], [e, d],
    [e, meio - p - f], [e - c - f, meio - h - f], [e - c - f, meio + h + f], [e, meio + p + f],
    [e, fora], [-e, fora],
    [-e, meio + p + f], [-e + c + f, meio + h + f], [-e + c + f, meio - h - f], [-e, meio - p - f],
  ];
  const canto = [
    [emenda, d], [d, d], [d, emenda],
    [meio - p, emenda], [meio - h, emenda - c], [meio + h, emenda - c], [meio + p, emenda],
    [fora, emenda], [fora, fora], [emenda, fora],
    [emenda, meio + p], [emenda - c, meio + h], [emenda - c, meio - h], [emenda, meio - p],
  ];
  return [0, 1, 2, 3].flatMap((voltas) => [
    { nome: nomesDosLados[voltas], voltas, tipo: 'lado', pontos: lado.map((ponto) => girar(ponto, voltas)) },
    { nome: nomesDosCantos[voltas], voltas, tipo: 'canto', pontos: canto.map((ponto) => girar(ponto, voltas)) },
  ]);
}

function contem(pontos, x, z) {
  let dentro = false;
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const [xi, zi] = pontos[i];
    const [xj, zj] = pontos[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) dentro = !dentro;
  }
  return dentro;
}

function sorteio(semente) {
  let estado = semente * 7919;
  return (de = 0, ate = 1) => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return de + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (ate - de);
  };
}

const alturaDaBorda = 1.9;

function pedra(pontos, altura) {
  const centro = [0, 1].map((eixo) => pontos.reduce((soma, ponto) => soma + ponto[eixo], 0) / pontos.length);
  const area = pontos.reduce((soma, [x, z], i) => {
    const [nx, nz] = pontos[(i + 1) % pontos.length];
    return soma + x * nz - nx * z;
  }, 0);
  const volta = area > 0 ? [...pontos].reverse() : pontos;
  const menor = volta.map(([x, z]) => {
    const distancia = Math.hypot(x - centro[0], z - centro[1]);
    const encolhe = Math.max(1 - 0.6 / distancia, 0.5);
    return [centro[0] + (x - centro[0]) * encolhe, centro[1] + (z - centro[1]) * encolhe];
  });
  const aneis = [[volta, -0.6], [volta, altura - 0.5], [menor, altura]].map(([anel, y]) => anel.map(([x, z]) => [x, y, z]));
  const posicoes = [];
  for (let i = 0; i < volta.length; i++) {
    const j = (i + 1) % volta.length;
    for (let a = 0; a < 2; a++) {
      const [p, q, r, t] = [aneis[a][i], aneis[a][j], aneis[a + 1][j], aneis[a + 1][i]];
      posicoes.push(...p, ...q, ...r, ...p, ...r, ...t);
    }
    posicoes.push(...aneis[2][i], ...aneis[2][j], centro[0], altura, centro[1]);
    posicoes.push(...aneis[0][j], ...aneis[0][i], centro[0], -0.6, centro[1]);
  }
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geometria.computeVertexNormals();
  return geometria;
}

const retangulo = (u1, u2, v1, v2) => [[u1, v1], [u2, v1], [u2, v2], [u1, v2]];

function calcar(projeto, partes) {
  const { largura, dentro, fora, meio, emenda } = medidasDe(projeto);
  const sortear = sorteio(5);
  const vao = 1.4;
  const reserva = dente.comprimento + dente.folga + 0.6;
  const larguraDoMeio = dente.cabeca + 1;
  const fileiras = [
    { v1: dentro + faixaLetras + 0.4, v2: meio - larguraDoMeio - vao },
    { v1: meio - larguraDoMeio, v2: meio + larguraDoMeio, doMeio: true },
    { v1: meio + larguraDoMeio + vao, v2: fora - 4.4 },
  ];

  const fileira = (por, u1, u2, { v1, v2 }) => {
    const total = Math.round((u2 - u1) / sortear(17, 23));
    if (total < 1 || u2 - u1 < 3) return;
    const cortes = Array.from({ length: total - 1 }, (_, i) => u1 + ((u2 - u1) * (i + 1 + sortear(-0.2, 0.2))) / total);
    [u1, ...cortes].forEach((inicio, i) => {
      const fim = i < cortes.length ? cortes[i] - vao : u2;
      por(retangulo(inicio, fim, v1, v2), sortear(0.9, 1.9));
    });
  };

  const roseta = (por, centro, livre) => {
    const maior = largura / 2 - 1.5;
    const aneis = Math.max(1, Math.round((maior - livre) / 7));
    const passo = (maior - livre) / aneis;
    if (passo < 3) return;
    for (let a = 0; a < aneis; a++) {
      const [r1, r2] = [livre + a * passo, livre + (a + 1) * passo - vao];
      const gomos = Math.max(8, Math.round((Math.PI * (r1 + r2)) / 11));
      const fresta = vao / r2 / 2;
      for (let g = 0; g < gomos; g++) {
        const [de, ate] = [(g / gomos) * Math.PI * 2 + fresta, ((g + 1) / gomos) * Math.PI * 2 - fresta];
        const arco = (raio, inicio, fim) => [0, 1, 2].map((i) => inicio + ((fim - inicio) * i) / 2)
          .map((angulo) => [centro + Math.cos(angulo) * raio, centro + Math.sin(angulo) * raio]);
        por([...arco(r1, de, ate), ...arco(r2, ate, de)], sortear(0.9, 1.9));
      }
    }
  };

  for (const { nome, voltas, tipo, relevo } of partes) {
    const por = (pontos, altura) => relevo.push(pedra(pontos.map((ponto) => girar(ponto, voltas)), altura));
    const enfeite = projeto.enfeites.find(({ numero }) => nome === nomeDoLugar(numero));
    if (tipo === 'lado') {
      const e = emenda - 0.6;
      const livre = enfeite.ligado ? enfeite.base / 2 + 1.5 : 0;
      for (const linha of fileiras) {
        const fim = linha.doMeio ? emenda - reserva : e;
        if (livre) {
          fileira(por, -fim, -livre, linha);
          fileira(por, livre, fim, linha);
        } else fileira(por, -fim, fim, linha);
      }
      por(retangulo(-e, e, fora - 3.4, fora - 0.4), alturaDaBorda);
      continue;
    }
    const inicio = emenda + 0.5;
    const espelhos = [(pontos) => pontos, (pontos) => pontos.map(([u, v]) => [v, u])];
    for (const espelho of espelhos) {
      const deste = (pontos, altura) => por(espelho(pontos), altura);
      for (const linha of fileiras) fileira(deste, linha.doMeio ? inicio + 0.5 : inicio, dentro - 0.5, linha);
      const { comprimento: c, pescoco: p, cabeca: h } = dente;
      deste([[emenda - 0.2, meio - p + 0.4], [emenda - c + 0.6, meio - h + 0.8], [emenda - c + 0.6, meio + h - 0.8], [emenda - 0.2, meio + p - 0.4]], 1.4);
    }
    por(retangulo(inicio, fora - 0.4, fora - 3.4, fora - 0.4), alturaDaBorda);
    por(retangulo(fora - 3.4, fora - 0.4, inicio, fora - 3.4 - vao), alturaDaBorda);
    roseta(por, meio, enfeite.ligado ? enfeite.base / 2 + 1 : 5);
  }
}

const nomeDoLugar = (numero) => (numero.length === 2 ? `canto-${numero}` : `lado-${numero}`);

function traco([x1, y1], [x2, y2]) {
  const raio = 0.65;
  const angulo = Math.atan2(y2 - y1, x2 - x1);
  const forma = new THREE.Shape()
    .absarc(x2, y2, raio, angulo - Math.PI / 2, angulo + Math.PI / 2, false)
    .absarc(x1, y1, raio, angulo + Math.PI / 2, angulo + Math.PI * 1.5, false);
  return simples(new THREE.ExtrudeGeometry(forma, { depth: 3.2, bevelEnabled: false, curveSegments: 5 }));
}

function escrever(projeto, partes) {
  const { casa, dentro } = medidasDe(projeto);
  const por = (texto, x, z, voltas) => {
    const letra = mergeGeometries(tracos[texto].flatMap((linhas) => linhas.slice(1).map((ponto, i) => traco(linhas[i], ponto))));
    letra.translate(-2, -3, -0.5).rotateX(-Math.PI / 2).rotateY(voltas * Math.PI).translate(x, 0, z);
    partes.find(({ pontos }) => contem(pontos, x, z)).letras.push(letra);
  };
  const linha = dentro + faixaLetras / 2;
  for (let i = 0; i < 8; i++) {
    const lugar = (i - 3.5) * casa;
    por('abcdefgh'[i], lugar, linha, 0);
    por('abcdefgh'[i], lugar, -linha, 1);
    por(String(i + 1), -linha, -lugar, 0);
    por(String(i + 1), linha, -lugar, 1);
  }
}

export function posicoesDosPes(projeto) {
  const { meio } = medidasDe(projeto);
  return ['a1', 'h1', 'a8', 'h8'].map((numero) => new THREE.Vector3(lugares[numero][0] * meio, 0, lugares[numero][1] * meio));
}

export function montarMoldura(projeto) {
  const { espessura } = projeto.moldura;
  const deBaixo = contornos(projeto, beirada.avanco);
  const partes = contornos(projeto).map((parte) => ({ ...parte, corpo: [], relevo: [], letras: [] }));
  const circulo = ({ x, z }) => new THREE.Path().absarc(x, -z, furo.raio, 0, Math.PI * 2, true);
  const dosEnfeites = projeto.enfeites.filter(({ ligado, usarBase }) => ligado && usarBase)
    .map((enfeite) => posicaoDoEnfeite(enfeite, projeto));
  const dosPes = posicoesDosPes(projeto);
  const fundo = -espessura - beirada.altura;

  partes.forEach(({ pontos, corpo }, i) => {
    const meus = (furos) => furos.filter(({ x, z }) => contem(pontos, x, z)).map(circulo);
    const [emCima, embaixo] = [meus(dosEnfeites), meus(dosPes)];
    const topoDoPe = fundo + furo.naMoldura;
    corpo.push(placa(deBaixo[i].pontos, embaixo, fundo, -espessura));
    corpo.push(placa(pontos, embaixo, -espessura - 0.4, embaixo.length ? topoDoPe : -furo.naMoldura));
    if (embaixo.length) corpo.push(placa(pontos, [], topoDoPe - 0.4, -furo.naMoldura));
    corpo.push(placa(pontos, emCima, -furo.naMoldura - 0.4, 0));
  });
  calcar(projeto, partes);
  escrever(projeto, partes);
  return partes.map(({ nome, corpo, relevo, letras }) => (
    { nome, corpo: mergeGeometries(corpo), relevo: mergeGeometries(relevo), letras: mergeGeometries(letras) }
  ));
}

export function montarPe({ moldura }, doMeio = false) {
  const altura = moldura.alturaPes + (doMeio ? beirada.altura : 0);
  const perfil = [[13, 0], [15, 1.2], [20.5, 7], [21, 9], [20, 11], [13, altura - 7], [18, altura - 2], [18, altura]];
  const topo = doMeio ? [[0, altura]] : [[furo.raio, altura], [furo.raio, altura - furo.naBase], [0, altura - furo.naBase]];
  return torno([[0, 0], ...perfil, ...topo], 72);
}

export const pino = () => simples(new THREE.CylinderGeometry(furo.raio - 0.2, furo.raio - 0.2, furo.naBase + furo.naMoldura - 0.4, 32));
