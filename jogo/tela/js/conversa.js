const $ = (id) => document.getElementById(id);
const frases = ['Boa jogada', 'Xeque!', 'Estou pensando', 'Boa partida', 'Shaw!', 'Git gud!', 'Bapanada!', 'Volte pro banco'];
const tamanhoMaximo = 160;
const quantasGuarda = 100;
const tempoDoRecado = 6000;

const arrumar = (texto) => texto.replace(/[\p{Cc}\s]+/gu, ' ').trim().slice(0, tamanhoMaximo);

export function criarConversa({ enviar, menuAberto, alternarMenu }) {
  let mensagens = [];
  let mesa = null;
  let novas = 0;
  let vendoFrases = false;
  let abriuMenu = false;
  let esperaRecado;

  const podeFalar = () => Boolean(mesa?.ligado && mesa.conversa);

  function criarBalao({ minha, texto, entregue }) {
    const balao = document.createElement('p');
    balao.className = minha ? 'balao ml-auto border-osso/35' : 'balao mr-auto border-transparent bg-osso/12';
    balao.classList.toggle('opacity-50', minha && !entregue);
    balao.textContent = texto;
    return balao;
  }

  function desenhar() {
    $('mensagens').replaceChildren(...mensagens.map(criarBalao));
    const comFrases = podeFalar() && (vendoFrases || !mensagens.length);
    $('mensagens').hidden = comFrases;
    $('frases').hidden = !comFrases;
    $('ver-frases').hidden = !podeFalar() || !mensagens.length;
    $('ver-frases').textContent = vendoFrases ? 'Mensagens' : 'Frases';
    $('mensagens').scrollTop = $('mensagens').scrollHeight;
  }

  function contarNovas() {
    $('novas').hidden = !novas;
    $('novas').textContent = novas === 1 ? '1 mensagem' : `${novas} mensagens`;
  }

  function esconderRecado() {
    clearTimeout(esperaRecado);
    $('recado').hidden = true;
  }

  function guardar(mensagem) {
    mensagens = [...mensagens, mensagem].slice(-quantasGuarda);
    vendoFrases = false;
    desenhar();
  }

  function falar(escrito) {
    const texto = arrumar(escrito);
    if (!texto || !podeFalar()) return false;
    const id = crypto.randomUUID();
    guardar({ id, texto, minha: true, entregue: false });
    enviar({ tipo: 'conversa', id, texto });
    return true;
  }

  function mostrar(atual) {
    mesa = atual;
    $('conversa').hidden = !mesa;
    if (!mesa) return;
    $('texto').disabled = !podeFalar();
    $('mandar').disabled = !podeFalar();
    $('texto').placeholder = !mesa.ligado ? 'Sem conexão' : mesa.conversa ? 'Escreva uma mensagem' : 'O outro jogo não tem chat';
    desenhar();
  }

  function receber({ id, texto }) {
    if (typeof id !== 'string' || typeof texto !== 'string') return;
    enviar({ tipo: 'recebida', id });
    const limpo = arrumar(texto);
    if (!limpo || mensagens.some((mensagem) => mensagem.id === id)) return;
    guardar({ id, texto: limpo, minha: false });
    if (menuAberto()) return;
    novas++;
    contarNovas();
    $('recado-nome').textContent = mesa.nome;
    $('recado-texto').textContent = limpo;
    $('recado').hidden = false;
    clearTimeout(esperaRecado);
    esperaRecado = setTimeout(esconderRecado, tempoDoRecado);
  }

  function confirmar({ id }) {
    const mensagem = mensagens.find((item) => item.minha && item.id === id);
    if (!mensagem || mensagem.entregue) return;
    mensagem.entregue = true;
    desenhar();
  }

  function reenviar() {
    if (!podeFalar()) return;
    for (const { id, texto, minha, entregue } of mensagens) {
      if (minha && !entregue) enviar({ tipo: 'conversa', id, texto });
    }
  }

  function verMensagens() {
    novas = 0;
    contarNovas();
    esconderRecado();
  }

  function limpar() {
    mensagens = [];
    vendoFrases = false;
    abriuMenu = false;
    $('texto').value = '';
    verMensagens();
  }

  function abrir() {
    if (!menuAberto()) {
      alternarMenu();
      abriuMenu = true;
    }
    if (podeFalar()) $('texto').focus({ preventScroll: true });
  }

  function fechar() {
    $('texto').blur();
    if (abriuMenu && menuAberto()) alternarMenu();
    abriuMenu = false;
  }

  $('frases').replaceChildren(...frases.map((frase) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao px-1 text-xs';
    botao.textContent = frase;
    botao.addEventListener('click', () => falar(frase));
    return botao;
  }));
  $('ver-frases').addEventListener('click', () => {
    vendoFrases = !vendoFrases;
    desenhar();
  });
  $('escrever').addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (falar($('texto').value)) $('texto').value = '';
  });
  $('recado').addEventListener('click', abrir);

  return { mostrar, receber, confirmar, reenviar, verMensagens, limpar, abrir, fechar };
}
