import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { carregarFonte, extensaoDe, soPosicoes } from './modelos.js';

export const furo = { raio: 3.1, naBase: 2.6, naMoldura: 5.4 };
export const fundoDoLado = 34;
const limiteSuavizar = 450000;

const nomesDeChao = /floor|ground|platform|pedestal|plinth|backdrop/i;

export function simples(geometria) {
  const solta = geometria.index ? geometria.toNonIndexed() : geometria;
  solta.deleteAttribute('uv');
  return solta;
}

export function placa(pontos, furos, de, ate) {
  const forma = new THREE.Shape(pontos.map(([x, z]) => new THREE.Vector2(x, -z)));
  forma.holes = furos;
  const bloco = new THREE.ExtrudeGeometry(forma, { depth: ate - de, bevelEnabled: false, curveSegments: 24 });
  return simples(bloco.rotateX(-Math.PI / 2).translate(0, de, 0));
}

function volumeDe(geometria) {
  const p = geometria.getAttribute('position').array;
  let soma = 0;
  for (let i = 0; i < p.length; i += 9) {
    soma += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7])
      - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6])
      + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  return soma / 6;
}

function orientar(geometria) {
  if (volumeDe(geometria) >= 0) return geometria;
  const p = geometria.getAttribute('position').array;
  for (let i = 0; i < p.length; i += 9) {
    for (let eixo = 0; eixo < 3; eixo++) {
      [p[i + 3 + eixo], p[i + 6 + eixo]] = [p[i + 6 + eixo], p[i + 3 + eixo]];
    }
  }
  return geometria;
}

function preparar(geometria) {
  const nova = orientar(soPosicoes(geometria));
  geometria.dispose();
  return nova;
}

export function torno(pontos, segmentos = 64) {
  return preparar(new THREE.LatheGeometry(pontos.map(([raio, y]) => new THREE.Vector2(raio, y)), segmentos));
}

function esfera(raio, altura, y, x = 0, z = 0) {
  const geometria = new THREE.SphereGeometry(1, 28, 18);
  geometria.scale(raio, altura, raio).translate(x, y, z);
  return preparar(geometria);
}

function caixa(largura, altura, profundidade, y) {
  return preparar(new THREE.BoxGeometry(largura, altura, profundidade).translate(0, y, 0));
}

const pe = [[0, 0], [1, 0], [1, 0.05], [0.9, 0.09], [0.82, 0.11], [0.8, 0.13], [0.62, 0.17]];

const padroes = {
  peao: () => [
    torno([...pe, [0.42, 0.27], [0.33, 0.42], [0.32, 0.58], [0.56, 0.62], [0.56, 0.65], [0.3, 0.69], [0, 0.69]]),
    esfera(0.5, 0.17, 0.83),
  ],
  torre: () => {
    const partes = [torno([...pe, [0.56, 0.26], [0.5, 0.4], [0.5, 0.66], [0.72, 0.74], [0.72, 0.87], [0, 0.87]])];
    for (let i = 0; i < 6; i++) {
      const inicio = (i * Math.PI) / 3;
      const fim = inicio + Math.PI / 3 - 0.32;
      const setor = new THREE.Shape();
      setor.absarc(0, 0, 0.72, inicio, fim, false);
      setor.absarc(0, 0, 0.46, fim, inicio, true);
      const ameia = new THREE.ExtrudeGeometry(setor, { depth: 0.16, bevelEnabled: false, curveSegments: 10 });
      partes.push(preparar(ameia.rotateX(-Math.PI / 2).translate(0, 0.84, 0)));
    }
    return partes;
  },
  cavalo: () => {
    const contorno = [
      [-0.62, 0.16], [-0.66, 0.36], [-0.58, 0.58], [-0.4, 0.78], [-0.2, 0.89], [-0.12, 0.99], [0.02, 0.9],
      [0.28, 0.83], [0.5, 0.72], [0.78, 0.6], [0.82, 0.52], [0.68, 0.46], [0.46, 0.5], [0.24, 0.49],
      [0.16, 0.45], [0.34, 0.35], [0.5, 0.26], [0.56, 0.16],
    ];
    const cabeca = new THREE.ExtrudeGeometry(new THREE.Shape(contorno.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth: 0.5, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.01, bevelSegments: 2,
    });
    return [torno([...pe, [0.62, 0.2], [0, 0.2]]), preparar(cabeca.translate(0, 0, -0.25).rotateY(-Math.PI / 2))];
  },
  bispo: () => [
    torno([
      ...pe, [0.42, 0.27], [0.31, 0.42], [0.3, 0.54], [0.54, 0.58], [0.54, 0.61], [0.32, 0.64],
      [0.42, 0.7], [0.44, 0.76], [0.38, 0.83], [0.22, 0.9], [0.08, 0.94], [0, 0.94],
    ]),
    esfera(0.12, 0.035, 0.96),
  ],
  dama: () => {
    const partes = [
      torno([
        ...pe, [0.44, 0.27], [0.33, 0.42], [0.32, 0.6], [0.58, 0.64], [0.58, 0.67], [0.36, 0.7],
        [0.44, 0.8], [0.62, 0.9], [0.48, 0.91], [0.2, 0.95], [0, 0.95],
      ]),
      esfera(0.13, 0.035, 0.965),
    ];
    for (let i = 0; i < 8; i++) {
      const angulo = (i * Math.PI) / 4;
      partes.push(esfera(0.1, 0.03, 0.91, Math.cos(angulo) * 0.53, Math.sin(angulo) * 0.53));
    }
    return partes;
  },
  rei: () => [
    torno([
      ...pe, [0.46, 0.27], [0.35, 0.42], [0.34, 0.58], [0.6, 0.62], [0.6, 0.65], [0.38, 0.68],
      [0.44, 0.76], [0.56, 0.85], [0.3, 0.88], [0, 0.89],
    ]),
    caixa(0.14, 0.14, 0.14, 0.93),
    caixa(0.42, 0.045, 0.14, 0.945),
  ],
};

