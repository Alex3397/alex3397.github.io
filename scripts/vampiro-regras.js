const vampiroRegras = (() => {
  const grupos = {
    fisicos: ["Força", "Destreza", "Vigor"],
    sociais: ["Carisma", "Manipulação", "Aparência"],
    mentais: ["Percepção", "Inteligência", "Raciocínio"],
    talentos: ["Prontidão", "Esportes", "Consciência", "Briga", "Empatia", "Expressão", "Intimidação", "Liderança", "Prestidigitação", "Lábia"],
    pericias: ["Empatia com Animais", "Arquearia", "Comércio", "Ofícios", "Etiqueta", "Armas Brancas", "Atuação", "Cavalgar", "Furtividade", "Sobrevivência"],
    conhecimentos: ["Erudição", "Enigmas", "Sabedoria Doméstica", "Investigação", "Direito", "Medicina", "Ocultismo", "Política", "Administração", "Teologia"]
  };
  const geracoes = {
    "4": [50, 10], "5": [40, 8], "6": [30, 6], "7": [20, 4], "8": [15, 3],
    "9": [14, 2], "10": [13, 1], "11": [12, 1], "12": [11, 1], "13+": [10, 1]
  };
  const inteiro = (valor, min, max) => Number.isSafeInteger(valor) && valor >= min && valor <= max;

  function novaFicha() {
    return {
      sistema: "vampiro-idade-das-trevas-20", versao: 1,
      identidade: { nome: "", jogador: "", cronica: "", natureza: "", comportamento: "", conceito: "", cla: "", geracao: "12", senhor: "" },
      tracos: Object.fromEntries(Object.entries(grupos).map(([grupo, nomes]) => [grupo, Object.fromEntries(nomes.map((nome) => [nome, 0]))])),
      disciplinas: Array.from({ length: 5 }, () => ({ nome: "", valor: 0 })),
      antecedentes: Array.from({ length: 5 }, () => ({ nome: "", valor: 0 })),
      virtudes: { moral: "Consciência", moralValor: 0, controle: "Autocontrole", controleValor: 0, coragem: 0 },
      estrada: { nome: "", valor: 0 }, vontade: { permanente: 0, atual: 0 },
      sangue: 0, saude: Array(7).fill(""), fraqueza: "", anotacoes: ""
    };
  }

  function validar(ficha) {
    const falha = () => { throw new Error("Ficha de Vampiro inválida ou de outra edição."); };
    if (!ficha || ficha.sistema !== "vampiro-idade-das-trevas-20" || ficha.versao !== 1) falha();
    const base = novaFicha();
    if (!ficha.identidade || Object.keys(base.identidade).some((k) => typeof ficha.identidade[k] !== "string")
      || !Object.hasOwn(geracoes, ficha.identidade.geracao)) falha();
    if (!ficha.tracos || Object.entries(grupos).some(([grupo, nomes]) =>
      !ficha.tracos[grupo] || nomes.some((nome) => !inteiro(ficha.tracos[grupo][nome], 0, 5)))) falha();
    for (const chave of ["disciplinas", "antecedentes"]) {
      if (!Array.isArray(ficha[chave]) || ficha[chave].length !== 5
        || ficha[chave].some((item) => !item || typeof item.nome !== "string" || !inteiro(item.valor, 0, 5))) falha();
    }
    const v = ficha.virtudes;
    if (!v || !["Consciência", "Convicção"].includes(v.moral) || !["Autocontrole", "Instinto"].includes(v.controle)
      || ![v.moralValor, v.controleValor, v.coragem].every((n) => inteiro(n, 0, 5))) falha();
    if (!ficha.estrada || typeof ficha.estrada.nome !== "string" || !inteiro(ficha.estrada.valor, 0, 10)) falha();
    if (!ficha.vontade || !inteiro(ficha.vontade.permanente, 0, 10)
      || !inteiro(ficha.vontade.atual, 0, ficha.vontade.permanente)) falha();
    if (!inteiro(ficha.sangue, 0, geracoes[ficha.identidade.geracao][0])
      || !Array.isArray(ficha.saude) || ficha.saude.length !== 7
      || ficha.saude.some((estado) => !["", "contusao", "letal", "agravado"].includes(estado))
      || typeof ficha.fraqueza !== "string" || typeof ficha.anotacoes !== "string") falha();
    return ficha;
  }

  function resultado(dados, dificuldade, especialidade = false, automaticos = 0) {
    if (!Array.isArray(dados) || !dados.every((d) => inteiro(d, 1, 10))
      || !inteiro(dificuldade, 2, 10) || typeof especialidade !== "boolean" || !inteiro(automaticos, 0, 1)
      || (!dados.length && !automaticos)) throw new Error("Dados ou dificuldade inválidos.");
    const brutos = dados.filter((d) => d >= dificuldade).length
      + (especialidade ? dados.filter((d) => d === 10).length : 0);
    const uns = dados.filter((d) => d === 1).length;
    const sucessos = Math.max(0, brutos - uns) + automaticos;
    return { dados, sucessos, tipo: sucessos ? "sucesso" : brutos === 0 && uns ? "falha crítica" : "falha" };
  }

  return { grupos, geracoes, novaFicha, validar, resultado };
})();

if (typeof module !== "undefined" && module.exports) module.exports = vampiroRegras;
