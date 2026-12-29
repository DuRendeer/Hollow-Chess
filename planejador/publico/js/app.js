import { criarCena } from './cena.js';
import { fundoDoLado } from './geometria.js';
import { extensaoDe } from './modelos.js';
import { completarProjeto, espacoDoEnfeite, tamanhoDasPartes } from './moldura.js';
import { maiorBloco } from './tabuleiro.js';

const $ = (id) => document.getElementById(id);
const tipos = {
  rei: { nome: 'Rei', simbolo: '♚' },
  dama: { nome: 'Dama', simbolo: '♛' },
  bispo: { nome: 'Bispo', simbolo: '♝' },
  cavalo: { nome: 'Cavalo', simbolo: '♞' },
  torre: { nome: 'Torre', simbolo: '♜' },
  peao: { nome: 'Peão', simbolo: '♟' },
  canto: { nome: 'Canto', simbolo: '◆' },
  lado: { nome: 'Lado', simbolo: '■' },
};
const plurais = { bispo: 'o outro bispo', cavalo: 'o outro cavalo', torre: 'a outra torre', peao: 'os outros peões', canto: 'os outros cantos', lado: 'os outros lados' };
const coresEtapa = { ideia: '#b9c2c4', modelando: '#e0a100', pronta: '#2b8a3e', impressa: '#1c64b0' };
const nomesEtapa = { ideia: 'Ideia', modelando: 'Fazendo', pronta: 'Pronta', impressa: 'Impressa' };
const camposCopiados = ['arquivo', 'modoSvg', 'altura', 'base', 'usarBase', 'alturaBase', 'espessura', 'rotacao', 'giro', 'moverX', 'moverZ', 'afundar', 'partesOcultas'];
const coresDaMoldura = [['mol-cor', 'cor'], ['mol-letras', 'corLetras']];
const chaveCopia = 'xadrez-nao-salvo';
const formatosAceitos = ['svg', 'stl', 'glb', 'obj', '3mf'];

let projeto;
let modelos = new Map();
let atual;
let esperaSalvar;
let esperaAviso;
let pendente = false;

const cena = criarCena($('cena'), {
  aoSelecionar: selecionar,
  aoAbrir: () => mudarVisao('peca'),
});

const tituloDe = ({ tipo, numero }) => tipos[tipo].nome + (plurais[tipo] ? ` ${numero}` : '');
const ehEnfeite = (peca) => peca.time === 3;
const todos = () => [...projeto.pecas, ...projeto.enfeites];
const grupoDe = (time) => projeto.times[time - 1] ?? projeto.moldura.enfeites;
const versaoDe = (arquivo) => modelos.get(arquivo) ?? 0;

async function api(rota, opcoes) {
  const resposta = await fetch(`/api/${rota}`, opcoes);
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro);
  return dados;
}

function avisar(texto) {
  $('aviso-geral').textContent = texto;
  $('aviso-geral').hidden = false;
  clearTimeout(esperaAviso);
  esperaAviso = setTimeout(() => { $('aviso-geral').hidden = true; }, 5000);
}

function mostrarConexao(erro) {
  $('sem-servidor').hidden = !erro;
  if (!erro) return;
  $('sem-servidor').textContent = erro instanceof TypeError
    ? 'O servidor está desligado. Abra o iniciar.bat: o que você mudar fica guardado neste navegador e é salvo quando ele voltar.'
    : `Não consegui salvar no projeto: ${erro.message}. Vou continuar tentando.`;
}

function lerCopia() {
  try {
    return JSON.parse(localStorage.getItem(chaveCopia));
  } catch {
    return null;
  }
}

function guardarCopia(corpo) {
  try {
    localStorage.setItem(chaveCopia, corpo);
  } catch (erro) {
    console.error(erro);
  }
}

