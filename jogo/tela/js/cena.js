import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const corUltima = '#e8590c';
const corXeque = '#d6293e';
const corDoDia = '#dfe3e4';
const corDaNoite = '#08090b';
const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const suave = (t) => t * t * (3 - 2 * t);
const girar = (graus) => THREE.MathUtils.degToRad(graus);

const corNaTela = (cor) => new THREE.Color(cor).multiplyScalar(0.8).addScalar(0.012);

export async function criarCena(area, aoTocar) {
  const [dados, arquivo] = await Promise.all([
    fetch('/pecas/pecas.json').then((resposta) => resposta.json()),
    fetch('/pecas/pecas.bin').then((resposta) => resposta.arrayBuffer()),
  ]);
  const { casa, chao: alturaDoChao, lado } = dados;

  const formas = dados.formas.map(({ escala, pontos, indices, posicao, normal, indice }) => {
    const geometria = new THREE.BufferGeometry();
    geometria.setAttribute('position', new THREE.BufferAttribute(new Int16Array(arquivo, posicao, pontos * 4), 4, true));
    geometria.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(arquivo, normal, pontos * 4), 4, true));
    geometria.setIndex(new THREE.BufferAttribute(new Uint32Array(arquivo, indice, indices), 1));
    geometria.computeBoundingSphere();
    return { geometria, escala };
  });

  const renderizador = new THREE.WebGLRenderer({ antialias: true });
  renderizador.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderizador.shadowMap.enabled = true;
  renderizador.shadowMap.autoUpdate = false;
  area.append(renderizador.domElement);

  const cena = new THREE.Scene();
  const fundo = new THREE.Color(corDoDia);
  cena.background = fundo;
  cena.fog = new THREE.Fog(fundo, 5000, 9000);
  const camera = new THREE.PerspectiveCamera(35, 1, 5, 6000);
  const controles = new OrbitControls(camera, renderizador.domElement);
  controles.enableDamping = true;
  controles.maxPolarAngle = Math.PI / 2 - 0.05;
  controles.minDistance = 160;
  controles.maxDistance = 2400;

  const alcance = lado * 0.85;
  const sol = new THREE.DirectionalLight('#ffffff', 2.5);
  sol.position.set(alcance * 0.9, alcance * 1.8, alcance * 0.9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096);
  sol.shadow.bias = -0.0005;
  sol.shadow.normalBias = 0.6;
  Object.assign(sol.shadow.camera, { left: -alcance, right: alcance, top: alcance, bottom: -alcance, near: 1, far: alcance * 5 });
  const contraluz = new THREE.DirectionalLight('#dbe8ff', 0.8);
  contraluz.position.set(-300, 250, -350);
  const ceu = new THREE.HemisphereLight('#ffffff', '#8d9696', 1.05);
  const rasante = new THREE.DirectionalLight('#e8efff', 0);
  rasante.position.set(-260, 70, 300);
  cena.add(ceu, sol, contraluz, rasante);

  const chao = new THREE.Mesh(
    new THREE.PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.16 }),
  );
  chao.position.y = alturaDoChao - 0.1;
  chao.receiveShadow = true;
  cena.add(chao);

  let desenhar = true;
  const redesenhar = () => { desenhar = true; };
  const refazerSombra = () => { renderizador.shadowMap.needsUpdate = true; };
  const animacoes = new Map();

  function animar(chave, duracao, passo) {
    if (semMovimento) duracao = 0;
    animacoes.set(chave, { inicio: performance.now(), duracao, passo });
    redesenhar();
  }

  const posicaoDaCasa = (nome) => new THREE.Vector3(
    (nome.charCodeAt(0) - 100.5) * casa, 0, (4.5 - Number(nome[1])) * casa,
  );

  function malhaDe(forma, material) {
    const malha = new THREE.Mesh();
    vestir(malha, forma);
    malha.material = material;
    malha.castShadow = true;
    malha.receiveShadow = true;
    cena.add(malha);
    return malha;
  }

  function vestir(malha, forma) {
    malha.geometry = formas[forma].geometria;
    malha.scale.setScalar(formas[forma].escala);
  }

  function montarTabuleiro() {
    const { espessura, claras, escuras, moldura, enfeites } = dados;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(casa * 8, espessura - 0.6, casa * 8).translate(0, -espessura / 2 - 0.3, 0),
      new THREE.MeshStandardMaterial({ color: corNaTela(moldura.cor), roughness: 0.7 }),
    );
    const casas = new THREE.InstancedMesh(
      new THREE.BoxGeometry(casa, 1.2, casa).translate(0, -0.6, 0),
      new THREE.MeshStandardMaterial({ roughness: 0.65 }),
      64,
    );
    const matriz = new THREE.Matrix4();
    for (let i = 0; i < 64; i++) {
      const [coluna, linha] = [i % 8, Math.floor(i / 8)];
      matriz.setPosition((coluna - 3.5) * casa, 0, (3.5 - linha) * casa);
      casas.setMatrixAt(i, matriz);
      casas.setColorAt(i, corNaTela((coluna + linha) % 2 ? claras : escuras));
    }
    casas.receiveShadow = true;
    cena.add(base, casas);

    const material = (cor, roughness) => new THREE.MeshStandardMaterial({ color: corNaTela(cor), roughness });
    const corpo = material(moldura.cor, 0.8);
    const relevo = material(moldura.cor, 0.55);
    relevo.color.lerp(new THREE.Color('#ffffff'), 0.035);
    malhaDe(moldura.corpo, corpo);
    malhaDe(moldura.relevo, relevo);
    malhaDe(moldura.letras, material(moldura.corLetras, 0.7));
    for (const { x, z } of moldura.pes) malhaDe(moldura.pe, corpo).position.set(x, alturaDoChao, z);
    const corEnfeites = material(moldura.corEnfeites, 0.55);
    for (const { x, z, giro, forma } of enfeites) {
      const malha = malhaDe(forma, corEnfeites);
      malha.position.set(x, 0, z);
      malha.rotation.y = girar(giro);
    }
  }
  montarTabuleiro();

  const materiais = {
    w: new THREE.MeshStandardMaterial({ roughness: 0.55 }),
    b: new THREE.MeshStandardMaterial({ roughness: 0.5 }),
  };
  const pecas = new Map();
  let times = { w: 1, b: 2 };

  function modeloDe({ id, cor, dama }) {
    const time = times[cor];
    const [primeira, segunda] = time === 1 ? [1, 2] : [8, 7];
    const lugar = dama ? `d${primeira}` : id[0] + ('18'.includes(id[1]) ? primeira : segunda);
    return dados.pecas.find((peca) => peca.time === time && peca.casa === lugar);
  }

  function lugarDe({ cor, casa: nome, fora }) {
    if (nome) return posicaoDaCasa(nome);
    const sinal = cor === 'b' ? 1 : -1;
    const [fileira, vaga] = [Math.floor(fora / 8), fora % 8];
    return new THREE.Vector3(sinal * (lado / 2 + 45 + fileira * 62), alturaDoChao, sinal * (3.5 - vaga) * casa);
  }

  function mostrar(estado, animado) {
    for (const peca of estado) {
      let malha = pecas.get(peca.id);
      const modelo = modeloDe(peca);
      if (!malha) {
        malha = malhaDe(modelo.forma, materiais[peca.cor]);
        malha.userData = { id: peca.id };
        pecas.set(peca.id, malha);
      }
      const { userData } = malha;
      const destino = lugarDe(peca);
      const giro = girar((peca.cor === 'w' ? 180 : 0) + modelo.giro);
      userData.trocarForma = () => {
        vestir(malha, modelo.forma);
        malha.rotation.y = giro;
      };
      const mudou = !userData.destino?.equals(destino);
      userData.casa = peca.casa;
      userData.destino = destino;
      if (!mudou || !animado) {
        if (mudou) {
          animacoes.delete(peca.id);
          malha.position.copy(destino);
        }
        if (!animado || !animacoes.has(peca.id)) userData.trocarForma();
        continue;
      }
      const origem = malha.position.clone();
      const caiu = !peca.casa;
      const altura = caiu ? 130 : 26 + origem.distanceTo(destino) * 0.12;
      animar(peca.id, caiu ? 750 : 480, (t) => {
        malha.position.lerpVectors(origem, destino, suave(t));
        malha.position.y += Math.sin(Math.PI * t) * altura;
        if (t === 1) userData.trocarForma();
      });
    }
    refazerSombra();
    redesenhar();
  }

  const marcas = new THREE.Group();
  cena.add(marcas);
  const quadrado = new THREE.PlaneGeometry(casa, casa).rotateX(-Math.PI / 2);
  const ponto = new THREE.CircleGeometry(casa * 0.15, 32).rotateX(-Math.PI / 2);
  const anel = new THREE.RingGeometry(casa * 0.43, casa * 0.49, 64).rotateX(-Math.PI / 2);
  const tinta = (cor, opacity) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity, depthWrite: false });
  const tintas = { ultima: tinta(corUltima, 0.3), xeque: tinta(corXeque, 0.75), jogada: tinta(corUltima, 0.95) };

  function marcar({ selecionada, jogadas = [], ultima = [], xeque }) {
    marcas.clear();
    const por = (geometria, material, nome, y) => {
      const marca = new THREE.Mesh(geometria, material);
      marca.position.copy(posicaoDaCasa(nome)).setY(y);
      marcas.add(marca);
    };
    ultima.forEach((nome) => por(quadrado, tintas.ultima, nome, 0.2));
    if (xeque) por(quadrado, tintas.xeque, xeque, 0.25);
    if (selecionada) por(anel, tintas.jogada, selecionada, 0.35);
    jogadas.forEach(({ casa: nome, captura }) => por(captura ? anel : ponto, tintas.jogada, nome, 0.35));
    redesenhar();
  }

  const raio = new THREE.Raycaster();
  const mesa = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function casasNoPonto({ clientX, clientY }) {
    const caixa = renderizador.domElement.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(
      ((clientX - caixa.left) / caixa.width) * 2 - 1,
      -((clientY - caixa.top) / caixa.height) * 2 + 1,
    ), camera);
    const daPeca = raio.intersectObjects([...pecas.values()], false)[0]?.object.userData.casa;
    const alvo = raio.ray.intersectPlane(mesa, new THREE.Vector3());
    const coluna = alvo ? Math.floor(alvo.x / casa + 4) : -1;
    const linha = alvo ? Math.floor(4 - alvo.z / casa) : -1;
    const dentro = coluna >= 0 && coluna < 8 && linha >= 0 && linha < 8;
    return [daPeca, dentro ? 'abcdefgh'[coluna] + (linha + 1) : null].filter(Boolean);
  }

  let inicio = null;
  const tela = renderizador.domElement;
  tela.addEventListener('pointerdown', ({ clientX, clientY }) => { inicio = [clientX, clientY]; });
  tela.addEventListener('pointerup', (evento) => {
    if (!inicio || evento.button !== 0) return;
    if (Math.hypot(evento.clientX - inicio[0], evento.clientY - inicio[1]) < 5) aoTocar(casasNoPonto(evento));
  });

  const faiscas = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(
      Array.from({ length: 110 }, () => [Math.random() * 900 - 450, Math.random() * 380, Math.random() * 900 - 450]).flat(), 3,
    )),
    new THREE.PointsMaterial({ color: '#ffffff', size: 4, map: brilho(), transparent: true, depthWrite: false }),
  );
  cena.add(faiscas);

  function brilho() {
    const desenho = document.createElement('canvas');
    desenho.width = desenho.height = 32;
    const pincel = desenho.getContext('2d');
    const luz = pincel.createRadialGradient(16, 16, 0, 16, 16, 16);
    luz.addColorStop(0, '#fff');
    luz.addColorStop(1, '#fff0');
    pincel.fillStyle = luz;
    pincel.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(desenho);
  }

  let noite = 0;
  function escurecer(valor) {
    noite = valor;
    const entre = THREE.MathUtils.lerp;
    fundo.set(corDoDia).lerp(new THREE.Color(corDaNoite), noite);
    cena.fog.near = entre(5000, 330, noite);
    cena.fog.far = entre(9000, 900, noite);
    ceu.intensity = entre(1.05, 0.22, noite);
    sol.intensity = entre(2.5, 0.7, noite);
    contraluz.intensity = entre(0.8, 2.4, noite);
    rasante.intensity = entre(0, 6.5, noite);
    faiscas.material.opacity = noite * 0.8;
    faiscas.visible = noite > 0;
  }

  let noInicio = false;
  function poseDoInicio() {
    const t = semMovimento ? 0 : performance.now() / 1000;
    return {
      posicao: new THREE.Vector3(70 + Math.sin(t * 0.13) * 32, 62 + Math.sin(t * 0.17) * 7, 48),
      alvo: new THREE.Vector3(-52 + Math.sin(t * 0.11) * 6, 50, -210),
    };
  }

  function olhar({ posicao, alvo }) {
    camera.position.copy(posicao);
    controles.target.copy(alvo);
    camera.lookAt(alvo);
  }

  function viajar(pose, noiteFinal, duracao, aoChegar) {
    const [posicao, alvo, noiteInicial] = [camera.position.clone(), controles.target.clone(), noite];
    controles.enabled = false;
    animar('camera', duracao, (t) => {
      const final = pose();
      const andado = suave(t);
      olhar({ posicao: posicao.clone().lerp(final.posicao, andado), alvo: alvo.clone().lerp(final.alvo, andado) });
      escurecer(THREE.MathUtils.lerp(noiteInicial, noiteFinal, andado));
      if (t === 1) aoChegar?.();
    });
  }

  function irAoInicio(duracao = 1500) {
    concluirCamera();
    viajar(poseDoInicio, 1, duracao, () => { noInicio = true; });
  }

  function irAoJogo(cor) {
    concluirCamera();
    noInicio = false;
    vista = cor;
    viajar(poseDoJogo, 0, 1700, () => {
      controles.enabled = true;
      enquadrar();
    });
  }

  let vista = 'w';
  function poseDoJogo() {
    const abertura = Math.min(1, camera.aspect / 1.3);
    const sinal = vista === 'w' ? 1 : -1;
    return {
      posicao: new THREE.Vector3(0, (lado * 1.4) / abertura, (sinal * lado * 1.2) / abertura),
      alvo: new THREE.Vector3(0, 0, sinal * 12),
    };
  }

  function enquadrar() {
    animacoes.delete('camera');
    controles.enableDamping = false;
    controles.update();
    controles.enableDamping = true;
    olhar(poseDoJogo());
    controles.update();
    redesenhar();
  }

  function concluirCamera() {
    animacoes.get('camera')?.passo(1);
    animacoes.delete('camera');
  }

  function moverCamera(passo, duracao = 700) {
    concluirCamera();
    const partida = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controles.target));
    const alvo = controles.target.clone();
    animar('camera', duracao, (t) => {
      const giro = partida.clone();
      passo(giro, suave(t), alvo);
      camera.position.setFromSpherical(giro).add(controles.target);
    });
  }

  function virar(cor) {
    if (vista === cor) return;
    vista = cor;
    moverCamera((giro, t, alvo) => {
      giro.theta += Math.PI * t;
      controles.target.set(alvo.x * (1 - 2 * t), alvo.y, alvo.z * (1 - 2 * t));
    });
  }

  function zoom(fator) {
    moverCamera((giro, t) => {
      giro.radius = THREE.MathUtils.clamp(giro.radius * (1 + (fator - 1) * t), controles.minDistance, controles.maxDistance);
    }, 220);
  }

  let largura = 0;
  new ResizeObserver(() => {
    const primeira = !largura;
    largura = area.clientWidth;
    if (!largura || !area.clientHeight) return;
    renderizador.setSize(largura, area.clientHeight);
    camera.aspect = largura / area.clientHeight;
    camera.updateProjectionMatrix();
    if (primeira) irAoInicio(0);
    renderizador.render(cena, camera);
  }).observe(area);

  controles.addEventListener('change', redesenhar);
  controles.addEventListener('start', concluirCamera);
  renderizador.setAnimationLoop(() => {
    const agora = performance.now();
    for (const [chave, { inicio: comeco, duracao, passo }] of animacoes) {
      const t = duracao ? Math.min(1, (agora - comeco) / duracao) : 1;
      passo(Math.max(0, t));
      if (t === 1) animacoes.delete(chave);
      if (chave !== 'camera') refazerSombra();
      desenhar = true;
    }
    if (noInicio) {
      olhar(poseDoInicio());
      faiscas.rotation.y = agora / 60000;
      desenhar = !semMovimento || desenhar;
    } else if (controles.enabled) {
      controles.update();
    }
    if (!desenhar) return;
    desenhar = false;
    renderizador.render(cena, camera);
  });

  return {
    dados,
    mostrar,
    marcar,
    enquadrar() {
      concluirCamera();
      enquadrar();
    },
    irAoInicio,
    irAoJogo,
    virar,
    zoom,
    nomeDe: (peca) => modeloDe(peca).nome,
    pintar(cores) {
      for (const cor of 'wb') materiais[cor].color.copy(corNaTela(cores[cor]));
      redesenhar();
    },
    trocarTimes(novos) { times = novos; },
    vista: () => vista,
    pontoDaCasa(nome) {
      const ponto2d = posicaoDaCasa(nome).project(camera);
      const caixa = tela.getBoundingClientRect();
      return [caixa.left + ((ponto2d.x + 1) / 2) * caixa.width, caixa.top + ((1 - ponto2d.y) / 2) * caixa.height];
    },
  };
}
