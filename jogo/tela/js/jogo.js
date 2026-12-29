import { Chess } from 'chess.js';
import { criarCena } from './cena.js';
import { criarMusica } from './musica.js';

const $ = (id) => document.getElementById(id);
const letras = { K: 'R', Q: 'D', R: 'T', N: 'C' };
const nomesDasCores = { w: 'brancas', b: 'pretas' };
const contraria = { w: 'b', b: 'w' };

const partida = new Chess();
let ajustes = { times: { w: 1, b: 2 }, cores: { w: '#ffffff', b: '#000000' }, virar: false, menu: true, opcoes: true, musica: true, volume: 40 };
let selecionada = null;
let avisado = false;
let esperaAviso;

const musica = criarMusica($('som'), '/musica.m4a');
const cena = await criarCena($('cena'), tocar);

function carregar() {
  const [um, dois] = cena.dados.times;
  ajustes.cores = { w: um.cor, b: dois.cor };
  try {
    const salvo = JSON.parse(localStorage.getItem('xadrez'));
    if (!salvo) return;
    ajustes = { ...ajustes, ...salvo.ajustes };
    salvo.jogadas.forEach((jogada) => partida.move(jogada));
  } catch {
    partida.reset();
  }
}

function salvar() {
  localStorage.setItem('xadrez', JSON.stringify({ ajustes, jogadas: partida.history() }));
}

const timeDe = (cor) => cena.dados.times[ajustes.times[cor] - 1].nome;

function estadoAtual() {
  const pecas = new Map();
  for (const [linha, cor] of [[1, 'w'], [2, 'w'], [7, 'b'], [8, 'b']]) {
    for (const coluna of 'abcdefgh') pecas.set(coluna + linha, { id: coluna + linha, cor, casa: coluna + linha, dama: false });
  }
  const todas = [...pecas.values()];
  const foraDe = { w: 0, b: 0 };
  const mover = (de, para) => {
    const peca = pecas.get(de);
    pecas.delete(de);
    pecas.set(para, peca);
    peca.casa = para;
    return peca;
  };
  for (const jogada of partida.history({ verbose: true })) {
    if (jogada.isCapture() || jogada.isEnPassant()) {
      const casa = jogada.isEnPassant() ? jogada.to[0] + jogada.from[1] : jogada.to;
      const capturada = pecas.get(casa);
      pecas.delete(casa);
      Object.assign(capturada, { casa: null, fora: foraDe[capturada.cor]++ });
    }
    const peca = mover(jogada.from, jogada.to);
    if (jogada.promotion) peca.dama = true;
    const linha = jogada.from[1];
    if (jogada.isKingsideCastle()) mover(`h${linha}`, `f${linha}`);
    if (jogada.isQueensideCastle()) mover(`a${linha}`, `d${linha}`);
  }
  return todas;
}

function avisar(texto) {
  $('aviso').textContent = texto;
  $('aviso').hidden = false;
  clearTimeout(esperaAviso);
  esperaAviso = setTimeout(() => { $('aviso').hidden = true; }, 2600);
}

function resultado() {
  if (partida.isCheckmate()) return ['Xeque-mate', `${timeDe(contraria[partida.turn()])} venceu a partida.`];
  if (partida.isStalemate()) return ['Empate', `${timeDe(partida.turn())} não tem jogada e não está em xeque.`];
  if (partida.isInsufficientMaterial()) return ['Empate', 'Não sobraram peças para dar xeque-mate.'];
  if (partida.isThreefoldRepetition()) return ['Empate', 'A mesma posição se repetiu três vezes.'];
  if (partida.isDraw()) return ['Empate', 'Foram 50 jogadas de cada lado sem captura nem peão andando.'];
  return null;
}

const notacao = (jogada) => jogada.replace(/[KQRN]/g, (letra) => letras[letra]);

function criar(marca, classe, texto) {
  const elemento = document.createElement(marca);
  elemento.className = classe;
  elemento.textContent = texto;
  return elemento;
}

