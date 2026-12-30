import { Chess } from 'chess.js';
import { criarCena } from './cena.js';
import { criarConversa } from './conversa.js';
import { criarInicio } from './inicio.js';
import { criarMusica } from './musica.js';

const $ = (id) => document.getElementById(id);
const letras = { K: 'R', Q: 'D', R: 'T', N: 'C' };
const nomesDasCores = { w: 'brancas', b: 'pretas' };
const contraria = { w: 'b', b: 'w' };

const partida = new Chess();
let ajustes = { times: { w: 1, b: 2 }, cores: { w: '#ffffff', b: '#000000' }, virar: false, menu: true, opcoes: true, musica: true, volume: 40, nome: '', id: crypto.randomUUID() };
let selecionada = null;
let avisado = false;
let esperaAviso;
let noInicio = true;
let jogadasLocais = [];
let convite = null;
let mesa = null;
let pedidoRecebido = null;

const musica = criarMusica($('som'), '/musica.m4a');
const cena = await criarCena($('cena'), tocar);
const conversa = criarConversa({
  enviar: (mensagem) => rede.enviar(mensagem),
  menuAberto: () => ajustes.menu,
  alternarMenu: () => alternar('menu'),
});

function lerSalvo(chave) {
  try {
    return JSON.parse(localStorage.getItem(chave));
  } catch {
    return null;
  }
}

function refazer(jogadas) {
  const teste = new Chess();
  jogadas.forEach((jogada) => teste.move(jogada));
  return teste;
}

function emAndamento(jogadas) {
  try {
    return jogadas.length > 0 && !refazer(jogadas).isGameOver();
  } catch {
    return false;
  }
}

function carregar() {
  const [um, dois] = cena.dados.times;
  ajustes.cores = { w: um.cor, b: dois.cor };
  const salvo = lerSalvo('xadrez');
  if (!salvo) return;
  ajustes = { ...ajustes, ...salvo.ajustes };
  if (emAndamento(salvo.jogadas)) jogadasLocais = salvo.jogadas;
}

function salvar() {
  if (mesa && !mesa.acabou) {
    const { dono, codigo, endereco, cor, times } = mesa;
    localStorage.setItem('xadrez-rede', JSON.stringify({ dono, codigo, endereco, cor, times, jogadas: partida.history() }));
  } else if (!mesa && !noInicio) {
    jogadasLocais = partida.history();
  }
  localStorage.setItem('xadrez', JSON.stringify({ ajustes, jogadas: jogadasLocais }));
}

const timesDaMesa = () => mesa?.times ?? ajustes.times;
const nomeDoTime = (numero) => cena.dados.times[numero - 1].nome;
const timeDe = (cor) => nomeDoTime(timesDaMesa()[cor]);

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
  mostrar('menu', ajustes.menu && !noInicio);
  mostrar('abrir-menu', !ajustes.menu && !noInicio);
  mostrar('barra', !noInicio);
  mostrar('opcoes', ajustes.opcoes);
  if (ajustes.menu) conversa.verMensagens();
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
  $('tocar-inicio').textContent = ajustes.musica ? 'Pausar música' : 'Tocar música';
  $('volume').value = ajustes.volume;
  $('volume').style.setProperty('--cheio', `${ajustes.volume}%`);
  $('volume-valor').textContent = `${ajustes.volume}%`;
  musica.ajustar(ajustes.musica, ajustes.volume);
}

