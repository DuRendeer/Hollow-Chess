import { app, BrowserWindow, ipcMain, Menu, protocol, session } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarRede } from './rede.js';

const raiz = path.dirname(fileURLToPath(import.meta.url));
const pastas = {
  '/lib/three/': path.join(raiz, 'node_modules/three'),
  '/lib/chess/': path.join(raiz, 'node_modules/chess.js/dist/esm'),
  '/lib/tailwind/': path.join(raiz, 'node_modules/@tailwindcss/browser/dist'),
  '/': path.join(raiz, 'tela'),
};
const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.m4a': 'audio/mp4',
  '.svg': 'image/svg+xml',
};
const seguranca = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:";

protocol.registerSchemesAsPrivileged([
  { scheme: 'jogo', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

async function responder({ url }) {
  const caminho = decodeURIComponent(new URL(url).pathname);
  const prefixo = Object.keys(pastas).find((inicio) => caminho.startsWith(inicio));
  const pasta = pastas[prefixo];
  const arquivo = path.join(pasta, caminho.slice(prefixo.length) || 'index.html');
  if (!arquivo.startsWith(pasta + path.sep)) return new Response(null, { status: 403 });
  try {
    return new Response(await fs.readFile(arquivo), {
      headers: {
        'Content-Type': tipos[path.extname(arquivo)] ?? 'application/octet-stream',
        'Content-Security-Policy': seguranca,
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

function ligarRede() {
  const rede = criarRede((evento) => {
    const [janela] = BrowserWindow.getAllWindows();
    janela?.webContents.send('rede:evento', evento);
  });
  ipcMain.handle('rede:criar', (_, dados) => rede.criar(dados));
  ipcMain.handle('rede:entrar', (_, dados) => rede.entrar(dados));
  ipcMain.on('rede:enviar', (_, mensagem) => rede.enviar(mensagem));
  ipcMain.on('rede:sair', () => rede.sair());
  ipcMain.on('gravar', () => session.defaultSession.flushStorageData());
}

function abrirJanela() {
  const janela = new BrowserWindow({
    width: 1360, height: 860, minWidth: 900, minHeight: 680,
    show: false, backgroundColor: '#08090b', title: 'Hollow Chess', icon: path.join(raiz, 'icone.ico'),
    webPreferences: { preload: path.join(raiz, 'ponte.cjs') },
  });
  janela.once('ready-to-show', () => janela.show());
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.webContents.on('will-navigate', (evento) => evento.preventDefault());
  janela.webContents.on('before-input-event', (evento, { type, key }) => {
    if (type !== 'keyDown' || key !== 'F11') return;
    janela.setFullScreen(!janela.isFullScreen());
    evento.preventDefault();
  });
  janela.loadURL('jogo://xadrez/index.html');
}

if (!app.requestSingleInstanceLock()) app.quit();

app.on('second-instance', () => {
  const [janela] = BrowserWindow.getAllWindows();
  if (janela?.isMinimized()) janela.restore();
  janela?.focus();
});
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('jogo', responder);
  ligarRede();
  abrirJanela();
});
