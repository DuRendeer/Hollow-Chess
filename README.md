<h1 align="center">Hollow Chess</h1>
<p align="center"><i>-DuRendeer version-</i></p>

![Tela inicial do Hollow Chess](imagens/tela-inicial.png)

Um xadrez de Hollow Knight, feito por fã. De um lado a Infecção, do outro o Vazio.

## Como surgiu

A ideia nem era fazer um jogo. Eu queria um tabuleiro de xadrez de Hollow Knight de verdade, impresso em 3D, e precisava me organizar: quem seria cada peça, qual modelo usar, que tamanho teria e como tudo ficaria junto antes de gastar filamento.

Então comecei por um planejador que roda no navegador. Ele mostra o tabuleiro em 3D, deixa configurar as 32 peças uma por uma e gera os STL para a impressora. No caminho entraram os cavaleiros de chifre quebrado nos peões, a moldura com bancos e larvas, o calçamento da Cidade das Lágrimas e a regra de usar só dois filamentos, preto e branco.

Só que eu gostei tanto de ver o tabuleiro montado na tela que quis jogar nele. Aí as ideias foram aparecendo: as regras completas, o menu no estilo do jogo, a música, a tela inicial e a partida entre dois PCs na mesma rede.

## O jogo

- Todas as regras: roque, en passant, promoção, xeque, mate e empates
- Dois jogadores no mesmo PC ou em dois PCs na mesma rede, com um código de 4 letras
- Chat na partida em rede, com frases rápidas
- Câmera livre, com giro e zoom
- Cores dos times à sua escolha
- Desfazer, reiniciar e continuar a partida de onde parou

| | Infecção | Vazio |
|---|---|---|
| Rei | Hollow Knight | Rei Pálido |
| Dama | Radiância | Dama Branca |
| Bispos | Colecionador e Senhor Traidor | Lurien e Monomon |
| Cavalos | Receptáculos infectados | Quirrel e Hornet |
| Torres | Mestres das Almas | Falsos Cavaleiros |
| Peões | Carcaças | Cavaleiros |

### Instalar

Baixe o instalador na página de [Releases](https://github.com/DuRendeer/Hollow-Chess/releases). É só para Windows 64 bits. Como o programa não tem assinatura digital, o Windows pode mostrar um aviso antes de abrir.

### Rodar pelo código

Precisa do [Node.js](https://nodejs.org) 22 ou mais novo.

```
cd jogo
npm install
npm start
```

`npm run instalador` gera o instalador em `jogo/programa`.

Teclas: `M` menu, `O` opções, `Enter` chat, `Ctrl+Z` desfazer, `F11` tela cheia.

## O planejador

```
cd planejador
npm install
npm start
```

Depois é só abrir http://localhost:4321. No Windows, o `iniciar.bat` faz tudo isso sozinho. Os STL gerados vão para `planejador/impressao`.

Os modelos do Hollow Knight, da Dama Branca e dos Cavaleiros e a música não estão no repositório, porque não são meus e ainda não confirmei se posso redistribuir. Sem eles, o planejador mostra uma peça comum no lugar e diz qual arquivo falta em `planejador/modelos`. O jogo abre normalmente, com todas as peças e sem a música. Para ter música, coloque um arquivo `musica.m4a` em `jogo/tela`.

## Créditos

Hollow Knight, os personagens e o mundo de Hallownest são da [Team Cherry](https://www.teamcherry.com.au).

O Lurien, a Monomon e o Rei Pálido são meus: desenhei em SVG no Figma, usei uma IA para passar para 3D e montei os modelos a partir daí.

Modelos com licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):

| Modelo | Autor |
|---|---|
| [Hornet](https://sketchfab.com/3d-models/hollow-knight-160-hornet-6bce37c6a070413484be815324725785) | [Brandon Ehrman](https://sketchfab.com/NyxNoire) |
| [Quirrel](https://sketchfab.com/3d-models/hollow-knight-quirrel-4df6ad1aae6a4e078636869e3bf727c9) | Brandon Ehrman |
| [False Knight](https://sketchfab.com/3d-models/hollow-knight-18-false-knight-d380957b59b147b0bac4046cf7fea929) | Brandon Ehrman |
| [Soul Master](https://sketchfab.com/3d-models/hollow-knight-63-soul-master-8bf78175a24f4fe0a68998db0fdd2023) | Brandon Ehrman |
| [The Collector](https://sketchfab.com/3d-models/hollow-knight-70-the-collector-43a1151c149445799f4947ea5cb4611a) | Brandon Ehrman |
| [Broken Vessel](https://sketchfab.com/3d-models/hollow-knight-107-broken-vessel-9d35f102e2e94af98e722242603089eb) | Brandon Ehrman |
| [Traitor Lord](https://sketchfab.com/3d-models/hollow-knight-122-traitor-lord-9c32843a62004d4f8f7a2ea161f2cb49) | Brandon Ehrman |
| [The Radiance](https://sketchfab.com/3d-models/hollow-knight-163-the-radiance-dd5801d6cb634a0799ae61b85df5656f) | Brandon Ehrman |
| [The Hollow Knight](https://sketchfab.com/3d-models/hollow-knight-161-the-hollow-knight-cc821bfc4b784c2c816a8c9a67cd9ee8) | Brandon Ehrman |
| [Husk Hornhead](https://sketchfab.com/3d-models/hollow-knight-12-husk-hornhead-3649c68a74f74485865bd95ba22c7c87) | Brandon Ehrman |
| [Leaping Husk](https://sketchfab.com/3d-models/hollow-knight-13-leaping-husk-2e43c8c862db42bfa5d658ccee66336e) | Brandon Ehrman |
| [Bench Diorama](https://sketchfab.com/3d-models/hollow-knight-bench-diorama-822efdb115c64f268df25abdb8d9d81a) | Don Anderson |
| [Trapped Grub](https://sketchfab.com/3d-models/hollow-knight-trapped-grub-1723f50da7fe4a0097854b56d4fdf5a3) | ARKON MAREK |

O que mudou neles: ganharam bases e tamanhos de peça de xadrez, e o jogo usa versões com menos detalhe e sem as cores originais. Os arquivos do False Knight, do Quirrel e do Broken Vessel foram salvos sem as normais para ficarem menores.

O jogo usa [Electron](https://www.electronjs.org), [Three.js](https://threejs.org), [chess.js](https://github.com/jhlywa/chess.js) e [Tailwind CSS](https://tailwindcss.com).

## Querida Team Cherry

Não tenho intenção de comercializar nada disso. O jogo é de graça, não tem anúncio e vai continuar assim. Só quis fazer porque adoro o jogo de vocês.

Este é um projeto de fã, sem ligação oficial com a Team Cherry. Se alguma coisa aqui incomodar, é só me avisar que eu tiro.

Obrigado por Hallownest.

DuRendeer
