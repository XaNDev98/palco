/*
 * Palco — descobre o cantor e o estilo pelo nome do arquivo (“Evidências Chitãozinho e Xororó.mid”)
 * e pela pasta onde ele está. Serve para separar a nuvem por artistas e estilos.
 *
 * Em ARTISTAS: “Nome=outra grafia,outra grafia”. O “!” marca nomes que também são palavras comuns
 * (Belo, Daniel, Queen): só valem quando ocupam sozinhos uma parte do nome, como em “Belo - Farol”.
 */
import { semAcento } from './musica.js';

const ARTISTAS = {
  'Sertanejo': `Rick e Renner=rick & renner,rick renner|!Daniel|João Paulo e Daniel=joao p daniel,joao paulo daniel|Leandro e Leonardo=leandro leonardo|!Leonardo|Zezé Di Camargo e Luciano=zeze e luciano,zeze de camargo e luciano,zeze di camargo,zz e luciano,zeze camargo e luciano,zezedicamargo|Rio Negro e Solimões=rionegro e solimoes,rio negro solimoes|Edson e Hudson=edson hudson|Bruno e Marrone=bruno marrone,brunno e marrone|Chitãozinho e Xororó=!xororo,chitaozinho xororo,chitaozinho,xitaozinho e xororo|Gian e Giovani=gian e giovanni,gian e giovane,gian giovani|Christian e Ralf=christian e rapf,cristian e ralf,chrystian e ralf|Milionário e José Rico=milionario jose rico|João Mineiro e Marciano=joao mineiro marciano|Matogrosso e Mathias=mato grosso e mathias,matogrosso e matias|Marlon e Maicon|Cleiton e Camargo|Sérgio Reis|Roberta Miranda|Almir Sater|Renato Teixeira|Tião Carreiro e Pardinho=tiao carreiro|Trio Parada Dura|Teodoro e Sampaio|César Menotti e Fabiano=cesar menotti|Victor e Leo=vitor e leo|Jorge e Mateus|Fernando e Sorocaba|João Bosco e Vinícius|Maria Cecília e Rodolfo|Luan Santana|Gusttavo Lima=gustavo lima,gustavo lima|Eduardo Costa|Marília Mendonça|Maiara e Maraisa|Henrique e Juliano|Zé Neto e Cristiano|Paula Fernandes|Michel Teló|Tonico e Tinoco|Pena Branca e Xavantinho|Guilherme e Santiago|Hugo Pena e Gabriel|Gino e Geno|César e Paulinho|Chico Rey e Paraná|Ataíde e Alexandre|Duduca e Dalvan|Gilberto e Gilmar|As Marcianas|Irmãs Galvão|Sula Miranda|Nalva Aguiar|Cascatinha e Inhana|Alan e Aladim=allan e aladim|Carlos e Jader|Bruno e Barretto|Cristiano Araújo|Lauana Prado|Simone e Simaria|Léo Magalhães|Lourenço e Lourival|Zilo e Zalo|Pedro Bento e Zé da Estrada|Chico Mineiro`,
  'Pagode': `Só Pra Contrariar=so pra contrariar,so prá contrariar,!spc|Raça Negra|Exaltasamba=exaltassamba,exalta samba,!exalta|Alexandre Pires|Art Popular|Negritude Júnior=negritude jr|Os Travessos=!travessos|!Belo|Karametade=kara metade|Soweto|Katinguelê|Molejo|Sorriso Maroto|Revelação=!revelacao,grupo revelacao|Pixote=!pixote|Turma do Pagode|Péricles|Thiaguinho|Ferrugem=!ferrugem|Jeito Moleque|Inimigos da HP|Pique Novo|Sensação=!sensacao|Malícia=!malicia|Razão Brasileira|Os Morenos=!os morenos|Swing e Simpatia|Grupo Raça=!grupo raca|Ginga Pura|Kiloucura|Vavá=!vava|Rodriguinho|Dilsinho|Ludmilla`,
  'Samba': `Zeca Pagodinho|Martinho da Vila|Alcione|Beth Carvalho|Jorge Aragão|Fundo de Quintal|Adoniran Barbosa=adoniram barbosa|Demônios da Garoa=demonios da garoa|Cartola=!cartola|Paulinho da Viola|Clara Nunes|Noel Rosa|Dorival Caymmi=dorival caymi,dorival caimmi|Agepê=agepe|Benito di Paula=benito de paula|Leci Brandão|Dudu Nobre|Almir Guineto|Arlindo Cruz|João Nogueira|Diogo Nogueira|Bezerra da Silva|Originais do Samba|Nelson Cavaquinho|Ataulfo Alves|Ary Barroso|Dona Ivone Lara|Bebeto=!bebeto|Luiz Ayrão|Roberto Ribeiro|Emílio Santiago=emilio santigo|Elza Soares|Chiquinha Gonzaga|Jamelão|Neguinho da Beija-Flor|Lupicínio Rodrigues|Carmen Miranda|Zequinha de Abreu|Pixinguinha|Waldir Azevedo|Jacob do Bandolim|Ernesto Nazareth|Sandra de Sá|Jair Rodrigues`,
  'Bossa Nova': `Tom Jobim=tomjobim,antonio carlos jobim,a c jobim,!tom,!jobim|Tom Jobim e Vinicius=tom e vinicius,tom jobim e vinicius,tom jobim e vinicius de moraes|Vinicius de Moraes=vinicius de morais,!vinicius|Toquinho=toquinho|Toquinho e Vinicius|João Gilberto|Carlos Lyra|Roberto Menescal|Nara Leão|Astrud Gilberto|Baden Powell|Johnny Alf|Marcos Valle|Pery Ribeiro|Os Cariocas|Bebel Gilberto|Leila Pinheiro|Miúcha|Sérgio Mendes|Chico Feitosa|Newton Mendonça|Luiz Bonfá`,
  'MPB / Pop Rock': `Roberto Carlos=rcarlos,!roberto|Erasmo Carlos|Wanderléa|Caetano Veloso=caetano,caetanoveloso|Gilberto Gil=!gil|Chico Buarque=chicobuarque,chico buarque de holanda|Gal Costa=galcosta,!gal|Maria Bethânia=!bethania|Djavan|Milton Nascimento|Elis Regina=!elis|Rita Lee|Tim Maia|Jorge Ben Jor=jorge benjor,jorge ben|Marisa Monte|Ivan Lins|Guilherme Arantes|Lulu Santos|Fábio Júnior=fabio junior,fabio jr|Roupa Nova|Fagner|Zé Ramalho|Alceu Valença|Elba Ramalho|Geraldo Azevedo|Belchior|João Bosco|Gonzaguinha|Simone=!simone|Joanna=!joanna,!joana|José Augusto|Wando|Fafá de Belém|Zizi Possi|Nana Caymmi|Oswaldo Montenegro=osvaldo montenegro|Flávio Venturini|Beto Guedes|Lô Borges|14 Bis|Boca Livre|Sá e Guarabira|Kleiton e Kledir|Moraes Moreira|Novos Baianos|Raul Seixas|Legião Urbana=!legiao,legiaourbana|Os Paralamas do Sucesso=paralamas do sucesso,paralamas|Titãs=titans,titas|Capital Inicial|Barão Vermelho|Cazuza|Engenheiros do Hawaii=engenheiros do havai,engenheiros do havaii|Kid Abelha|Biquíni Cavadão=biquini cavadao,biquine cavadao|Ultraje a Rigor=ultraje|RPM=!rpm|Paulo Ricardo|Ira!=!ira|Blitz=!blitz|Lobão|Léo Jaime|Ritchie=!ritchie|Marina Lima=!marina|Heróis da Resistência|Nenhum de Nós|Camisa de Vênus|Metrô=!metro|Magazine=!magazine|Dr. Silvana|Skank|Jota Quest|Pato Fu|O Rappa=!rappa|Charlie Brown Jr=charlie brown|Raimundos|Mamonas Assassinas|Los Hermanos|CPM 22=cpm22|Detonautas|Pitty|NX Zero|Fresno=!fresno|Cássia Eller|Zélia Duncan|Ana Carolina|Adriana Calcanhotto=adriana calcanhoto|Vanessa da Mata|Vanessa Rangel|Maria Rita|Marjorie Estiano|Seu Jorge|Ed Motta|Claudio Zoli|Vinny=!vinny|LS Jack|Tihuana|Tribalistas|Nando Reis|Arnaldo Antunes|Carlinhos Brown|Lenine|Chico César|Zeca Baleiro|Paulinho Moska=!moska|Jorge Vercilo=jorge vercillo|Sandy e Junior=sandy & junior,sandy e jr,!sandy|KLB=klb|Twister=!twister|Rouge=!rouge|Br'oz=!broz|Wanessa Camargo|Kelly Key|Pepê e Neném=pepe e nenem|Claudinho e Buchecha=claudinho & buchecha|Latino=!latino|Fernanda Abreu|Gabriel o Pensador|Marcelo D2|Taiguara|Toninho Horta|Vander Lee|Tavito|Biafra|Dalto=!dalto|Marcos Sabino|Byafra|Eduardo Dussek|Baby do Brasil=baby consuelo|Pepeu Gomes|A Cor do Som|Secos e Molhados|Ney Matogrosso|Os Mutantes|Jerry Adriani|Wanderley Cardoso|Ronnie Von|Renato e Seus Blue Caps|Golden Boys|The Fevers|Os Incríveis|Eduardo Araújo|Sidney Magal|Gretchen|Ângela Ro Ro=angela roro|Peninha=!peninha|Cláudio Nucci|Tunai|Luiz Melodia|Itamar Assumpção|Paulo Diniz|Hyldon|Cassiano=!cassiano|Banda Black Rio|Tiago Iorc|Anavitória|Melim=!melim|Tuyo=!tuyo|Rodrigo Amarante|Kiko Zambianchi|Uns e Outros|Hanói Hanói|Vange Leonel|Geraldo Vandré|Edu Lobo|Francis Hime|MPB4=mpb 4|Quarteto em Cy|Cauby Peixoto|Ângela Maria|Agnaldo Rayol|Agnaldo Timóteo|Moacyr Franco|Altemar Dutra|Nelson Gonçalves|Dalva de Oliveira|Orlando Silva|Francisco Alves|Silvio Caldas|Lúcio Alves|Dick Farney|Maysa|Dolores Duran|Antônio Marcos|Vanusa|Paulo Sérgio=!paulo sergio|Márcio Greyck|Evaldo Braga|Nelson Ned|Karnak|Iza=!iza|Anitta|Verônica Sabino|Orlando Morais|Selma Reis|Rosana=!rosana|Patrícia Marx|Trem da Alegria|Dominó=!domino|Polegar=!polegar|Yahoo=!yahoo|Sampa Crew|Fat Family|Deborah Blando|Penélope=!penelope|Virgulóides|Ratos de Porão|Sepultura|Angra=!angra`,
  'Axé': `Daniela Mercury=daniela mercuri|Ivete Sangalo|Banda Eva=!eva|Cheiro de Amor=banda cheiro de amor|Terra Samba=terrasamba|É o Tchan=e o tchan,gera samba,!tchan|Araketu=ara ketu|Netinho=!netinho|Asa de Águia|Chiclete com Banana|Olodum|Timbalada|Harmonia do Samba|Luiz Caldas|Margareth Menezes|Companhia do Pagode|Banda Beijo|Claudia Leitte|Babado Novo|Jammil|Gang do Samba|Banda Mel|Reflexu's=reflexus|Tchakabum|As Meninas=!as meninas|Pimenta Nativa|Psirico|Parangolé|Saulo=!saulo|Bragadá|Patchanka|Rapazolla|Bom Balanço`,
  'Forró': `Luiz Gonzaga|Dominguinhos|Falamansa|Rastapé|Mastruz com Leite|Calcinha Preta|Aviões do Forró|Frank Aguiar|Limão com Mel|Magníficos=banda magnificos|Genival Lacerda|Jackson do Pandeiro|Trio Nordestino|Flávio José|Forróçacana=forrosacana,forro sacana|Wesley Safadão=garota safada|Trio Virgulino|Eliane=!eliane|Cavalo de Pau|Solteirões do Forró|Santanna|Os Três do Nordeste|Marinês|Rita de Cássia`,
  'Brega': `Reginaldo Rossi|Amado Batista|Odair José|Waldick Soriano=valdick soriano|Banda Calypso=!calypso|Falcão=!falcao|Bartô Galeno|Carlos Alexandre|Fernando Mendes|José Ribeiro|Lindomar Castilho|Perla=!perla|Diana=!diana|Balthazar|Joelma|Zezo=!zezo|Adelino Nascimento|Gilliard`,
  'Gospel': `Aline Barros|Fernandinho|Diante do Trono|Cassiane|Kleber Lucas|Oficina G3|Ana Paula Valadão|André Valadão|Regis Danese|Anderson Freire|Eyshila|Fernanda Brum|Paulo César Baruk=paulo cesa baruk|Bruna Karla|Damares|Gabriela Rocha|Mattos Nascimento|Ludmila Ferber|Davi Sacer|Trazendo a Arca|Toque no Altar|Ministério Zoe|Thalles Roberto|Shirley Carvalhaes|Ozéias de Paula|Rose Nascimento|Lauriete|Elaine de Jesus|Marquinhos Gomes|Alda Célia|Adhemar de Campos|Asaph Borba|Vencedores por Cristo|Arautos do Rei|Heritage Singers|Harpa Cristã|Cristina Mel|Rebanhão|Catedral=!catedral|Resgate=!resgate|Katsbarnea|Fruto Sagrado|Voz da Verdade|Hillsong|Michael W Smith=michael w. smith|Amy Grant|Ron Kenoly|Kirk Franklin|Isadora Pompeo|Preto no Branco|Leonardo Gonçalves|Prisma Brasil|Álvaro Tito|Sérgio Lopes`,
  'Católica': `Padre Marcelo Rossi=pe marcelo rossi,pe. marcelo rossi|Padre Zezinho=pe zezinho,pe. zezinho|Padre Fábio de Melo=fabio de melo|Anjos de Resgate|Rosa de Saron|Eliana Ribeiro|Celina Borges|Adriana Arydes|Juninho Cassimiro|Padre Jonas Abib|Dunga=!dunga|Walmir Alencar|Ministério Adoração e Vida|Colo de Deus|Vida Reluz|Eugênio Jorge|Ziza Fernandes|Comunidade Shalom|Padre Reginaldo Manzotti|Padre Antônio Maria|Flavinho=!flavinho|Suely Façanha|Irmã Kelly Patrícia|Cantores de Deus|Thiago Brado|Rogerinha Moreira`,
  'Reggae': `Cidade Negra|Bob Marley|Natiruts|Tribo de Jah|Planta e Raiz|Armandinho=!armandinho|Edson Gomes|Maskavo=maskavo roots|UB40=ub 40|Jimmy Cliff|Peter Tosh|Inner Circle|Big Mountain|Shaggy|Maxi Priest|Magic!=!magic|Ponto de Equilíbrio|Chimarruts|Adão Negro|Diamba|Alpha Blondy|Eddy Grant`,
  'Infantil': `Xuxa=xuxa|Balão Mágico=turma do balao magico|Chiquititas|Músicas Infantis|Angélica=!angelica|Eliana=!eliana|Mara Maravilha|Galinha Pintadinha|Palavra Cantada|Patati Patatá|Bia Bedran|Os Saltimbancos=saltimbancos`,
  'Rock': `The Beatles=beatles,the beatles,!beetles|John Lennon=lennon|Paul McCartney=mccartney|George Harrison|Ringo Starr|The Rolling Stones=rolling stones|Queen=!queen,!queem|Led Zeppelin|Pink Floyd|Deep Purple|Black Sabbath|Ozzy Osbourne=!ozzy|Iron Maiden|Metallica|Megadeth|Slayer|Pantera=!pantera|AC/DC=ac dc,!acdc|Guns N' Roses=guns n roses,guns n' roses,guns and roses,guns & roses,!guns|Aerosmith|Bon Jovi|Van Halen=van halem|Scorpions=scorpions|Kiss=!kiss|Def Leppard|Whitesnake|Mötley Crüe=motley crue|Poison=!poison|Extreme=!extreme|Mr. Big=mr big|Nirvana|Pearl Jam|Soundgarden|Alice in Chains|Stone Temple Pilots|Foo Fighters|Red Hot Chili Peppers=red hot chilli peppers|Green Day|The Offspring=offspring|Blink-182=blink 182,blink182|Sum 41|Limp Bizkit|Linkin Park|Korn=!korn|Creed=!creed|Nickelback|3 Doors Down|Evanescence|U2=!u2|R.E.M.=!rem,!r.e.m|The Police=!police,the police|Sting=!sting|Dire Straits|Mark Knopfler|Eric Clapton=!clapton|Cream=!cream|The Doors=!doors,the doors|Jimi Hendrix=!hendrix|Janis Joplin|Creedence Clearwater Revival=creedence|The Who=!the who|The Kinks=!kinks|The Animals=!animals|The Eagles=!eagles|America=!america|Fleetwood Mac|Supertramp|Genesis=!genesis|Phil Collins=phill collins|Peter Gabriel|Yes=!yes|Rush=!rush|Jethro Tull|Emerson Lake & Palmer=emerson lake|Boston=!boston|Journey=!journey|Foreigner=!foreigner|Toto=!toto|Kansas=!kansas|Survivor=!survivor|Europe=!europe|Asia=!asia|Chicago=!chicago|Bruce Springsteen=springsteen|Bryan Adams=brian adams|Tom Petty|Billy Idol|Billy Joel|The Cure=!cure,the cure|The Smiths=!smiths|Oasis=!oasis|Radiohead|Coldplay|The Verve=!verve|Blur=!blur|The Cranberries=cranberries|Alanis Morissette=alanis|Avril Lavigne|No Doubt=!no doubt|Garbage=!garbage|Smashing Pumpkins|Hootie & the Blowfish=hootie|Counting Crows|Goo Goo Dolls|Matchbox 20=matchbox twenty|Lenny Kravitz|ZZ Top|Lynyrd Skynyrd=lynyrd|Santana=!santana|Steppenwolf|Deep Blue Something|Men at Work|INXS=!inxs|Midnight Oil|Simple Minds|Tears for Fears|Duran Duran|A-ha=!a ha|Spandau Ballet|Pet Shop Boys|Depeche Mode|New Order|The Cars=!the cars|Elvis Presley=!elvis|Chuck Berry|Little Richard|Jerry Lee Lewis|Buddy Holly|Bill Haley|Roy Orbison|Magnus Uggla|Rod Stewart|Meat Loaf|Bad Company|Joe Cocker|Gary Moore|Steve Vai|Joe Satriani|Yngwie Malmsteen|Dream Theater|Helloween|Manowar|Nightwish|System of a Down|Rage Against the Machine|Marilyn Manson|Rammstein|Roxette|Simply Red|Travis=!travis|Third Eye Blind|Semisonic|Sugar Ray|Smash Mouth|Barenaked Ladies|Crash Test Dummies|Talking Heads|Blondie|Pretenders=!pretenders|Beach Boys=the beach boys|The Mamas & the Papas=mamas and the papas,mamas & papas|Simon & Garfunkel=simon e garfunkel,simon and garfunkel|Bob Dylan=!dylan|Neil Young|Cat Stevens|James Taylor|The Rembrandts=rembrants,rembrandts|Bangles|Falco=!falco`,
  'Pop': `ABBA|Bee Gees=beegees|Michael Jackson|Madonna|Mariah Carey|Celine Dion|Whitney Houston|Britney Spears|Christina Aguilera|Backstreet Boys=backstreet|*NSYNC=!nsync,n sync|Spice Girls|Westlife|Boyzone|Five=!five|All Saints|Atomic Kitten|S Club 7|Steps=!steps|A*Teens=a teens,!ateens|Ace of Base|Aqua=!aqua|Vengaboys|Robbie Williams|Take That|Elton John|George Michael|Wham!=!wham|Kylie Minogue|Cher=!cher|Barbra Streisand=barbara streisand|Carpenters=!the carpenters|Lionel Richie|Diana Ross|Stevie Nicks|Laura Pausini|Eros Ramazzotti|Andrea Bocelli=!bocelli|Alejandro Sanz|Luis Miguel|Julio Iglesias|Enrique Iglesias|Ricky Martin|Shakira|Thalia=!thalia|Chayanne|Gloria Estefan|Café Quijano|Maná=!mana|Ricardo Montaner|Cristian Castro|Jennifer Lopez|Jessica Simpson|Pink=!pink,!p!nk|Dido=!dido|Enya=!enya|The Corrs=corrs|Savage Garden|Hanson=!hanson|Natalie Imbruglia|Anastacia|Nelly Furtado|Vanessa Carlton|Norah Jones|Lara Fabian|Olivia Newton-John=olivia newton john|Bonnie Tyler|Cyndi Lauper|Tina Turner|Annie Lennox|Eurythmics=eurythimics|Culture Club|Boy George|Rick Astley|Bananarama|Modern Talking|Sandra=!sandra|Alphaville|Berlin=!berlin|Neil Diamond|Barry Manilow|Engelbert Humperdinck|Tom Jones|Paul Anka|Neil Sedaka|Pat Boone|The Platters=platters|Connie Francis|Cliff Richard|The Shadows=!the shadows|Nat King Cole=nat king cole|Frank Sinatra=!sinatra|Dean Martin|Tony Bennett|Sammy Davis Jr|Perry Como|Doris Day|Edith Piaf|Charles Aznavour|Ray Conniff=ray conif,ray coniff|Burt Bacharach|Henry Mancini|Kenny G|Richard Clayderman|Zamfir|Björk=!bjork,bjoerk|Sade=!sade|Seal=!seal|Des'ree=!desree|M People|Lisa Stansfield|Sarah Brightman|Josh Groban|Michael Bublé=michael buble|Christina Perri|Adele=!adele|Beyoncé=beyonce|Rihanna|Lady Gaga|Katy Perry|Bruno Mars|Ed Sheeran|Taylor Swift|Justin Bieber|Justin Timberlake|Miley Cyrus|Alicia Keys=alicia keyes|Black Eyed Peas|Maroon 5|Bosson=!bosson|Safri Duo|t.A.T.u.=!tatu|Las Ketchup|O-Zone=!o zone|Richard Marx|Michael Bolton|Peter Cetera|Air Supply|Chris de Burgh|Jon Secada|Marc Anthony|Lou Bega|Los Del Rio|Ray Parker Jr|Bobby McFerrin|Kenny Rogers|Dolly Parton|John Denver|Garth Brooks|Shania Twain|LeAnn Rimes|Faith Hill|Johnny Cash|Willie Nelson|Hank Williams|Alan Jackson|George Strait|Reba McEntire|Glee=!glee|Tamia=!tamia`,
  'Blues / Soul': `Stevie Wonder|Marvin Gaye|Ray Charles|Aretha Franklin|James Brown|Otis Redding|Sam Cooke|Al Green|Barry White|Commodores|Earth, Wind & Fire=earth wind & fire,earth wind and fire,earth wind|Kool & the Gang=kool and the gang|The Temptations=!temptations|Four Tops|The Supremes=!supremes|Jackson 5=jackson five|Gladys Knight|Percy Sledge|Ben E. King=ben e king|B.B. King=bb king,b b king|Roberta Flack|Bill Withers|Boyz II Men=boyz 2 men|Destiny's Child=destinys child,destiny s child|TLC=!tlc|Toni Braxton|R. Kelly=r kelly|Usher=!usher|Brandy=!brandy|Monica=!monica|En Vogue|Luther Vandross|George Benson|Anita Baker|Lauryn Hill|Fugees|Eminem|Snoop Dogg=snoop dog|2Pac=!2pac,tupac,tu pac|Dr. Dre=dr dre|Notorious B.I.G.=notorious big|Puff Daddy=!puff|Ja Rule|Busta Rhymes|Will Smith|MC Hammer|Vanilla Ice|Coolio|Nelly=!nelly|Jay-Z=!jay z|50 Cent|OutKast|Missy Elliott|Tavares=!tavares|The Isley Brothers=isley brothers|The O'Jays=!ojays|Etta James|Amy Winehouse|Louis Armstrong|Ella Fitzgerald|Billie Holiday|Duke Ellington|Glenn Miller|Benny Goodman|Dave Brubeck|Miles Davis|John Coltrane|Charlie Parker|Thelonious Monk|Chick Corea|Herbie Hancock|Pat Metheny|Count Basie|Scott Joplin`,
  'Eletrônica': `Gigi D'Agostino=gigi d agostino,gigi dagostino|Eiffel 65|Alice Deejay=alice dj,alice deejay|Haddaway|Corona=!corona|Snap!=!snap|La Bouche|Technotronic|Culture Beat|2 Unlimited|Dr. Alban=dr alban|Double You|Ice MC|DJ Bobo|Robert Miles|Faithless=!faithless|The Prodigy=prodigy|Chemical Brothers|Fatboy Slim|Daft Punk|Moby=!moby|Underworld=!underworld|Paul Van Dyk|ATB=!atb|Darude|Tiësto=tiesto|Jean Michel Jarre=jean-michel jarre|Kraftwerk|Vangelis|Basement Jaxx|Stardust=!stardust|Modjo|Sash!=!sash|Scooter=!scooter|Black Box|C+C Music Factory=c c music factory|Information Society|Erasure|Real McCoy|Captain Jack|Gala=!gala|Whigfield|Mr. President=mr president|David Guetta|Avicii|Donna Summer|Gloria Gaynor|Village People|KC & the Sunshine Band=kc and the sunshine|Boney M=boney m|Chic=!chic|Sister Sledge|Santa Esmeralda|Patrick Hernandez|Barrabas`,
  'Clássica': `Bach=!bach,j s bach,johann sebastian bach|Beethoven|Mozart|Chopin|Vivaldi|Tchaikovsky=tchaikovski,tschaikowsky|Handel=!handel,haendel|Haydn|Schubert|Schumann|Brahms|Liszt|Debussy|Ravel=!ravel|Wagner=!wagner|Verdi=!verdi|Puccini|Rossini|Strauss=!strauss,johann strauss|Mendelssohn|Paganini|Grieg|Dvorak|Rachmaninoff=rachmaninov|Satie|Pachelbel|Albinoni|Villa-Lobos=villa lobos|Carlos Gomes|Bizet|Offenbach|Scarlatti|Mussorgsky|Stravinsky|Mahler|Gershwin|Franz Lehar`,
};

