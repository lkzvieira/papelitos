import { createContext, useContext } from "react"
import type { Lang, RoundKey } from "../../supabase/functions/_shared/engine"

const pt = {
  connecting: "Conectando…",
  connectingTo: (code: string) => `Conectando à sala ${code}`,
  room: "Sala",
  tagline: "Descrever, mímica, uma palavra e barulho.",
  language: "Idioma",
  // home
  codePlaceholder: "CÓDIGO",
  joinRoom: "Entrar na sala",
  createTv: "Criar sala nesta tela (TV)",
  modesBtn: "🎲 Modos de jogo",
  ideaBtn: "💡 Me dá uma ideia",
  ideaMore: "Outras ideias",
  ideaNone: "Sem mais ideias agora",
  modesTitle: "Modos de jogo",
  modeClassic: "Clássico",
  modeClassicDesc: "Cada um escreve o que quiser.",
  modeLetter: "Letra inicial",
  modeLetterDesc: "Todos os papelitos começam com a mesma letra.",
  pickLetter: "Escolha a letra",
  randomLetter: "🎲 Sortear",
  randomLetterChosen: "Letra sorteada na hora",
  modeChip: (letter: string | null) => (letter ? `🔤 Letra inicial: ${letter}` : `🔤 Letra inicial: sorteada`),
  letterRule: (l: string) => `Todo papelito começa com\u00a0${l}`,
  letterBadge: (l: string) => `Só vale com ${l}!`,
  newLetter: "🎲 Outra letra",
  wrongLetterHint: (l: string) => `Tem que começar com ${l}`,
  demoLetterMode: "🔤 Modo letra",
  onlineMissing: "O modo online ainda não está configurado neste endereço. Use a demo pra testar.",
  tryDemo: "Testar a demo (tudo nesta tela)",
  tryDemoShort: "🧪 Testar a demo",
  notFoundTitle: "Partida não encontrada",
  notFoundHint: (code: string) => `Não tem nenhuma sala ${code} rolando agora.`,
  checkCode: "Confira novamente o código.",
  backIn: (s: number) => `Retornando para a tela principal em ${s}…`,
  backHome: "Voltar para o início",
  rankingButton: "📊 Ranking",
  rankingTitle: "🏆 Ranking de palavras",
  rankingSub: "As mais jogadas em todas as partidas",
  rankingDemo: "(na demo o ranking é inventado)",
  gamesN: (n: number) => `${n} partida${n === 1 ? "" : "s"}`,
  thisGame: "desta partida",
  fromThisGame: "Desta partida:",
  rankingEmpty: "Ainda não tem palavras no ranking. Joguem uma partida!",
  rankingError: "Não deu pra carregar o ranking agora.",
  rankingSearch: "Buscar palavra",
  allLangs: "Todos",
  loadingDots: "Carregando…",
  tvExplain: "Esta tela vira a TV do jogo. Os jogadores entram pelo celular.",
  createRoom: "Criar sala",
  back: "Voltar",
  backPrev: "Tela anterior",
  backToMenu: "Menu principal",
  backConfirm: "Tem gente na sala. Toque de novo para sair",
  // settings
  cardsPerPlayer: "Papelitos por pessoa",
  secondsPerTurn: "Segundos por turno",
  decrease: "Diminuir",
  increase: "Aumentar",
  // lobby
  joinByPhone: "Entre pelo celular",
  tvSleepAlert: "⚠️ Jogando na TV? Se ela tiver timer de desligamento (sleep timer ou auto power off), desative antes de começar, para a tela não apagar no meio da partida.",
  codeLabel: "código",
  demoBox: "Na partida de verdade aqui aparecem o QR code e o código da sala.",
  demoBox2: "Na demo, troque de jogador na barra de cima.",
  waitingPeople: "Esperando a galera entrar…",
  start: "Começar",
  missingPlayers: (n: number) => `Faltam ${n} jogador${n > 1 ? "es" : ""}`,
  footer: (url: string, code: string) => (
    <>
      Entre em <b>{url}</b> com o código <b>{code}</b>
    </>
  ),
  // writing
  writeYours: "Escrevam seus papelitos!",
  perPersonReady: (n: number, ready: number, total: number) => `${n} por pessoa · ${ready}/${total} prontos`,
  drawTeams: "Sortear os times",
  waitingAll: "Esperando todo mundo…",
  // teams
  theTeams: "Os times",
  switchTeam: "Trocar de time",
  tapToSwitch: "Toque num jogador pra trocar de time.",
  reshuffle: "Sortear de novo",
  letsPlay: "Bora jogar!",
  // turn
  turnOf: "Vez de",
  roundOf: (n: number, total: number) => `ROUND ${n} DE ${total}`,
  voteKicker: "O jogo acabou! Mas antes de mostrar o vencedor…",
  counting: "Contando os pontos…",
  bestPapelitos: "🗳️ Melhores papelitos da galera",
  allPapelitos: "📜 Os papelitos da partida",
  votePts: (n: number) => `${n} ponto${n === 1 ? "" : "s"} de voto`,
  prevAward: "Prêmio anterior",
  nextAward: "Próximo prêmio",
  fromZero: "Começando do zero…",
  finalScore: "🏆 Placar final",
  awardsNext: "Agora vêm os prêmios…",
  bestPlace: (place: number) => `${["🥇 1º", "🥈 2º", "🥉 3º"][place - 1]} melhor papelito`,
  writtenBy: (who: string, team: string) => `escrito por ${who} (${team})`,
  skipShow: "Pular ›",
  lookAtTv: "👀 O resultado está na TV!",
  seeMyResult: "Ver meu resultado",
  voteTitle: "🗳️ Vote nos 3 melhores papelitos!",
  voteTvHint: "Pelo celular: 🥇 vale 3 pontos, 🥈 2 e 🥉 1. Não dá pra votar nos seus.",
  votedCount: (n: number, total: number) => `${n} de ${total} já votaram`,
  closeVote: "Encerrar votação agora",
  votePhoneTitle: "Vote nos 3 melhores papelitos",
  votePhoneHint: "1º toque = 🥇, depois 🥈 e 🥉. Toque de novo pra tirar.",
  sendVotes: "Enviar votos",
  votesSent: "Votos enviados!",
  votesSentHint: "Esperando o resto da galera. O resultado aparece na TV.",
  changeVotes: "Mudar meus votos",
  roundOver: (n: number) => `Fim do round ${n}!`,
  thisRound: "neste round",
  allTied: "Empatados!",
  ahead: (team: string, n: number) => `${team} na frente por ${n}`,
  whoStarts: "Quem começa:",
  tapStart: "aperte Começar no celular",
  carried: (name: string, s: number) => `A tigela esvaziou! ${name} continua com ${s}s que sobraram.`,
  grabPhone: "Pega o celular e aperta Começar.",
  skipPlayer: "Pular jogador",
  passTurn: "Passar a vez pro outro time",
  passTurnShort: "Passar a vez",
  guesses: (team: string) => `${team} adivinha!`,
  correctCount: "acertos",
  inBowl: "na tigela",
  timeUp: "Acabou o tempo!",
  bowlEmpty: "A tigela esvaziou!",
  checking: (name: string) => `${name} está conferindo os acertos.`,
  checkingShort: (name: string) => `${name} está conferindo`,
  noHits: "Nenhum acerto dessa vez.",
  hostConfirm: "Confirmar pelo host",
  // end
  tie: "Empate! Joguem de novo pra desempatar.",
  tieShort: "Empate!",
  won: (team: string) => `${team} venceu!`,
  mvp: "Craque da partida",
  hotTurn: "🔥 Turno mais quente",
  hotTurnDetail: (n: number, round: string) => `${n} acerto${n === 1 ? "" : "s"} num turno só · ${round}`,
  hotTurnTimes: (n: number, times: number) => `${n} acerto${n === 1 ? "" : "s"} num turno só · ${times} vezes`,
  inRound: (n: number) => `${n} acerto${n === 1 ? "" : "s"} no round`,
  hotTurnMine: "🔥 O turno mais quente foi seu!",
  yourAwards: "Seus prêmios",
  roundStar: { descrever: "Fera da descrição", mimica: "Mímico de ouro", umaPalavra: "Mestre da palavra única", barulho: "Barulhento oficial" } as Record<string, string>,
  and: " e ",
  points: "pontos",
  playAgain: "Jogar de novo",
  youWon: "Vocês venceram!",
  youLost: "Não foi dessa vez",
  yourPoints: (n: number) => `Você fez ${n} ponto${n === 1 ? "" : "s"}.`,
  // phone
  gameStarted: "Essa partida já começou. Espere a próxima!",
  whoAreYou: "Quem é você?",
  yourName: "Seu nome",
  enter: "Entrar",
  youreIn: "Você está dentro!",
  inRoomLook: (n: number) => `${n} na sala. Olhe pra TV.`,
  everyoneIn: "Todo mundo entrou, começar",
  inBowlTitle: "Papelitos na tigela!",
  ready: (r: number, t: number) => `${r}/${t} prontos`,
  editMine: "Editar os meus",
  writeN: (n: number) => `Escreva ${n} papelito${n > 1 ? "s" : ""}`,
  writeHint: "Pessoas, filmes, coisas, frases… Ninguém vai ver até a hora do jogo.",
  paperN: (i: number) => `Papelito ${i}`,
  toBowl: "Jogar na tigela",
  youAreIn: "Você é do",
  withYou: "Com você:",
  stillYou: (s: number) => `Continua com você! ${s}s`,
  yourTurn: "Sua vez!",
  readyHint: "Quando estiver pronto, aperte começar. O tempo corre na hora.",
  skipMyTurn: "Pular minha vez",
  tapAgainSkip: "Toque de novo pra pular",
  turnOfName: (name: string) => `Vez de ${name}`,
  yourTeamGuesses: "Seu time vai adivinhar. Atenção!",
  otherTeamPlays: "O outro time joga agora. Fica de olho.",
  guess: "Adivinha!",
  relax: "Relaxa, é a vez do outro time",
  isPlaying: (name: string) => `${name} está jogando`,
  swapTo: "Trocar pro pulado:",
  skip: "Pular",
  gotIt: "Acertou!",
  introReady: "Ok, pronto?",
  introGo: "JÁ!",
  hitsThisTurn: (n: number) => `${n} acertos nesse turno`,
  uncheck: "Desmarque o que não valeu.",
  nextRoundWith: (s: number) => `Se estiver tudo certo, você começa o próximo round com ${s}s.`,
  confirm: "Confirmar",
  back2: "Voltar",
  screenOn: "Tela sempre ligada",
  screenOnHint: "O jogo está impedindo a tela de apagar.",
  tapKeepAwake: "Toque aqui pra tela não apagar",
  // how to play
  howTo: "Como jogar",
  close: "Fechar",
  gotItClose: "Entendi!",
  howSteps: [
    ["Monte a sala", "Abra o jogo no notebook ou na TV e crie a sala. Cada pessoa entra pelo celular com o QR code ou o código de 4 letras. Precisa de pelo menos 4 pessoas."],
    ["Escreva os papelitos", "Cada um escreve seus papelitos em segredo: pessoas, filmes, coisas, frases. Tudo vai pra mesma tigela."],
    ["Dois times", "Os times são sorteados e jogam alternando. Na sua vez, o seu celular mostra um papelito e o seu time tenta adivinhar."],
    ["Corra contra o tempo", "Acertou? Toque em Acertou e vem o próximo. Pode pular um papelito: ele fica guardado e dá pra alternar entre os dois. Quando acertar um deles, o pulo volta."],
    ["Confira os acertos", "Quando o tempo acaba, quem jogou desmarca o que não valeu. Cada acerto vale 1 ponto pro time."],
  ] as [string, string][],
  roundsTitle: "4 rounds com os mesmos papelitos",
  roundsHint: "Quando a tigela esvazia, começa o próximo round com todos os papelitos de volta. Se sobrar tempo, você continua jogando no round seguinte.",
  winRule: "No fim dos 4 rounds, vence o time com mais pontos.",
  // tie-break
  tbTitle: "Empate! Hora do desempate",
  tbAttempt: (n: number) => `Desempate · tentativa ${n}`,
  tbHow: "Cada time escolhe 1 mímico e 1 escritor. Os escritores escrevem um papelito em segredo, os papelitos são embaralhados e cada mímico recebe um. Vence o time que acertar mais rápido.",
  tbPickTitle: "Escolham os papéis",
  tbMimer: "Mímico",
  tbWriter: "Escritor",
  tbIMime: "Eu faço a mímica",
  tbIWrite: "Eu escrevo o papelito",
  tbRelease: "Pra desistir do papel, toque nele de novo.",
  tbRandom: "Sortear os papéis",
  tbYouMime: "Você vai fazer a mímica!",
  tbYouWrite: "Você vai escrever o papelito!",
  tbWaitRoles: "Esperando os times escolherem…",
  tbWritingTitle: "Os escritores estão escrevendo…",
  tbWriteTitle: "Escreva o papelito do desempate",
  tbWriteHint: "Pode cair pro seu time ou pro outro. Escreva algo que qualquer pessoa conheça: nada muito fácil, nada muito difícil, nada de piada interna.",
  tbSend: "Jogar na tigela",
  tbSent: "Papelito enviado!",
  tbUpNow: (team: string) => `Vez do ${team}`,
  tbMimerIs: (name: string) => `Mímico: ${name}`,
  tbPressStart: "Mímico, aperte Começar no celular.",
  tbYourTurn: "Sua vez de fazer a mímica!",
  tbStartHint: "O tempo corre assim que você apertar. Quando o seu time acertar, toque em Acertou!",
  tbGuess: "Adivinha! É a mímica do seu time.",
  tbWatch: "Assista: é a vez do outro time.",
  tbDontGuess: "🤐 Essa palavra é a sua. Não chute!",
  tbCanGuess: "Essa palavra não é a sua: pode chutar!",
  tbUndo: "Toquei sem querer: desfazer",
  tbDone: (team: string, s: string) => `${team}: ${s}`,
  tbTimeOut: "não acertou",
  tbSeeResult: "Ver resultado",
  tbBothPlayed: "Os dois times jogaram!",
  tbAgain: "Ninguém venceu esse. Vamos de novo!",
  tbWonBy: (team: string) => `${team} venceu no desempate!`,
  tbWords: "Palavras do desempate",
  seconds: (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")}s`,
  // demo
  demoSeeAs: "Demo · ver como:",
  fillRoom: (n: number) => `Encher sala (${n})`,
  addPlayer: "+ jogador",
  fillCards: "Preencher papelitos de todos",
  forceTie: "Simular empate",
  exit: "Sair",
}

type Dict = typeof pt

const en: Dict = {
  connecting: "Connecting…",
  connectingTo: (code: string) => `Connecting to room ${code}`,
  room: "Room",
  tagline: "Describe, charades, one word and noises.",
  language: "Language",
  codePlaceholder: "CODE",
  joinRoom: "Join room",
  createTv: "Create a room on this screen (TV)",
  modesBtn: "🎲 Game modes",
  ideaBtn: "💡 Give me an idea",
  ideaMore: "Other ideas",
  ideaNone: "No more ideas right now",
  modesTitle: "Game modes",
  modeClassic: "Classic",
  modeClassicDesc: "Everyone writes whatever they like.",
  modeLetter: "Starting letter",
  modeLetterDesc: "Every papelito starts with the same letter.",
  pickLetter: "Pick the letter",
  randomLetter: "🎲 Random",
  randomLetterChosen: "Letter drawn at random",
  modeChip: (letter: string | null) => (letter ? `🔤 Starting letter: ${letter}` : `🔤 Starting letter: random`),
  letterRule: (l: string) => `Every papelito starts with\u00a0${l}`,
  letterBadge: (l: string) => `Only ${l} words!`,
  newLetter: "🎲 Another letter",
  wrongLetterHint: (l: string) => `Must start with ${l}`,
  demoLetterMode: "🔤 Letter mode",
  onlineMissing: "Online mode isn't set up at this address yet. Use the demo to try it.",
  tryDemo: "Try the demo (all on this screen)",
  tryDemoShort: "🧪 Try the demo",
  notFoundTitle: "Game not found",
  notFoundHint: (code: string) => `There's no room ${code} running right now.`,
  checkCode: "Check the code again.",
  backIn: (s: number) => `Back to the start screen in ${s}…`,
  backHome: "Back to the start",
  rankingButton: "📊 Ranking",
  rankingTitle: "🏆 Word ranking",
  rankingSub: "The most played across all games",
  rankingDemo: "(the demo ranking is made up)",
  gamesN: (n: number) => `${n} game${n === 1 ? "" : "s"}`,
  thisGame: "this game",
  fromThisGame: "From this game:",
  rankingEmpty: "No words in the ranking yet. Go play a game!",
  rankingError: "Couldn't load the ranking right now.",
  rankingSearch: "Search a word",
  allLangs: "All",
  loadingDots: "Loading…",
  tvExplain: "This screen becomes the game's TV. Players join from their phones.",
  createRoom: "Create room",
  back: "Back",
  backPrev: "Previous screen",
  backToMenu: "Main menu",
  backConfirm: "People are in the room. Tap again to leave",
  cardsPerPlayer: "Papelitos per person",
  secondsPerTurn: "Seconds per turn",
  decrease: "Decrease",
  increase: "Increase",
  joinByPhone: "Join on your phone",
  tvSleepAlert: "⚠️ Playing on a TV? If it has a sleep timer or auto power-off, turn it off before you start so the screen doesn't go dark mid-game.",
  codeLabel: "code",
  demoBox: "In a real game, the QR code and room code show up here.",
  demoBox2: "In the demo, switch players in the bar at the top.",
  waitingPeople: "Waiting for people to join…",
  start: "Start",
  missingPlayers: (n: number) => `${n} more player${n > 1 ? "s" : ""} needed`,
  footer: (url: string, code: string) => (
    <>
      Join at <b>{url}</b> with code <b>{code}</b>
    </>
  ),
  writeYours: "Write your papelitos!",
  perPersonReady: (n: number, ready: number, total: number) => `${n} each · ${ready}/${total} ready`,
  drawTeams: "Pick the teams",
  waitingAll: "Waiting for everyone…",
  theTeams: "The teams",
  switchTeam: "Switch team",
  tapToSwitch: "Tap a player to switch their team.",
  reshuffle: "Shuffle again",
  letsPlay: "Let's play!",
  turnOf: "Up next",
  roundOf: (n: number, total: number) => `ROUND ${n} OF ${total}`,
  voteKicker: "The game is over! But before we show the winner…",
  counting: "Counting the points…",
  bestPapelitos: "🗳️ The crowd's best papelitos",
  allPapelitos: "📜 This game's papelitos",
  votePts: (n: number) => `${n} vote point${n === 1 ? "" : "s"}`,
  prevAward: "Previous award",
  nextAward: "Next award",
  fromZero: "Starting from zero…",
  finalScore: "🏆 Final score",
  awardsNext: "Now for the awards…",
  bestPlace: (place: number) => `${["🥇 1st", "🥈 2nd", "🥉 3rd"][place - 1]} best papelito`,
  writtenBy: (who: string, team: string) => `written by ${who} (${team})`,
  skipShow: "Skip ›",
  lookAtTv: "👀 The result is on the TV!",
  seeMyResult: "See my result",
  voteTitle: "🗳️ Vote for the 3 best papelitos!",
  voteTvHint: "On your phone: 🥇 is worth 3 points, 🥈 2 and 🥉 1. You can't vote for your own.",
  votedCount: (n: number, total: number) => `${n} of ${total} have voted`,
  closeVote: "Close the vote now",
  votePhoneTitle: "Vote for the 3 best papelitos",
  votePhoneHint: "1st tap = 🥇, then 🥈 and 🥉. Tap again to remove.",
  sendVotes: "Send votes",
  votesSent: "Votes sent!",
  votesSentHint: "Waiting for everyone else. The result shows on the TV.",
  changeVotes: "Change my votes",
  roundOver: (n: number) => `End of round ${n}!`,
  thisRound: "this round",
  allTied: "All tied!",
  ahead: (team: string, n: number) => `${team} ahead by ${n}`,
  whoStarts: "Who starts:",
  tapStart: "tap Start on your phone",
  carried: (name: string, s: number) => `The bowl is empty! ${name} keeps going with ${s}s left.`,
  grabPhone: "Grab your phone and tap Start.",
  skipPlayer: "Skip player",
  passTurn: "Pass to the other team",
  passTurnShort: "Pass turn",
  guesses: (team: string) => `${team} guesses!`,
  correctCount: "correct",
  inBowl: "in the bowl",
  timeUp: "Time's up!",
  bowlEmpty: "The bowl is empty!",
  checking: (name: string) => `${name} is checking the answers.`,
  checkingShort: (name: string) => `${name} is checking`,
  noHits: "No correct answers this time.",
  hostConfirm: "Confirm as host",
  tie: "It's a tie! Play again to break it.",
  tieShort: "It's a tie!",
  won: (team: string) => `${team} wins!`,
  mvp: "Player of the game",
  hotTurn: "🔥 Hottest turn",
  hotTurnDetail: (n: number, round: string) => `${n} in a single turn · ${round}`,
  hotTurnTimes: (n: number, times: number) => `${n} in a single turn · ${times} times`,
  inRound: (n: number) => `${n} in the round`,
  hotTurnMine: "🔥 You had the hottest turn!",
  yourAwards: "Your awards",
  roundStar: { descrever: "Description ace", mimica: "Golden mime", umaPalavra: "One-word master", barulho: "Noise champion" } as Record<string, string>,
  and: " and ",
  points: "points",
  playAgain: "Play again",
  youWon: "You won!",
  youLost: "Not this time",
  yourPoints: (n: number) => `You scored ${n} point${n === 1 ? "" : "s"}.`,
  gameStarted: "This game has already started. Wait for the next one!",
  whoAreYou: "Who are you?",
  yourName: "Your name",
  enter: "Join",
  youreIn: "You're in!",
  inRoomLook: (n: number) => `${n} in the room. Look at the TV.`,
  everyoneIn: "Everyone's in, start",
  inBowlTitle: "Papelitos in the bowl!",
  ready: (r: number, t: number) => `${r}/${t} ready`,
  editMine: "Edit mine",
  writeN: (n: number) => `Write ${n} papelito${n > 1 ? "s" : ""}`,
  writeHint: "People, films, things, phrases… Nobody sees them until the game.",
  paperN: (i: number) => `Papelito ${i}`,
  toBowl: "Drop in the bowl",
  youAreIn: "You're on the",
  withYou: "With you:",
  stillYou: (s: number) => `Still you! ${s}s`,
  yourTurn: "Your turn!",
  readyHint: "When you're ready, tap start. The clock starts right away.",
  skipMyTurn: "Skip my turn",
  tapAgainSkip: "Tap again to skip",
  turnOfName: (name: string) => `${name}'s turn`,
  yourTeamGuesses: "Your team is guessing. Get ready!",
  otherTeamPlays: "The other team plays now. Keep an eye out.",
  guess: "Guess!",
  relax: "Relax, it's the other team's turn",
  isPlaying: (name: string) => `${name} is playing`,
  swapTo: "Swap to the skipped one:",
  skip: "Skip",
  gotIt: "Got it!",
  introReady: "Ok, ready?",
  introGo: "GO!",
  hitsThisTurn: (n: number) => `${n} correct this turn`,
  uncheck: "Untick anything that didn't count.",
  nextRoundWith: (s: number) => `If it's all right, you start the next round with ${s}s.`,
  confirm: "Confirm",
  back2: "Back",
  screenOn: "Screen stays on",
  screenOnHint: "The game is keeping the screen from turning off.",
  tapKeepAwake: "Tap here to keep the screen on",
  howTo: "How to play",
  close: "Close",
  gotItClose: "Got it!",
  howSteps: [
    ["Set up the room", "Open the game on a laptop or TV and create a room. Everyone joins on their phone with the QR code or the 4-letter code. You need at least 4 people."],
    ["Write your papelitos", "Everyone secretly writes their papelitos: people, films, things, phrases. They all go into the same bowl."],
    ["Two teams", "Teams are picked at random and take turns. On your turn, your phone shows a papelito and your team tries to guess it."],
    ["Beat the clock", "Got it? Tap Got it! and the next one comes up. You can skip one papelito: it's kept aside and you can swap between the two. Once you get one of them, you can skip again."],
    ["Check the answers", "When time's up, the player unticks anything that didn't count. Each correct answer is 1 point for the team."],
  ] as [string, string][],
  roundsTitle: "4 rounds with the same papelitos",
  roundsHint: "When the bowl is empty, the next round starts with all the papelitos back in. If you have time left, you keep playing into the next round.",
  winRule: "After all 4 rounds, the team with the most points wins.",
  tbTitle: "It's a tie! Time for the tie-break",
  tbAttempt: (n: number) => `Tie-break · attempt ${n}`,
  tbHow: "Each team picks 1 mimer and 1 writer. The writers secretly write a papelito, the papelitos are shuffled and each mimer gets one. The team that guesses fastest wins.",
  tbPickTitle: "Pick the roles",
  tbMimer: "Mimer",
  tbWriter: "Writer",
  tbIMime: "I'll do the charades",
  tbIWrite: "I'll write the papelito",
  tbRelease: "To drop your role, tap it again.",
  tbRandom: "Pick roles at random",
  tbYouMime: "You're doing the charades!",
  tbYouWrite: "You're writing the papelito!",
  tbWaitRoles: "Waiting for the teams to choose…",
  tbWritingTitle: "The writers are writing…",
  tbWriteTitle: "Write the tie-break papelito",
  tbWriteHint: "It may go to your team or the other one. Write something everyone knows: not too easy, not too hard, no inside jokes.",
  tbSend: "Drop in the bowl",
  tbSent: "Papelito sent!",
  tbUpNow: (team: string) => `${team}'s turn`,
  tbMimerIs: (name: string) => `Mimer: ${name}`,
  tbPressStart: "Mimer, tap Start on your phone.",
  tbYourTurn: "Your turn to do the charades!",
  tbStartHint: "The clock starts as soon as you tap. When your team gets it, tap Got it!",
  tbGuess: "Guess! It's your team's charades.",
  tbWatch: "Watch: it's the other team's turn.",
  tbDontGuess: "🤐 This is your word. Don't guess!",
  tbCanGuess: "This isn't your word: go ahead and guess!",
  tbUndo: "Tapped by mistake: undo",
  tbDone: (team: string, s: string) => `${team}: ${s}`,
  tbTimeOut: "didn't get it",
  tbSeeResult: "See the result",
  tbBothPlayed: "Both teams have played!",
  tbAgain: "Nobody won this one. Let's go again!",
  tbWonBy: (team: string) => `${team} wins the tie-break!`,
  tbWords: "Tie-break words",
  seconds: (ms: number) => `${(ms / 1000).toFixed(1)}s`,
  demoSeeAs: "Demo · view as:",
  fillRoom: (n: number) => `Fill room (${n})`,
  addPlayer: "+ player",
  fillCards: "Fill everyone's papelitos",
  forceTie: "Simulate a tie",
  exit: "Exit",
}

export const ROUND_TEXT: Record<Lang, Record<RoundKey, { name: string; rule: string }>> = {
  pt: {
    descrever: { name: "Descrever", rule: "Fale à vontade, mas não diga a palavra." },
    umaPalavra: { name: "Uma palavra", rule: "Só uma palavra como dica, e não dá pra trocar. Escolha bem!" },
    mimica: { name: "Mímica", rule: "Só gestos. Nada de som." },
    barulho: { name: "Barulho", rule: "Só sons! Sem palavras e sem mímica. Cantarolar vale, cantar a letra não." },
  },
  en: {
    descrever: { name: "Describe", rule: "Say anything, just not the word itself." },
    umaPalavra: { name: "One word", rule: "Only one word as a clue, and you can't change it. Choose well!" },
    mimica: { name: "Charades", rule: "Gestures only. No sounds." },
    barulho: { name: "Noises", rule: "Sounds only! No words, no gestures. Humming a tune is fine, singing the lyrics isn't." },
  },
}

export const TEAM_NAMES: Record<Lang, [string, string]> = {
  pt: ["Time Vermelho", "Time Verde"],
  en: ["Red Team", "Green Team"],
}

export const ERROR_TEXT: Record<Lang, Record<string, string>> = {
  pt: {
    not_host: "Só o host pode fazer isso.",
    not_enough_players: "Precisa de pelo menos 4 jogadores.",
    name_taken: "Esse nome já está na sala.",
    name_required: "Escolha um nome.",
    game_started: "A partida já começou.",
    room_full: "A sala está cheia.",
    cards_incomplete: "Preencha todos os papelitos.",
    waiting_for_cards: "Ainda tem gente escrevendo.",
    wrong_letter: "Todos os papelitos têm que começar com a letra da rodada.",
    own_papelito: "Não dá pra votar nos seus papelitos.",
    bad_vote: "Escolha os 3 papelitos antes de enviar.",
    teams_too_small: "Cada time precisa de pelo menos 2 pessoas.",
    skip_used: "Você já está segurando um papelito pulado.",
    bowl_empty: "Não tem mais papelito na tigela pra pular.",
    not_your_turn: "Não é a sua vez.",
    room_not_found: "Sala não encontrada. Confira o código.",
    network: "Sem conexão. Tente de novo.",
    auth_failed: "Não deu pra conectar. Tente de novo.",
    unknown: "Algo deu errado.",
  },
  en: {
    not_host: "Only the host can do that.",
    not_enough_players: "You need at least 4 players.",
    name_taken: "That name is already in the room.",
    name_required: "Pick a name.",
    game_started: "The game has already started.",
    room_full: "The room is full.",
    cards_incomplete: "Fill in all your papelitos.",
    waiting_for_cards: "Some people are still writing.",
    wrong_letter: "Every papelito has to start with the round's letter.",
    own_papelito: "You can't vote for your own papelitos.",
    bad_vote: "Pick your 3 papelitos before sending.",
    teams_too_small: "Each team needs at least 2 people.",
    skip_used: "You're already holding a skipped papelito.",
    bowl_empty: "No more papelitos in the bowl to skip to.",
    not_your_turn: "It's not your turn.",
    room_not_found: "Room not found. Check the code.",
    network: "No connection. Try again.",
    auth_failed: "Couldn't connect. Try again.",
    unknown: "Something went wrong.",
  },
}

const DICTS: Record<Lang, Dict> = { pt, en }

export function guessLang(): Lang {
  try {
    const saved = localStorage.getItem("papelitos.lang")
    if (saved === "pt" || saved === "en") return saved
  } catch {
    /* storage unavailable */
  }
  return navigator.language?.toLowerCase().startsWith("pt") ? "pt" : "en"
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem("papelitos.lang", lang)
  } catch {
    /* storage unavailable */
  }
}