async function salvarAgora() {
  clearTimeout(esperaSalvar);
  esperaSalvar = null;
  const corpo = JSON.stringify(projeto);
  const versao = projeto.editadoEm;
  try {
    await api('projeto', { method: 'PUT', body: corpo, keepalive: corpo.length < 30000 });
    mostrarConexao(null);
    if (versao !== projeto.editadoEm) return;
    pendente = false;
    localStorage.removeItem(chaveCopia);
    $('salvo').textContent = 'Salvo';
  } catch (erro) {
    $('salvo').textContent = 'Não salvo';
    mostrarConexao(erro);
  }
}

function salvar() {
  projeto.editadoEm = Math.max(Date.now(), (projeto.editadoEm ?? 0) + 1);
  pendente = true;
  guardarCopia(JSON.stringify(projeto));
  $('salvo').textContent = 'Salvando';
  clearTimeout(esperaSalvar);
  esperaSalvar = setTimeout(salvarAgora, 400);
}

function marcar(grupo, valor) {
  for (const botao of $(grupo).children) botao.setAttribute('aria-pressed', botao.dataset.valor === String(valor));
}

function preencher(id, valor) {
  if (document.activeElement !== $(id)) $(id).value = valor;
}

function criar(marca, classe, texto) {
  const elemento = document.createElement(marca);
  elemento.className = classe;
  if (texto) elemento.textContent = texto;
  return elemento;
}

function mostrarLista() {
  const time = grupoDe(atual.time);
  $('abas-times').replaceChildren(...[...projeto.times, projeto.moldura.enfeites].map(({ id, nome }) => {
    const botao = criar('button', 'min-w-0 truncate', nome || `Time ${id}`);
    botao.dataset.valor = id;
    botao.setAttribute('aria-pressed', id === atual.time);
    return botao;
  }));
  preencher('time-nome', time.nome);
  $('time-cor').value = time.cor;

  $('lista').replaceChildren(...todos().filter((peca) => peca.time === atual.time).map((peca) => {
    const item = criar('li', '');
    const botao = criar('button', 'flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-papel aria-[current=true]:bg-linha/60');
    botao.dataset.id = peca.id;
    botao.setAttribute('aria-current', peca === atual);
    const textos = criar('span', 'min-w-0 flex-1');
    textos.append(
      criar('span', 'block truncate text-sm font-medium', peca.nome || tituloDe(peca)),
      criar('span', 'block truncate text-xs text-apoio', [peca.nome && tituloDe(peca), ehEnfeite(peca) && !peca.ligado ? 'vazio' : peca.arquivo || 'sem modelo'].filter(Boolean).join(', ')),
    );
    const etapa = criar('span', 'size-2.5 shrink-0 rounded-full');
    etapa.style.background = coresEtapa[peca.etapa];
    etapa.title = nomesEtapa[peca.etapa];
    etapa.hidden = ehEnfeite(peca) && !peca.ligado;
    botao.append(criar('span', 'w-6 text-center text-xl leading-none', tipos[peca.tipo].simbolo + '\uFE0E'), textos, etapa);
    item.append(botao);
    return item;
  }));

  const comModelo = projeto.pecas.filter((peca) => peca.arquivo).length;
  const prontas = projeto.pecas.filter((peca) => ['pronta', 'impressa'].includes(peca.etapa)).length;
  $('progresso').textContent = `${comModelo} de 32 com modelo, ${prontas} prontas`;
}

function mostrarArquivos() {
  const nomes = [...modelos.keys()].sort((a, b) => a.localeCompare(b));
  if (atual.arquivo && !modelos.has(atual.arquivo)) nomes.unshift(atual.arquivo);
  $('arquivo').replaceChildren(new Option('Modelo provisório', ''), ...nomes.map((nome) => new Option(nome, nome)));
  $('arquivo').value = atual.arquivo ?? '';
}