function mostrarMenus() {
  const mostrar = (id, aberto) => {
    $(id).dataset.aberto = aberto;
    $(id).inert = !aberto;
  };
  mostrar('menu', ajustes.menu);
  mostrar('abrir-menu', !ajustes.menu);
  mostrar('opcoes', ajustes.opcoes);
  $('alternar-opcoes').textContent = ajustes.opcoes ? 'Esconder opções' : 'Opções';
  $('alternar-opcoes').setAttribute('aria-expanded', ajustes.opcoes);
}

function alternar(qual) {
  ajustes[qual] = !ajustes[qual];
  mostrarMenus();
  salvar();
}

function mostrarMusica() {
  $('tocar').textContent = ajustes.musica ? 'Pausar' : 'Tocar';
  $('volume').value = ajustes.volume;
  $('volume').style.setProperty('--cheio', `${ajustes.volume}%`);
  $('volume-valor').textContent = `${ajustes.volume}%`;
  musica.ajustar(ajustes.musica, ajustes.volume);
}

function mostrarPainel() {
  const fim = resultado();
  const vez = partida.turn();
  $('situacao').textContent = fim ? fim[0] : `Vez de ${timeDe(vez)}`;
  $('detalhe').textContent = fim ? fim[1] : partida.inCheck() ? 'Rei em xeque!' : `Jogam as ${nomesDasCores[vez]}`;
  $('detalhe').classList.toggle('text-perigo', !fim && partida.inCheck());
  $('vez').textContent = fim ? fim[0] : partida.inCheck() ? `Xeque em ${timeDe(vez)}` : `Vez de ${timeDe(vez)}`;
  for (const cor of 'wb') {
    $(`time-${cor}`).textContent = timeDe(cor);
    if (document.activeElement !== $(`cor-${cor}`)) $(`cor-${cor}`).value = ajustes.cores[cor];
    $(`linha-${cor}`).setAttribute('aria-current', !fim && vez === cor);
  }
  $('virar-sempre').checked = ajustes.virar;

  const jogadas = partida.history();
  $('desfazer').disabled = !jogadas.length;
  $('sem-jogadas').hidden = Boolean(jogadas.length);
  $('jogadas').replaceChildren(...jogadas.flatMap((jogada, i) => {
    const celula = criar('span', i === jogadas.length - 1 ? 'font-semibold text-osso' : '', notacao(jogada));
    return i % 2 ? [celula] : [criar('span', '', `${i / 2 + 1}.`), celula];
  }));
  $('jogadas').parentElement.scrollTop = $('jogadas').scrollHeight;
}

function jogadasDaCasa(casa) {
  const jogadas = partida.moves({ square: casa, verbose: true });
  return jogadas.filter(({ promotion }) => !promotion || promotion === 'q');
}

function marcar() {
  const ultima = partida.history({ verbose: true }).at(-1);
  cena.marcar({
    selecionada,
    jogadas: selecionada ? jogadasDaCasa(selecionada).map((jogada) => (
      { casa: jogada.to, captura: jogada.isCapture() || jogada.isEnPassant() }
    )) : [],
    ultima: ultima ? [ultima.from, ultima.to] : [],
    xeque: partida.inCheck() ? partida.findPiece({ type: 'k', color: partida.turn() })[0] : null,
  });
}

function atualizar(animado = true) {
  cena.mostrar(estadoAtual(), animado);
  marcar();
  mostrarPainel();
  salvar();
  if (ajustes.virar && !resultado()) cena.virar(partida.turn());
  const fim = resultado();
  if (!fim) avisado = false;
  else if (!avisado) {
    avisado = true;
    [$('fim-titulo').textContent, $('fim-texto').textContent] = fim;
    setTimeout(() => { if (resultado()) $('fim').showModal(); }, animado ? 900 : 0);
  }
}

function destinoDoRoque(jogadas, casa) {
  const roque = jogadas.find((jogada) => (
    (jogada.isKingsideCastle() && casa === `h${jogada.from[1]}`)
    || (jogada.isQueensideCastle() && casa === `a${jogada.from[1]}`)
  ));
  return roque?.to;
}

