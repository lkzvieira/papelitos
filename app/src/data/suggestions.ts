/*
  Starter list for "Me dá uma ideia". Every entry has to work in all 4 rounds
  (describe, mime, one word, noise), so: well known, concrete, easy to act out and
  to make a sound for. No inside jokes. The database is seeded from this file
  (scripts/gen_suggestions_sql.mjs); the demo uses it directly.
*/

export interface Suggestion { text: string; category: string }

const pt: Record<string, string[]> = {
  pessoas: [
    "Pelé", "Neymar", "Ronaldinho Gaúcho", "Ayrton Senna", "Xuxa", "Silvio Santos", "Faustão", "Anitta",
    "Ivete Sangalo", "Roberto Carlos", "Gisele Bündchen", "Ana Maria Braga", "Galvão Bueno", "Michael Jackson",
    "Elvis Presley", "Madonna", "Beyoncé", "Shakira", "Usain Bolt", "Albert Einstein", "Charlie Chaplin",
    "Lady Gaga", "Freddie Mercury", "Bob Marley", "Mr. Bean", "Tiririca", "Gretchen", "Rita Lee",
  ],
  personagens: [
    "Chaves", "Seu Madruga", "Chapolin Colorado", "Mônica", "Cebolinha", "Cascão", "Saci-Pererê", "Curupira",
    "Mula sem cabeça", "Papai Noel", "Coelhinho da Páscoa", "Fada do dente", "Pinóquio", "Chapeuzinho Vermelho",
    "Lobo Mau", "Branca de Neve", "Cinderela", "Peter Pan", "Capitão Gancho", "Super-Homem", "Batman",
    "Homem-Aranha", "Mulher-Maravilha", "Hulk", "Harry Potter", "Shrek", "Bob Esponja", "Pikachu", "Mario",
    "Darth Vader", "Drácula", "Frankenstein", "Múmia", "Zumbi", "Robin Hood", "Tarzan", "Sereia", "Pirata",
  ],
  "filmes e cultura pop": [
    "Titanic", "Tubarão", "Rei Leão", "Jurassic Park", "Star Wars", "Matrix", "Exterminador do Futuro",
    "Procurando Nemo", "Toy Story", "Frozen", "Os Vingadores", "Tropa de Elite", "Cidade de Deus",
    "O Auto da Compadecida", "Ghost", "Karatê Kid", "Rocky Balboa", "E.T.", "King Kong", "Godzilla",
    "Sítio do Picapau Amarelo", "Big Brother", "Carnaval", "Festa Junina", "Novela das nove", "Macarena",
    "Dança do créu", "Thriller", "Ilariê",
  ],
  objetos: [
    "Guarda-chuva", "Liquidificador", "Secador de cabelo", "Aspirador de pó", "Ventilador", "Despertador",
    "Escova de dentes", "Controle remoto", "Bicicleta", "Skate", "Patinete", "Trampolim", "Escada rolante",
    "Elevador", "Máquina de lavar", "Panela de pressão", "Torradeira", "Pipoca de micro-ondas", "Câmera",
    "Violão", "Bateria", "Sanfona", "Pandeiro", "Apito", "Microfone", "Martelo", "Serrote", "Furadeira",
    "Mangueira", "Balão de festa", "Pipa", "Ioiô", "Bambolê", "Pula-pula", "Rede", "Chinelo", "Óculos de sol",
    "Celular", "Selfie", "Vassoura", "Espanador", "Cadeira de balanço", "Carrinho de supermercado",
  ],
  bichos: [
    "Cachorro", "Gato", "Galinha", "Pato", "Vaca", "Porco", "Cavalo", "Ovelha", "Bode", "Macaco", "Leão",
    "Elefante", "Girafa", "Cobra", "Jacaré", "Sapo", "Pinguim", "Canguru", "Tartaruga", "Coruja", "Papagaio",
    "Tucano", "Bicho-preguiça", "Mosquito", "Abelha", "Polvo", "Tubarão-martelo", "Golfinho", "Baleia",
    "Lagosta", "Caranguejo", "Galo", "Peru", "Lobo", "Urso", "Gorila", "Camelo", "Esquilo", "Morcego",
  ],
  profissões: [
    "Bombeiro", "Policial", "Dentista", "Cabeleireiro", "Garçom", "Palhaço", "Mágico", "Astronauta",
    "Piloto de avião", "Salva-vidas", "Goleiro", "Juiz de futebol", "Jardineiro", "Pedreiro", "Encanador",
    "Carteiro", "Motoboy", "Taxista", "Chef de cozinha", "Maestro", "DJ", "Médico", "Enfermeira",
    "Professor", "Cientista maluco", "Detetive", "Vendedor de praia", "Personal trainer", "Mergulhador",
  ],
  "ações e situações": [
    "Escovar os dentes", "Tomar banho de chuva", "Andar de montanha-russa", "Pular corda", "Trocar fralda",
    "Fazer churrasco", "Lavar louça", "Passar roupa", "Pescar", "Surfar", "Esquiar", "Patinar no gelo",
    "Andar a cavalo", "Remar", "Fazer flexão", "Dançar forró", "Dançar samba", "Jogar boliche",
    "Jogar videogame", "Tirar uma selfie", "Pedir carona", "Perder o ônibus", "Pisar em Lego",
    "Ser picado por abelha", "Engasgar", "Espirrar", "Roncar", "Soluçar", "Sonambulismo", "Cair da cama",
    "Abrir um pote difícil", "Fritar ovo", "Assobiar", "Bocejar", "Comer pimenta", "Chupar limão",
    "Dirigir na chuva", "Fazer embaixadinha", "Bater um pênalti", "Cantar no chuveiro", "Ninar um bebê",
    "Desentupir a pia", "Montar uma barraca", "Passar fio dental", "Espantar mosquito",
  ],
  lugares: [
    "Praia", "Aeroporto", "Rodoviária", "Hospital", "Dentista", "Academia", "Igreja", "Estádio",
    "Supermercado", "Feira", "Padaria", "Circo", "Zoológico", "Parque de diversões", "Cinema", "Biblioteca",
    "Escola", "Piscina", "Sauna", "Cristo Redentor", "Pão de Açúcar", "Cataratas do Iguaçu", "Amazônia",
    "Torre Eiffel", "Pirâmides do Egito", "Estátua da Liberdade", "Polo Norte", "Deserto", "Vulcão",
    "Fazenda", "Castelo", "Navio pirata", "Submarino", "Foguete", "Disney",
  ],
  "comida e bebida": [
    "Pão de queijo", "Brigadeiro", "Coxinha", "Feijoada", "Pastel", "Churrasco", "Açaí", "Tapioca",
    "Pipoca", "Pizza", "Hambúrguer", "Cachorro-quente", "Sorvete", "Picolé", "Chiclete", "Algodão-doce",
    "Melancia", "Banana", "Abacaxi", "Coco", "Milho cozido", "Caipirinha", "Café", "Chimarrão",
    "Refrigerante", "Água com gás", "Sopa", "Espaguete", "Sushi", "Ovo frito", "Bolo de aniversário",
    "Gelatina", "Pudim", "Pamonha", "Paçoca", "Pé de moleque", "Acarajé", "Cuscuz",
  ],
  "esportes e brincadeiras": [
    "Futebol", "Vôlei", "Basquete", "Tênis", "Natação", "Boxe", "Judô", "Capoeira", "Surfe", "Skate",
    "Corrida", "Salto com vara", "Arremesso de peso", "Ginástica olímpica", "Esgrima", "Golfe", "Hipismo",
    "Fórmula 1", "Pega-pega", "Esconde-esconde", "Amarelinha", "Cabo de guerra", "Dança das cadeiras",
    "Estátua", "Telefone sem fio", "Queimada", "Bolinha de gude", "Pião",
  ],
  "mais ideias": [
    "Helicóptero", "Hipopótamo", "Hamster", "Harpa", "Halteres", "Hula-hula", "Hino do time",
    "Iate", "Igreja", "Ilha deserta", "Indiana Jones", "Iglu", "Impressora", "Inhame", "Ioga", "Iogurte", "Ímã",
    "Jacaré de boia", "Jangada", "Janela emperrada", "Jet ski", "Joaninha", "Jogo da velha", "Jumento", "Jiu-jítsu",
    "Lanterna", "Lavadora de carro", "Leque", "Lhama", "Lixeiro", "Lagartixa", "Luta de travesseiro", "Lenhador",
    "Navio", "Neve", "Ninja", "Novela mexicana", "Nadar de costas", "Nariz de palhaço", "Noivado", "Nuvem de chuva",
    "Óculos de mergulho", "Onça-pintada", "Orquestra", "Ornitorrinco", "Ovo de Páscoa", "Ônibus espacial", "Orelhão", "Olimpíadas",
    "Unicórnio", "Uva", "Urubu", "Urso polar", "Uniforme escolar", "Umbigo", "Unha encravada", "Urso de pelúcia",
    "Vaca louca", "Vampiro", "Vela de aniversário", "Vendaval", "Videokê", "Vôlei de praia", "Varal de roupas", "Vovó tricotando",
  ],
  "Brasil": [
    "Samba", "Frevo", "Axé", "Funk", "Pagode", "Sertanejo", "Forró", "Bumba meu boi", "Escola de samba",
    "Trio elétrico", "Pipoqueiro", "Vendedor de mate na praia", "Fila do banco", "Ônibus lotado",
    "Jogo do Brasil na Copa", "Gol de bicicleta", "Hino nacional", "Guarda-sol", "Rede na varanda",
    "Churrasco de domingo", "Tia do pavê", "Bloco de carnaval", "Quadrilha", "Fogos de artifício",
  ],
}