/** pastas que dizem o estilo: [padrão no nome da pasta, estilo, vale mais que o estilo do cantor?] */
const PASTAS = [
  [/catolic/, 'Católica', 1], [/religios|gospel|evangelic|louvor|christian(?! e)/, 'Gospel', 1],
  [/infanti|crianca|kids/, 'Infantil', 1], [/christmas|natal(?!i)/, 'Natal', 1], [/comemorac|casament|anivers/, 'Festas', 1],
  [/hinos? nacion|hinos? de/, 'Hinos', 1], [/filmes? e series|trilha|disney|broadway|movie|soundtrack|tv/, 'Filmes e séries', 1],
  [/orquestr|classic|erudit/, 'Clássica', 0], [/reggae|reggaae/, 'Reggae', 0], [/sertanej|modao/, 'Sertanejo', 0], [/samba/, 'Samba', 0], [/pagode/, 'Pagode', 0],
  [/choro/, 'Instrumental', 0], [/\bmpb\b/, 'MPB / Pop Rock', 0], [/forro/, 'Forró', 0], [/\baxe\b/, 'Axé', 0], [/dance|techno|eletron/, 'Eletrônica', 0], [/bossa/, 'Bossa Nova', 0],
  [/internaciona/, 'Outras internacionais', -1], [/naciona/, 'Outras nacionais', -1],
];
/** o próprio nome diz: tema de filme, natal, hino */
const NOMES = [
  [/\b(?:theme tune|movie|james bond|star wars|indiana jones|mission impossible|x files|star trek|jurassic park|pink panther|harry potter|chariots of fire)\b/, 'Filmes e séries'],
  [/\b(?:christmas|jingle bells?|noite feliz|silent night|natal)\b/, 'Natal'], [/^hino\b/, 'Hinos'],
  [/\b(?:sertanejo & forro|sertanejo e forro)\b/, 'Sertanejo'], [/\bharpa crista\b/, 'Gospel'], [/\bcarnaval\b/, 'Axé'],
];
export const SEM_ESTILO = 'Sem estilo';
export const ULTIMOS = ['Outras nacionais', 'Outras internacionais', SEM_ESTILO];

