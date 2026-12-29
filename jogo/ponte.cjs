const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rede', {
  criar: (dados) => ipcRenderer.invoke('rede:criar', dados),
  entrar: (dados) => ipcRenderer.invoke('rede:entrar', dados),
  sair: () => ipcRenderer.send('rede:sair'),
  enviar: (mensagem) => ipcRenderer.send('rede:enviar', mensagem),
  gravar: () => ipcRenderer.send('gravar'),
  aoReceber: (funcao) => ipcRenderer.on('rede:evento', (_, evento) => funcao(evento)),
});
