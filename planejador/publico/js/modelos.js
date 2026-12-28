import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js';

const facesPorParte = 60000;
const receita = 7;
const fontes = new Map();
let fila = Promise.resolve();
let banco;

export const extensaoDe = (nome) => nome.split('.').pop().toLowerCase();

export function soPosicoes(geometria, matriz) {
  const origem = geometria.getAttribute('position');
  const indice = geometria.index;
  const total = indice ? indice.count : origem.count;
  const posicoes = new Float32Array(total * 3);
  const ponto = new THREE.Vector3();
  for (let i = 0; i < total; i++) {
    ponto.fromBufferAttribute(origem, indice ? indice.getX(i) : i);
    if (matriz) ponto.applyMatrix4(matriz);
    ponto.toArray(posicoes, i * 3);
  }
  const nova = new THREE.BufferGeometry();
  nova.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
  return nova;
}

function lerSvg(texto) {
  const { paths } = new SVGLoader().parse(texto);
  const visiveis = paths.filter((caminho) => caminho.userData?.style?.fill !== 'none');
  const base = visiveis.length ? visiveis : paths;
  const escuros = base.filter(({ color }) => Math.min(color.r, color.g, color.b) < 0.95);
  const formas = (escuros.length ? escuros : base)
    .flatMap((caminho) => caminho.toShapes())
    .filter((forma) => Math.abs(THREE.ShapeUtils.area(forma.getPoints(6))) > 1e-6);
  if (!formas.length) throw new Error('Não achei nenhuma forma fechada nesse SVG. Converta textos e linhas em caminhos.');

  const limites = new THREE.Box2();
  formas.forEach((forma) => forma.getPoints(12).forEach((ponto) => limites.expandByPoint(ponto)));
  return { formas, limites };
}

function nomeDaParte(malha) {
  let item = malha;
  while (item && (!item.name || /^(object|mesh)_?\d*$/i.test(item.name))) item = item.parent;
  return (item?.name || 'Parte').replace(/(_\d+)+$/, '').replaceAll('_', ' ');
}

function aliviar(geometria) {
  const posicoes = geometria.getAttribute('position').array;
  geometria.computeBoundingSphere();
  const passo = geometria.boundingSphere.radius / 100000 || 1;
  const arredondadas = posicoes.map((valor) => Math.round(valor / passo) * passo + 0);
  const indices = MeshoptSimplifier.generatePositionRemap(arredondadas, 3);
  const [destinos, total] = MeshoptSimplifier.compactMesh(indices);
  const usadas = new Float32Array(total * 3);
  destinos.forEach((destino, i) => {
    if (destino !== 0xffffffff) usadas.set(posicoes.subarray(i * 3, i * 3 + 3), destino * 3);
  });
  const [menos] = MeshoptSimplifier.simplify(indices, usadas, 3, facesPorParte * 3, 0.02);
  const leve = new THREE.BufferGeometry();
  leve.setAttribute('position', new THREE.BufferAttribute(usadas, 3));
  leve.setIndex(new THREE.BufferAttribute(menos, 1));
  return soPosicoes(leve);
}

function naPose(malha) {
  if (!malha.isSkinnedMesh) return malha.geometry;
  const geometria = malha.geometry.clone();
  const posicoes = geometria.getAttribute('position').clone();
  const ponto = new THREE.Vector3();
  for (let i = 0; i < posicoes.count; i++) posicoes.setXYZ(i, ...malha.getVertexPosition(i, ponto));
  return geometria.setAttribute('position', posicoes);
}

function separarPartes(objeto, completo, matriz) {
  const grupos = new Map();
  objeto.updateMatrixWorld(true);
  objeto.traverse((filho) => {
    if (!filho.isMesh) return;
    const nome = nomeDaParte(filho);
    grupos.set(nome, [...(grupos.get(nome) ?? []), filho]);
  });
  if (!grupos.size) throw new Error('Esse arquivo não tem nenhuma malha 3D.');

  return [...grupos].map(([nome, malhas]) => {
    const inteira = mergeGeometries(malhas.map((malha) => soPosicoes(naPose(malha), malha.matrixWorld)));
    if (matriz) inteira.applyMatrix4(matriz);
    const pesada = !completo && inteira.getAttribute('position').count > facesPorParte * 3;
    return { nome, geometria: pesada ? aliviar(inteira) : inteira };
  });
}

const semMateriais = () => ({ name: 'sem-materiais', loadMaterial: async () => new THREE.MeshBasicMaterial() });

async function lerModelo(extensao, resposta, completo) {
  if (extensao === 'svg') return lerSvg(await resposta.text());
  await MeshoptSimplifier.ready;
  if (extensao === 'obj') return separarPartes(new OBJLoader().parse(await resposta.text()), completo);

  const dados = await resposta.arrayBuffer();
  const deitado = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  if (extensao === 'stl') {
    const malha = new THREE.Mesh(new STLLoader().parse(dados));
    malha.name = 'Modelo';
    return separarPartes(malha, completo, deitado);
  }
  if (extensao === '3mf') return separarPartes(new ThreeMFLoader().parse(dados), completo, deitado);
  const leitor = new GLTFLoader().register(semMateriais);
  return separarPartes((await leitor.parseAsync(dados, '')).scene, completo);
}

async function baixarModelo(arquivo, versao, completo) {
  const resposta = await fetch(`/modelos/${encodeURIComponent(arquivo)}?v=${versao}`);
  if (!resposta.ok) throw new Error(`Não achei ${arquivo} na pasta modelos.`);
  return lerModelo(extensaoDe(arquivo), resposta, completo);
}

function esperar(pedido) {
  return new Promise((resolver, rejeitar) => {
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
  });
}

async function tabela(modo) {
  if (!banco) {
    const pedido = indexedDB.open('xadrez', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('leves');
    banco = esperar(pedido);
  }
  return (await banco).transaction('leves', modo).objectStore('leves');
}

async function lerLeve(arquivo, versao) {
  try {
    const salvo = await esperar((await tabela('readonly')).get(arquivo));
    if (salvo?.versao !== versao || salvo.receita !== receita) return null;
    return salvo.partes.map(({ nome, posicoes }) => {
      const geometria = new THREE.BufferGeometry();
      geometria.setAttribute('position', new THREE.BufferAttribute(posicoes, 3));
      return { nome, geometria };
    });
  } catch {
    return null;
  }
}

async function guardarLeve(arquivo, versao, fonte) {
  const partes = fonte.map(({ nome, geometria }) => ({ nome, posicoes: geometria.getAttribute('position').array }));
  try {
    await esperar((await tabela('readwrite')).put({ versao, receita, partes }, arquivo));
  } catch (erro) {
    console.warn('Não guardei a versão leve:', erro);
  }
}

async function buscarLeve(arquivo, versao) {
  if (extensaoDe(arquivo) === 'svg') return baixarModelo(arquivo, versao, false);
  const pronta = await lerLeve(arquivo, versao);
  if (pronta) return pronta;
  const vez = fila.then(() => baixarModelo(arquivo, versao, false));
  fila = vez.catch(() => {});
  const fonte = await vez;
  guardarLeve(arquivo, versao, fonte);
  return fonte;
}

export function carregarFonte(arquivo, versao, completo) {
  if (completo) return baixarModelo(arquivo, versao, true);
  const guardada = fontes.get(arquivo);
  if (guardada?.versao === versao) return guardada.promessa;
  const promessa = buscarLeve(arquivo, versao);
  fontes.set(arquivo, { versao, promessa });
  return promessa;
}