function mostrarPainel() {
  const time = grupoDe(atual.time);
  $('peca-titulo').textContent = tituloDe(atual);
  $('peca-local').textContent = `${time.nome || `Time ${time.id}`}, ${ehEnfeite(atual) ? 'na moldura' : `casa ${atual.casa}`}`;
  for (const campo of ['nome', 'ideia', 'altura', 'base', 'alturaBase', 'espessura', 'giro', 'moverX', 'moverZ', 'afundar']) preencher(campo, atual[campo]);
  $('giro-valor').textContent = `${atual.giro}°`;
  $('usarBase').checked = atual.usarBase;
  $('bloco-ligado').hidden = !ehEnfeite(atual);
  $('ligado').checked = Boolean(atual.ligado);
  marcar('etapa', atual.etapa);
  marcar('modoSvg', atual.modoSvg);
  mostrarArquivos();

  const ehSvg = Boolean(atual.arquivo) && extensaoDe(atual.arquivo) === 'svg';
  const temBase = !atual.arquivo || atual.usarBase;
  $('bloco-svg').hidden = !ehSvg;
  $('bloco-rotacao').hidden = !atual.arquivo || ehSvg;
  $('bloco-mover').hidden = !atual.arquivo || !atual.usarBase;
  $('bloco-usar-base').hidden = !atual.arquivo;
  document.querySelector('[data-bloco=base]').hidden = !temBase;
  document.querySelector('[data-bloco=alturaBase]').hidden = !atual.arquivo || !atual.usarBase || ehEnfeite(atual);
  document.querySelector('[data-bloco=espessura]').hidden = !ehSvg || atual.modoSvg !== 'placa';
  $('copiar').hidden = !plurais[atual.tipo];
  $('copiar').textContent = `Usar este modelo para ${plurais[atual.tipo]}`;
  mostrarMedidas();
}

function mostrarPartes() {
  const partes = (atual.arquivo && cena.info(atual.id)?.partes) || [];
  $('bloco-partes').hidden = partes.length < 2;
  $('partes').replaceChildren(...partes.map(({ nome, visivel }) => {
    const rotulo = criar('label', 'flex items-center gap-2 text-sm');
    const marca = criar('input', 'accent-laranja');
    marca.type = 'checkbox';
    marca.checked = visivel;
    marca.dataset.parte = nome;
    rotulo.append(marca, criar('span', 'truncate', nome));
    return rotulo;
  }));
}

function alcanceDe(contorno, giro) {
  const angulo = (giro * Math.PI) / 180;
  const [cos, sen] = [Math.cos(angulo), Math.sin(angulo)];
  return Math.max(...contorno.flatMap(({ x, z }) => [Math.abs(x * cos + z * sen), Math.abs(z * cos - x * sen)]));
}

function alertasDoEnfeite(medidas) {
  const { fora, dentro } = espacoDoEnfeite(atual, projeto);
  const alertas = [];
  const meiaBase = atual.tipo === 'lado' ? Math.min(atual.base, fundoDoLado) / 2 : atual.base / 2;
  if (atual.usarBase && meiaBase > fora) alertas.push(`A base não cabe na moldura. Use até ${Math.floor(fora * 2)} mm ou aumente a moldura.`);
  const passa = alcanceDe(medidas.contorno, atual.giro) - dentro;
  if (passa > 0.1) alertas.push(`Passa ${Math.ceil(passa)} mm por cima das casas.`);
  return alertas;
}

function alertasDaPeca(medidas) {
  const { casa } = projeto.tabuleiro;
  const alcance = alcanceDe(medidas.contorno, atual.giro);
  const passa = alcance - casa / 2;
  if (passa > 0.1) return [`Passa ${Math.ceil(passa)} mm da casa de ${casa} mm e pode bater na peça do lado.`];
  return alcance > casa * 0.425 ? [`Fica apertada na casa de ${casa} mm.`] : [];
}

