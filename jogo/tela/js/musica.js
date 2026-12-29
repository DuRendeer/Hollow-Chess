export function criarMusica(audio, endereco) {
  let tocando = false;

  const pronta = fetch(endereco)
    .then((resposta) => (resposta.ok ? resposta.blob() : Promise.reject(new Error('Não achei a música.'))))
    .then((arquivo) => { audio.src = URL.createObjectURL(arquivo); });

  return {
    async ajustar(tocar, volume) {
      audio.volume = (volume / 100) ** 2;
      if (tocar === tocando) return;
      tocando = tocar;
      try {
        await pronta;
        if (tocando) await audio.play();
        else audio.pause();
      } catch (erro) {
        if (erro.name !== 'AbortError') console.error(erro);
      }
    },
  };
}
