import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { montarGeometria } from './geometria.js';
import { alturaDoChao, montarMoldura, montarPe, pino, posicaoDoEnfeite, posicoesDosPes } from './moldura.js';
import { montarBase, montarCasa } from './tabuleiro.js';

const corFundo = '#dfe3e4';
const corDestaque = '#e8590c';
const espessuraPadrao = 12;
const camadas = ['corpo', 'relevo', 'letras'];

const suavizar = (geometria) => toCreasedNormals(geometria, Math.PI / 4);

function texturaTexto(texto, { cor, fundo, tamanho = 64 }) {
  const tela = document.createElement('canvas');
  const ctx = tela.getContext('2d');
  const fonte = `600 ${tamanho}px "Segoe UI", system-ui, sans-serif`;
  ctx.font = fonte;
  tela.width = Math.ceil(ctx.measureText(texto).width) + tamanho;
  tela.height = Math.ceil(tamanho * 1.7);
  ctx.font = fonte;
  if (fundo) {
    ctx.fillStyle = fundo;
    ctx.beginPath();
    ctx.roundRect(0, 0, tela.width, tela.height, tamanho * 0.35);
    ctx.fill();
  }
  ctx.fillStyle = cor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, tela.width / 2, tela.height / 2);
  const textura = new THREE.CanvasTexture(tela);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = 8;
  return { textura, proporcao: tela.width / tela.height };
}

