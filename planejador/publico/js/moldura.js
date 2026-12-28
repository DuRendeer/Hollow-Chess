import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { furo } from './geometria.js';

const folga = 0.3;
const faixaLetras = 12;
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
  projeto.moldura ??= {
    ligada: true, largura: 50, espessura: 12, desenho: 1,
    cor: '#59656b', corInfeccao: '#f0821e', corVazio: '#111417',
    enfeites: { id: 3, nome: 'Enfeites', cor: '#8b979c' },
  };
  projeto.enfeites ??= [
    ...['a1', 'h1', 'a8', 'h8'].map((numero) => criarEnfeite('canto', numero)),
    ...['branco', 'preto', 'esquerdo', 'direito'].map((numero) => criarEnfeite('lado', numero)),
  ];
  return projeto;
}

function medidasDe({ tabuleiro: { casa }, moldura: { largura, espessura } }) {
  const dentro = casa * 4 + folga;
  return { casa, largura, espessura, dentro, fora: dentro + largura, meio: dentro + largura / 2, emenda: casa * 1.75 };
}

export function tamanhoDasPartes(projeto) {
  const { fora, emenda } = medidasDe(projeto);
  return { total: fora * 2, maior: Math.max(emenda * 2, fora - emenda + dente.comprimento) };
}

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

function contornos(projeto) {
  const { dentro, fora, meio, emenda } = medidasDe(projeto);
  const { comprimento: c, pescoco: p, cabeca: h, folga: f } = dente;
  const e = emenda - 0.1;
  const lado = [
    [-e, dentro], [e, dentro],
    [e, meio - p - f], [e - c - f, meio - h - f], [e - c - f, meio + h + f], [e, meio + p + f],
    [e, fora], [-e, fora],
    [-e, meio + p + f], [-e + c + f, meio + h + f], [-e + c + f, meio - h - f], [-e, meio - p - f],
  ];
  const canto = [
    [emenda, dentro], [dentro, dentro], [dentro, emenda],
    [meio - p, emenda], [meio - h, emenda - c], [meio + h, emenda - c], [meio + p, emenda],
    [fora, emenda], [fora, fora], [emenda, fora],
    [emenda, meio + p], [emenda - c, meio + h], [emenda - c, meio - h], [emenda, meio - p],
  ];
  return [0, 1, 2, 3].flatMap((voltas) => [
    { nome: nomesDosLados[voltas], pontos: lado.map((ponto) => girar(ponto, voltas)) },
    { nome: nomesDosCantos[voltas], pontos: canto.map((ponto) => girar(ponto, voltas)) },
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

export function simples(geometria) {
  const solta = geometria.index ? geometria.toNonIndexed() : geometria;
  solta.deleteAttribute('uv');
  return solta;
}

function bolha(x, z, raio, achatada) {
  return simples(new THREE.SphereGeometry(1, 18, 12).scale(raio, raio * achatada, raio).translate(x, 0, z));
}

function espinho(x, z, raio, altura, inclinacao, direcao) {
  const cone = new THREE.ConeGeometry(raio, altura, 12).translate(0, altura / 2 - 1.5, 0);
  return simples(cone.rotateX(inclinacao).rotateY(direcao).translate(x, 0, z));
}

function tentaculo(pontos, raioInicial) {
  const gomos = 12;
  const aneis = pontos.map(([x, z], i) => {
    const antes = pontos[Math.max(i - 1, 0)];
    const depois = pontos[Math.min(i + 1, pontos.length - 1)];
    const angulo = Math.atan2(depois[1] - antes[1], depois[0] - antes[0]);
    const raio = raioInicial * (1 - i / (pontos.length - 1)) + 0.7;
    return Array.from({ length: gomos }, (_, g) => {
      const volta = (g / gomos) * Math.PI * 2;
      const normal = [-Math.sin(angulo) * Math.cos(volta), Math.sin(volta), Math.cos(angulo) * Math.cos(volta)];
      return { ponto: [x + normal[0] * raio, normal[1] * raio, z + normal[2] * raio], normal };
    });
  });
  const posicoes = [];
  const normais = [];
  const por = (...vertices) => vertices.forEach(({ ponto, normal }) => { posicoes.push(...ponto); normais.push(...normal); });
  for (let i = 0; i < aneis.length - 1; i++) {
    for (let g = 0; g < gomos; g++) {
      const s = (g + 1) % gomos;
      const [a, b, c, d] = [aneis[i][g], aneis[i][s], aneis[i + 1][s], aneis[i + 1][g]];
      por(a, c, b, a, d, c);
    }
  }
  const tampa = (anel, [x, z], virada) => {
    const centro = { ponto: [x, 0, z], normal: [0, 1, 0] };
    for (let g = 0; g < gomos; g++) {
      const [a, b] = [anel[g], anel[(g + 1) % gomos]];
      if (virada) por(centro, b, a);
      else por(centro, a, b);
    }
  };
  tampa(aneis[0], pontos[0], false);
  tampa(aneis.at(-1), pontos.at(-1), true);
  const geometria = new THREE.BufferGeometry();
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
  geometria.setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3));
  return geometria;
}

const usados = (projeto) => projeto.enfeites.filter(({ ligado }) => ligado);

function enfeitar(projeto, partes) {
  const { casa, largura, dentro, fora } = medidasDe(projeto);
  const sortear = sorteio(projeto.moldura.desenho);
  const reservados = usados(projeto).map((enfeite) => {
    const { x, z } = posicaoDoEnfeite(enfeite, projeto);
    return { x, z, raio: Math.max(enfeite.base / 2, 5) + 1.5 };
  });

  const parteDe = (x, z, raio) => {
    const distancia = Math.max(Math.abs(x), Math.abs(z));
    if (distancia - raio < dentro + faixaLetras || distancia + raio > fora - 1) return null;
    if (reservados.some((r) => Math.hypot(x - r.x, z - r.z) < r.raio + raio)) return null;
    const parte = partes.find(({ pontos }) => contem(pontos, x, z));
    const inteiro = parte && Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6)
      .every((a) => contem(parte.pontos, x + Math.cos(a) * raio, z + Math.sin(a) * raio));
    return inteiro ? parte : null;
  };

  const porBolhas = (x, z) => {
    const grande = sortear(3.5, Math.min(8, (largura - faixaLetras) / 3));
    const lista = [[x, z, grande]];
    for (let i = Math.floor(sortear(3, 8)); i > 0; i--) {
      const angulo = sortear(0, Math.PI * 2);
      const distancia = grande * sortear(0.9, 1.9);
      lista.push([x + Math.cos(angulo) * distancia, z + Math.sin(angulo) * distancia, sortear(1.4, 3.6)]);
    }
    for (const [bx, bz, raio] of lista) parteDe(bx, bz, raio)?.infeccao.push(bolha(bx, bz, raio, sortear(0.65, 0.95)));
  };

  const porTentaculo = (x, z) => {
    const raio = sortear(2.6, 5);
    const total = Math.floor(sortear(20, 40));
    const sentido = sortear() < 0.5 ? -1 : 1;
    let angulo = sortear(0, Math.PI * 2);
    const parte = parteDe(x, z, raio + 0.7);
    const pontos = [];
    for (let i = 0; parte && i < total && parteDe(x, z, raio * (1 - i / total) + 0.8) === parte; i++) {
      pontos.push([x, z]);
      angulo += sentido * (0.02 + 0.42 * (i / total) ** 2);
      x += Math.cos(angulo) * 2.2;
      z += Math.sin(angulo) * 2.2;
    }
    if (pontos.length < 10) return false;
    parte.vazio.push(tentaculo(pontos, raio * Math.min(1, pontos.length / 16)));
    return true;
  };

  const porEspinho = (x, z) => {
    const raio = sortear(1.6, 2.8);
    const altura = sortear(6, 12);
    parteDe(x, z, raio + 3)?.vazio.push(espinho(x, z, raio, altura, sortear(0, 0.35), sortear(0, Math.PI * 2)));
  };

  const vezes = Math.round((8 * dentro * (largura - faixaLetras)) / 330);
  for (let i = 0; i < vezes; i++) {
    const [x, z] = girar([sortear(-fora, fora), sortear(dentro + faixaLetras, fora)], Math.floor(sortear(0, 4)));
    if (sortear() < 0.5 + z / (casa * 3)) porBolhas(x, z);
    else if (sortear() < 0.25) porEspinho(x, z);
    else for (let tentativa = 0; tentativa < 8 && !porTentaculo(x, z); tentativa++);
  }
}