function mostrarPainel() {
  const fim = resultado() ?? (mesa?.acabou ? ['Partida encerrada', mesa.acabou] : null);
  const vez = partida.turn();
  $('situacao').textContent = fim ? fim[0] : `Vez de ${timeDe(vez)}`;
  const deQuem = !mesa ? `Jogam as ${nomesDasCores[vez]}` : vez === mesa.cor ? 'É a sua vez' : `Esperando ${mesa.nome}`;
  $('detalhe').textContent = fim ? fim[1] : partida.inCheck() ? `Rei em xeque! ${mesa ? deQuem : ''}` : deQuem;
  $('detalhe').classList.toggle('text-perigo', !fim && partida.inCheck());
  $('vez').textContent = fim ? fim[0] : partida.inCheck() ? `Xeque em ${timeDe(vez)}` : `Vez de ${timeDe(vez)}`;
  for (const cor of 'wb') {
    $(`time-${cor}`).textContent = timeDe(cor);
    $(`papel-${cor}`).textContent = mesa ? `${mesa.cor === cor ? 'Você' : mesa.nome}, ${nomesDasCores[cor]}` : cor === 'w' ? 'Brancas, começam' : 'Pretas';
    if (document.activeElement !== $(`cor-${cor}`)) $(`cor-${cor}`).value = ajustes.cores[cor];
    $(`linha-${cor}`).setAttribute('aria-current', !fim && vez === cor);
  }
  $('virar-sempre').checked = ajustes.virar;

  const jogadas = partida.history();
  const parado = Boolean(mesa) && !mesa.ligado;
  $('desfazer').disabled = parado || (mesa ? !mesa.pedido && !quantasDesfaz(mesa.cor) : !jogadas.length);
  $('desfazer').textContent = mesa?.pedido ? 'Cancelar pedido' : 'Desfazer';
  $('nova').disabled = parado || Boolean(mesa && (mesa.pedido || !jogadas.length));
  $('inverter').hidden = Boolean(mesa);
  $('linha-virar').hidden = Boolean(mesa);
  $('ir-inicio').textContent = mesa && !mesa.acabou ? 'Sair da partida' : 'Menu inicial';
  $('conexao').hidden = !parado;
  if (parado) $('conexao').textContent = mesa.acabou ?? 'A conexão caiu. Tentando voltar';
  $('sem-jogadas').hidden = Boolean(jogadas.length);
  $('jogadas').replaceChildren(...jogadas.flatMap((jogada, i) => {
    const celula = criar('span', i === jogadas.length - 1 ? 'font-semibold text-osso' : '', notacao(jogada));
    return i % 2 ? [celula] : [criar('span', '', `${i / 2 + 1}.`), celula];
  }));
  $('jogadas').parentElement.scrollTop = $('jogadas').scrollHeight;
  conversa.mostrar(mesa);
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
  $('aviso').hidden = true;
  salvar();
  rede.gravar();
  if (ajustes.virar && !mesa && !resultado()) cena.virar(partida.turn());
  const fim = resultado();
  if (!fim) avisado = false;
  else if (!avisado) {
    avisado = true;
    [$('fim-titulo').textContent, $('fim-texto').textContent] = fim;
    setTimeout(() => {
      if (!resultado() || noInicio || $('fim').open) return;
      abrirJanela($('fim'));
    }, animado ? 900 : 0);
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
  if (noInicio || resultado()) return;
  if (mesa) {
    if (!mesa.ligado) return;
    if (mesa.pedido) {
      avisar(`Espere ${mesa.nome} responder o seu pedido.`);
      return;
    }
    if (partida.turn() !== mesa.cor) {
      if (casas.some((casa) => partida.get(casa))) avisar(`Agora é a vez de ${mesa.nome}.`);
      return;
    }
  }
  if (selecionada) {
    const jogadas = jogadasDaCasa(selecionada);
    const possivel = (casa) => jogadas.some(({ to }) => to === casa);
    const destino = casas.find(possivel) ?? casas.map((casa) => destinoDoRoque(jogadas, casa)).find(Boolean);
    if (destino) {
      const { promotion } = jogadas.find(({ to }) => to === destino);
      const { san } = partida.move({ from: selecionada, to: destino, promotion });
      if (mesa) rede.enviar({ tipo: 'jogada', numero: partida.history().length, jogada: san });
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

function abrirJanela(janela) {
  const escrevendo = document.activeElement === $('texto');
  janela.returnValue = '';
  janela.showModal();
  if (escrevendo) janela.querySelector('h2').focus();
}

function perguntar(id, textos) {
  const janela = $(id);
  for (const [parte, texto] of Object.entries(textos)) janela.querySelector(`[data-${parte}]`).textContent = texto;
  abrirJanela(janela);
  return new Promise((resolver) => {
    janela.addEventListener('close', () => resolver(janela.returnValue === 'sim'), { once: true });
  });
}

const querReiniciar = () => perguntar('confirmar', {
  titulo: 'Começar outra partida?', texto: 'As jogadas até aqui serão perdidas.', nao: 'Voltar', sim: 'Começar outra',
});

function fecharJanelas() {
  pedidoRecebido = null;
  document.querySelectorAll('dialog[open]').forEach((janela) => janela.close(''));
}

function novaPartida() {
  partida.reset();
  selecionada = null;
  atualizar();
  cena.virar(mesa?.cor ?? 'w');
}

function desfazer(quantas = 1) {
  if (!partida.history().length) return;
  for (let i = 0; i < quantas; i++) partida.undo();
  selecionada = null;
  atualizar();
}

function inverterTimes() {
  ajustes.times = { w: ajustes.times.b, b: ajustes.times.w };
  cena.trocarTimes(ajustes.times);
  atualizar(false);
}

function abrirPartida(jogadas, cor) {
  partida.reset();
  jogadas.forEach((jogada) => partida.move(jogada));
  selecionada = null;
  avisado = false;
  noInicio = false;
  fecharJanelas();
  inicio.fechar();
  cena.trocarTimes(timesDaMesa());
  mostrarMenus();
  cena.irAoJogo(cor ?? (ajustes.virar ? partida.turn() : 'w'));
  atualizar();
}

function irAoInicio() {
  salvar();
  if (mesa) rede.sair();
  noInicio = true;
  mesa = null;
  convite = null;
  selecionada = null;
  partida.reset();
  if (!emAndamento(jogadasLocais)) jogadasLocais = [];
  conversa.limpar();
  fecharJanelas();
  $('conexao').hidden = true;
  $('aviso').hidden = true;
  cena.trocarTimes(ajustes.times);
  cena.mostrar(estadoAtual(), true);
  cena.marcar({});
  mostrarMenus();
  cena.irAoInicio();
  inicio.abrir();
}

async function sairDaPartida() {
  if (mesa && !mesa.acabou) {
    const certeza = resultado() || await perguntar('confirmar', {
      titulo: 'Sair da partida?', texto: `A partida com ${mesa.nome} acaba para os dois.`, nao: 'Continuar jogando', sim: 'Sair',
    });
    if (!certeza || !mesa) return;
    mesa.acabou = 'Você saiu da partida.';
    localStorage.removeItem('xadrez-rede');
  }
  irAoInicio();
}

function quantasDesfaz(cor) {
  const quantas = partida.turn() === cor ? 2 : 1;
  return partida.history().length >= quantas ? quantas : 0;
}

function pedir(oque) {
  if (!mesa.ligado || mesa.pedido || pedidoRecebido) return;
  mesa.pedido = oque;
  selecionada = null;
  marcar();
  mostrarPainel();
  rede.enviar({ tipo: 'pedir', oque, total: partida.history().length });
  avisar(`Pedido enviado. Espere ${mesa.nome} responder.`);
}

function aplicarPedido(oque, cor) {
  mesa.pedido = null;
  fecharJanelas();
  if (oque === 'reiniciar') novaPartida();
  else desfazer(quantasDesfaz(cor));
}

function mandarEstado() {
  rede.enviar({ tipo: 'estado', jogadas: partida.history(), cor: contraria[mesa.cor], times: mesa.times });
}

function acertarEstado() {
  if (mesa.dono) mandarEstado();
  else rede.enviar({ tipo: 'sincronizar' });
}

const aoReceber = {
  estado({ jogadas, cor, times }) {
    if (!convite || convite.dono) return;
    const timesValidos = [times?.w, times?.b].sort().join() === '1,2';
    if (!Array.isArray(jogadas) || !['w', 'b'].includes(cor) || !timesValidos) return;
    refazer(jogadas);
    const comecando = !mesa;
    mesa = { ...convite, cor, times: { w: times.w, b: times.b }, ligado: true, pedido: null };
    if (comecando) {
      abrirPartida(jogadas, cor);
      return;
    }
    partida.reset();
    jogadas.forEach((jogada) => partida.move(jogada));
    selecionada = null;
    fecharJanelas();
    atualizar();
    conversa.reenviar();
  },
  jogada({ numero, jogada }) {
    if (numero !== partida.history().length + 1 || partida.turn() === mesa.cor) {
      acertarEstado();
      return;
    }
    let feita;
    try {
      feita = partida.move(jogada);
    } catch {
      acertarEstado();
      return;
    }
    const pedidoPerdido = mesa.pedido;
    mesa.pedido = null;
    atualizar();
    if (pedidoPerdido) avisar(`${mesa.nome} jogou antes de ver o seu pedido.`);
    if (feita.promotion) avisar(`O peão de ${mesa.nome} virou rainha.`);
  },
  sincronizar() {
    if (mesa.dono) mandarEstado();
  },
  async pedir({ oque, total }) {
    if (!['desfazer', 'reiniciar'].includes(oque) || total !== partida.history().length) return;
    if (mesa.pedido === 'reiniciar' && oque === 'reiniciar') {
      aplicarPedido('reiniciar');
      return;
    }
    if (mesa.pedido) {
      rede.enviar({ tipo: 'resposta', aceito: false });
      return;
    }
    const este = {};
    fecharJanelas();
    pedidoRecebido = este;
    const aceito = await perguntar('pedido', {
      titulo: oque === 'desfazer' ? 'Desfazer a jogada?' : 'Começar outra partida?',
      texto: `${mesa.nome} pediu para ${oque === 'desfazer' ? 'voltar a última jogada' : 'recomeçar do zero'}.`,
      nao: 'Não aceitar',
      sim: 'Aceitar',
    });
    if (pedidoRecebido !== este || !mesa) return;
    pedidoRecebido = null;
    rede.enviar({ tipo: 'resposta', aceito });
    if (aceito) aplicarPedido(oque, contraria[mesa.cor]);
  },
  resposta({ aceito }) {
    if (!mesa.pedido) {
      if (aceito) acertarEstado();
      return;
    }
    if (aceito) {
      aplicarPedido(mesa.pedido, mesa.cor);
      return;
    }
    mesa.pedido = null;
    mostrarPainel();
    avisar(`${mesa.nome} não aceitou o pedido.`);
  },
  cancelar() {
    pedidoRecebido = null;
    $('pedido').close('');
  },
  conversa: conversa.receber,
  recebida: conversa.confirmar,
  sair() {
    perderConexao(`${mesa.nome} saiu da partida.`);
  },
};

function perderConexao(acabou) {
  if (!mesa || mesa.acabou) return;
  if (pedidoRecebido) fecharJanelas();
  Object.assign(mesa, { ligado: false, pedido: null, acabou });
  if (acabou) {
    localStorage.removeItem('xadrez-rede');
    rede.sair();
  }
  selecionada = null;
  marcar();
  mostrarPainel();
}

rede.aoReceber(({ tipo, nome, mensagem, conversa: temConversa }) => {
  if (tipo === 'caiu') perderConexao();
  if (tipo === 'acabou') perderConexao('Essa partida não existe mais no outro PC.');
  if (tipo === 'entrou' && convite) {
    Object.assign(convite, { nome, conversa: temConversa });
    if (!convite.dono) return;
    if (mesa) {
      Object.assign(mesa, { nome, conversa: temConversa, ligado: true });
      mostrarPainel();
    } else {
      mesa = { ...convite, ligado: true, pedido: null };
      abrirPartida(convite.jogadas, convite.cor);
    }
    mandarEstado();
    conversa.reenviar();
  }
  if (tipo === 'mensagem' && Object.hasOwn(aoReceber, mensagem.tipo) && (mesa ? !mesa.acabou : mensagem.tipo === 'estado')) {
    try {
      aoReceber[mensagem.tipo](mensagem);
    } catch (erro) {
      console.error(erro);
    }
  }
});

function temPartidaEmRede() {
  const salva = lerSalvo('xadrez-rede');
  return Boolean(salva) && (!salva.jogadas.length || emAndamento(salva.jogadas));
}

function guardarNome(nome) {
  ajustes.nome = nome;
  salvar();
}

const inicio = criarInicio({
  sugestoes: () => ({
    nome: ajustes.nome,
    times: { w: nomeDoTime(ajustes.times.w), b: nomeDoTime(ajustes.times.b) },
    temLocal: jogadasLocais.length > 0,
    temRede: temPartidaEmRede(),
  }),
  continuar: () => abrirPartida(jogadasLocais),
  async jogar() {
    if (!jogadasLocais.length || await querReiniciar()) abrirPartida([]);
  },
  retomar() {
    convite = lerSalvo('xadrez-rede');
    return { ...convite, nome: ajustes.nome };
  },
  async criar({ nome, cor, codigo }) {
    guardarNome(nome);
    if (!codigo) convite = { dono: true, endereco: '', cor, times: ajustes.times, jogadas: [] };
    const resposta = await rede.criar({ nome, codigo });
    if (convite) convite.codigo = resposta.codigo;
    return resposta;
  },
  entrar({ nome, codigo, endereco }) {
    guardarNome(nome);
    convite = { dono: false, codigo, endereco };
    return rede.entrar({ nome, codigo, endereco, id: ajustes.id });
  },
  cancelar() {
    convite = null;
    rede.sair();
  },
});

async function reiniciar() {
  if (mesa) pedir('reiniciar');
  else if (!partida.history().length || resultado() || await querReiniciar()) novaPartida();
}

function clicarDesfazer() {
  if (!mesa) {
    desfazer();
  } else if (mesa.pedido) {
    mesa.pedido = null;
    rede.enviar({ tipo: 'cancelar' });
    avisar('Pedido cancelado.');
    mostrarPainel();
  } else if (mesa.ligado && quantasDesfaz(mesa.cor)) {
    pedir('desfazer');
  }
}

$('nova').addEventListener('click', reiniciar);
$('fim').addEventListener('close', () => { if ($('fim').returnValue === 'nova' && !mesa?.acabou) reiniciar(); });
$('desfazer').addEventListener('click', clicarDesfazer);
$('ir-inicio').addEventListener('click', sairDaPartida);
$('fechar').addEventListener('click', () => close());
$('esconder-menu').addEventListener('click', () => {
  alternar('menu');
  $('abrir-menu').focus({ focusVisible: false });
});
$('abrir-menu').addEventListener('click', () => {
  alternar('menu');
  $('esconder-menu').focus({ focusVisible: false });
});
for (const id of ['tocar', 'tocar-inicio']) {
  $(id).addEventListener('click', () => {
    ajustes.musica = !ajustes.musica;
    mostrarMusica();
    salvar();
  });
}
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
  if (noInicio && evento.key === 'Escape' && $('painel-principal').hidden) inicio.voltar();
  if (noInicio || document.querySelector('dialog[open]')) return;
  if (evento.target === $('texto')) {
    if (evento.key === 'Escape') conversa.fechar();
    return;
  }
  if (evento.key === 'Enter' && mesa && !evento.repeat && !evento.target.closest('button, input')) {
    evento.preventDefault();
    conversa.abrir();
    return;
  }
  if (evento.key === 'Escape') {
    selecionada = null;
    marcar();
  }
  const tecla = evento.key.toLowerCase();
  if (evento.ctrlKey && tecla === 'z') clicarDesfazer();
  if (evento.ctrlKey || evento.altKey || evento.repeat) return;
  if (tecla === 'm') alternar('menu');
  if (tecla === 'o') alternar('opcoes');
});

carregar();
cena.trocarTimes(ajustes.times);
cena.pintar(ajustes.cores);
mostrarMenus();
mostrarMusica();
cena.mostrar(estadoAtual(), false);
inicio.abrir();
$('carregando').remove();
requestAnimationFrame(() => requestAnimationFrame(() => { document.body.dataset.animado = ''; }));
