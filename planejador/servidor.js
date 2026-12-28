import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarProjeto } from './projeto-inicial.js';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const porta = Number(process.env.PORT) || 4321;
const arquivoProjeto = path.join(raiz, 'projeto.json');
const pastaModelos = path.join(raiz, 'modelos');
const pastaImpressao = path.join(raiz, 'impressao');
const extensoesModelo = ['.svg', '.stl', '.glb', '.obj', '.3mf'];
const limiteUpload = 300 * 1024 * 1024;

const pastasPublicas = {
  '/modelos/': pastaModelos,
  '/lib/three/': path.join(raiz, 'node_modules/three'),
  '/lib/tailwind/': path.join(raiz, 'node_modules/@tailwindcss/browser/dist'),
  '/': path.join(raiz, 'publico'),
};

const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

function responderJson(res, dados, status = 200) {
  res.writeHead(status, { 'Content-Type': tipos['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(dados));
}

async function lerCorpo(req) {
  const partes = [];
  let tamanho = 0;
  for await (const parte of req) {
    tamanho += parte.length;
    if (tamanho > limiteUpload) throw new ErroHttp(413, 'Arquivo maior que 300 MB');
    partes.push(parte);
  }
  return Buffer.concat(partes);
}

async function lerSeExistir(caminho) {
  try {
    return await fs.readFile(caminho);
  } catch (erro) {
    if (erro.code === 'ENOENT') return null;
    throw erro;
  }
}

async function lerProjeto() {
  const conteudo = await lerSeExistir(arquivoProjeto);
  if (conteudo) return JSON.parse(conteudo);
  const novo = criarProjeto();
  await salvarProjeto(novo);
  return novo;
}

async function salvarProjeto(projeto) {
  const temporario = arquivoProjeto + '.tmp';
  await fs.writeFile(temporario, JSON.stringify(projeto, null, 2));
  await fs.rename(temporario, arquivoProjeto);
}

function limparNome(nome, permitidas) {
  const extensao = path.extname(nome).toLowerCase();
  if (!permitidas.includes(extensao)) {
    throw new ErroHttp(400, `Formato não aceito. Use ${permitidas.join(', ')}`);
  }
  const base = path.basename(nome, path.extname(nome))
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return (base || 'modelo') + extensao;
}

async function listarModelos() {
  const nomes = await fs.readdir(pastaModelos).catch(() => []);
  const validos = nomes.filter((nome) => extensoesModelo.includes(path.extname(nome).toLowerCase()));
  return Promise.all(validos.map(async (nome) => {
    const info = await fs.stat(path.join(pastaModelos, nome));
    return { nome, versao: Math.round(info.mtimeMs) };
  }));
}

async function guardarModelo(nomeOriginal, conteudo, substituir) {
  await fs.mkdir(pastaModelos, { recursive: true });
  const nome = limparNome(nomeOriginal, extensoesModelo);
  const { name, ext } = path.parse(nome);
  let destino = nome;
  if (!substituir) {
    for (let numero = 2; ; numero++) {
      const existente = await lerSeExistir(path.join(pastaModelos, destino));
      if (!existente) break;
      if (existente.equals(conteudo)) return destino;
      destino = `${name}-${numero}${ext}`;
    }
  }
  await fs.writeFile(path.join(pastaModelos, destino), conteudo);
  return destino;
}

async function atenderApi(req, res, url) {
  const rota = `${req.method} ${url.pathname}`;

  if (rota === 'GET /api/projeto') return responderJson(res, await lerProjeto());

  if (rota === 'PUT /api/projeto') {
    const projeto = JSON.parse(await lerCorpo(req));
    if (projeto?.pecas?.length !== 32) throw new ErroHttp(400, 'Projeto inválido');
    await salvarProjeto(projeto);
    return responderJson(res, { ok: true });
  }

  if (rota === 'GET /api/modelos') return responderJson(res, await listarModelos());

  if (rota === 'POST /api/modelos') {
    const substituir = url.searchParams.get('substituir') === '1';
    const nome = await guardarModelo(url.searchParams.get('nome') || '', await lerCorpo(req), substituir);
    return responderJson(res, { nome });
  }

  if (rota === 'POST /api/impressao') {
    const nome = limparNome(url.searchParams.get('nome') || '', ['.stl']);
    await fs.mkdir(pastaImpressao, { recursive: true });
    await fs.writeFile(path.join(pastaImpressao, nome), await lerCorpo(req));
    return responderJson(res, { nome });
  }

  throw new ErroHttp(404, 'Rota não encontrada');
}

async function atenderArquivo(res, url) {
  const caminhoUrl = decodeURIComponent(url.pathname);
  const prefixo = Object.keys(pastasPublicas).find((item) => caminhoUrl.startsWith(item));
  const pasta = pastasPublicas[prefixo];
  const alvo = path.resolve(pasta, caminhoUrl.slice(prefixo.length) || 'index.html');
  if (!alvo.startsWith(pasta + path.sep)) throw new ErroHttp(403, 'Acesso negado');

  const conteudo = await lerSeExistir(alvo);
  if (!conteudo) throw new ErroHttp(404, 'Arquivo não encontrado');
  res.writeHead(200, {
    'Content-Type': tipos[path.extname(alvo).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
  });
  res.end(conteudo);
}

function acessoLocal(req) {
  const host = req.headers.host || '';
  const hostLocal = host === `localhost:${porta}` || host === `127.0.0.1:${porta}`;
  const origem = req.headers.origin;
  return hostLocal && (!origem || origem === `http://${host}`);
}

const servidor = http.createServer(async (req, res) => {
  try {
    if (!acessoLocal(req)) throw new ErroHttp(403, 'Acesso só neste computador');
    const url = new URL(req.url, `http://localhost:${porta}`);
    if (url.pathname.startsWith('/api/')) await atenderApi(req, res, url);
    else await atenderArquivo(res, url);
  } catch (erro) {
    if (!erro.status) console.error(erro);
    if (!res.headersSent) responderJson(res, { erro: erro.message }, erro.status || 500);
    else res.end();
  }
});

servidor.on('error', (erro) => {
  if (erro.code === 'EADDRINUSE') console.error(`A porta ${porta} já está em uso. O Xadrez já está aberto?`);
  else console.error(erro);
  process.exit(1);
});

servidor.listen(porta, '127.0.0.1', () => console.log(`Xadrez em http://localhost:${porta}`));