function mostrarMedidas() {
  mostrarPartes();

  const { medidas, erro } = cena.info(atual.id) ?? {};
  $('erro-arquivo').hidden = !erro;
  $('erro-arquivo').textContent = erro ?? '';
  $('baixar').disabled = !medidas || Boolean(erro);
  if (!medidas) {
    $('medida-final').textContent = 'Carregando o modelo';
    $('alertas').replaceChildren();
    return;
  }

  const mm = (valor) => valor.toFixed(0);
  $('medida-final').textContent = `${mm(medidas.x)} × ${mm(medidas.z)} × ${mm(medidas.y)} mm de altura`;

  const largura = Math.max(medidas.x, medidas.z);
  const alertas = ehEnfeite(atual) ? alertasDoEnfeite(medidas) : alertasDaPeca(medidas);
  if (atual.arquivo && atual.usarBase && medidas.sobraDaBase > atual.base * 0.6) alertas.push('Bem mais larga que a base, pode tombar.');
  if (medidas.y > largura * 3.5) alertas.push('Alta e fina, pode tombar ou quebrar.');
  $('alertas').replaceChildren(...alertas.map((texto) => criar('li', '', texto)));
}

async function redesenharPeca(peca) {
  await cena.atualizarPeca(peca, versaoDe(peca.arquivo));
  if (peca === atual) mostrarMedidas();
}

