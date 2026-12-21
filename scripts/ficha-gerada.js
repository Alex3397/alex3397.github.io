const fichaGerada = (() => {
  const progressao = typeof progressaoFicha !== "undefined" ? progressaoFicha : require("./progressao-ficha.js");

  const atributos = ["fisico", "mente", "emocao"];
  const pericias = ["acrobacia", "animais", "aptidao", "atletismo", "bruxaria", "carisma", "crime", "disciplina", "enganacao", "furtividade",
    "inspecionar", "intimidar", "intuicao", "luta", "medicina", "oficio", "percepcao", "pontaria", "sobrevivencia", "vigor"];

  // Palavras do papel sorteado que puxam perícias e atributos; sem acerto, o NPC fica com pontos espalhados.
  const afinidades = [
    [/piloto|mecha|motorista|condutor/, { pericias: ["pontaria", "aptidao", "percepcao"], atributo: "mente" }],
    [/semead|sement|planta|jardin|herbo|botanic|fazend|agricult/, { pericias: ["sobrevivencia", "animais", "medicina"], atributo: "emocao" }],
    [/cirurgi|curandeir|medic|enferm|sanitar/, { pericias: ["medicina", "inspecionar", "intuicao"], atributo: "mente" }],
    [/contrabandist|ladr|espi|infiltr|crim/, { pericias: ["crime", "furtividade", "enganacao"], atributo: "mente" }],
    [/soldad|guard|vigia|mercenar|cacador|caçador|lutador/, { pericias: ["luta", "vigor", "intimidar"], atributo: "fisico" }],
    [/engenheir|mecanic|ferreir|tecnic|artesa|oficin/, { pericias: ["oficio", "inspecionar", "aptidao"], atributo: "mente" }],
    [/lider|chefe|diplomat|negociad|mercador|comerci|embaixad/, { pericias: ["carisma", "enganacao", "intuicao"], atributo: "emocao" }],
    [/sacerdot|oraculo|oráculo|ritual|bruxo|cultist|profeta|xama/, { pericias: ["bruxaria", "disciplina", "intuicao"], atributo: "emocao" }],
    [/explorad|batedor|viajante|guia|nomade/, { pericias: ["sobrevivencia", "percepcao", "atletismo"], atributo: "fisico" }]
  ];

  const nivelMaximo = 1000;
  const nivelNhp = 200;

  function criarRng(semente) {
    let a = (Number(semente) >>> 0) || 1;
    return () => {
      a = (a + 0x9e3779b9) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 16), 0x85ebca6b);
      t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
      return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
    };
  }

  const semAcentos = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const campo = (campos, chave) => (campos.find((c) => c.chave === chave)?.texto || "").trim();

  // Distribui pontos de 2 em 2 (valores pares entre 4 e 20), preferindo os favorecidos e nunca passando do limite.
  function distribuir(chaves, favorecidos, pontos, limite, rng) {
    const valores = Object.fromEntries(chaves.map((c) => [c, 4]));
    let restante = pontos;
    let tentativas = 0;
    while (restante > 0 && tentativas < 5000) {
      tentativas += 1;
      const chave = favorecidos.length && rng() < 0.6 ? favorecidos[Math.floor(rng() * favorecidos.length)] : chaves[Math.floor(rng() * chaves.length)];
      if (valores[chave] + 2 > limite) continue;
      valores[chave] += 2;
      restante -= 1;
    }
    return Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, String(v)]));
  }

  function afinidade(papel) {
    const texto = semAcentos(papel);
    return afinidades.find(([regra]) => regra.test(texto))?.[1] || { pericias: [], atributo: "" };
  }

  function nomeLimpo(texto) {
    return String(texto || "").replace(/\s*\(.*$/, "").trim() || "NPC sem nome";
  }

  // Cria a ficha completa de um NPC a partir do resultado do gerador; ela segue o mesmo formato das fichas criadas à mão.
  function criarFichaNpc(campos, { semente, nivel = 3, retrato = null, id } = {}) {
    if (!Array.isArray(campos)) throw new Error("O resultado do gerador de NPC é inválido.");
    const nivelNumero = Math.max(1, Math.min(nivelMaximo, Math.trunc(Number(nivel)) || 1));
    const rng = criarRng(semente);
    const papel = campo(campos, "papel");
    const gosto = afinidade(papel);
    const pontosAtributos = Math.min(24, 5 + Math.floor(nivelNumero / 3));
    const pontosPericias = Math.min(160, 10 + 2 * (nivelNumero - 1));
    const attrs = distribuir(atributos, gosto.atributo ? [gosto.atributo] : [], pontosAtributos, 20, rng);
    const peri = distribuir(pericias, gosto.pericias, pontosPericias, nivelNumero === 1 ? 10 : 20, rng);
    const recursos = progressao.calcularRecursos(nivelNumero, attrs, peri);
    const dataLados = Object.fromEntries([...pericias, ...atributos].map((c) => [c, Number(peri[c] ?? attrs[c])]));
    const nome = nomeLimpo(campo(campos, "nome"));
    const ehNhp = nivelNumero > nivelNhp;
    return {
      schemaVersion: 1,
      tipoFicha: "npc",
      identificacao: { nome, nivel: String(nivelNumero), classe: papel, subclasse: "" },
      atributos: attrs,
      pericias: peri,
      recursos: {
        "vida-atual": String(recursos.vida), "vida-maxima": String(recursos.vida),
        "determinacao-atual": String(recursos.determinacao), "determinacao-maxima": String(recursos.determinacao), defesa: "0"
      },
      dataLados,
      habilidades: [],
      equipamentos: { armas: [], rituais: [], armaduras: [], armaduraEquipada: null, defesaSemArmadura: "0" },
      inventario: { mochila: null, rig: null, bolsos: { nome: "Bolsos", descricao: "Espaço das roupas.", peso: 0, colunas: 2, linhas: 2, equipado: true, itens: [] } },
      furtividadeGuardados: [],
      assimilacoes: { cartas: [] },
      retrato,
      fundo: null,
      origemSolo: {
        id: id || `solo-${Number(semente) >>> 0}`, tipo: ehNhp ? "nhp" : "npc", semente: Number(semente) >>> 0,
        atitude: campo(campos, "atitude"), segredo: campo(campos, "segredo"), ligacao: campo(campos, "facao"),
        marca: campo(campos, "marca"), nhp: campo(campos, "nhp")
      }
    };
  }

  // Gera o NPC (ou NHP, acima do nível 200) e monta a ficha sem passar por botões; quem chama decide onde salvar.
  function gerarNpcAutomatico({ geradores, tabelas, semente, nivel = 3, id, retratoProcedural } = {}) {
    const resultado = geradores.gerar("npc", tabelas, { semente });
    const nivelNumero = Math.max(1, Math.min(nivelMaximo, Math.trunc(Number(nivel)) || 1));
    const marca = campo(resultado.campos, "marca");
    const retrato = retratoProcedural
      ? retratoProcedural.dataUrlSvg(retratoProcedural.svg(resultado.semente, { marca, nhp: nivelNumero > nivelNhp }))
      : null;
    return { resultado, ficha: criarFichaNpc(resultado.campos, { semente: resultado.semente, nivel: nivelNumero, retrato, id }) };
  }

  // O que o modo solo guarda sobre uma ficha criada nele; é recalculado da ficha sempre que ela muda.
  function resumo(ficha) {
    const r = ficha?.recursos || {};
    const origem = ficha?.origemSolo || {};
    const numero = (v) => Math.max(0, Math.trunc(Number(v)) || 0);
    return {
      id: origem.id, tipo: origem.tipo || "npc", nome: String(ficha?.identificacao?.nome || "").trim() || "Sem nome",
      nivel: Math.max(1, numero(ficha?.identificacao?.nivel)), classe: String(ficha?.identificacao?.classe || "").trim(),
      vida: numero(r["vida-atual"]), vidaMaxima: numero(r["vida-maxima"]),
      determinacao: numero(r["determinacao-atual"]), determinacaoMaxima: numero(r["determinacao-maxima"]),
      atitude: origem.atitude || "", segredo: origem.segredo || "", ligacao: origem.ligacao || "", marca: origem.marca || "", nhp: origem.nhp || ""
    };
  }

  return { criarFichaNpc, gerarNpcAutomatico, nivelNhp, nivelMaximo, resumo, atributos, pericias };
})();

if (typeof module !== "undefined" && module.exports) module.exports = fichaGerada;
