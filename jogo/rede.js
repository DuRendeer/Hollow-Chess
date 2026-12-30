import dgram from 'node:dgram';
import net from 'node:net';
import os from 'node:os';
import { randomInt } from 'node:crypto';

const porta = 47853;
const versao = 1;
const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const silencioMaximo = 9000;
const tamanhoMaximo = 100_000;

const esperar = (tempo) => new Promise((resolver) => { setTimeout(resolver, tempo); });
const sortearCodigo = () => Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join('');
const nomeCurto = (nome) => String(nome ?? '').trim().slice(0, 20) || 'Jogador';
const pergunta = (codigo) => `hollow-chess procura ${codigo}`;
const resposta = (codigo) => `hollow-chess aqui ${codigo}`;

const daCasa = ({ address }) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(address);
const redesDoPC = () => Object.entries(os.networkInterfaces())
  .filter(([nome]) => !/vEthernet|VirtualBox|VMware|WSL/i.test(nome))
  .flatMap(([, enderecos]) => enderecos)
  .filter(({ family, internal, address }) => family === 'IPv4' && !internal && !/^(169\.254|192\.168\.56)\./.test(address))
  .sort((a, b) => daCasa(b) - daCasa(a));

function enderecoDeTodos({ address, netmask }) {
  const mascara = netmask.split('.').map(Number);
  return address.split('.').map((parte, i) => Number(parte) | (255 - mascara[i])).join('.');
}

function conversar(soquete, aoReceber, aoFechar) {
  let resto = '';
  let ultimoSinal = Date.now();
  const enviar = (mensagem) => { if (soquete.writable) soquete.write(`${JSON.stringify(mensagem)}\n`); };
  const pulso = setInterval(() => {
    if (Date.now() - ultimoSinal > silencioMaximo) soquete.destroy();
    else if (!soquete.connecting) enviar({ tipo: 'vivo' });
  }, 2500);

  soquete.setEncoding('utf8');
  soquete.setNoDelay(true);
  soquete.on('error', () => {});
  soquete.on('close', () => {
    clearInterval(pulso);
    aoFechar();
  });
  soquete.on('data', (texto) => {
    ultimoSinal = Date.now();
    const linhas = (resto + texto).split('\n');
    resto = linhas.pop();
    if (resto.length > tamanhoMaximo) soquete.destroy();
    for (const linha of linhas) {
      if (soquete.destroyed) return;
      try {
        const mensagem = JSON.parse(linha);
        if (typeof mensagem?.tipo !== 'string') throw new Error('mensagem sem tipo');
        if (mensagem.tipo !== 'vivo') aoReceber(mensagem);
      } catch {
        soquete.destroy();
      }
    }
  });
  return { enviar, fechar: () => soquete.end() };
}

function procurar(codigo) {
  return new Promise((resolver) => {
    const soquete = dgram.createSocket('udp4');
    let repetir;
    let prazo;
    const terminar = (endereco) => {
      clearInterval(repetir);
      clearTimeout(prazo);
      soquete.removeAllListeners('message');
      soquete.close(() => resolver(endereco));
    };
    const perguntar = () => {
      for (const destino of new Set([...redesDoPC().map(enderecoDeTodos), '255.255.255.255', '127.0.0.1'])) {
        soquete.send(pergunta(codigo), porta, destino, () => {});
      }
    };
    soquete.on('error', () => {});
    soquete.on('message', (dados, { address }) => {
      if (String(dados) === resposta(codigo)) terminar(address);
    });
    soquete.bind(0, () => {
      soquete.setBroadcast(true);
      perguntar();
      repetir = setInterval(perguntar, 600);
      prazo = setTimeout(() => terminar(null), 4000);
    });
  });
}