/* índice pela primeira palavra de cada grafia */
const palavrasDe = s => semAcento(s).replace(/&/g, ' e ').split(/[^a-z0-9]+/).filter(Boolean);
let INDICE = null, JUNTOS = null;
function indice() {
  if (INDICE) return INDICE;
  INDICE = new Map(); JUNTOS = [];
  for (const [estilo, lista] of Object.entries(ARTISTAS)) for (const item of lista.split('|')) {
    const corte = item.indexOf('='), nome = (corte < 0 ? item : item.slice(0, corte)).trim().replace(/^!/, '');
    const outras = corte < 0 ? [] : item.slice(corte + 1).split(','), junto = palavrasDe(nome).join(' ');
    const grafias = corte < 0 ? [item] : [outras.some(o => o.startsWith('!') && palavrasDe(o).join(' ') === junto) ? '' : nome, ...outras];
    for (const gr of grafias) {
      const so = gr.trim().startsWith('!'), p = palavrasDe(gr.replace('!', ''));
      if (!p.length) continue;
      const a = { nome, estilo, p, so, tam: p.join('').length };
      if (!INDICE.has(p[0])) INDICE.set(p[0], []);
      INDICE.get(p[0]).push(a);
      if (!so && a.tam >= 9 && p.length > 1) JUNTOS.push({ ...a, j: p.join('') });
    }
  }
  return INDICE;
}