function tocar(casas) {
  if (resultado()) return;
  if (selecionada) {
    const jogadas = jogadasDaCasa(selecionada);
    const possivel = (casa) => jogadas.some(({ to }) => to === casa);
    const destino = casas.find(possivel) ?? casas.map((casa) => destinoDoRoque(jogadas, casa)).find(Boolean);
    if (destino) {
      const { promotion } = jogadas.find(({ to }) => to === destino);
      partida.move({ from: selecionada, to: destino, promotion });
      selecionada = null;
      atualizar();
      if (promotion) avisar('O peão chegou ao fim e virou rainha.');
      return;
    }
  }
  const minhas = casas.filter((casa) => partida.get(casa)?.color === partida.turn());
  const minha = minhas.find((casa) => jogadasDaCasa(casa).length) ?? minhas[0];
  if (minha && minha !== selecionada) {
    selecionada = minha;
    if (!jogadasDaCasa(minha).length) {
      avisar(partida.inCheck() ? 'O rei está em xeque, e essa peça não consegue defender.' : 'Essa peça não tem jogada agora.');
    }
  } else {
    if (selecionada && casas.length && minha !== selecionada) avisar('Essa jogada não pode.');
    else if (!selecionada && casas.some((casa) => partida.get(casa))) avisar(`Agora é a vez de ${timeDe(partida.turn())}.`);
    selecionada = null;
  }
  marcar();
}

function novaPartida() {
  partida.reset();
  selecionada = null;
  atualizar();
  cena.virar('w');
}

function desfazer() {
  if (!partida.undo()) return;
  selecionada = null;
  atualizar();
}

function inverterTimes() {
  ajustes.times = { w: ajustes.times.b, b: ajustes.times.w };
  cena.trocarTimes(ajustes.times);
  atualizar(false);
}

$('nova').addEventListener('click', () => {
  if (partida.history().length && !resultado()) $('confirmar').showModal();
  else novaPartida();
});
$('confirmar').addEventListener('close', () => { if ($('confirmar').returnValue === 'sim') novaPartida(); });
$('fim').addEventListener('close', () => { if ($('fim').returnValue === 'nova') novaPartida(); });
$('desfazer').addEventListener('click', desfazer);
$('fechar').addEventListener('click', () => close());
$('esconder-menu').addEventListener('click', () => {
  alternar('menu');
  $('abrir-menu').focus({ focusVisible: false });
});
$('abrir-menu').addEventListener('click', () => {
  alternar('menu');
  $('esconder-menu').focus({ focusVisible: false });
});
$('tocar').addEventListener('click', () => {
  ajustes.musica = !ajustes.musica;
  mostrarMusica();
  salvar();
});
$('volume').addEventListener('input', ({ target }) => {
  ajustes.volume = target.valueAsNumber;
  mostrarMusica();
  salvar();
});
$('alternar-opcoes').addEventListener('click', () => alternar('opcoes'));
$('inverter').addEventListener('click', inverterTimes);
$('virar').addEventListener('click', () => cena.virar(contraria[cena.vista()]));
$('centralizar').addEventListener('click', cena.enquadrar);
$('mais').addEventListener('click', () => cena.zoom(0.8));
$('menos').addEventListener('click', () => cena.zoom(1.25));
$('virar-sempre').addEventListener('change', ({ target }) => {
  ajustes.virar = target.checked;
  salvar();
  if (ajustes.virar) cena.virar(partida.turn());
});
for (const cor of 'wb') {
  $(`cor-${cor}`).addEventListener('input', ({ target }) => {
    ajustes.cores[cor] = target.value;
    cena.pintar(ajustes.cores);
    salvar();
  });
}
addEventListener('keydown', (evento) => {
  if (document.querySelector('dialog[open]')) return;
  if (evento.key === 'Escape') {
    selecionada = null;
    marcar();
  }
  const tecla = evento.key.toLowerCase();
  if (evento.ctrlKey && tecla === 'z') desfazer();
  if (evento.ctrlKey || evento.altKey || evento.repeat) return;
  if (tecla === 'm') alternar('menu');
  if (tecla === 'o') alternar('opcoes');
});

carregar();
cena.trocarTimes(ajustes.times);
cena.pintar(ajustes.cores);
mostrarMenus();
mostrarMusica();
atualizar(false);
$('carregando').remove();
requestAnimationFrame(() => requestAnimationFrame(() => { document.body.dataset.animado = ''; }));