function selecionar(id) {
  document.activeElement?.blur();
  atual = todos().find((peca) => peca.id === id);
  cena.selecionar(id);
  mostrarLista();
  mostrarPainel();
  document.querySelector(`#lista [data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' });
}

function mudarVisao(visao) {
  marcar('visao', visao);
  cena.isolar(visao === 'peca');
}

async function atualizarModelos() {
  const lista = await api('modelos');
  const novos = new Map(lista.map(({ nome, versao }) => [nome, versao]));
  const mudou = (nome) => novos.get(nome) !== modelos.get(nome);
  const alterados = new Set([...novos.keys(), ...modelos.keys()].filter(mudou));
  modelos = novos;
  if (!alterados.size || !atual) return;
  if (document.activeElement !== $('arquivo')) mostrarArquivos();
  todos().filter((peca) => alterados.has(peca.arquivo)).forEach(redesenharPeca);
}

function usarArquivo(peca, arquivo) {
  if (peca.arquivo !== arquivo) delete peca.partesOcultas;
  peca.arquivo = arquivo;
  if (arquivo && peca.etapa === 'ideia') peca.etapa = 'modelando';
  if (arquivo && ehEnfeite(peca) && !peca.ligado) {
    peca.ligado = true;
    cena.atualizarMoldura();
  }
  salvar();
  mostrarLista();
  if (peca === atual) mostrarPainel();
  return redesenharPeca(peca);
}

async function enviarArquivo(arquivo) {
  if (!arquivo) return;
  if (!formatosAceitos.includes(extensaoDe(arquivo.name))) {
    avisar('Esse formato não serve. Use SVG, STL, GLB, OBJ ou 3MF.');
    return;
  }
  const peca = atual;
  const substituir = peca.arquivo?.toLowerCase() === arquivo.name.toLowerCase() ? 1 : 0;
  try {
    const { nome } = await api(`modelos?nome=${encodeURIComponent(arquivo.name)}&substituir=${substituir}`, { method: 'POST', body: arquivo });
    await atualizarModelos();
    await usarArquivo(peca, nome);
  } catch (erro) {
    avisar(`Não consegui enviar: ${erro.message}`);
  }
}

function nomeStl(peca) {
  const time = grupoDe(peca.time).nome || `time${peca.time}`;
  return [time, tituloDe(peca), peca.nome].filter(Boolean).join('_') + '.stl';
}

async function exportarProntas() {
  const prontas = todos().filter((peca) => peca.etapa === 'pronta' && (!ehEnfeite(peca) || peca.ligado));
  if (!prontas.length) {
    avisar('Nenhuma peça está marcada como Pronta ainda.');
    return;
  }
  $('exportar-todas').disabled = true;
  const falhas = [];
  for (const peca of prontas) {
    try {
      const nome = `${peca.id}_${nomeStl(peca)}`;
      await api(`impressao?nome=${encodeURIComponent(nome)}`, { method: 'POST', body: await cena.gerarStl(peca.id) });
    } catch {
      falhas.push(tituloDe(peca));
    }
  }
  $('exportar-todas').disabled = false;
  const feitas = prontas.length - falhas.length;
  avisar(`${feitas} STL na pasta impressao.${falhas.length ? ` Falhou: ${falhas.join(', ')}.` : ''}`);
}

async function exportarPartes(botao, gerar, resumo) {
  $(botao).disabled = true;
  try {
    const partes = gerar();
    for (const { nome, arquivo } of partes) {
      await api(`impressao?nome=${nome}.stl`, { method: 'POST', body: arquivo });
    }
    avisar(`${partes.length} STL na pasta impressao: ${resumo}`);
  } catch (erro) {
    avisar(`Não consegui gerar os STL: ${erro.message}`);
  }
  $(botao).disabled = false;
}

async function baixarStl() {
  const peca = atual;
  $('baixar').disabled = true;
  $('baixar').textContent = 'Gerando STL';
  try {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await cena.gerarStl(peca.id));
    link.download = nomeStl(peca);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  } catch (erro) {
    avisar(`Não consegui gerar o STL: ${erro.message}`);
  }
  $('baixar').textContent = 'Baixar STL desta peça';
  mostrarMedidas();
}

function copiarParaIguais() {
  const iguais = todos().filter((peca) => peca !== atual && peca.time === atual.time && peca.tipo === atual.tipo);
  const perdidos = iguais.filter((peca) => peca.arquivo && peca.arquivo !== atual.arquivo);
  if (perdidos.length && !confirm(`${perdidos.map(tituloDe).join(', ')} já tem outro modelo. Trocar pelo da ${tituloDe(atual)}?`)) return;
  for (const peca of iguais) {
    for (const campo of camposCopiados) {
      if (atual[campo] === undefined) delete peca[campo];
      else peca[campo] = structuredClone(atual[campo]);
    }
    if (peca.arquivo && peca.etapa === 'ideia') peca.etapa = 'modelando';
    redesenharPeca(peca);
  }
  salvar();
  mostrarLista();
  if (ehEnfeite(atual)) cena.atualizarMoldura();
}

function mostrarTabuleiro() {
  const { tabuleiro: { casa, corClara, corEscura }, moldura } = projeto;
  preencher('tab-casa', casa);
  $('tab-clara').value = corClara;
  $('tab-escura').value = corEscura;
  $('tab-total').textContent = `Área de jogo: ${casa * 8} × ${casa * 8} mm. Base em 9 partes de até ${maiorBloco(casa)} mm.`;
  $('mol-ligada').checked = moldura.ligada;
  $('bloco-moldura').hidden = !moldura.ligada;
  preencher('mol-largura', moldura.largura);
  preencher('mol-espessura', moldura.espessura);
  preencher('mol-pes', moldura.alturaPes);
  for (const [id, campo] of coresDaMoldura) $(id).value = moldura[campo];
  const { total, maior } = tamanhoDasPartes(projeto);
  $('mol-total').textContent = `Total: ${total.toFixed(0)} × ${total.toFixed(0)} mm, em 8 partes de até ${Math.ceil(maior)} mm.`;
}

function ligarNumero(id, destino, campo, depois) {
  $(id).addEventListener('input', (evento) => {
    const valor = evento.target.valueAsNumber;
    if (!evento.target.checkValidity() || Number.isNaN(valor)) return;
    destino()[campo] = valor;
    salvar();
    depois();
  });
  $(id).addEventListener('change', (evento) => { evento.target.value = destino()[campo]; });
}

function ehClara(cor) {
  const [r, g, b] = [1, 3, 5].map((inicio) => parseInt(cor.slice(inicio, inicio + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 127;
}

function inverterCores() {
  const [um, dois] = projeto.times;
  [um.cor, dois.cor] = [dois.cor, um.cor];
  if (ehClara(um.cor) !== ehClara(dois.cor)) {
    for (const time of projeto.times) {
      time.nome = time.nome.replace(/branco|preto/i, ehClara(time.cor) ? 'Branco' : 'Preto');
    }
  }
  salvar();
  mostrarLista();
  mostrarPainel();
  cena.pintar();
}

function ligarEventos() {
  $('abas-times').addEventListener('click', ({ target }) => {
    const time = Number(target.closest('button')?.dataset.valor);
    if (!time || time === atual.time) return;
    const par = atual.id.replace(/^time\d/, `time${time}`);
    selecionar((todos().find((peca) => peca.id === par) ?? todos().find((peca) => peca.time === time)).id);
  });
  $('lista').addEventListener('click', ({ target }) => {
    const id = target.closest('button')?.dataset.id;
    if (id) selecionar(id);
  });
  $('time-nome').addEventListener('input', ({ target }) => {
    grupoDe(atual.time).nome = target.value;
    salvar();
    mostrarLista();
    mostrarPainel();
  });
  $('time-cor').addEventListener('input', ({ target }) => {
    grupoDe(atual.time).cor = target.value;
    salvar();
    cena.pintar();
  });

  $('nome').addEventListener('input', ({ target }) => {
    atual.nome = target.value.trim();
    salvar();
    mostrarLista();
    cena.posicionar();
  });
  $('ideia').addEventListener('input', ({ target }) => {
    atual.ideia = target.value;
    salvar();
  });
  $('etapa').addEventListener('click', ({ target }) => {
    if (!target.dataset.valor) return;
    atual.etapa = target.dataset.valor;
    salvar();
    mostrarLista();
    marcar('etapa', atual.etapa);
  });

  $('arquivo').addEventListener('change', ({ target }) => usarArquivo(atual, target.value || null));
  $('enviar').addEventListener('click', () => $('arquivo-local').click());
  $('arquivo-local').addEventListener('change', ({ target }) => {
    enviarArquivo(target.files[0]);
    target.value = '';
  });
  $('modoSvg').addEventListener('click', ({ target }) => {
    if (!target.dataset.valor) return;
    atual.modoSvg = target.dataset.valor;
    salvar();
    mostrarPainel();
    redesenharPeca(atual);
  });
  $('partes').addEventListener('change', ({ target }) => {
    const marcas = [...$('partes').querySelectorAll('input')];
    if (!marcas.some((marca) => marca.checked)) {
      target.checked = true;
      avisar('Deixe pelo menos uma parte ligada.');
      return;
    }
    atual.partesOcultas = marcas.filter((marca) => !marca.checked).map((marca) => marca.dataset.parte);
    salvar();
    redesenharPeca(atual);
  });
  $('bloco-rotacao').addEventListener('click', ({ target }) => {
    const eixo = target.dataset.virar;
    if (!eixo) return;
    atual.rotacao[eixo] = (atual.rotacao[eixo] + 90) % 360;
    salvar();
    redesenharPeca(atual);
  });

  for (const campo of ['altura', 'base', 'alturaBase', 'espessura', 'moverX', 'moverZ', 'afundar']) {
    ligarNumero(campo, () => atual, campo, () => {
      redesenharPeca(atual);
      if (campo === 'base' && ehEnfeite(atual)) cena.atualizarMoldura();
    });
  }
  $('ligado').addEventListener('change', ({ target }) => {
    atual.ligado = target.checked;
    salvar();
    mostrarLista();
    cena.atualizarMoldura();
  });
  $('usarBase').addEventListener('change', ({ target }) => {
    atual.usarBase = target.checked;
    salvar();
    if (ehEnfeite(atual)) cena.atualizarMoldura();
    mostrarPainel();
    redesenharPeca(atual);
  });
  $('giro').addEventListener('input', ({ target }) => {
    atual.giro = target.valueAsNumber;
    $('giro-valor').textContent = `${atual.giro}°`;
    salvar();
    cena.posicionar();
    mostrarMedidas();
  });

  const atualizarTabuleiro = () => {
    mostrarTabuleiro();
    cena.atualizarTabuleiro();
    mostrarMedidas();
  };
  ligarNumero('tab-casa', () => projeto.tabuleiro, 'casa', atualizarTabuleiro);
  for (const [id, campo] of [['tab-clara', 'corClara'], ['tab-escura', 'corEscura']]) {
    $(id).addEventListener('input', ({ target }) => {
      projeto.tabuleiro[campo] = target.value;
      salvar();
      atualizarTabuleiro();
    });
  }

  for (const [id, campo] of [['mol-largura', 'largura'], ['mol-espessura', 'espessura'], ['mol-pes', 'alturaPes']]) {
    ligarNumero(id, () => projeto.moldura, campo, atualizarTabuleiro);
  }
  for (const [id, campo] of coresDaMoldura) {
    $(id).addEventListener('input', ({ target }) => {
      projeto.moldura[campo] = target.value;
      salvar();
      cena.pintar();
    });
  }
  $('mol-ligada').addEventListener('change', ({ target }) => {
    projeto.moldura.ligada = target.checked;
    salvar();
    atualizarTabuleiro();
  });
  $('exportar-moldura').addEventListener('click', () => {
    exportarPartes('exportar-moldura', cena.gerarStlMoldura, '8 partes da moldura, o pé, o apoio do meio e o pino.');
  });
  $('exportar-casas').addEventListener('click', () => {
    exportarPartes('exportar-casas', cena.gerarStlCasas, '9 partes da base, a casa com pino e a casa lisa.');
  });

  $('visao').addEventListener('click', ({ target }) => target.dataset.valor && mudarVisao(target.dataset.valor));
  $('recentrar').addEventListener('click', cena.enquadrar);
  $('inverter').addEventListener('click', inverterCores);
  $('nomes').addEventListener('change', ({ target }) => cena.nomes(target.checked));
  $('baixar').addEventListener('click', baixarStl);
  $('copiar').addEventListener('click', copiarParaIguais);
  $('exportar-todas').addEventListener('click', exportarProntas);

  let arrastos = 0;
  const mostrarSoltar = (visivel) => {
    $('soltar').hidden = !visivel;
    $('soltar').textContent = `Solte para usar em ${tituloDe(atual)}`;
  };
  addEventListener('dragenter', () => mostrarSoltar(++arrastos > 0));
  addEventListener('dragleave', () => mostrarSoltar(--arrastos > 0));
  addEventListener('dragover', (evento) => evento.preventDefault());
  addEventListener('drop', (evento) => {
    evento.preventDefault();
    arrastos = 0;
    mostrarSoltar(false);
    const { clientX: x, clientY: y } = evento;
    const area = $('cena').getBoundingClientRect();
    const naCena = x > area.left && x < area.right && y > area.top && y < area.bottom;
    const id = naCena && cena.pecaNoPonto(evento);
    if (id && id !== atual.id) selecionar(id);
    enviarArquivo(evento.dataTransfer.files[0]);
  });
  addEventListener('pagehide', () => esperaSalvar && salvarAgora());
}

async function verificarServidor() {
  try {
    await atualizarModelos();
  } catch (erro) {
    mostrarConexao(erro);
    return;
  }
  if (pendente && !esperaSalvar) await salvarAgora();
  else if (!pendente) mostrarConexao(null);
}

async function iniciar() {
  projeto = await api('projeto');
  const copia = lerCopia();
  if (copia?.pecas?.length === 32 && copia.editadoEm > (projeto.editadoEm ?? 0)) {
    projeto = copia;
    pendente = true;
  }
  completarProjeto(projeto);
  await atualizarModelos();
  mostrarTabuleiro();

  const montagem = cena.abrir(projeto, versaoDe);
  ligarEventos();
  selecionar(projeto.pecas[0].id);
  await montagem;
  mostrarMedidas();
  setInterval(verificarServidor, 2000);
}

iniciar().catch((erro) => avisar(`Não abriu: ${erro.message}`));
