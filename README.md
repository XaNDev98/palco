# Palco — sua banda no bolso

App (PWA) de **VS multipista** para cantores, duplas e ministérios de louvor: a banda toca as pistas separadas, você tira a voz guia ou qualquer instrumento, muda o tom de ½ em ½, ajusta a velocidade e canta com a letra e a cifra acompanhando. Funciona no navegador do celular, tablet ou computador, pode ser instalado na tela inicial e toca **sem internet** (tudo fica guardado no aparelho).

**Abrir no celular:** https://xandev98.github.io/palco/ (no Chrome: menu ⋮ › Instalar app; no iPhone: Safari › Compartilhar › Adicionar à Tela de Início).

## Recursos

- **Mixer por instrumento**: um toque tira ou devolve cada pista (voz guia, bateria, baixo, teclado…); no painel de volumes, volume e “só esta” (solo) de cada uma.
- **Tom de ½ em ½** (até 4 tons para cima ou para baixo) e **velocidade** de 50% a 150%, independentes, em tempo real. O motor (`js/motor-worklet.js`) mistura as pistas e aplica WSOLA + reamostragem num AudioWorklet; com tom e velocidade normais o som sai sem processamento.
- **Letra que acompanha**: a linha cantada fica acesa e a tela rola sozinha; toque numa linha para ir até ela; ajuste de ¼ s se estiver adiantada/atrasada. Sem letra sincronizada, o modo **Sincronizar** marca as linhas tocando a música.
- **Cifra que muda de tom**: cole a cifra de qualquer site (acordes na linha de cima); os acordes mudam junto com o tom, com faixa dos acordes usados e rolagem com a música.
- **Busca que já monta o repertório**: na aba Músicas, digite o nome ou cole um link do YouTube (botão **Colar**). Aparecem as músicas do app e as da internet (LRCLIB, com letra sincronizada, ou a ficha do vídeo); o **＋** de cada resultado traz a música para o app e já a inclui no repertório escolhido no topo (o último usado, ou “Minhas pesquisas”, criado na hora). Tocar de novo no ✓ tira. Música sem áudio já abre com letra, cifra e vídeo, e pede o áudio quando você quiser.
- **Biblioteca de áudios**: depois de trazer as músicas pelos links, solte os áudios de uma vez na aba **Biblioteca** (arquivos, uma pasta, um ZIP ou arrastando no computador). O app junta as pistas de cada música (pasta/ZIP com `Bateria.wav`, `Baixo.wav`… ou arquivos `Música - Bateria.wav`), reconhece a música pelo nome do arquivo (título e cantor, sem acento, ignorando “VS”, “playback”, número da faixa…) e mostra uma conferência antes de guardar. Arquivo que não combina com nenhuma vira música nova, com título, cantor e letra da LRCLIB quando acha. Um MP3 só entra na **fila da IA**: já toca inteiro na hora e, quando a IA termina, vira voz, bateria, baixo e harmonia. Cada música esperando áudio também tem o seu **＋**. E ao incluir uma música pela busca ou pelo link, o app já pede o áudio dela na hora (ou “Depois”).
- **Pasta de playbacks**: MP3 e MP4 (do vídeo fica só o som) e MIDI/.kar. Cada MIDI é gravado no aparelho na primeira vez que abre, com uma pista por instrumento, e a letra de karaokê de dentro do arquivo já acompanha a música.
- **VS grátis por estilo** (Repertórios › VS grátis): catálogo de gravações com licença Creative Commons (`js/catalogo.js`). O app baixa as pistas direto do Internet Archive e monta um repertório por estilo; os hinos e cânticos de Natal são do ccMixter, que a pessoa baixa no site e escolhe os arquivos. Cada música guarda o crédito e a licença (menu ⋯ do player).
- **Tema escuro ou claro**: em Ajustes › Aparência. O escuro (padrão) cansa menos a vista no palco; o claro é melhor de dia; o automático segue o tema do celular.
- **Abertura em karaokê**: a tela inicial abre com o nome Palco sendo “cantado” (a cor passa pela palavra com a bolinha), luzes de palco, microfone e barras de som.
- **Seis layouts, com troca na hora** (botão no topo do início e do player, ou Ajustes › Layout): **Estúdio** (painel com a última música, números, próximo repertório e recentes; player com a onda do som, que muda com o mixer, e mesa de som com uma cor por instrumento), **Roteiro** (abre no repertório do dia, com data, duração, tom e as já tocadas; letra maior e a próxima música à vista), **Vitrine** (capas grandes; sem imagem do vídeo, a capa é uma cor com a inicial), **Karaokê** (fila de quem vai cantar, guardada no aparelho e com ordem arrastável; duas linhas da letra, com a atual acendendo num tempo estimado; no fim, chama a próxima pessoa), **Foco** (letra bem grande; tom, velocidade e mixer no botão Mais) e **Compacto** (linhas baixas com filtros por tipo; no tablet deitado e no computador, a lista fica ao lado do player).
- **Celular, tablet e computador**: no tablet deitado o menu vai para a lateral, o início usa duas colunas e o player mostra a letra de um lado e a mesa de som do outro; em pé, a lista vira duas colunas e a letra e os controles crescem. O celular deitado também usa o player lado a lado.
- **Partes da música** (intro, verso, refrão, ponte…): marcadas uma vez tocando a música; depois um toque pula para a parte, no player e no modo palco.
- **Minha nuvem** (`js/nuvem.js`, tela `#/nuvem`): liga uma pasta do Google Drive da própria pessoa (só leitura, escopo `drive.readonly`, entrada pelo Google Identity Services com o ID de cliente OAuth dela). A lista da pasta fica no aparelho, então a busca do início mostra “Na sua nuvem” na hora; ao tocar, o arquivo é baixado e passa a tocar sem internet. `Cantor - Música.mp3` para uma música; subpasta ou ZIP com as pistas para um VS; subpastas com nome de estilo viram o estilo. O acesso dura 1 hora por entrada e fica só no aparelho.
- **YouTube como player** (`js/youtube.js`): música com link e sem arquivo toca pelo player oficial do YouTube, sempre visível, com a letra e a cifra acompanhando embaixo, no player, no repertório e no modo palco. O botão **Agora** acerta a letra com a introdução do vídeo; dá para mudar a velocidade e o tom da cifra (o som não muda de tom). Precisa de internet. O áudio do YouTube **não** é baixado: os termos do YouTube não permitem, mesmo no Premium.
- **Busca no YouTube**: na busca do início, com filtro Tudo, Playback ou Karaokê. Sem chave, abre o YouTube com a busca pronta e a pessoa volta com o link (no Android com o app instalado, também por Compartilhar › Palco). Com a chave gratuita da YouTube Data API que a pessoa cria (Ajustes › Busca do YouTube), os resultados aparecem dentro do app (`js/busca-youtube.js`); a chave fica só no aparelho. Tudo o que é escolhido na busca entra no repertório “Minhas pesquisas” (ou no que estiver marcado).
- **Ficha pelo link**: o app preenche título e cantor (oEmbed oficial) e procura a letra sincronizada na base aberta [LRCLIB](https://lrclib.net).
- **Três jeitos de pôr o áudio**:
  1. **Pistas separadas (VS)**: um arquivo por instrumento; o nome do arquivo já vira o nome da pista (VOCAL GUIA → Voz guia, Drums → Bateria…).
  2. **Um áudio só → separar com IA**: o modelo aberto **HT-Demucs v4** (Meta, MIT) separa voz, bateria, baixo e harmonia no próprio aparelho, com o [ONNX Runtime Web](https://onnxruntime.ai) (placa de vídeo via WebGPU, ou processador). O modelo (166 MB, export [Ghilda/htdemucs-onnx](https://huggingface.co/Ghilda/htdemucs-onnx), MIT) é baixado uma vez; o STFT e o STFT inverso do Demucs estão em `js/separar-worker.js`. Num PC com placa de vídeo leva mais ou menos o tempo da música; só no processador, umas 3 vezes isso.
  3. **Um áudio só, sem separar**: tom, velocidade e letra para playbacks.
- **Banco no aparelho** (IndexedDB): as pistas geradas pela IA são guardadas em Ogg Opus (WebCodecs, ~1 MB por minuto por pista); sem o codificador, em WAV.
- **Repertórios** e **modo palco**: sequência do show, tela que não apaga, letra grande, contagem no BPM antes de entrar, próxima música, seguir sozinho. Atalhos para pedal: PageUp/PageDown trocam de música, espaço toca/pausa.
- **Exportar/importar** (`.palco.zip`): passa músicas e repertórios com as pistas para outro aparelho; backup de tudo em Ajustes.
- **Música de demonstração** sintetizada no próprio aparelho, com letra original, para testar sem arquivos.

## Rodar localmente

Sem instalar nada (Windows):

```powershell
powershell -ExecutionPolicy Bypass -File tools/servidor.ps1 8150
```

Abra http://localhost:8150/.

## Arquivos

```
index.html               estrutura
css/app.css              visual
js/app.js                telas, player, formulário, repertórios, modo palco
js/motor.js              controle do motor de áudio
js/motor-worklet.js      mixer + tom + velocidade (AudioWorklet)
js/musica.js             cifras e transposição, letra LRC, YouTube, LRCLIB
js/letras.js             acha a letra das músicas que estão sem letra
js/artistas.js           descobre cantor e estilo pelo nome do arquivo e pela pasta (lista de artistas por estilo)
js/db.js                 banco no aparelho (IndexedDB)
js/catalogo.js           lista de VS grátis, créditos e licenças
js/gratis.js             tela VS grátis (download e repertórios por estilo)
js/midi.js               MIDI: guarda o arquivo e prepara as pistas
js/midi-worker.js        lê o MIDI, acha a melodia e a letra, grava cada instrumento (SpessaSynth + FluidR3)
js/codificar.js          Ogg Opus / WAV
js/separar.js            separação por IA (página)
js/separar-worker.js     separação por IA (worker: modelo, STFT/iSTFT)
js/demo.js               música de demonstração
sw.js                    funcionamento offline
tools/icones.ps1         gera os ícones PNG
tools/servidor.ps1       servidor local de teste
```

## Direitos

O repositório não contém músicas: o app toca só o que cada pessoa guarda no próprio aparelho. O catálogo de VS grátis só aponta para gravações com licença aberta, com crédito ao artista. Use áudios e letras que você tem o direito de usar.
