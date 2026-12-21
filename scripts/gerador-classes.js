// Gerador de classes e de progressão de habilidades. Tudo é determinístico pela semente e devolve só dados:
// os marcos seguem `rpg/regras/progressão de classe e subclasse.md` (acréscimos por grau de 10 níveis) e as habilidades usam o mesmo
// formato de `rpg/equipamentos/Habilidades/*.json`. `scripts/gerar-classes-faltantes.js` grava os arquivos.
const geradorClasses = (() => {
  const rotulosPericia = { acrobacia: "Acrobacia", animais: "Animais", aptidao: "Aptidão", atletismo: "Atletismo", bruxaria: "Bruxaria", carisma: "Carisma",
    crime: "Crime", disciplina: "Disciplina", enganacao: "Enganação", furtividade: "Furtividade", inspecionar: "Inspecionar", intimidar: "Intimidar",
    intuicao: "Intuição", luta: "Luta", medicina: "Medicina", oficio: "Ofício", percepcao: "Percepção", pontaria: "Pontaria",
    sobrevivencia: "Sobrevivência", vigor: "Vigor" };
  const rotulosAtributo = { fisico: "Físico", mente: "Mente", emocao: "Emoção" };
  const arquetipos = ["marcial", "mistico", "suporte"];
  const passosDado = ["d6", "d8", "d10", "d12", "d14", "d16", "d18", "d20"];

  // Acréscimo por grau (10, 20, …, 100) segundo a tabela universal; os arquétipos somam os seus por fora.
  const grade = {
    bonusFixo: [2, 0, 2, 2, 2, 2, 2, 2, 2, 2],
    dados: [0, 1, 0, 1, 1, 1, 1, 1, 1, 1],
    passos: [0, 0, 1, 0, 1, 1, 0, 1, 0, 1],
    teste: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    dificuldade: [3, 0, 3, 0, 2, 2, 2, 2, 2, 2]
  };

  function criarRng(semente) {
    let estado = (Number(semente) >>> 0) || 1;
    return () => {
      estado = (estado + 0x6d2b79f5) >>> 0;
      let t = estado;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const sortear = (rng, lista) => lista[Math.floor(rng() * lista.length)];
  const inteiro = (rng, minimo, maximo) => minimo + Math.floor(rng() * (maximo - minimo + 1));
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

  // Temas das classes que ainda não tinham progressão; `gerarClasse` também aceita um tema próprio.
  const temas = {
    lutador: { nome: "Lutador", arquetipo: "marcial", atributo: "fisico", pericias: ["luta", "atletismo"], teste: "Vigor",
      nucleos: ["Golpe", "Chave", "Investida", "Guarda", "Contra-ataque"], complementos: ["de Ringue", "do Cinturão", "de Rua", "das Costelas", "do Campeão"],
      passivas: ["Fôlego de Ringue", "Couraça de Músculos"] },
    atirador: { nome: "Atirador", arquetipo: "marcial", atributo: "mente", pericias: ["pontaria", "percepcao"], teste: "Disciplina",
      nucleos: ["Tiro", "Disparo", "Rajada", "Mira", "Saraivada"], complementos: ["de Precisão", "de Longa Distância", "de Supressão", "de Cobertura", "da Mira Fria"],
      passivas: ["Olho de Falcão", "Mãos Firmes"] },
    elementalista: { nome: "Elementalista", arquetipo: "mistico", atributo: "mente", pericias: ["bruxaria", "disciplina"], teste: "Vigor",
      nucleos: ["Lança", "Onda", "Tempestade", "Cortina", "Erupção"], complementos: ["de Brasa", "de Gelo", "de Pedra", "de Vento", "de Trovão"],
      passivas: ["Afinidade Elemental", "Pele de Cinzas"] },
    ocultista: { nome: "Ocultista", arquetipo: "mistico", atributo: "mente", pericias: ["bruxaria", "intuicao"], teste: "Disciplina",
      nucleos: ["Sussurro", "Selo", "Maldição", "Visão", "Pacto"], complementos: ["do Abismo", "da Fenda", "dos Mortos", "das Sombras", "do Nome Esquecido"],
      passivas: ["Livro dos Sigilos", "Olhos Atrás do Véu"] },
    ojubo: { nome: "Ojubo", arquetipo: "mistico", atributo: "emocao", pericias: ["intuicao", "bruxaria"], teste: "Disciplina",
      nucleos: ["Chamado", "Cântico", "Oferenda", "Encruzilhada", "Axé"], complementos: ["das Águas", "dos Ancestrais", "do Fogo Antigo", "da Mata", "do Vento Sagrado"],
      passivas: ["Proteção dos Guias", "Olhar Ancestral"] },
    bardo: { nome: "Bardo", arquetipo: "suporte", atributo: "emocao", pericias: ["carisma", "intuicao"], teste: "Disciplina",
      nucleos: ["Canção", "Refrão", "Balada", "Hino", "Improviso"], complementos: ["de Coragem", "de Ninar", "da Estrada", "de Guerra", "dos Perdidos"],
      passivas: ["Voz que Conforta", "Plateia Atenta"] },
    engenheiro: { nome: "Engenheiro", arquetipo: "suporte", atributo: "mente", pericias: ["oficio", "inspecionar"], teste: "Aptidão",
      nucleos: ["Gambiarra", "Torre", "Dispositivo", "Escudo", "Reforço"], complementos: ["de Campo", "de Emergência", "de Última Hora", "de Oficina", "de Bolso"],
      passivas: ["Caixa de Ferramentas", "Olho de Projetista"] },
    iyawo: { nome: "Iyawo", arquetipo: "suporte", atributo: "emocao", pericias: ["medicina", "intuicao"], teste: "Disciplina",
      nucleos: ["Banho", "Cura", "Resguardo", "Proteção", "Reza"], complementos: ["de Ervas", "das Águas", "do Branco", "do Terreiro", "de Quartinha"],
      passivas: ["Guarda do Orixá", "Paciência da Iniciada"] }
  };

  const generico = {
    nomes: ["Andarilho", "Sentinela", "Cronista", "Corsário", "Ferrabrás", "Guardião", "Pregador", "Sombrio", "Lamparineiro", "Tecelão"],
    nucleos: { marcial: ["Golpe", "Investida", "Guarda", "Impacto", "Postura"], mistico: ["Sussurro", "Onda", "Selo", "Visão", "Chamado"], suporte: ["Reforço", "Bálsamo", "Canto", "Resguardo", "Preparo"] },
    complementos: ["do Limiar", "de Cinzas", "do Último Dia", "do Silêncio", "de Ferro", "da Aurora"]
  };

  // Modificadores por marco para uma habilidade com os efeitos indicados. `passo` 10 segue a tabela por grau; `passo` 1 gera nível a nível,
  // crescendo de forma gradual entre um grau e o seguinte (nos múltiplos de 10 o total é o mesmo da tabela).
  function gerarProgressao({ efeitos = {}, passo = 10, semente = 1, enfase } = {}) {
    if (![1, 5, 10].includes(passo)) throw new Error("O passo deve ser 1, 5 ou 10.");
    const rng = criarRng(semente);
    const escolhida = enfase || sortear(rng, ["equilibrada", "bruta", "refinada"]);
    const acumulado = (linha, nivel) => {
      const grau = Math.min(10, Math.floor(nivel / 10));
      const soma = (n) => linha.slice(0, n).reduce((t, v) => t + v, 0);
      if (grau >= 10) return soma(10);
      return soma(grau) + Math.round((soma(grau + 1) - soma(grau)) * ((nivel % 10) / 10));
    };
    const campos = [];
    if (efeitos.passiva) {
      // Habilidades passivas só ganham bônus de perícia e atributo (como Olhar de Vigia).
      campos.push(["bonusAtributo", (n) => (n >= 10 ? 1 + Math.floor(n / 20) : 0)], ["bonusPericia", (n) => Math.floor(n / 20)]);
    } else {
      if (efeitos.dano) campos.push(["bonusDano", (n) => acumulado(grade.bonusFixo, n) + (escolhida === "bruta" ? 2 * Math.floor(n / 50) : 0)],
        ["quantidadeDadosDano", (n) => acumulado(grade.dados, n)], ["passosTipoDados", (n) => acumulado(grade.passos, n)]);
      if (efeitos.cura) campos.push(["bonusCura", (n) => acumulado(grade.bonusFixo, n) + (escolhida === "bruta" ? 2 * Math.floor(n / 50) : 0)],
        ["quantidadeDadosCura", (n) => acumulado(grade.dados, n)], ["passosTipoDadosCura", (n) => acumulado(grade.passos, n)]);
      if (efeitos.armadura) campos.push(["bonusArmadura", (n) => acumulado(grade.bonusFixo, n)]);
      if (efeitos.resistencia) campos.push(["dificuldade", (n) => acumulado(grade.dificuldade, n)]);
      if (efeitos.pericia || efeitos.atributo) campos.push(["bonusPericia", (n) => acumulado(grade.teste, n) + (escolhida === "refinada" ? Math.floor(n / 40) : 0)],
        ["bonusAtributo", (n) => acumulado(grade.teste, n)]);
    }
    const marcos = {};
    for (let nivel = passo; nivel <= 100; nivel += passo) {
      const delta = {};
      for (const [campo, valorEm] of campos) {
        const acrescimo = valorEm(nivel) - valorEm(nivel - passo);
        if (acrescimo > 0) delta[campo] = acrescimo;
      }
      if (Object.keys(delta).length) marcos[String(nivel)] = delta;
    }
    return marcos;
  }

  const baseVazia = (nome, descricao) => ({
    nome, descricao, isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0, tipoDados: "", tipoDadosCura: "",
    bonusArmadura: 0, bonusDano: 0, bonusCura: 0, efeito: "", duracao: "Instantâneo",
    resistencia: { teste: "", dificuldade: 0 }, bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 }, persistente: false, custo: 0
  });

  // Tipos de habilidade por arquétipo, na ordem em que aparecem na classe.
  const sequencias = {
    marcial: ["dano", "passiva", "dano"],
    mistico: ["dano-resistido", "passiva", "dano-resistido"],
    suporte: ["cura", "passiva", "protecao"]
  };

  function gerarHabilidade({ tema, tipo, semente = 1, usados = new Set(), passo = 10 } = {}) {
    const rng = criarRng(semente);
    let nome = "";
    for (let tentativa = 0; tentativa < 30 && (!nome || usados.has(normalizar(nome))); tentativa++) {
      nome = tipo === "passiva" && tema.passivas?.length
        ? sortear(rng, tema.passivas)
        : `${sortear(rng, tema.nucleos)} ${sortear(rng, tema.complementos)}`;
    }
    if (usados.has(normalizar(nome))) nome = `${nome} ${inteiro(rng, 2, 9)}`;
    usados.add(normalizar(nome));
    const pericia = rotulosPericia[sortear(rng, tema.pericias)];
    const atributo = rotulosAtributo[tema.atributo];
    const b = baseVazia(nome, "");
    let efeitos;
    if (tipo === "passiva") {
      Object.assign(b, { custo: 0, duracao: "Permanente", persistente: true, efeito: "Bônus permanente enquanto a habilidade estiver ativa.",
        descricao: `Passiva: o treino de ${tema.nome.toLowerCase()} deixa marcas duradouras no corpo e na mente.` });
      b.bonusAtributo = { nome: atributo, bonus: 1 };
      b.bonusPericia = { nome: pericia, bonus: 0 };
      efeitos = { passiva: true };
    } else if (tipo === "cura") {
      Object.assign(b, { isCura: true, quantidadeDadosCura: 1, tipoDadosCura: sortear(rng, ["d6", "d8"]), bonusCura: inteiro(rng, 2, 3), custo: 2,
        efeito: "Recupera saúde de um aliado próximo.", descricao: `${nome}: um recurso de ${tema.nome.toLowerCase()} para manter o grupo de pé.` });
      b.bonusPericia = { nome: pericia, bonus: 1 };
      b.bonusAtributo = { nome: atributo, bonus: 1 };
      efeitos = { cura: true, pericia: true, atributo: true };
    } else if (tipo === "protecao") {
      Object.assign(b, { bonusArmadura: 2, custo: 2, duracao: "Até o fim da cena", persistente: true,
        efeito: "Concede armadura a um aliado próximo enquanto durar.", descricao: `${nome}: uma proteção de ${tema.nome.toLowerCase()} que absorve parte do golpe.` });
      b.bonusAtributo = { nome: atributo, bonus: 1 };
      efeitos = { armadura: true, atributo: true };
    } else {
      const resistido = tipo === "dano-resistido";
      Object.assign(b, { isDano: true, quantidadeDadosDano: 1, tipoDados: sortear(rng, ["d6", "d8"]), bonusDano: inteiro(rng, 2, 3), custo: resistido ? 3 : 2,
        efeito: resistido ? "Causa dano; o alvo resiste ou sofre o efeito completo." : "Causa dano a um alvo ao alcance.",
        descricao: `${nome}: técnica de ${tema.nome.toLowerCase()} que transforma treino em impacto.` });
      if (resistido) b.resistencia = { teste: tema.teste, dificuldade: 12 };
      b.bonusPericia = { nome: pericia, bonus: 1 };
      b.bonusAtributo = { nome: atributo, bonus: 1 };
      efeitos = { dano: true, resistencia: resistido, pericia: true, atributo: true };
    }
    return { nome, base: b, marcos: gerarProgressao({ efeitos, passo, semente: semente + 17 }) };
  }

  // Gera uma classe completa a partir de um tema (use `temas.<classe>`) ou inventa uma, sem tema, pela semente.
  function gerarClasse({ tema, semente = 1, habilidades = 3, nomesUsados = new Set(), passo = 10 } = {}) {
    const rng = criarRng(semente);
    let usado = tema;
    if (!usado) {
      const arquetipo = sortear(rng, arquetipos);
      const nome = sortear(rng, generico.nomes);
      usado = { nome, arquetipo, atributo: sortear(rng, Object.keys(rotulosAtributo)), pericias: [sortear(rng, Object.keys(rotulosPericia)), sortear(rng, Object.keys(rotulosPericia))],
        teste: rotulosPericia[sortear(rng, ["vigor", "disciplina", "aptidao"])], nucleos: generico.nucleos[arquetipo],
        complementos: generico.complementos, passivas: [`Instinto de ${nome}`, `Legado de ${nome}`] };
    }
    if (!arquetipos.includes(usado.arquetipo)) throw new Error("O arquétipo deve ser marcial, mistico ou suporte.");
    const total = Math.max(1, Math.min(6, Math.trunc(habilidades) || 3));
    const sequencia = sequencias[usado.arquetipo];
    const lista = [];
    for (let i = 0; i < total; i++) {
      lista.push(gerarHabilidade({ tema: usado, tipo: sequencia[i % sequencia.length], semente: (semente + i * 101) >>> 0, usados: nomesUsados, passo }));
    }
    return { classe: normalizar(usado.nome), nome: usado.nome, arquetipo: usado.arquetipo, habilidades: lista };
  }

  // Separa o resultado nos dois formatos do repositório: progressão da classe e valor base de cada habilidade.
  function paraArquivos(gerada) {
    return {
      progressao: { classe: gerada.classe, habilidades: gerada.habilidades.map(({ nome, marcos }) => ({ nome, marcos })) },
      habilidades: Object.fromEntries(gerada.habilidades.map(({ nome, base }) => [normalizar(nome), base]))
    };
  }

  return { temas, arquetipos, gerarProgressao, gerarHabilidade, gerarClasse, paraArquivos, normalizar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = geradorClasses;
