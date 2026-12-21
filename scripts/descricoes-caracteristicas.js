// Descrições curtas de atributos e perícias; a ficha mostra ao tocar no dado e o solo mostra ao escolher a perícia.
const descricoesCaracteristicas = (() => {
  const descricoes = {
    acrobacia: "Equilíbrio, saltos precisos e manobras para evitar obstáculos.",
    animais: "Acalmar, conduzir ou interpretar o comportamento de animais.",
    aptidao: "Resolver tarefas práticas e operar mecanismos desconhecidos.",
    atletismo: "Correr, escalar, saltar distâncias ou realizar esforço físico.",
    bruxaria: "Compreender e conduzir práticas mágicas e efeitos sobrenaturais.",
    carisma: "Persuadir, inspirar ou negociar por meio da presença e da fala.",
    crime: "Abrir fechaduras, desarmar dispositivos ou executar truques ilícitos.",
    disciplina: "Manter a concentração e resistir a pressão mental ou sobrenatural.",
    enganacao: "Mentir, disfarçar intenções ou sustentar uma identidade falsa.",
    furtividade: "Mover-se sem ser percebido ou encontrar locais para se ocultar.",
    inspecionar: "Investigar pistas, examinar objetos e identificar detalhes relevantes.",
    intimidar: "Coagir ou obter uma reação por ameaça ou presença imponente.",
    intuicao: "Perceber intenções, emoções ou inconsistências no comportamento alheio.",
    luta: "Atacar e se defender em confrontos corpo a corpo.",
    medicina: "Prestar primeiros socorros, avaliar ferimentos ou tratar doenças.",
    oficio: "Forjar, reparar ou avaliar objetos e estruturas de metal.",
    percepcao: "Notar sons, movimentos e outros sinais do ambiente.",
    pontaria: "Acertar alvos com armas ou objetos lançados a distância.",
    sobrevivencia: "Orientar-se, rastrear, encontrar abrigo e lidar com ambientes hostis.",
    vigor: "Suportar esforço prolongado, doenças, venenos e adversidades físicas.",
    fisico: "Expressa força e capacidade corporal em tarefas que exigem esforço.",
    mente: "Expressa raciocínio e concentração em tarefas intelectuais ou mágicas.",
    emocao: "Expressa sensibilidade e controle emocional em situações sociais ou de tensão."
  };
  return descricoes;
})();

if (typeof module !== "undefined" && module.exports) module.exports = descricoesCaracteristicas;
