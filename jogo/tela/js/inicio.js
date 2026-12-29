const $ = (id) => document.getElementById(id);
const paineis = ['principal', 'criar', 'espera', 'entrar'];
const erros = {
  sumiu: 'Não achei essa partida. Confira o código e se os dois PCs estão na mesma rede.',
  codigo: 'Esse código não é dessa partida.',
  cheia: 'Essa partida já tem dois jogadores.',
  versao: 'Os dois PCs precisam ter a mesma versão do jogo.',
  ocupada: 'Já existe uma partida criada neste PC.',
  falhou: 'O Windows não deixou criar a partida. Veja se o firewall está bloqueando o jogo.',
};

export function criarInicio({ jogar, continuar, retomar, criar, entrar, cancelar, sugestoes }) {
  let tentativa = 0;

  function mostrarPainel(nome) {
    for (const painel of paineis) $(`painel-${painel}`).hidden = painel !== nome;
    const lugar = $(`painel-${nome}`);
    lugar.querySelectorAll('[data-erro]').forEach((erro) => { erro.textContent = ''; });
    lugar.querySelectorAll('[data-nome]').forEach((campo) => { campo.value = sugestoes().nome; });
    lugar.querySelector('input:not([type="radio"]), button:not([hidden])')?.focus({ focusVisible: false });
  }

  function falhar(painel, motivo) {
    $(`painel-${painel}`).querySelector('[data-erro]').textContent = erros[motivo] ?? erros.falhou;
  }

  function mostrarPrincipal() {
    const { temLocal, temRede } = sugestoes();
    $('continuar').hidden = !temLocal;
    $('retomar').hidden = !temRede;
    mostrarPainel('principal');
  }

  function voltar() {
    tentativa++;
    procurando(false);
    cancelar();
    mostrarPrincipal();
  }

  function procurando(ligado) {
    $('entrar').disabled = ligado;
    $('entrar').textContent = ligado ? 'Procurando' : 'Entrar';
  }

  async function esperarJogador(dados) {
    const esta = ++tentativa;
    const { erro, codigo, enderecos } = await criar(dados);
    if (esta !== tentativa) return;
    if (erro) {
      mostrarPainel('criar');
      falhar('criar', erro);
      return;
    }
    $('codigo-criado').textContent = codigo;
    $('enderecos').textContent = enderecos.length ? `Endereço deste PC: ${enderecos.join(' ou ')}` : 'Este PC está sem rede agora.';
    mostrarPainel('espera');
  }

  async function procurarPartida(dados) {
    const esta = ++tentativa;
    procurando(true);
    const { erro } = await entrar(dados);
    if (esta !== tentativa) return;
    procurando(false);
    if (erro) falhar('entrar', erro);
  }

  $('continuar').addEventListener('click', continuar);
  $('jogar').addEventListener('click', jogar);
  $('retomar').addEventListener('click', () => {
    const { dono, codigo, endereco, nome } = retomar();
    if (dono) {
      esperarJogador({ nome, codigo });
      return;
    }
    mostrarPainel('entrar');
    $('codigo').value = codigo;
    $('endereco').value = endereco;
    procurarPartida({ nome, codigo, endereco });
  });
  $('ir-criar').addEventListener('click', () => {
    const { times } = sugestoes();
    $('lado-w').textContent = times.w;
    $('lado-b').textContent = times.b;
    mostrarPainel('criar');
  });
  $('ir-entrar').addEventListener('click', () => mostrarPainel('entrar'));
  $('sair-do-jogo').addEventListener('click', () => close());
  document.querySelectorAll('[data-voltar]').forEach((botao) => botao.addEventListener('click', voltar));

  $('painel-criar').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    esperarJogador({ nome: formulario.querySelector('[data-nome]').value.trim(), cor: formulario.elements.lado.value });
  });
  $('codigo').addEventListener('input', ({ target }) => { target.value = target.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  $('painel-entrar').addEventListener('submit', (evento) => {
    evento.preventDefault();
    const [codigo, endereco] = [$('codigo').value, $('endereco').value.trim()];
    if (codigo.length !== 4) {
      evento.currentTarget.querySelector('[data-erro]').textContent = 'O código tem 4 letras.';
      $('codigo').focus();
      return;
    }
    evento.currentTarget.querySelector('[data-erro]').textContent = '';
    procurarPartida({ nome: evento.currentTarget.querySelector('[data-nome]').value.trim(), codigo, endereco });
  });

  const abrir = (aberto) => {
    $('inicio').dataset.aberto = aberto;
    $('inicio').inert = !aberto;
  };
  return {
    voltar,
    abrir() {
      abrir(true);
      mostrarPrincipal();
    },
    fechar() {
      tentativa++;
      procurando(false);
      abrir(false);
    },
  };
}
