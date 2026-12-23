/* Palco — catálogo de VS grátis: só gravações com licença aberta (Creative Commons), por estilo.
   Os áudios não ficam neste repositório: o app baixa cada pista direto do Internet Archive (archive.org).
   As músicas "à mão" são do ccMixter, que não aceita download por aplicativos: a pessoa baixa no site e
   escolhe os arquivos. O número de cada pista é o ganho medido contra a mixagem original (1 = igual). */

const SAW = 'andrewrichardwainwright_hotmail_Mix_';
const BY3 = 'CC BY 3.0', BYSA3 = 'CC BY-SA 3.0', BYNC4 = 'CC BY-NC 4.0', CC0 = 'CC0 (domínio público)';
export const LICENCAS = {
  [BY3]: 'https://creativecommons.org/licenses/by/3.0/',
  [BYSA3]: 'https://creativecommons.org/licenses/by-sa/3.0/',
  [BYNC4]: 'https://creativecommons.org/licenses/by-nc/4.0/',
  [CC0]: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

const freeharm = (nome, bpm, pistas) => pistas.map(([arq, ...r]) => [`${nome} - ${bpm}bpm - ${arq}`, ...r]);
const fail = n => `Edward-Guglielmino_-_Fail-With-Me_-_Stems_-_${n}`;
const mcg = n => `Stems/McG-E/E_${n}`;

/* pistas: [arquivo sem .mp3, nome, tipo, ganho] */
export const CATALOGO = [
  {
    id: 'rock', nome: 'Rock e pop rock', estilo: 'Rock', musicas: [
      { id: 'red-to-blue', titulo: 'Red to Blue', artista: 'Broken Crank', lic: BY3, item: 'RedToBlue_stems', pistas: [
        ['E_vocal', 'Voz guia', 'voz'], ['E_kick', 'Bumbo', 'bateria'], ['E_snare', 'Caixa', 'bateria'], ['E_bass', 'Baixo', 'baixo'], ['E_rest', 'Resto da banda', 'resto']] },
      { id: 'lead-me', titulo: 'Lead Me', artista: 'The DoneFors', lic: BY3, item: 'LeadMe_201402', pistas: [
        [mcg('vocal'), 'Voz guia', 'voz'], [mcg('bvocal'), 'Coro', 'coro'], [mcg('kick'), 'Bumbo', 'bateria'], [mcg('snare'), 'Caixa', 'bateria'], [mcg('percussion'), 'Percussão', 'bateria'], [mcg('bass'), 'Baixo', 'baixo'],
        [mcg('acguitar'), 'Violão', 'violao'], [mcg('eguitar'), 'Guitarra', 'guitarra'], [mcg('keys'), 'Teclado', 'teclado'], [mcg('accordion'), 'Acordeão', 'sanfona'], [mcg('rest'), 'Pratos e resto', 'resto']] },
      { id: 'fail-with-me', titulo: 'Fail With Me', artista: 'Edward Guglielmino', lic: BY3, item: 'EdwardGuglielmino-FailWithMe', pistas: [
        [fail('01_-_VOX-MAIN'), 'Voz guia', 'voz'], [fail('03_-_VOX-BACKING'), 'Coro', 'coro'], [fail('02_-_DRUMS'), 'Bateria', 'bateria'], [fail('05_-_ACC-GUITARS'), 'Violões', 'violao'], [fail('04_-_ELEC-GUITARS'), 'Guitarras', 'guitarra']] },
      { id: 'cuando-el-dia-termine', titulo: 'Cuando el Día Termine', artista: 'Autor não informado', lic: BYNC4, item: 'cuando-el-dia-termine-stems', pistas: [
        ['Voz', 'Voz guia', 'voz'], ['Bateria', 'Bateria', 'bateria'], ['Bajo', 'Baixo', 'baixo'], ['Guitarras', 'Guitarras', 'guitarra'], ['Sintetizadores', 'Sintetizadores', 'teclado'], ['Ambiente', 'Ambiente', 'outro']] },
    ],
  },
  {
    id: 'pop', nome: 'Pop e baladas', estilo: 'Pop', musicas: [
      { id: 'this-wall', titulo: 'This Wall', artista: 'Stellar Art Wars e Admiral Bob', lic: BY3, item: 'ExtraKeys_201702', tom: 'A', pistas: [
        ['stem vocal', 'Voz guia', 'voz', .64], ['stem drums', 'Bateria', 'bateria', .79], ['stem bass', 'Baixo', 'baixo', 1], ['stem music', 'Banda', 'resto', .62], ['extra keys', 'Teclado', 'teclado', .39], ['stem gate fx', 'Efeitos', 'outro', .39]] },
      { id: 'up-to-us', titulo: 'Up To Us', artista: 'Stellar Art Wars e Mr. Yesterday', lic: BY3, item: 'instrum_201612', pistas: [
        ['stem vocal', 'Voz guia', 'voz', .64], ['instrum', 'Banda completa', 'mix', 1]] },
      { id: 'neighborhood-girl', titulo: 'Neighborhood Girl', artista: 'Stellar Art Wars e Steven M. Bryant', lic: BY3, item: SAW + '20170126', pistas: [
        ['stem vocal', 'Voz guia', 'voz', .55], ['stem drums', 'Bateria', 'bateria', .67], ['stem bass', 'Baixo', 'baixo', 1], ['stem guitars', 'Guitarras', 'guitarra', .8], ['stem keys', 'Teclado', 'teclado', .4]] },
      { id: 'still-with-me', titulo: "You're Still With Me And I'm Still With You", artista: 'Stellar Art Wars', lic: BY3, item: 'NewStemBass_201603', pistas: [
        ['new stem vocal', 'Voz guia', 'voz', 1.5], ['stem bvs', 'Coro', 'coro', .29], ['new stem drums', 'Bateria', 'bateria', .34], ['new stem bass', 'Baixo', 'baixo', .45], ['new stem guitar', 'Guitarra', 'guitarra', .8], ['new stem keys', 'Teclado', 'teclado', .31], ['stem keytar', 'Keytar', 'teclado', .41]] },
      { id: 'probably-shouldnt', titulo: "Probably Shouldn't", artista: 'Stellar Art Wars e Mr. Yesterday', lic: BY3, item: SAW + '20170221', pistas: [
        ['stem vocal', 'Voz guia', 'voz', 1.5], ['stem drums', 'Bateria', 'bateria', .92], ['stem bass', 'Baixo', 'baixo', .39], ['stem guitar', 'Guitarra', 'guitarra', .8], ['stem keys', 'Teclado', 'teclado', .65], ['stem extra keys', 'Teclado 2', 'teclado', .72]] },
      { id: 'getting-by', titulo: 'Getting By', artista: 'Stellar Art Wars e Kara Square', lic: BYSA3, item: SAW + '20160918', pistas: [
        ['stem vocals', 'Voz guia', 'voz', 1.31], ['stem drums', 'Bateria', 'bateria', .51], ['stem bass', 'Baixo', 'baixo', .39], ['stem keys', 'Teclado', 'teclado', .72]] },
      { id: 'more-than-two-sides', titulo: 'More Than Two Sides', artista: 'Stellar Art Wars e Colin Mutchler', lic: BYSA3, item: 'instrumental_20160303', pistas: [
        ['stem vocal', 'Voz guia', 'voz', 1.5], ['stem drums fixed', 'Bateria', 'bateria', .86], ['stem bass', 'Baixo', 'baixo', .7], ['stem guitar loops', 'Guitarra', 'guitarra', .55], ['stem piano', 'Piano', 'teclado', .85], ['new keys', 'Teclado', 'teclado', .87], ['stem gate keys', 'Teclado 2', 'teclado', .2]] },
    ],
  },
  {
    id: 'soul', nome: 'Blues e soul', estilo: 'Blues / Soul', musicas: [
      { id: 'thousand-songs-away', titulo: 'A Thousand Songs Away', artista: 'Stellar Art Wars e Mr. Yesterday', lic: BY3, item: SAW + '20170324', pistas: [
        ['stem voice', 'Voz guia', 'voz', .84], ['stem drums', 'Bateria', 'bateria', 1.15], ['stem bass', 'Baixo', 'baixo', 1.06], ['stem alt keys', 'Teclado', 'teclado', .18]] },
      { id: 'not-alone', titulo: 'Not Alone', artista: 'Fredy V', lic: BY3, item: 'FredyV_NotAlone_stems', pistas: [
        ['E_vocal', 'Voz guia', 'voz'], ['E_kick', 'Bumbo', 'bateria'], ['E_snare', 'Caixa', 'bateria'], ['E_bass', 'Baixo', 'baixo'], ['E_rest', 'Resto da banda', 'resto']] },
    ],
  },
  {
    id: 'instrumental', nome: 'Instrumental', estilo: 'Instrumental', musicas: [
      { id: 'turkish-delight', titulo: 'Turkish Delight', artista: 'The Freeharmonic Orchestra', lic: BY3, item: 'freeharmonics_stems', bpm: 92, pistas: freeharm('Turkish Delight', 92, [
        ['drums', 'Bateria', 'bateria'], ['Bass', 'Baixo', 'baixo'], ['Gtr 1', 'Guitarra 1', 'guitarra'], ['Gtr 2', 'Guitarra 2', 'guitarra'], ['Gtr 3 remixed', 'Guitarra 3', 'guitarra'], ['Rhodes', 'Piano elétrico', 'teclado'], ['Lead 1', 'Solo 1', 'outro'], ['Lead 2', 'Solo 2', 'outro'], ['Bow', 'Arco', 'cordas']]) },
      { id: 'veronicas-lament', titulo: "Veronica's Lament", artista: 'The Freeharmonic Orchestra', lic: BY3, item: 'freeharmonics_stems', bpm: 82, pistas: freeharm("Veronica's Lament", 82, [
        ['Drums', 'Bateria', 'bateria'], ['Bass', 'Baixo', 'baixo'], ['Guitar', 'Guitarra', 'guitarra'], ['FunkGtr', 'Guitarra funk', 'guitarra'], ['Rhodes', 'Piano elétrico', 'teclado'], ['Clav1', 'Clavinete 1', 'teclado'], ['Clav2', 'Clavinete 2', 'teclado'], ['Synth', 'Sintetizador', 'teclado']]) },
      { id: 'loops-to-aviemore', titulo: 'Loops to Aviemore', artista: 'The Freeharmonic Orchestra', lic: BY3, item: 'freeharmonics_stems', bpm: 110, pistas: freeharm('Loops To Aviemore', 110, [
        ['bass', 'Baixo', 'baixo'], ['Gtr 1', 'Guitarra 1', 'guitarra'], ['Gtr 2', 'Guitarra 2', 'guitarra'], ['Chords', 'Acordes', 'teclado'], ['Riff', 'Riff', 'teclado'], ['Plink', 'Dedilhado', 'outro'], ['Chimes', 'Sinos', 'outro'], ['rovox modified', 'Voz robô', 'coro']]) },
      { id: 'video-music', titulo: 'Free Generic Music For Videos', artista: 'Stellar Art Wars', lic: CC0, item: SAW + '20170512', bpm: 120, pistas: [
        ['stem drum', 'Bateria', 'bateria', 1.5], ['stem bass', 'Baixo', 'baixo', .81], ['stem guitars', 'Guitarras', 'guitarra', .45], ['stem keys', 'Teclado', 'teclado', .59], ['stem extra keys', 'Teclado 2', 'teclado', .65], ['stem extra keys am', 'Teclado 3', 'teclado', .24], ['stem combi keys', 'Teclado 4', 'teclado', .29]] },
      { id: 'ase', titulo: 'Death of Åse (Grieg), versão drum & bass', artista: 'Stellar Art Wars', lic: BY3, item: SAW + '20160814', pistas: [
        ['stem drums', 'Bateria', 'bateria', 1.24], ['stem bass', 'Baixo', 'baixo', .85], ['stem orch 1', 'Orquestra', 'cordas', .72], ['stem orch more strings', 'Cordas', 'cordas', 1.49], ['stem gate keys', 'Teclado', 'teclado', .2]] },
    ],
  },
  {
    id: 'eletronica', nome: 'Eletrônica', estilo: 'Eletrônica', musicas: [
      { id: 'rescue', titulo: 'Rescue', artista: 'Stellar Art Wars', lic: BY3, item: 'AltKeys', bpm: 100, pistas: [
        ['stem vocal', 'Voz guia', 'voz', .47], ['stem drums', 'Bateria', 'bateria', 1.11], ['stem bass', 'Baixo', 'baixo', .96], ['stem guitar', 'Guitarra', 'guitarra', .24], ['trance guitar', 'Guitarra 2', 'guitarra', .15], ['stem keys', 'Teclado', 'teclado', .57], ['new keys', 'Teclado 2', 'teclado', .48], ['alt keys', 'Teclado 3', 'teclado', .07]] },
      { id: 'connect', titulo: 'Connect', artista: 'Stellar Art Wars e SackJo22', lic: BY3, item: 'StemAddsFix', pistas: [
        ['stem adds fix', 'Pista extra', 'outro', .79], ['stem drums', 'Bateria', 'bateria', .5], ['stem bass', 'Baixo', 'baixo', .14], ['stem straight fm bass', 'Baixo 2', 'baixo', .61], ['stem gate fm_1', 'Teclado', 'teclado', .58]] },
      { id: 'mobius-loop', titulo: 'Mobius Loop', artista: 'Stellar Art Wars e 4barrelcarb', lic: BY3, item: SAW + '20170117', bpm: 120, pistas: [
        ['stem drums', 'Bateria', 'bateria', .79], ['stem bass', 'Baixo', 'baixo', .68], ['stem piano', 'Piano', 'teclado', .99], ['stem keys', 'Teclado', 'teclado', .81], ['stem gate keys', 'Teclado 2', 'teclado', .35]] },
      { id: 'twilight', titulo: 'Twilight', artista: 'Stellar Art Wars', lic: BY3, item: SAW + '20161013', bpm: 130, pistas: [
        ['drums', 'Bateria', 'bateria', 1.17], ['bass', 'Baixo', 'baixo', .9], ['keys', 'Teclado', 'teclado', 1.5], ['ExtraKeys', 'Teclado 2', 'teclado', .21]] },
      { id: 'trance-14', titulo: 'Trance 14', artista: 'Stellar Art Wars', lic: BY3, item: SAW + '20170125', bpm: 130, pistas: [
        ['stem drum', 'Bateria', 'bateria', .67], ['stem bass', 'Baixo', 'baixo', .73], ['stem keys', 'Teclado', 'teclado', .52]] },
    ],
  },
  {
    id: 'reggae', nome: 'Reggae e dub (bases)', estilo: 'Reggae', nota: 'Bases instrumentais inteiras, sem pistas separadas: boas para cantar por cima.', musicas: [
      { id: 'first-fire-song', titulo: 'First Fire Song', artista: 'Awe Plant', lic: CC0, item: 'dubplaylist', tom: 'Em', cifra: '[Em] [Dm]', pistas: [['000 - First Fire Song - Awe Plant E- D-', 'Música completa', 'mix']] },
      { id: 'bright-future', titulo: 'Bright Future', artista: 'Awe Plant', lic: CC0, item: 'dubplaylist', tom: 'G', cifra: '[G] [C] [G] [D]', pistas: [['009 - Bright Future - Awe Plant G C G D', 'Música completa', 'mix']] },
      { id: 'secret-of-dub', titulo: 'The Secret of Dub', artista: 'Nueve Millas', lic: CC0, item: 'dubplaylist', tom: 'Am', cifra: '[Am] [G]', pistas: [['018 - The secret of DUB - Nueve Millas A- G', 'Música completa', 'mix']] },
      { id: 'the-awe-equation', titulo: 'The Awe Equation', artista: 'Awe Plant', lic: CC0, item: 'dubplaylist', tom: 'Am', cifra: '[Am] [G]', pistas: [['059 - The Awe Equation - Awe Plant A- G', 'Música completa', 'mix']] },
      { id: 'forest-geometry', titulo: 'Forest Geometry', artista: 'Awe Plant', lic: CC0, item: 'dubplaylist', tom: 'Em', cifra: '[Em] [C] [D] [Em]', pistas: [['034 - Forest Geometry - Awe Plant E- C D E-', 'Música completa', 'mix']] },
    ],
  },
];

/* hinos e cânticos de Natal: a pessoa baixa no site do ccMixter e escolhe os arquivos aqui.
   pistas: [final do arquivo, nome, tipo] */
const bob = (id, num, titulo, sub, arq, bpm, pistas, estilo = 'Gospel') => ({
  id, titulo, sub, artista: 'Admiral Bob', lic: BY3, bpm, estilo,
  pagina: 'https://ccmixter.org/files/admiralbob77/' + num, pistas: pistas.map(([f, ...r]) => [`admiralbob77_-_${arq}${f}`, ...r]),
});
export const A_MAO = {
  id: 'gospel', nome: 'Gospel e Natal', estilo: 'Gospel', musicas: [
    bob('go-tell-it', 56857, 'Go Tell It on the Mountain', 'spiritual de Natal', 'Go_Tell_it_on_the_Mountain', 104, [['_1.mp3', 'Voz guia', 'voz'], ['_2.mp3', 'Violão', 'violao'], ['_3.mp3', 'Guitarra solo', 'guitarra']]),
    bob('come-down-o-love', 60403, 'Come Down, O Love Divine', 'hino ao Espírito Santo', 'Come_Down_O_Love_Divine', 66, [['_1.mp3', 'Voz guia', 'voz'], ['.mp3', 'Piano', 'teclado']]),
    bob('the-king-shall-come', 60742, 'The King Shall Come', 'hino do Advento', 'The_King_Shall_Come', 115, [['_1.mp3', 'Voz guia', 'voz'], ['_2.mp3', 'Piano', 'teclado']]),
    bob('come-o-long', 62812, 'Come, O Long Expected Jesus', 'hino do Advento, com banda', 'Come_O_Long_Expected_Jesus', 110, [['_1.mp3', 'Voz guia', 'voz'], ['_3.mp3', 'Bateria', 'bateria'], ['_2.mp3', 'Baixo', 'baixo'], ['_4.mp3', 'Guitarras', 'guitarra'], ['_5.mp3', 'Guitarra solo', 'guitarra'], ['_6.mp3', 'Piano', 'teclado']]),
    bob('silent-night-gospel', 55292, 'Silent Night (gospel)', 'Noite Feliz', 'Silent_Night_(Gospel_style)', 103, [['.flac', 'Voz guia', 'voz'], ['_1.flac', 'Guitarra', 'guitarra']]),
    bob('silent-night-reggae', 56885, 'Silent Night (reggae)', 'Noite Feliz', 'Silent_Night_(Reggae_Version)', 132, [['_1.mp3', 'Voz guia', 'voz'], ['.flac', 'Banda completa', 'mix']]),
    bob('joy-to-the-world', 62647, 'Joy to the World', 'Cantai que o Salvador Chegou, com banda', 'Joy_to_the_World', 150, [['_1.mp3', 'Voz guia', 'voz'], ['_3.mp3', 'Bateria', 'bateria'], ['_2.mp3', 'Baixo', 'baixo'], ['_4.mp3', 'Piano', 'teclado']]),
    bob('hark-the-herald', 44399, 'Hark! The Herald Angels Sing', 'Eis dos Anjos a Harmonia', 'Hark_the_Herald_Angels_Sing', 115, [['_3.mp3', 'Voz guia', 'voz'], ['_4.mp3', 'Segunda voz', 'coro'], ['_5.mp3', 'Violão', 'violao'], ['_1.mp3', 'Violão solo', 'violao']]),
    bob('o-come-all-ye', 39997, 'O Come, All Ye Faithful', 'Adeste Fideles', 'O_Come_All_Ye_Faithful_Adeste_Fideles', 120, [['.flac', 'Voz guia', 'voz'], ['_1.flac', 'Violão', 'violao']]),
    bob('the-first-noel', 40025, 'The First Noel', 'cântico de Natal', 'The_First_Noel', 0, [['.flac', 'Voz guia', 'voz'], ['_2.mp3', 'Piano', 'teclado'], ['_1.mp3', 'Pad', 'teclado']]),
    bob('angel-gabriel', 65808, 'The Angel Gabriel', 'hino da Anunciação', 'The_Angel_Gabriel', 80, [['_1.mp3', 'Voz guia', 'voz'], ['_2.mp3', 'Violão', 'violao']]),
  ],
};

/** tamanho de cada música em MB (medido no Internet Archive) */
export const TAMANHO = {
  'red-to-blue': 22, 'lead-me': 32, 'fail-with-me': 20, 'cuando-el-dia-termine': 9, 'this-wall': 29, 'up-to-us': 7, 'neighborhood-girl': 16,
  'still-with-me': 18, 'probably-shouldnt': 16, 'getting-by': 13, 'more-than-two-sides': 34, 'thousand-songs-away': 10, 'not-alone': 28,
  'turkish-delight': 51, 'veronicas-lament': 67, 'loops-to-aviemore': 50, 'video-music': 27, ase: 12, rescue: 21, connect: 27, 'mobius-loop': 25, twilight: 22, 'trance-14': 12,
  'first-fire-song': 8, 'bright-future': 9, 'secret-of-dub': 4, 'the-awe-equation': 9, 'forest-geometry': 4,
};

export const paginaDe = x => x.pagina || 'https://archive.org/details/' + x.item;
export const urlDaPista = (x, arq) => `https://archive.org/download/${x.item}/${(arq + '.mp3').split('/').map(encodeURIComponent).join('/')}`;
/** nome do arquivo sem o " (1)" que o navegador põe em downloads repetidos, para comparar */
export const chaveArquivo = n => String(n || '').toLowerCase().replace(/ ?\(\d+\)(?=\.\w+$)/, '').replace(/[^a-z0-9.]+/g, '_');

/** ficha da música do catálogo no formato do app (ainda sem as pistas) */
export function fichaDo(x, estilo) {
  return {
    id: 'vs-' + x.id, criado: Date.now(), titulo: x.titulo, artista: x.artista, estilo: x.estilo || estilo,
    tom: x.tom || '', bpm: x.bpm || 0, youtube: '', capa: '', lrc: '', letra: '', cifra: x.cifra || '', pistas: [], ajustes: {},
    credito: { licenca: x.lic, url: LICENCAS[x.lic], pagina: paginaDe(x) },
  };
}
/** o controle de volume do mixer usa curva quadrática: ganho g = volume² */
export const volumeDo = ganho => ganho == null ? 1 : Math.min(1.25, Math.round(Math.sqrt(ganho) * 100) / 100);