function traco([x1, y1], [x2, y2]) {
  const raio = 0.65;
  const angulo = Math.atan2(y2 - y1, x2 - x1);
  const forma = new THREE.Shape()
    .absarc(x2, y2, raio, angulo - Math.PI / 2, angulo + Math.PI / 2, false)
    .absarc(x1, y1, raio, angulo + Math.PI / 2, angulo + Math.PI * 1.5, false);
  return simples(new THREE.ExtrudeGeometry(forma, { depth: 1.3, bevelEnabled: false, curveSegments: 5 }));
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

export function placa(pontos, furos, de, ate) {
  const forma = new THREE.Shape(pontos.map(([x, z]) => new THREE.Vector2(x, -z)));
  forma.holes = furos;
  const bloco = new THREE.ExtrudeGeometry(forma, { depth: ate - de, bevelEnabled: false, curveSegments: 24 });
  return simples(bloco.rotateX(-Math.PI / 2).translate(0, de, 0));
}

export function montarMoldura(projeto) {
  const { espessura } = projeto.moldura;
  const partes = contornos(projeto).map((parte) => ({ ...parte, corpo: [], letras: [], infeccao: [], vazio: [] }));
  const furos = usados(projeto).filter(({ usarBase }) => usarBase).map((enfeite) => posicaoDoEnfeite(enfeite, projeto));
  for (const { pontos, corpo } of partes) {
    const meus = furos.filter(({ x, z }) => contem(pontos, x, z))
      .map(({ x, z }) => new THREE.Path().absarc(x, -z, furo.raio, 0, Math.PI * 2, true));
    if (!meus.length) corpo.push(placa(pontos, [], -espessura, 0));
    else corpo.push(placa(pontos, [], -espessura, -furo.naMoldura), placa(pontos, meus, -furo.naMoldura - 0.4, 0));
  }
  escrever(projeto, partes);
  enfeitar(projeto, partes);
  return partes.map(({ nome, corpo, letras, infeccao, vazio }) => {
    const juntar = (lista) => (lista.length ? mergeGeometries(lista) : null);
    return { nome, corpo: juntar(corpo), letras: juntar(letras), infeccao: juntar(infeccao), vazio: juntar(vazio) };
  });
}

export const pino = () => simples(new THREE.CylinderGeometry(furo.raio - 0.2, furo.raio - 0.2, furo.naBase + furo.naMoldura - 0.4, 32));