export const LangContext = createContext<Lang>("pt")

export function useLang() {
  return useContext(LangContext)
}

export function dict(lang: Lang) {
  return DICTS[lang]
}

export function useT() {
  return DICTS[useContext(LangContext)]
}

export function errorMessage(lang: Lang, code: string) {
  const d = ERROR_TEXT[lang]
  return d[code] ?? `${d.unknown} (${code})`
}

// Flags drawn in SVG: emoji flags don't render on Windows (they show "BR"/"GB").
export function Flag({ lang, size = 28 }: { lang: Lang; size?: number }) {
  const h = (size * 2) / 3
  if (lang === "pt")
    return (
      <svg viewBox="0 0 30 20" width={size} height={h} className="flag" aria-hidden="true">
        <rect width="30" height="20" fill="#009c3b" />
        <polygon points="15,2.2 27.4,10 15,17.8 2.6,10" fill="#ffdf00" />
        <circle cx="15" cy="10" r="5" fill="#002776" />
        <path d="M10.2 9.2 Q15 7.4 19.9 10.8" stroke="#fff" strokeWidth="0.9" fill="none" />
      </svg>
    )
  return (
    <svg viewBox="0 0 60 40" width={size} height={h} className="flag" aria-hidden="true">
      <clipPath id="uk-clip">
        <rect width="60" height="40" />
      </clipPath>
      <g clipPath="url(#uk-clip)">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
        <path d="M0,0 L60,40 M60,0 L0,40" stroke="#c8102e" strokeWidth="3" />
        <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="12" />
        <path d="M30,0 V40 M0,20 H60" stroke="#c8102e" strokeWidth="7" />
      </g>
    </svg>
  )
}

export function LangPicker({ value, onChange, disabled }: { value: Lang; onChange: (l: Lang) => void; disabled?: boolean }) {
  return (
    <div className="lang-picker" role="radiogroup" aria-label={DICTS[value].language}>
      {(["pt", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={value === l}
          className={`lang-btn clay ${value === l ? "on" : ""}`}
          disabled={disabled}
          onClick={() => onChange(l)}
          title={l === "pt" ? "Português" : "English"}
        >
          <Flag lang={l} />
          <span>{l === "pt" ? "PT" : "EN"}</span>
        </button>
      ))}
    </div>
  )
}