function centralizar(geometria) {
  geometria.computeBoundingBox();
  const { min, max } = geometria.boundingBox;
  return geometria.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
}

function centralizarPeloCorpo(geometria) {
  const posicoes = geometria.getAttribute('position');
  const face = new THREE.Triangle();
  const meio = new THREE.Vector3();
  let [x, z, total] = [0, 0, 0];
  for (let i = 0; i < posicoes.count; i += 3) {
    face.setFromAttributeAndIndices(posicoes, i, i + 1, i + 2);
    const area = face.getArea();
    face.getMidpoint(meio);
    x += meio.x * area;
    z += meio.z * area;
    total += area;
  }
  if (!total) return centralizar(geometria);
  geometria.computeBoundingBox();
  return geometria.translate(-x / total, -geometria.boundingBox.min.y, -z / total);
}

function alturaDe(geometria) {
  geometria.computeBoundingBox();
  return geometria.boundingBox.max.y - geometria.boundingBox.min.y;
}

function placaDoSvg({ formas, limites }, altura, espessura) {
  const escala = altura / (limites.max.y - limites.min.y);
  const geometria = new THREE.ExtrudeGeometry(formas, {
    depth: espessura / escala, bevelEnabled: false, curveSegments: 16,
  });
  return centralizar(preparar(geometria.scale(escala, -escala, escala)));
}

function torneadoDoSvg({ formas, limites }, altura) {
  const fatias = 200;
  const centro = (limites.min.x + limites.max.x) / 2;
  const alturaSvg = limites.max.y - limites.min.y;
  const escala = altura / alturaSvg;
  const raios = new Array(fatias + 1).fill(0);

  for (const forma of formas) {
    const pontos = forma.getPoints(24);
    pontos.forEach((a, i) => {
      const b = pontos[(i + 1) % pontos.length];
      const inicio = ((limites.max.y - Math.max(a.y, b.y)) / alturaSvg) * fatias;
      const fim = ((limites.max.y - Math.min(a.y, b.y)) / alturaSvg) * fatias;
      const primeira = Math.max(0, Math.ceil(inicio - 1e-6));
      const ultima = Math.min(fatias, Math.floor(fim + 1e-6));
      for (let fatia = primeira; fatia <= ultima; fatia++) {
        const y = limites.max.y - (fatia / fatias) * alturaSvg;
        const plano = Math.abs(b.y - a.y) < 1e-9;
        const xs = plano ? [a.x, b.x] : [a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)];
        xs.forEach((x) => { raios[fatia] = Math.max(raios[fatia], Math.abs(x - centro)); });
      }
    });
  }

  const perfil = raios.map((raio, fatia) => [Math.max(raio * escala, 0.05), (fatia / fatias) * altura]);
  return torno([[0, 0], ...perfil, [0, altura]], 96);
}

function partesOcultasDe(peca, partes) {
  if (peca.partesOcultas) return peca.partesOcultas;
  const chao = partes.map(({ nome }) => nome).filter((nome) => nomesDeChao.test(nome));
  return chao.length < partes.length ? chao : [];
}

function malhaImportada(partes, ocultas, altura, rotacao) {
  const visiveis = partes.filter(({ nome }) => !ocultas.includes(nome));
  if (!visiveis.length) throw new Error('Todas as partes estão desligadas. Ligue pelo menos uma.');
  const geometria = mergeGeometries(visiveis.map((parte) => parte.geometria));
  const angulos = [rotacao.x, rotacao.y, rotacao.z].map(THREE.MathUtils.degToRad);
  geometria.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...angulos)));
  const escala = altura / (alturaDe(geometria) || 1);
  return centralizarPeloCorpo(orientar(geometria.scale(escala, escala, escala)));
}