export function criarCena(area, { aoSelecionar, aoAbrir }) {
  const renderizador = new THREE.WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderizador.shadowMap.enabled = true;
  area.append(renderizador.domElement);

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(corFundo);
  const camera = new THREE.PerspectiveCamera(35, 1, 5, 6000);
  const controles = new OrbitControls(camera, renderizador.domElement);
  controles.enableDamping = true;
  controles.maxPolarAngle = Math.PI / 2 - 0.02;
  controles.minDistance = 60;
  controles.maxDistance = 2500;

  const sol = new THREE.DirectionalLight('#ffffff', 2.4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0005;
  sol.shadow.normalBias = 0.6;
  const contraluz = new THREE.DirectionalLight('#dbe8ff', 0.9);
  contraluz.position.set(-300, 250, -350);
  cena.add(new THREE.HemisphereLight('#ffffff', '#8d9696', 1.7), sol, sol.target, contraluz);

  const chao = new THREE.Mesh(
    new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.16 }),
  );
  chao.receiveShadow = true;
  cena.add(chao);

  const grupoTabuleiro = new THREE.Group();
  const grupoMoldura = new THREE.Group();
  const grupoPecas = new THREE.Group();
  const grade = new THREE.GridHelper(200, 20, '#8b9698', '#bcc4c6');
  const destaque = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: corDestaque }),
  );
  cena.add(grupoTabuleiro, grupoMoldura, grupoPecas, grade, destaque);

  const itens = new Map();
  let projeto = null;
  let selecionada = null;
  let isolada = false;
  let mostrarNomes = true;
  let desenhar = true;

  const redesenhar = () => { desenhar = true; };

  const corDe = (peca) => (projeto.times[peca.time - 1] ?? projeto.moldura.enfeites).cor;
  const espessura = () => (projeto.moldura.ligada ? projeto.moldura.espessura : espessuraPadrao);
  const ladoTotal = () => {
    const { casa } = projeto.tabuleiro;
    return casa * 8 + (projeto.moldura.ligada ? projeto.moldura.largura * 2 : casa * 0.8);
  };

  const materiais = {
    corpo: new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    relevo: new THREE.MeshStandardMaterial({ roughness: 0.55 }),
    letras: new THREE.MeshStandardMaterial({ roughness: 0.7 }),
  };

  function pintarMoldura() {
    const { cor, corLetras } = projeto.moldura;
    materiais.corpo.color.set(cor);
    materiais.relevo.color.set(cor).lerp(new THREE.Color('#ffffff'), 0.035);
    materiais.letras.color.set(corLetras);
  }

  function desenharMoldura() {
    grupoMoldura.children.forEach(({ geometry }) => geometry.dispose());
    grupoMoldura.clear();
    if (!projeto.moldura.ligada) return;
    pintarMoldura();
    const por = (geometria, material, x = 0, y = 0, z = 0) => {
      const malha = new THREE.Mesh(geometria, material);
      malha.position.set(x, y, z);
      malha.castShadow = true;
      malha.receiveShadow = true;
      grupoMoldura.add(malha);
    };
    for (const parte of montarMoldura(projeto)) {
      for (const camada of camadas) por(parte[camada], materiais[camada]);
    }
    const chaoDaMesa = -alturaDoChao(projeto);
    const pe = suavizar(montarPe(projeto));
    for (const { x, z } of posicoesDosPes(projeto)) por(pe, materiais.corpo, x, chaoDaMesa, z);
    por(suavizar(montarPe(projeto, true)), materiais.corpo, 0, chaoDaMesa, 0);
  }

  function posicaoDe(peca) {
    return peca.time === 3 ? posicaoDoEnfeite(peca, projeto) : posicaoDaCasa(peca.casa);
  }

  function posicaoDaCasa(casa) {
    const tamanho = projeto.tabuleiro.casa;
    const coluna = casa.charCodeAt(0) - 97;
    const linha = Number(casa[1]) - 1;
    return new THREE.Vector3((coluna - 3.5) * tamanho, 0, (3.5 - linha) * tamanho);
  }

  function limparTabuleiro() {
    grupoTabuleiro.traverse((filho) => {
      filho.geometry?.dispose();
      filho.material?.map?.dispose();
      filho.material?.dispose();
    });
    grupoTabuleiro.clear();
  }

  function montarTabuleiro() {
    limparTabuleiro();
    const { casa, corClara, corEscura } = projeto.tabuleiro;
    const { ligada } = projeto.moldura;
    const borda = ligada ? 0 : casa * 0.4;
    const lado = casa * 8 + borda * 2;
    const altura = espessura();

    const moldura = new THREE.Mesh(
      new THREE.BoxGeometry(lado, altura - 0.6, lado).translate(0, -altura / 2 - 0.3, 0),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(corEscura).multiplyScalar(0.45), roughness: 0.7 }),
    );
    moldura.receiveShadow = true;
    moldura.castShadow = true;
    grupoTabuleiro.add(moldura);

    const casas = new THREE.InstancedMesh(
      new THREE.BoxGeometry(casa, 1.2, casa).translate(0, -0.6, 0),
      new THREE.MeshStandardMaterial({ roughness: 0.65 }),
      64,
    );
    const matriz = new THREE.Matrix4();
    for (let i = 0; i < 64; i++) {
      const coluna = i % 8;
      const linha = Math.floor(i / 8);
      matriz.setPosition((coluna - 3.5) * casa, 0, (3.5 - linha) * casa);
      casas.setMatrixAt(i, matriz);
      casas.setColorAt(i, new THREE.Color((coluna + linha) % 2 ? corClara : corEscura));
    }
    casas.receiveShadow = true;
    grupoTabuleiro.add(casas);
    desenharMoldura();
    if (ligada) return;

    for (let i = 0; i < 8; i++) {
      const textos = [
        ['abcdefgh'[i], (i - 3.5) * casa, casa * 4 + borda / 2],
        [String(i + 1), -casa * 4 - borda / 2, (3.5 - i) * casa],
      ];
      for (const [texto, x, z] of textos) {
        const { textura, proporcao } = texturaTexto(texto, { cor: '#eef0ee' });
        const altura = borda * 0.85;
        const plano = new THREE.Mesh(
          new THREE.PlaneGeometry(altura * proporcao, altura).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: textura, transparent: true }),
        );
        plano.position.set(x, -0.4, z);
        grupoTabuleiro.add(plano);
      }
    }
  }

  function atualizarPlaca(item) {
    const { peca, medidas } = item;
    if (item.textoPlaca !== peca.nome) {
      item.placa?.material.map.dispose();
      item.placa?.material.dispose();
      item.placa?.removeFromParent();
      item.placa = null;
      item.textoPlaca = peca.nome;
      if (peca.nome) {
        const { textura, proporcao } = texturaTexto(peca.nome, { cor: '#ffffff', fundo: 'rgba(24,30,32,0.86)' });
        item.placa = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, depthTest: false }));
        item.placa.scale.set(11 * proporcao, 11, 1);
        item.placa.renderOrder = 10;
        item.placa.raycast = () => {};
        item.grupo.add(item.placa);
      }
    }
    if (item.placa) {
      item.placa.position.y = (medidas?.y ?? peca.altura) + 11;
      item.placa.visible = mostrarNomes && !isolada;
    }
  }

  function posicionar() {
    for (const [id, item] of itens) {
      const { peca, grupo, malha } = item;
      const sozinha = isolada && id === selecionada;
      const noLugar = peca.time !== 3 || (projeto.moldura.ligada && peca.ligado);
      grupo.visible = isolada ? sozinha : noLugar;
      grupo.position.copy(sozinha ? new THREE.Vector3() : posicaoDe(peca));
      const frente = peca.time === 1 && !sozinha ? 180 : 0;
      malha.rotation.y = THREE.MathUtils.degToRad(frente + (sozinha ? 0 : peca.giro));
      atualizarPlaca(item);
    }
    grupoTabuleiro.visible = !isolada;
    grupoMoldura.visible = !isolada;
    grade.visible = isolada;
    chao.position.y = isolada ? -0.3 : -(projeto.moldura.ligada ? alturaDoChao(projeto) : espessuraPadrao) - 0.1;

    const item = itens.get(selecionada);
    destaque.visible = Boolean(item?.grupo.visible) && !isolada;
    if (item) {
      const raio = item.peca.time === 3 ? Math.min(item.peca.base / 2, 19) + 3 : projeto.tabuleiro.casa * 0.47;
      destaque.scale.set(raio, 1, raio);
      destaque.position.copy(posicaoDe(item.peca)).setY(0.3);
    }
    redesenhar();
  }

  function ajustarSol() {
    const alcance = isolada ? 130 : ladoTotal() * 0.705;
    sol.position.set(alcance * 0.9, alcance * 1.8, alcance * 1.6);
    Object.assign(sol.shadow.camera, { left: -alcance, right: alcance, top: alcance, bottom: -alcance, near: 1, far: alcance * 5 });
    sol.shadow.camera.updateProjectionMatrix();
  }

  function enquadrar() {
    const abertura = Math.min(1, camera.aspect / 1.25);
    if (isolada) {
      const item = itens.get(selecionada);
      const altura = item.medidas?.y ?? item.peca.altura;
      const largura = Math.max(item.medidas?.x ?? 0, item.medidas?.z ?? 0);
      const distancia = (Math.max(altura, largura) * 2.6 + 40) / abertura;
      controles.target.set(0, altura / 2, 0);
      camera.position.set(distancia * 0.35, altura / 2 + distancia * 0.3, distancia * 0.89);
    } else {
      const casa = ladoTotal() / 8.8;
      controles.target.set(0, 0, casa * 0.1);
      camera.position.set((casa * 1.6) / abertura, (casa * 9) / abertura, (casa * 11.3) / abertura);
    }
    ajustarSol();
    controles.update();
    redesenhar();
  }

  function criarItem(peca) {
    const malha = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.55 }));
    malha.castShadow = true;
    malha.receiveShadow = true;
    malha.userData.id = peca.id;
    const grupo = new THREE.Group();
    grupo.add(malha);
    grupoPecas.add(grupo);
    const item = { peca, grupo, malha, pedido: 0, medidas: null, erro: null };
    itens.set(peca.id, item);
    return item;
  }

  async function atualizarPeca(peca, versao) {
    const item = itens.get(peca.id) ?? criarItem(peca);
    item.peca = peca;
    item.versao = versao;
    const pedido = ++item.pedido;
    let resultado;
    let erro = null;
    if (!item.medidas && peca.arquivo) {
      item.malha.geometry = (await montarGeometria({ ...peca, arquivo: null })).geometria;
      pintar();
      posicionar();
    }
    try {
      resultado = await montarGeometria(peca, versao);
    } catch (falha) {
      erro = falha.message || 'Não consegui ler esse arquivo.';
      resultado = await montarGeometria({ ...peca, arquivo: null });
    }
    if (pedido !== item.pedido) {
      resultado.geometria.dispose();
      return;
    }
    item.malha.geometry.dispose();
    item.malha.geometry = resultado.geometria;
    item.medidas = resultado.medidas;
    if (!erro) item.partes = resultado.partes ?? [];
    item.erro = erro;
    pintar();
    posicionar();
  }

  function pintar() {
    for (const { peca, malha } of itens.values()) {
      malha.material.color.set(corDe(peca));
    }
    pintarMoldura();
    redesenhar();
  }

  function paraStl(geometria) {
    const dados = new STLExporter().parse(new THREE.Mesh(geometria.rotateX(Math.PI / 2)), { binary: true });
    geometria.dispose();
    return new Blob([dados], { type: 'model/stl' });
  }

  async function gerarStl(id) {
    const { peca, versao, erro } = itens.get(id);
    if (erro) throw new Error(erro);
    const { geometria } = await montarGeometria(peca, versao, true);
    return paraStl(geometria);
  }

  function gerarStlMoldura() {
    const partes = montarMoldura(projeto).map((parte) => {
      const inteira = mergeGeometries(camadas.map((camada) => parte[camada]));
      return { nome: `moldura-${parte.nome}`, arquivo: paraStl(inteira.center()) };
    });
    return [
      ...partes,
      { nome: 'moldura-pe', arquivo: paraStl(montarPe(projeto)) },
      { nome: 'moldura-apoio-do-meio', arquivo: paraStl(montarPe(projeto, true)) },
      { nome: 'moldura-pino', arquivo: paraStl(pino()) },
    ];
  }

  function gerarStlCasas() {
    const { tabuleiro } = projeto;
    const base = montarBase(tabuleiro, espessura()).map(({ nome, geometria }) => (
      { nome: `tabuleiro-base-${nome}`, arquivo: paraStl(geometria.center()) }
    ));
    return [
      ...base,
      { nome: 'tabuleiro-casa', arquivo: paraStl(montarCasa(tabuleiro, true)) },
      { nome: 'tabuleiro-casa-lisa', arquivo: paraStl(montarCasa(tabuleiro, false)) },
    ];
  }

  const raio = new THREE.Raycaster();
  function pecaNoPonto(evento) {
    const caixa = renderizador.domElement.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(
      ((evento.clientX - caixa.left) / caixa.width) * 2 - 1,
      -((evento.clientY - caixa.top) / caixa.height) * 2 + 1,
    ), camera);
    const malhas = [...itens.values()].filter(({ grupo }) => grupo.visible).map(({ malha }) => malha);
    return raio.intersectObjects(malhas, false)[0]?.object.userData.id ?? null;
  }

  let inicioClique = null;
  renderizador.domElement.addEventListener('pointerdown', (evento) => {
    inicioClique = [evento.clientX, evento.clientY];
  });
  renderizador.domElement.addEventListener('pointerup', (evento) => {
    if (!inicioClique || isolada || evento.button !== 0) return;
    const andou = Math.hypot(evento.clientX - inicioClique[0], evento.clientY - inicioClique[1]);
    const id = andou < 5 && pecaNoPonto(evento);
    if (id) aoSelecionar(id);
  });
  renderizador.domElement.addEventListener('dblclick', (evento) => {
    if (!isolada && pecaNoPonto(evento)) aoAbrir();
  });

  let largura = 0;
  new ResizeObserver(() => {
    const primeira = !largura;
    largura = area.clientWidth;
    if (!largura || !area.clientHeight) return;
    renderizador.setSize(largura, area.clientHeight);
    camera.aspect = largura / area.clientHeight;
    camera.updateProjectionMatrix();
    if (primeira && projeto) enquadrar();
    renderizador.render(cena, camera);
  }).observe(area);

  controles.addEventListener('change', redesenhar);
  renderizador.setAnimationLoop(() => {
    controles.update();
    if (!desenhar) return;
    desenhar = false;
    renderizador.render(cena, camera);
  });

  return {
    async abrir(novoProjeto, versaoDe) {
      projeto = novoProjeto;
      montarTabuleiro();
      enquadrar();
      await Promise.all([...projeto.pecas, ...projeto.enfeites].map((peca) => atualizarPeca(peca, versaoDe(peca.arquivo))));
    },
    atualizarPeca,
    pintar,
    posicionar,
    enquadrar,
    gerarStl,
    gerarStlMoldura,
    gerarStlCasas,
    pecaNoPonto,
    atualizarMoldura() {
      desenharMoldura();
      posicionar();
    },
    atualizarTabuleiro() {
      montarTabuleiro();
      posicionar();
      enquadrar();
    },
    selecionar(id) {
      selecionada = id;
      posicionar();
      if (isolada) enquadrar();
    },
    isolar(valor) {
      isolada = valor;
      posicionar();
      enquadrar();
    },
    nomes(valor) {
      mostrarNomes = valor;
      posicionar();
    },
    info: (id) => itens.get(id),
  };
}