const en: Record<string, string[]> = {
  people: [
    "Michael Jackson", "Elvis Presley", "Madonna", "Beyoncé", "Taylor Swift", "Lady Gaga", "Freddie Mercury",
    "Bob Marley", "Albert Einstein", "Charlie Chaplin", "Mr. Bean", "Usain Bolt", "Serena Williams",
    "Pelé", "Lionel Messi", "Cristiano Ronaldo", "Muhammad Ali", "The Beatles", "Elton John",
    "Arnold Schwarzenegger", "Marilyn Monroe", "Gordon Ramsay", "David Attenborough", "Shakira",
  ],
  characters: [
    "Santa Claus", "Easter Bunny", "Tooth Fairy", "Pinocchio", "Little Red Riding Hood", "Big Bad Wolf",
    "Snow White", "Cinderella", "Peter Pan", "Captain Hook", "Superman", "Batman", "Spider-Man",
    "Wonder Woman", "Hulk", "Harry Potter", "Shrek", "SpongeBob", "Pikachu", "Mario", "Darth Vader",
    "Dracula", "Frankenstein", "Mummy", "Zombie", "Robin Hood", "Tarzan", "Mermaid", "Pirate", "Ninja",
    "Cowboy", "Vampire", "Werewolf", "Ghost", "Robot",
  ],
  "movies and pop culture": [
    "Titanic", "Jaws", "The Lion King", "Jurassic Park", "Star Wars", "The Matrix", "The Terminator",
    "Finding Nemo", "Toy Story", "Frozen", "The Avengers", "Rocky", "E.T.", "King Kong", "Godzilla",
    "Ghostbusters", "Karate Kid", "Home Alone", "Mary Poppins", "The Wizard of Oz", "Thriller",
    "Macarena", "YMCA", "Gangnam Style", "Halloween", "Christmas", "Fireworks",
  ],
  objects: [
    "Umbrella", "Blender", "Hair dryer", "Vacuum cleaner", "Alarm clock", "Toothbrush", "Remote control",
    "Bicycle", "Skateboard", "Trampoline", "Escalator", "Elevator", "Washing machine", "Toaster",
    "Popcorn machine", "Guitar", "Drum kit", "Accordion", "Whistle", "Microphone", "Hammer", "Chainsaw",
    "Garden hose", "Balloon", "Kite", "Yo-yo", "Hula hoop", "Hammock", "Flip-flops", "Sunglasses",
    "Smartphone", "Selfie stick", "Broom", "Rocking chair", "Shopping cart",
  ],
  animals: [
    "Dog", "Cat", "Chicken", "Duck", "Cow", "Pig", "Horse", "Sheep", "Goat", "Monkey", "Lion", "Elephant",
    "Giraffe", "Snake", "Crocodile", "Frog", "Penguin", "Kangaroo", "Turtle", "Owl", "Parrot", "Sloth",
    "Mosquito", "Bee", "Octopus", "Shark", "Dolphin", "Whale", "Crab", "Rooster", "Turkey", "Wolf", "Bear",
    "Gorilla", "Camel", "Squirrel", "Bat",
  ],
  jobs: [
    "Firefighter", "Police officer", "Dentist", "Hairdresser", "Waiter", "Clown", "Magician", "Astronaut",
    "Pilot", "Lifeguard", "Goalkeeper", "Referee", "Gardener", "Plumber", "Mail carrier", "Taxi driver",
    "Chef", "Conductor", "DJ", "Doctor", "Nurse", "Teacher", "Mad scientist", "Detective", "Personal trainer",
    "Scuba diver",
  ],
  "actions and situations": [
    "Brushing your teeth", "Riding a roller coaster", "Jumping rope", "Changing a diaper", "Having a barbecue",
    "Washing the dishes", "Ironing clothes", "Fishing", "Surfing", "Skiing", "Ice skating", "Horse riding",
    "Rowing a boat", "Doing push-ups", "Bowling", "Playing video games", "Taking a selfie", "Hitchhiking",
    "Missing the bus", "Stepping on a Lego", "Getting stung by a bee", "Sneezing", "Snoring", "Hiccups",
    "Sleepwalking", "Falling out of bed", "Opening a stuck jar", "Frying an egg", "Whistling", "Yawning",
    "Eating a hot pepper", "Sucking a lemon", "Singing in the shower", "Rocking a baby", "Unclogging a sink",
    "Pitching a tent", "Swatting a mosquito", "Taking a penalty kick",
  ],
  places: [
    "Beach", "Airport", "Hospital", "Gym", "Church", "Stadium", "Supermarket", "Bakery", "Circus", "Zoo",
    "Theme park", "Cinema", "Library", "School", "Swimming pool", "Sauna", "Eiffel Tower", "Pyramids",
    "Statue of Liberty", "North Pole", "Desert", "Volcano", "Farm", "Castle", "Pirate ship", "Submarine",
    "Rocket", "Disneyland", "Big Ben", "Grand Canyon",
  ],
  "food and drink": [
    "Popcorn", "Pizza", "Hamburger", "Hot dog", "Ice cream", "Popsicle", "Chewing gum", "Cotton candy",
    "Watermelon", "Banana", "Pineapple", "Coconut", "Corn on the cob", "Coffee", "Soda", "Sparkling water",
    "Soup", "Spaghetti", "Sushi", "Fried egg", "Birthday cake", "Jelly", "Pancakes", "Tacos", "Burrito",
    "Fish and chips", "Doughnut", "Milkshake", "Lollipop",
  ],
  "more ideas": [
    "Airplane", "Alligator", "Ambulance", "Ant", "Archery", "Astronaut floating", "Avocado", "Axe",
    "Eagle", "Earthquake", "Egg and spoon race", "Electric guitar", "Elf", "Escape room", "Explorer",
    "Ice skates", "Igloo", "Indiana Jones", "Iron Man", "Itchy back", "Invisible man",
    "Jellyfish", "Jet ski", "Jigsaw puzzle", "Juggling", "Jumping jacks", "Jukebox",
    "Ladder", "Lawn mower", "Leaf blower", "Lightning", "Llama", "Lobster", "Lumberjack",
    "Nail clippers", "Napkin", "Narwhal", "Night owl", "Nose picking", "Nurse shark",
    "Octopus ink", "Opera singer", "Orchestra", "Ostrich", "Oven mitt", "Olympics",
    "Umbrella in the wind", "Unicorn", "Unicycle", "Underwater", "Usher", "Ukulele",
    "Vacuum robot", "Valentine's Day", "Video call", "Violin", "Volcano eruption", "Vulture",
  ],
  "sports and games": [
    "Football", "Volleyball", "Basketball", "Tennis", "Swimming", "Boxing", "Judo", "Surfing", "Running",
    "Pole vault", "Shot put", "Gymnastics", "Fencing", "Golf", "Formula 1", "Tag", "Hide and seek",
    "Hopscotch", "Tug of war", "Musical chairs", "Freeze tag", "Marbles", "Spinning top", "Baseball",
    "Ping pong", "Darts",
  ],
}

function flatten(src: Record<string, string[]>): Suggestion[] {
  const seen = new Set<string>()
  const out: Suggestion[] = []
  for (const [category, words] of Object.entries(src)) {
    for (const text of words) {
      const key = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ text, category })
    }
  }
  return out
}

export const SUGGESTIONS: Record<"pt" | "en", Suggestion[]> = { pt: flatten(pt), en: flatten(en) }

/** Category mode: the suggestion-list category behind each ready-made category (engine PRESET_CATEGORIES). */
export const PRESET_CATEGORY_LISTS: Record<string, { pt: string; en: string }> = {
  people: { pt: "pessoas", en: "people" },
  characters: { pt: "personagens", en: "characters" },
  movies: { pt: "filmes e cultura pop", en: "movies and pop culture" },
  objects: { pt: "objetos", en: "objects" },
  animals: { pt: "bichos", en: "animals" },
  jobs: { pt: "profissões", en: "jobs" },
  actions: { pt: "ações e situações", en: "actions and situations" },
  places: { pt: "lugares", en: "places" },
  food: { pt: "comida e bebida", en: "food and drink" },
  sports: { pt: "esportes e brincadeiras", en: "sports and games" },
}