function baseRedonda(diametro, altura, furada) {
  const raio = diametro / 2;
  const chanfro = Math.min(0.8, altura / 3);
  const fundo = furada ? [[0, furo.naBase], [furo.raio, furo.naBase], [furo.raio, 0]] : [[0, 0]];
  return torno([...fundo, [raio, 0], [raio, altura - chanfro], [raio - chanfro, altura], [0, altura]], 96);
}

function baseComprida(comprimento, altura) {
  const [x, z, quina] = [comprimento / 2, Math.min(comprimento, fundoDoLado) / 2, 3];
  const cantos = [[x, z, 0], [-x, z, 1], [-x, -z, 2], [x, -z, 3]];
  const pontos = cantos.flatMap(([cx, cz, quarto]) => [0, 1, 2, 3, 4].map((i) => {
    const angulo = ((quarto + i / 4) * Math.PI) / 2;
    return [cx - Math.sign(cx) * quina + Math.cos(angulo) * quina, cz - Math.sign(cz) * quina + Math.sin(angulo) * quina];
  }));
  const buraco = new THREE.Path().absarc(0, 0, furo.raio, 0, Math.PI * 2, false);
  return preparar(mergeGeometries([placa(pontos, [buraco], 0, furo.naBase), placa(pontos, [], furo.naBase - 0.4, altura)]));
}

function modeloPadrao(peca) {
  const geometria = mergeGeometries(padroes[peca.tipo]());
  const raio = peca.base / 2;
  return geometria.scale(raio, peca.altura / alturaDe(geometria), raio);
}

function poste(altura) {
  const perfil = [
    [0, 0], [9, 0], [9, 1.5], [6, 3.5], [3.4, 6], [2.4, 12], [2.4, altura - 22], [5, altura - 20], [6.5, altura - 17],
    [6.5, altura - 9], [5, altura - 6], [7.5, altura - 5], [4, altura - 2], [1, altura], [0, altura],
  ];
  return torno(perfil, 48);
}

function contornoDe(geometria) {
  const direcoes = 120;
  const p = geometria.getAttribute('position').array;
  const pontos = [];
  for (let i = 0; i < p.length; i += 3) {
    const [x, z] = [p[i], p[i + 2]];
    const direcao = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * direcoes) % direcoes;
    const distancia = x * x + z * z;
    if (!pontos[direcao] || distancia > pontos[direcao].distancia) pontos[direcao] = { x, z, distancia };
  }
  return pontos.filter(Boolean);
}

function finalizar(geometria, sobraDaBase) {
  geometria.computeBoundingBox();
  const tamanho = geometria.boundingBox.getSize(new THREE.Vector3());
  const pequena = geometria.getAttribute('position').count < limiteSuavizar;
  const pronta = pequena ? toCreasedNormals(geometria, Math.PI / 5) : geometria;
  if (!pequena) pronta.computeVertexNormals();
  pronta.computeBoundingBox();
  pronta.computeBoundingSphere();
  return {
    geometria: pronta,
    medidas: { x: tamanho.x, y: tamanho.y, z: tamanho.z, volume: volumeDe(pronta), sobraDaBase, contorno: contornoDe(pronta) },
  };
}

export async function montarGeometria(peca, versao, completo = false) {
  const enfeite = peca.time === 3;
  if (!peca.arquivo && !enfeite) return finalizar(modeloPadrao(peca), 0);

  const fonte = peca.arquivo && await carregarFonte(peca.arquivo, versao, completo);
  const alturaBase = peca.usarBase ? peca.alturaBase : 0;
  const encaixe = Math.min(peca.afundar, alturaBase - 0.5);
  const alturaModelo = Math.max(peca.altura - alturaBase + (peca.usarBase ? encaixe : 0), 1);

  let modelo;
  let partes = [];
  if (!peca.arquivo) modelo = poste(Math.max(alturaModelo, 40));
  else if (extensaoDe(peca.arquivo) !== 'svg') {
    const ocultas = partesOcultasDe(peca, fonte);
    partes = fonte.map(({ nome }) => ({ nome, visivel: !ocultas.includes(nome) }));
    modelo = malhaImportada(fonte, ocultas, alturaModelo, peca.rotacao);
  } else if (peca.modoSvg === 'torneado') modelo = torneadoDoSvg(fonte, alturaModelo);
  else modelo = placaDoSvg(fonte, alturaModelo, peca.espessura);

  if (!peca.usarBase) return { ...finalizar(modelo, 0), partes };

  modelo.computeBoundingBox();
  const { max, min } = modelo.boundingBox;
  const larguraModelo = Math.max(max.x - min.x, max.z - min.z);
  modelo.translate(peca.moverX, alturaBase - encaixe, peca.moverZ);
  const base = peca.tipo === 'lado' ? baseComprida(peca.base, alturaBase) : baseRedonda(peca.base, alturaBase, enfeite);
  return { ...finalizar(mergeGeometries([base, modelo]), larguraModelo - peca.base), partes };
}