export function criarRede(avisar) {
  let linhaAtual = () => null;
  let encerrar = () => {};

  function sair() {
    linhaAtual()?.enviar({ tipo: 'sair' });
    encerrar();
    linhaAtual = () => null;
    encerrar = () => {};
  }

  async function criar({ nome, codigo }) {
    sair();
    codigo = /^[A-Z]{4}$/.test(codigo) ? codigo : sortearCodigo();
    let aberta = true;
    let convidado = null;

    const servidor = net.createServer((soquete) => {
      let aceito = false;
      const prazo = setTimeout(() => { if (!aceito) soquete.destroy(); }, 5000);
      const linha = conversar(soquete, async (mensagem) => {
        if (aceito) {
          avisar({ tipo: 'mensagem', mensagem });
          return;
        }
        const motivo = mensagem.tipo !== 'entrar' || mensagem.versao !== versao ? 'versao'
          : mensagem.codigo !== codigo ? 'codigo'
            : convidado && convidado.id !== mensagem.id ? 'cheia' : null;
        if (motivo) {
          await esperar(500);
          linha.enviar({ tipo: 'recusado', motivo });
          linha.fechar();
          return;
        }
        aceito = true;
        const anterior = convidado;
        convidado = { id: mensagem.id, linha };
        anterior?.linha.fechar();
        linha.enviar({ tipo: 'bem-vindo', nome: nomeCurto(nome), conversa: true });
        avisar({ tipo: 'entrou', nome: nomeCurto(mensagem.nome), conversa: mensagem.conversa === true });
      }, () => {
        clearTimeout(prazo);
        if (convidado?.linha !== linha) return;
        convidado = null;
        if (aberta) avisar({ tipo: 'caiu' });
      });
    });
    servidor.maxConnections = 8;

    const anuncio = dgram.createSocket('udp4');
    anuncio.on('message', (dados, { address, port }) => {
      if (String(dados) === pergunta(codigo)) anuncio.send(resposta(codigo), port, address, () => {});
    });

    const fechar = () => {
      aberta = false;
      convidado?.linha.fechar();
      servidor.close();
      try { anuncio.close(); } catch {}
    };
    try {
      await new Promise((resolver, recusar) => {
        servidor.once('error', recusar);
        anuncio.once('error', recusar);
        servidor.listen(porta, '0.0.0.0', () => anuncio.bind(porta, resolver));
      });
    } catch (erro) {
      fechar();
      return { erro: erro.code === 'EADDRINUSE' ? 'ocupada' : 'falhou' };
    }
    servidor.on('error', () => {});
    anuncio.on('error', () => {});
    linhaAtual = () => convidado?.linha;
    encerrar = fechar;
    return { codigo, enderecos: redesDoPC().map((rede) => `${rede.address}${daCasa(rede) ? '' : ' (VPN)'}`) };
  }

  async function entrar({ nome, codigo, endereco, id }) {
    sair();
    let querendo = true;
    let linha = null;
    linhaAtual = () => linha;
    encerrar = () => {
      querendo = false;
      linha?.fechar();
    };

    async function ligar() {
      const destino = endereco || await procurar(codigo);
      if (!destino || !querendo) return 'sumiu';
      return new Promise((resolver) => {
        const soquete = net.connect({ host: destino, port: porta });
        const prazo = setTimeout(() => soquete.destroy(), 6000);
        let motivo = 'sumiu';
        let aceito = false;
        const esta = conversar(soquete, (mensagem) => {
          if (aceito) {
            avisar({ tipo: 'mensagem', mensagem });
          } else if (mensagem.tipo === 'bem-vindo' && querendo) {
            clearTimeout(prazo);
            aceito = true;
            linha = esta;
            avisar({ tipo: 'entrou', nome: nomeCurto(mensagem.nome), conversa: mensagem.conversa === true });
            resolver(null);
          } else {
            motivo = mensagem.motivo ?? motivo;
            esta.fechar();
          }
        }, () => {
          clearTimeout(prazo);
          resolver(motivo);
          if (!aceito || !querendo) return;
          linha = null;
          avisar({ tipo: 'caiu' });
          voltar();
        });
        soquete.on('connect', () => esta.enviar({ tipo: 'entrar', versao, codigo, id, nome: nomeCurto(nome), conversa: true }));
      });
    }

    async function voltar() {
      while (querendo) {
        await esperar(1200);
        const motivo = querendo && await ligar();
        if (motivo === null) return;
        if (querendo && (motivo === 'codigo' || motivo === 'versao')) {
          querendo = false;
          avisar({ tipo: 'acabou' });
        }
      }
    }

    const erro = await ligar();
    if (erro) querendo = false;
    return { erro };
  }

  return { criar, entrar, sair, enviar: (mensagem) => linhaAtual()?.enviar(mensagem) };
}
