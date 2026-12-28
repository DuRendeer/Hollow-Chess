import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dente, placa, simples } from './moldura.js';

const alturaCasa = 3;
const pino = { lado: 10, altura: 2, folga: 0.2 };
const blocos = [[0, 3], [3, 5], [5, 8]];

function borda([x1, z1], [x2, z2], tipo) {
  if (tipo === 'reta') return [[x1, z1]];
  const comprimento = Math.hypot(x2 - x1, z2 - z1);
  const [dx, dz] = [(x2 - x1) / comprimento, (z2 - z1) / comprimento];
  const folga = tipo === 'vao' ? dente.folga : 0;
  const fundo = tipo === 'vao' ? -dente.comprimento - folga : dente.comprimento;
  const [pescoco, cabeca] = [dente.pescoco + folga, dente.cabeca + folga];
  const pontos = [[0, 0]];
  for (const centro of [comprimento / 4, (comprimento * 3) / 4]) {
    pontos.push([centro - pescoco, 0], [centro - cabeca, fundo], [centro + cabeca, fundo], [centro + pescoco, 0]);
  }
  return pontos.map(([anda, sai]) => [x1 + dx * anda + dz * sai, z1 + dz * anda - dx * sai]);
}

function contornoDoBloco([c1, c2], [l1, l2], casa) {
  const lugar = (n) => (n - 4) * casa;
  const [x1, x2, z1, z2] = [lugar(c1), lugar(c2), lugar(l1), lugar(l2)];
  const cantos = [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
  const tipos = [l1 ? 'vao' : 'reta', c2 < 8 ? 'dente' : 'reta', l2 < 8 ? 'dente' : 'reta', c1 ? 'vao' : 'reta'];
  return cantos.flatMap((canto, i) => borda(canto, cantos[(i + 1) % 4], tipos[i]));
}

function furoQuadrado(x, z) {
  const meio = pino.lado / 2 + pino.folga;
  return new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(x + a * meio, -z + b * meio)));
}

export const maiorBloco = (casa) => casa * 3 + dente.comprimento;

export function montarBase({ casa }, espessura) {
  const topo = -alturaCasa;
  const fundoDoFuro = topo - pino.altura - 0.4;
  return blocos.flatMap((linhas, l) => blocos.map((colunas, c) => {
    const contorno = contornoDoBloco(colunas, linhas, casa);
    const furos = [];
    for (let linha = linhas[0]; linha < linhas[1]; linha++) {
      for (let coluna = colunas[0]; coluna < colunas[1]; coluna++) furos.push(furoQuadrado((coluna - 3.5) * casa, (linha - 3.5) * casa));
    }
    const geometria = mergeGeometries([
      placa(contorno, [], -espessura, fundoDoFuro),
      placa(contorno, furos, fundoDoFuro - 0.4, topo),
    ]);
    return { nome: `linha${l + 1}-coluna${c + 1}`, geometria };
  }));
}

export function montarCasa({ casa }, comPino) {
  const lado = casa - 0.2;
  const partes = [simples(new THREE.BoxGeometry(lado, alturaCasa, lado).translate(0, alturaCasa / 2, 0))];
  if (comPino) {
    const altura = pino.altura + 0.4;
    partes.push(simples(new THREE.BoxGeometry(pino.lado, altura, pino.lado).translate(0, alturaCasa - 0.4 + altura / 2, 0)));
  }
  return mergeGeometries(partes);
}
