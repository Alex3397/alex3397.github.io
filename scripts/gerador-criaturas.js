// Gerador de criaturas completas (formato do bestiário) por semente: tipo, nível, chefe com fases e imagem SVG própria.
// A criatura gerada passa em `bestiarioRepositorio.criaturaValida`; a vida e a armadura seguem as fórmulas do bestiário.
const geradorCriaturas = (() => {
  const bestiario = typeof module !== "undefined" && module.exports ? require("./bestiario.js") : bestiarioRepositorio;

  const tipos = {
    besta: {
      paranormal: true, nome: "Besta", cor: ["#3a2a1a", "#8a5a2a"], forma: "quadrupede", atributos: [2, 0, 0], pericias: ["atletismo", "luta", "furtividade", "percepcao", "sobrevivencia"],
      prefixos: ["Cão", "Lobo", "Urso", "Víbora", "Corvo", "Lince", "Touro", "Aranha"], sufixos: ["da Ferida", "das Cinzas", "do Brejo", "de Osso", "da Madrugada", "Faminto", "das Ruínas"],
      fraquezas: ["fogo e luz forte", "ruído alto e repentino", "sal e ervas amargas", "ferimentos nas patas"],
      descricoes: ["Um animal deformado pelo medo que a Monista-1 espalhou, rápido e faminto.", "Uma fera de olhos vazios que caça seguindo o cheiro de feridas."],
      ataque: { nome: "Mordida", texto: "ataque corpo a corpo, dilacera a carne", alcance: 1 },
      extras: [["Faro de sangue", "percebe criaturas feridas próximas mesmo sem vê-las."], ["Investida", "avança em linha reta e derruba quem estiver no caminho."], ["Matilha", "ganha vantagem quando outra criatura sua está ao lado do alvo."]]
    },
    morto: {
      paranormal: true, nome: "Morto-vivo", cor: ["#1a2a22", "#5a7a62"], forma: "humanoide", atributos: [1, 0, 1], pericias: ["luta", "vigor", "intimidar", "disciplina"],
      prefixos: ["Ceifador", "Peregrino", "Vigia", "Coveiro", "Soldado", "Noiva", "Cantor"], sufixos: ["sem Nome", "do Ossuário", "de Cinzas", "da Vala", "Esquecido", "do Último Turno"],
      fraquezas: ["ritual de descanso dos mortos", "fogo purificador", "o nome verdadeiro que tinha em vida"],
      descricoes: ["Um corpo que continua o último gesto que fez em vida, sem entender que morreu.", "Restos humanos movidos por uma ordem que ninguém mais lembra."],
      ataque: { nome: "Golpe cadavérico", texto: "ataque corpo a corpo, pancada pesada", alcance: 1 },
      extras: [["Dor emprestada", "quem o fere sente metade do dano retornar."], ["Levantar de novo", "uma vez por combate, volta com um quarto da vida."], ["Lamento", "teste de Disciplina ou o alvo perde o turno de medo."]]
    },
    aparicao: {
      paranormal: true, nome: "Aparição", cor: ["#1a1a3a", "#7a7ad0"], forma: "espectro", atributos: [-1, 2, 1], pericias: ["furtividade", "enganacao", "intuicao", "bruxaria", "percepcao"],
      prefixos: ["Sussurro", "Véu", "Eco", "Sombra", "Reflexo", "Lamento", "Fio"], sufixos: ["de Vidro", "do Corredor", "da Mensagem Perdida", "sem Rosto", "do Sono", "de Neon"],
      fraquezas: ["luz direta", "ser chamada pelo nome", "espelhos e superfícies reflexivas"],
      descricoes: ["Uma silhueta que só existe quando ninguém a encara de frente.", "Memória que ganhou fome e imita as vozes de quem já se perdeu."],
      ataque: { nome: "Toque gelado", texto: "ataque corpo a corpo, o frio atravessa a armadura", alcance: 1 },
      extras: [["Atravessar", "ignora paredes e terreno difícil ao se mover."], ["Voz roubada", "imita a voz de um aliado para atrair o alvo."], ["Sumir", "fica invisível até atacar ou ser iluminada."]]
    },
    construto: {
      paranormal: true, nome: "Construto", cor: ["#22262e", "#8a929e"], forma: "torre", atributos: [2, -1, -1], pericias: ["vigor", "luta", "pontaria", "inspecionar"],
      prefixos: ["Sentinela", "Titã", "Motor", "Drone", "Trilho", "Muralha", "Forja"], sufixos: ["de Ferrugem", "da Pedreira", "de Cerco", "Partido", "do Cofre", "de Interferência"],
      fraquezas: ["sobrecarga elétrica", "ferrugem e umidade", "o ponto de manutenção nas costas"],
      descricoes: ["Uma máquina antiga que continua a executar uma ordem de patrulha.", "Sucata animada por uma NHP menor, resistente e sem medo."],
      ataque: { nome: "Disparo de serviço", texto: "ataque à distância, projétil de metal", alcance: 6 },
      extras: [["Blindagem", "reduz o primeiro dano de cada rodada em 2."], ["Autorreparo", "recupera um pouco de vida no começo do turno se não for ferida."], ["Varredura", "atinge todos num raio curto ao seu redor."]]
    },
    enxame: {
      paranormal: true, nome: "Enxame", cor: ["#2a2a12", "#b0a030"], forma: "nuvem", atributos: [-1, 0, 2], pericias: ["acrobacia", "furtividade", "percepcao", "atletismo"],
      prefixos: ["Nuvem", "Coro", "Praga", "Ninho", "Maré", "Casulo"], sufixos: ["de Vespas", "de Drones", "de Moscas", "de Pó", "de Agulhas", "do Crepúsculo"],
      fraquezas: ["dano em área", "fumaça densa", "frio intenso"],
      descricoes: ["Milhares de corpos pequenos agindo como uma única vontade.", "Um zumbido que se move como fumaça e morde como vidro."],
      ataque: { nome: "Ferroadas", texto: "ataque corpo a corpo, muitas picadas pequenas", alcance: 1 },
      extras: [["Dividir", "ao sofrer dano grande, parte do enxame foge e o dano seguinte cai pela metade."], ["Cobrir", "envolve o alvo e impõe desvantagem em ataques à distância."], ["Rastro irritante", "quem passar pelo mesmo hexágono sofre dano leve."]]
    },
    vegetal: {
      paranormal: true, nome: "Vegetal", cor: ["#12301a", "#4fa05a"], forma: "arvore", atributos: [2, 0, -1], pericias: ["vigor", "luta", "sobrevivencia", "animais"],
      prefixos: ["Jardineiro", "Coração", "Raiz", "Musgo", "Cipó", "Espora"], sufixos: ["do Brejo", "Oco", "da Selva Viva", "de Seiva Negra", "das Estufas"],
      fraquezas: ["fogo", "sal e herbicidas", "a seiva clara do tronco"],
      descricoes: ["Uma planta que aprendeu a andar e a lembrar de quem a pisou.", "A selva viva tomando forma de quem se perdeu nela."],
      ataque: { nome: "Cipós", texto: "ataque corpo a corpo, enrola e esmaga", alcance: 2 },
      extras: [["Raízes", "prende o alvo no lugar; Atletismo para se soltar."], ["Esporos", "nuvem que causa confusão por uma rodada."], ["Regenerar", "recupera vida enquanto estiver em terreno natural."]]
    },
    abissal: {
      paranormal: true, nome: "Abissal do sono", cor: ["#2a1236", "#b04ad0"], forma: "olho", atributos: [0, 2, 2], pericias: ["bruxaria", "intimidar", "enganacao", "intuicao", "disciplina"],
      prefixos: ["Oráculo", "Máscara", "Arauto", "Cartógrafo", "Relojoeiro", "Bibliotecário"], sufixos: ["Cego", "da Febre", "do Mundo dos Sonhos", "Interrogado", "das Horas", "Rubro"],
      fraquezas: ["acordar de repente", "ser contrariado com a verdade", "silêncio absoluto"],
      descricoes: ["Algo que vive do lado de lá do sono e fala em probabilidades.", "Uma presença antiga que lê intenções como quem lê um livro aberto."],
      ataque: { nome: "Visão devoradora", texto: "ataque à distância, queima a mente do alvo", alcance: 6 },
      extras: [["Prever", "antecipa o primeiro ataque de cada rodada contra ele (impõe desvantagem)."], ["Pesadelo", "teste de Disciplina ou o alvo foge no próximo turno."], ["Rasgo no sonho", "teletransporta-se para um hexágono livre e visível."]]
    },
    parasita: {
      paranormal: true, nome: "Parasita", cor: ["#3a1212", "#d05a4a"], forma: "verme", atributos: [0, 1, 1], pericias: ["furtividade", "enganacao", "medicina", "luta", "acrobacia"],
      prefixos: ["Costureira", "Casulo", "Larva", "Hospedeiro", "Sanguessuga", "Tecelão"], sufixos: ["Rubra", "de Carne", "da Febre", "do Corredor", "Silenciosa"],
      fraquezas: ["calor intenso", "anestésicos e sedativos", "ser exposto à luz"],
      descricoes: ["Algo que vive dentro de outro corpo e o usa como roupa.", "Um predador paciente que cresce enquanto o hospedeiro dorme."],
      ataque: { nome: "Ferrão", texto: "ataque corpo a corpo, injeta o parasita", alcance: 1 },
      extras: [["Hospedar", "se causar dano, o alvo perde 1 de PD por rodada até remover o parasita."], ["Drenar", "recupera vida igual à metade do dano causado."], ["Mimetismo", "parece um aliado ou civil até atacar."]]
    },
    fera: {
      paranormal: false, nome: "Fera selvagem", cor: ["#3a2c14", "#a8843a"], forma: "quadrupede", atributos: [2, -1, 0], pericias: ["atletismo", "luta", "furtividade", "percepcao", "sobrevivencia"],
      prefixos: ["Lobo", "Urso", "Javali", "Onça", "Hiena", "Cão selvagem", "Touro"], sufixos: ["Cinzento", "da Serra", "do Pântano", "Velho", "Faminto", "de Cicatriz", "da Estrada"],
      fraquezas: ["fogo e barulho", "ferimentos nas patas", "comida jogada como distração"],
      descricoes: ["Um animal comum empurrado para perto das cidades pela fome e pelo frio.", "Uma fera territorial que ataca quem invade o seu espaço."],
      ataque: { nome: "Mordida", texto: "ataque corpo a corpo, dentes e garras", alcance: 1 },
      extras: [["Faro apurado", "percebe criaturas próximas pelo cheiro, mesmo sem vê-las."], ["Investida", "avança em linha reta e derruba quem estiver no caminho."], ["Matilha", "ganha vantagem quando outro animal seu está ao lado do alvo."]]
    },
    reptil: {
      paranormal: false, nome: "Réptil", cor: ["#14301c", "#6aa05a"], forma: "verme", atributos: [1, -1, 0], pericias: ["furtividade", "atletismo", "luta", "percepcao", "vigor"],
      prefixos: ["Jacaré", "Cobra", "Lagarto", "Víbora", "Crocodilo", "Jiboia"], sufixos: ["do Brejo", "de Escamas Claras", "do Rio Lento", "Cinza", "da Pedreira"],
      fraquezas: ["frio", "golpes no focinho", "ficar longe da água"],
      descricoes: ["Um réptil grande, paciente e silencioso, que espera o alvo chegar perto.", "Um predador de sangue frio que ataca de surpresa e arrasta a presa."],
      ataque: { nome: "Bote", texto: "ataque corpo a corpo, mordida ou constrição", alcance: 1 },
      extras: [["Emboscada", "o primeiro ataque contra alvo desprevenido causa dano extra."], ["Veneno", "o alvo ferido perde 1 de PD por rodada até tratar o ferimento."], ["Couro grosso", "reduz o primeiro dano de cada rodada em 1."]]
    },
    ave: {
      paranormal: false, nome: "Ave de rapina", cor: ["#1a2a3a", "#8ab0d0"], forma: "espectro", atributos: [-1, 1, 1], pericias: ["acrobacia", "percepcao", "pontaria", "furtividade", "luta"],
      prefixos: ["Águia", "Falcão", "Gavião", "Urubu", "Coruja", "Condor"], sufixos: ["das Torres", "da Serra", "Cinzento", "de Penas Negras", "do Vento"],
      fraquezas: ["ruído repentino", "redes e cordas", "fogo próximo"],
      descricoes: ["Uma ave grande que mergulha sobre quem se afasta do grupo.", "Um caçador do alto, rápido e de garras afiadas."],
      ataque: { nome: "Garras em mergulho", texto: "ataque corpo a corpo, mergulho veloz", alcance: 1 },
      extras: [["Voo", "ignora terreno difícil e obstáculos ao se mover."], ["Visão aguçada", "nunca é surpreendida e vê alvos furtivos."], ["Mergulho", "ataca e se afasta sem sofrer ataques de oportunidade."]]
    },
    inseto: {
      paranormal: false, nome: "Inseto grande", cor: ["#2a2a12", "#a0a030"], forma: "nuvem", atributos: [0, -1, 1], pericias: ["acrobacia", "furtividade", "percepcao", "atletismo"],
      prefixos: ["Vespa", "Formiga", "Besouro", "Escorpião", "Aranha", "Louva-a-deus"], sufixos: ["Gigante", "de Carapaça", "das Cavernas", "do Deserto", "Cinzenta"],
      fraquezas: ["fumaça", "frio", "golpes na carapaça fina das juntas"],
      descricoes: ["Um inseto que cresceu demais em ruínas quentes e escuras.", "Um bando de artrópodes grandes defendendo o ninho."],
      ataque: { nome: "Ferroada", texto: "ataque corpo a corpo, ferrão ou pinças", alcance: 1 },
      extras: [["Veneno", "o alvo ferido sofre desvantagem no próximo teste."], ["Carapaça", "reduz o primeiro dano de cada rodada em 2."], ["Ninho", "convoca outro inseto menor quando ferido pela primeira vez."]]
    },
    saqueador: {
      paranormal: false, nome: "Saqueador", cor: ["#2a1a1a", "#c07050"], forma: "humanoide", atributos: [1, 0, 0], pericias: ["luta", "pontaria", "intimidar", "crime", "furtividade", "atletismo"],
      prefixos: ["Bandido", "Atirador", "Batedor", "Contrabandista", "Capanga", "Desertor"], sufixos: ["da Estrada", "do Cânion", "de Mãos Sujas", "da Fronteira", "Mascarado", "Cicatrizado"],
      fraquezas: ["medo de ferimentos graves", "suborno e negociação", "moral baixa quando o líder cai"],
      descricoes: ["Um humano armado que vive de assaltar viajantes e comboios.", "Um sobrevivente endurecido que já não distingue necessidade de crueldade."],
      ataque: { nome: "Ataque armado", texto: "ataque com arma improvisada", alcance: 1 },
      extras: [["Tiro de cobertura", "ataque à distância que impõe desvantagem ao alvo no próximo turno."], ["Golpe sujo", "ataque corpo a corpo contra alvo distraído causa dano extra."], ["Pedir trégua", "se ferido gravemente, foge ou se rende."]]
    }
  };

  function criarRng(semente) {
    let a = (Number(semente) >>> 0) || 1;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const escolher = (rng, lista) => lista[Math.floor(rng() * lista.length)];
  const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
  const dado = (n) => limitar(Math.round(n / 2) * 2, 4, 20);

  function slug(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function habilidadeDano({ nome, texto, alcance }, nivel, rng, extraDano = 0) {
    const tipoDados = nivel >= 20 ? "d10" : nivel >= 10 ? "d8" : "d6";
    const dados = 1 + Math.floor(nivel / 8) + (extraDano > 0 ? 1 : 0);
    const bonus = Math.floor(nivel / 4) + Math.floor(rng() * 3);
    return {
      nome, custo: "", descricao: `${texto}, ${dados}${tipoDados}+${bonus}.`,
      detalhes: { nome, descricao: `${texto}, ${dados}${tipoDados}+${bonus}.`, isDano: true, isCura: false, quantidadeDadosDano: dados, quantidadeDadosCura: 0, tipoDados, tipoDadosCura: "",
        bonusArmadura: 0, bonusDano: bonus, bonusCura: 0, efeito: "", duracao: "", custo: 0, resistencia: { teste: "", atributo: "", pericia: "", dificuldade: 0 },
        bonusPericia: { nome: alcance > 1 ? "Pontaria" : "Luta", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 }, persistente: false, alcance, duracaoRodadas: 0 }
    };
  }

  // Cria uma criatura (ou uma fase de chefe, sem `id`).
  function montar(rng, def, nivel, { nome, chefe = false, fase = 0 } = {}) {
    const base = 4 + 2 * Math.floor(nivel / 8);
    const atributos = {};
    ["fisico", "mente", "emocao"].forEach((chave, i) => {
      atributos[chave] = dado(base + def.atributos[i] + (rng() < 0.25 ? 2 : 0) + (chefe ? 2 : 0));
    });
    const pericias = {};
    const escolhidas = [...def.pericias].sort(() => rng() - 0.5).slice(0, 3 + Math.floor(rng() * 3) + (chefe ? 1 : 0));
    for (const p of escolhidas) pericias[p] = dado(base + 2 + (rng() < 0.3 ? 2 : 0));
    if (!pericias.vigor) pericias.vigor = dado(base);
    const armaduraBase = Math.floor(nivel / 6) + (def.forma === "torre" ? 3 : 0) + (chefe ? 2 : 0);
    const habilidades = [habilidadeDano(def.ataque, nivel, rng, fase)];
    const extras = [...def.extras].sort(() => rng() - 0.5).slice(0, 1 + (nivel >= 8 ? 1 : 0) + (chefe ? 1 : 0));
    for (const [titulo, texto] of extras) habilidades.push({ nome: titulo, custo: "", descricao: texto });
    return {
      nome, nivel, descricao: "", vida: bestiario.calcularVida(nivel, atributos.fisico, pericias.vigor, pericias.sobrevivencia ?? 2), armadura: bestiario.calcularArmadura(armaduraBase, nivel),
      atributos, pericias, habilidades
    };
  }

  function nomeUnico(rng, def, usados) {
    for (let i = 0; i < 40; i++) {
      const nome = `${escolher(rng, def.prefixos)} ${escolher(rng, def.sufixos)}`;
      if (!usados.includes(nome)) return nome;
    }
    return `${escolher(rng, def.prefixos)} ${escolher(rng, def.sufixos)} ${Math.floor(rng() * 90) + 10}`;
  }

  // Recompensas do chefe: itens do catálogo (tipo + nome), mais itens e mais unidades quanto mais fases e nível.
  function sortearRecompensas(rng, catalogo, nivel, fases) {
    const candidatos = (Array.isArray(catalogo) ? catalogo : []).filter((i) => i?.recurso && typeof i.tipo === "string" && typeof i.nome === "string" && i.nome.trim());
    const total = Math.min(candidatos.length, 1 + fases + (nivel >= 30 ? 1 : 0));
    const escolhidos = [];
    while (escolhidos.length < total) {
      const i = candidatos.splice(Math.floor(rng() * candidatos.length), 1)[0];
      escolhidos.push({ tipo: i.tipo, nome: i.nome, quantidade: 1 + Math.floor(rng() * (1 + Math.min(2, Math.floor(nivel / 20)))) });
    }
    return escolhidos;
  }

  // Opções: semente, nivel (1 a 100), tipo (chave de `tipos`; sorteado se vazio, entre os paranormais ou não conforme `paranormal`), chefe (com 2 a 3 fases), catalogo (itens de `loot-catalogo.json`: o chefe ganha recompensas), nomesUsados, ids (ids já existentes no bestiário).
  function gerarCriatura({ semente, nivel = 5, tipo, chefe = false, nomesUsados = [], ids = [], paranormal, catalogo } = {}) {
    const s = (Number(semente) >>> 0) || (Math.floor(Math.random() * 2 ** 32) >>> 0) || 1;
    const rng = criarRng(s);
    const n = limitar(Math.trunc(Number(nivel)) || 5, 1, 100);
    const candidatos = Object.keys(tipos).filter((k) => paranormal === undefined || tipos[k].paranormal === paranormal);
    const chave = tipos[tipo] ? tipo : escolher(rng, candidatos);
    const def = tipos[chave];
    const nome = nomeUnico(rng, def, nomesUsados);
    const criatura = montar(rng, def, n, { nome, chefe });
    criatura.descricao = escolher(rng, def.descricoes);
    criatura.fraqueza = escolher(rng, def.fraquezas);
    criatura.paranormal = def.paranormal;
    criatura.tipo = chave;
    criatura.semente = s;
    let id = slug(nome) || `criatura-${s}`;
    for (let i = 2; ids.includes(id); i++) id = `${slug(nome)}-${i}`;
    criatura.id = id;
    if (chefe) {
      criatura.chefe = true;
      const total = 2 + (rng() < 0.4 ? 1 : 0);
      criatura.fases = Array.from({ length: total }, (_, i) => {
        const fase = montar(rng, def, n + i, { nome: `${nome}, ${["segunda forma", "forma final", "colapso"][i]}`, chefe: true, fase: i + 1 });
        fase.descricao = `${["Rompe a carapaça e", "Perde o que restava de contenção e", "Desfaz a própria forma e"][i]} ${escolher(rng, def.descricoes).toLowerCase()}`;
        fase.fraqueza = escolher(rng, def.fraquezas);
        return fase;
      });
      const recompensas = sortearRecompensas(rng, catalogo, n, criatura.fases.length);
      if (recompensas.length) criatura.recompensas = recompensas;
    }
    if (!bestiario.criaturaValida(criatura)) throw new Error("A criatura gerada é inválida.");
    return criatura;
  }

  function gerarVarias({ quantidade = 5, semente, ...resto } = {}) {
    const s = (Number(semente) >>> 0) || (Math.floor(Math.random() * 2 ** 32) >>> 0) || 1;
    const nomesUsados = [...(resto.nomesUsados || [])];
    const ids = [...(resto.ids || [])];
    const lista = [];
    for (let i = 0; i < limitar(Math.trunc(Number(quantidade)) || 1, 1, 50); i++) {
      const c = gerarCriatura({ ...resto, semente: (s + i * 7919) >>> 0, nomesUsados, ids });
      nomesUsados.push(c.nome);
      ids.push(c.id);
      lista.push(c);
    }
    return lista;
  }

  // Imagem própria (SVG, 256×256) desenhada pelo tipo e pela semente; chefes ganham aura e a fase muda a forma.
  function imagemSvg(criatura, fase = 0) {
    const def = tipos[criatura.tipo] || tipos.besta;
    const rng = criarRng(((criatura.semente || 1) + fase * 977) >>> 0);
    const [a, b] = def.cor;
    const olhos = 1 + Math.floor(rng() * 3) + (fase > 0 ? fase : 0);
    const brilho = ["#ffe680", "#ff6a5a", "#8af0ff", "#d08aff"][Math.floor(rng() * 4)];
    const escala = 0.9 + rng() * 0.25 + fase * 0.1;
    const corpos = {
      quadrupede: `<ellipse cx="128" cy="150" rx="70" ry="38"/><circle cx="195" cy="120" r="26"/><path d="M60 170 L52 220 L68 220 L78 180Z M150 180 L146 224 L162 224 L170 176Z"/><path d="M180 100 L190 70 L200 98Z"/>`,
      humanoide: `<ellipse cx="128" cy="70" rx="28" ry="32"/><path d="M92 100 L164 100 L174 190 L82 190Z"/><path d="M92 106 L60 170 L72 176 L100 128Z M164 106 L198 168 L186 176 L158 128Z"/><path d="M100 190 L96 236 L116 236 L122 190Z M134 190 L140 236 L160 236 L156 190Z"/>`,
      espectro: `<path d="M84 60 Q128 10 172 60 L184 210 Q168 190 156 214 Q142 192 128 216 Q114 192 100 214 Q88 190 72 210Z"/>`,
      torre: `<rect x="86" y="60" width="84" height="130" rx="8"/><rect x="106" y="34" width="44" height="34" rx="6"/><rect x="60" y="100" width="26" height="72" rx="5"/><rect x="170" y="100" width="26" height="72" rx="5"/><rect x="92" y="190" width="24" height="46"/><rect x="140" y="190" width="24" height="46"/>`,
      nuvem: `<g>${Array.from({ length: 26 }, () => `<circle cx="${60 + Math.floor(rng() * 136)}" cy="${50 + Math.floor(rng() * 150)}" r="${4 + Math.floor(rng() * 12)}"/>`).join("")}</g>`,
      arvore: `<path d="M112 236 L116 130 Q70 120 66 60 Q128 20 190 60 Q186 120 140 130 L148 236Z"/><path d="M116 150 Q70 150 50 190 M140 150 Q190 150 210 190" stroke-width="10" fill="none" stroke="currentColor"/>`,
      olho: `<ellipse cx="128" cy="124" rx="84" ry="52"/><path d="M40 124 Q128 40 216 124" fill="none" stroke="currentColor" stroke-width="6"/><path d="M60 190 L50 236 M96 176 L92 236 M160 176 L164 236 M196 190 L208 236" stroke="currentColor" stroke-width="8" fill="none"/>`,
      verme: `<path d="M40 200 Q70 120 110 170 Q150 220 170 140 Q190 80 220 110" fill="none" stroke="currentColor" stroke-width="34" stroke-linecap="round"/><circle cx="220" cy="106" r="22"/>`
    };
    const centroOlhos = { quadrupede: [200, 116], humanoide: [128, 66], espectro: [128, 96], torre: [128, 52], nuvem: [128, 124], arvore: [128, 80], olho: [128, 124], verme: [222, 102] }[def.forma];
    const olhosSvg = Array.from({ length: olhos }, (_, i) => `<circle cx="${centroOlhos[0] + (i - (olhos - 1) / 2) * 16}" cy="${centroOlhos[1]}" r="4.5" fill="${brilho}"/>`).join("");
    const aura = criatura.chefe ? `<circle cx="128" cy="128" r="116" fill="none" stroke="${brilho}" stroke-width="3" opacity="0.7"/><circle cx="128" cy="128" r="124" fill="none" stroke="${brilho}" stroke-width="1.5" opacity="0.4"/>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">`
      + `<defs><radialGradient id="f" cx="0.5" cy="0.4" r="0.8"><stop offset="0" stop-color="${b}" stop-opacity="0.55"/><stop offset="1" stop-color="${a}"/></radialGradient></defs>`
      + `<rect width="256" height="256" fill="url(#f)"/>${aura}`
      + `<g transform="translate(128 128) scale(${escala.toFixed(2)}) translate(-128 -128)" fill="#0a0a10" stroke="${b}" stroke-width="3" style="color:#0a0a10">${corpos[def.forma]}${olhosSvg}</g>`
      + `</svg>`;
  }

  return { tipos, gerarCriatura, gerarVarias, imagemSvg, criarRng };
})();

if (typeof module !== "undefined" && module.exports) module.exports = geradorCriaturas;