const LIMPA = /^[\s\-–—_.,;:&|/\\~!]+|[\s\-–—_.,;:&|/\\~(]+$/g;
const semBorda = s => s.replace(/\[\d*\]/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s*[-–—]\s*[-–—]+\s*/g, ' - ').replace(/\s{2,}/g, ' ').replace(LIMPA, '').trim();

/** procura no nome um cantor conhecido: {artista, estilo, titulo} ou null */
export function acharArtista(nome) {
  const idx = indice(), n = semAcentoIgual(nome), ps = [];
  for (const m of n.matchAll(/[a-z0-9]+|&/g)) ps.push({ t: m[0] === '&' ? 'e' : m[0], i: m.index, f: m.index + m[0].length });
  let melhor = null;
  for (let k = 0; k < ps.length; k++) for (const a of idx.get(ps[k].t) || []) {
    let j = 1; while (j < a.p.length && ps[k + j] && ps[k + j].t === a.p[j]) j++;
    if (j < a.p.length || (melhor && melhor.a.tam >= a.tam)) continue;
    const i = ps[k].i, f = ps[k + j - 1].f;
    if (a.so && !(limite(n.slice(0, i), true) && limite(n.slice(f), false) && a.p.length < ps.length)) continue;
    melhor = { a, i, f };
  }
  if (!melhor) for (const p of ps) { // “CAROLINA CHICOBUARQUE”: tudo junto
    if (p.t.length < 9) continue;
    const a = JUNTOS.find(x => p.t.startsWith(x.j) || p.t.endsWith(x.j));
    if (a) { const ini = p.t.startsWith(a.j); melhor = { a, i: ini ? p.i : p.f - a.j.length, f: ini ? p.i + a.j.length : p.f }; break; }
  }
  if (!melhor) return null;
  const titulo = semBorda(nome.slice(0, melhor.i) + ' - ' + nome.slice(melhor.f));
  return { artista: melhor.a.nome, estilo: melhor.a.estilo, titulo: /[a-z0-9]/i.test(titulo) ? titulo : nome };
}
/** sem acento, com o mesmo número de letras (para achar a posição no nome original) */
const semAcentoIgual = s => [...s].map(c => { if (c === '¦') return 'a'; /* “Legi¦o”: acento estragado do DOS */ const x = c.normalize('NFD')[0].toLowerCase(); return x.length === c.length ? x : ' '.repeat(c.length); }).join('');
/** o trecho encosta na borda do nome ou num hífen? */
const limite = (t, antes) => !/[a-z0-9]/.test(t) || (antes ? /[-–—(,]\s*$/ : /^[\s!.]*(?:\[\d+\]\s*)?(?:[-–—),]|\d*$)/).test(t);

const NAO_E_CANTOR = /^(?:\d+|infantil|sertanejo.*|forro|samba|pagode|star trek|star wars|turrican.*|a bela e a fera|disney|theme|theme tune|tune|tv|movie|medley|pot.*|christmas|natal|carnaval|hino.*|internacional|nacional|sozinho|instrumental|remix|unknown|desconhecido|various|m|ao vivo|parte.*|versao.*|.{1,3})$/;
const partesDe = s => s.split(/\s*[–—]\s*|\s+-\s*|\s*-\s+/).map(x => x.trim()).filter(Boolean);
const bonito = s => s === s.toUpperCase() || s === s.toLowerCase() ? s.toLowerCase().replace(/(^|[\s.'(])(\p{L})/gu, (x, a, b) => a + b.toUpperCase()).replace(/ (E|De|Da|Do|Dos|Das|Of|The|And) /g, x => x.toLowerCase()) : s;

/**
 * Põe em cada música da nuvem: artista, titulo e estilo.
 * grupos: [{nome, dir, estilo}]
 */
export function classificar(grupos) {
  const parceiros = new Map(), donos = new Map();
  for (const g of grupos) {
    const x = acharArtista(g.nome);
    g.artista = x ? x.artista : ''; g.titulo = x ? x.titulo : g.nome; g.doArtista = x ? x.estilo : '';
    if (x) { const t = semAcento(g.titulo).replace(/[^a-z0-9]+/g, ' ').trim(); if (t.length > 8) donos.set(t, donos.has(t) && donos.get(t) !== x ? (donos.get(t).artista === x.artista ? x : { artista: '' }) : x); continue; }
    const p = partesDe(g.nome); if (p.length !== 2) continue;
    for (const [a, b] of [p, [p[1], p[0]]]) {
      const k = semAcento(a); if (NAO_E_CANTOR.test(k)) continue;
      if (!parceiros.has(k)) parceiros.set(k, { nomes: {}, com: new Set() });
      const y = parceiros.get(k); y.com.add(semAcento(b).replace(/[^a-z]+/g, '')); y.nomes[a] = (y.nomes[a] || 0) + 1;
    }
  }
  for (const g of grupos) {
    if (!g.artista) { // cantor que não está na lista, mas se repete com músicas diferentes
      const p = partesDe(g.nome);
      if (p.length === 2) {
        const [a, b] = p.map(x => { const y = parceiros.get(semAcento(x)); return y ? y.com.size : 0; });
        if (Math.max(a, b) >= 3 && a !== b) {
          const i = a > b ? 0 : 1;
          g.artista = bonito(Object.entries(parceiros.get(semAcento(p[i])).nomes).sort((x, y) => y[1] - x[1])[0][0]); g.titulo = p[1 - i];
        }
      }
    }
    if (!g.artista) { // só o título: vale o cantor de outro arquivo com o mesmo título, se for um só
      const d = donos.get(semAcento(g.nome).replace(/[^a-z0-9]+/g, ' ').trim());
      if (d && d.artista) { g.artista = d.artista; g.doArtista = d.estilo; }
    }
    const dir = semAcento(g.dir), pasta = PASTAS.find(([re]) => re.test(dir)), nn = semAcento(g.nome), pn = NOMES.find(([re]) => re.test(nn));
    g.grupo = g.estilo || (pasta && pasta[2] === 1 ? pasta[1] : '') || (pasta && pasta[1] === 'Reggae' ? 'Reggae' : '') || g.doArtista || (pn && pn[1]) || (pasta && pasta[1]) || SEM_ESTILO;
    if (!g.estilo && !ULTIMOS.includes(g.grupo)) g.estilo = g.grupo;
  }
  return grupos;
}
