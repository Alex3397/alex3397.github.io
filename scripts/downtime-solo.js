// Downtime jogável: cada dia é um descanso completo seguido de um teste de caos que pode trazer um evento, inclusive ataques.
const downtimeSolo = (() => {
  const soloMod = typeof solo !== "undefined" ? solo : require("./solo.js");
  const maxDias = 30;

  const oportunidades = [
    "Um contato oferece trabalho em troca de um favor.",
    "Um rumor sobre uma ruína próxima começa a circular.",
    "Alguém procura o personagem com uma encomenda discreta.",
    "Um mercador de passagem traz peças e itens raros.",
    "Um sonho estranho deixa uma pista sobre os NHPs.",
    "Um vizinho some e deixa uma porta aberta."
  ];
  const ataquesLocal = [
    "O local onde o personagem descansa é atacado: defenda-o.",
    "Sirenes soam: criaturas cercam o abrigo.",
    "Uma horda rompe o perímetro do local."
  ];
  const ataquesPersonagem = [
    "Algo ataca o personagem durante o descanso.",
    "O personagem é emboscado ao sair para buscar suprimentos.",
    "Um intruso invade o esconderijo à noite."
  ];
  const escolher = (lista, rng) => lista[Math.floor(rng() * lista.length)];

  function iniciar(dias) {
    const total = Math.trunc(Number(dias));
    if (!Number.isInteger(total) || total < 1 || total > maxDias) throw new Error(`O downtime vai de 1 a ${maxDias} dias.`);
    return { total, dia: 0, eventos: [] };
  }

  // Joga o próximo dia. `evento.tipo`: tranquilo, oportunidade, ataque-personagem ou ataque-local (os ataques pedem um combate).
  function jogarDia(estado, downtime, rng = Math.random) {
    if (downtime.dia >= downtime.total) throw new Error("O downtime já terminou.");
    const descanso = soloMod.descansar(estado, "completo", rng);
    const teste = soloMod.testarCaos(descanso.estado.caos, rng);
    const dia = downtime.dia + 1;
    let evento;
    if (teste.tipo === "interrompida") {
      const local = rng() < 0.5;
      evento = { tipo: local ? "ataque-local" : "ataque-personagem", texto: escolher(local ? ataquesLocal : ataquesPersonagem, rng) };
    } else if (teste.tipo === "alterada") evento = { tipo: "oportunidade", texto: escolher(oportunidades, rng) };
    else evento = { tipo: "tranquilo", texto: "Dia tranquilo." };
    evento.dia = dia;
    const texto = `Downtime, dia ${dia}/${downtime.total}: d10 ${teste.d10} contra Fator ${descanso.estado.caos}. ${evento.texto}`;
    return {
      estado: soloMod.registrar(descanso.estado, "descanso", texto),
      downtime: { ...downtime, dia, eventos: [...downtime.eventos, evento] },
      evento,
      fim: dia >= downtime.total
    };
  }

  // Teste de caos de um dia de downtime que passou (sem descanso): tranquilo, oportunidade ou ataque.
  function eventoDoDia(estado, dia, rng = Math.random) {
    const teste = soloMod.testarCaos(estado.caos, rng);
    let evento;
    if (teste.tipo === "interrompida") {
      const local = rng() < 0.5;
      evento = { tipo: local ? "ataque-local" : "ataque-personagem", texto: escolher(local ? ataquesLocal : ataquesPersonagem, rng) };
    } else if (teste.tipo === "alterada") evento = { tipo: "oportunidade", texto: escolher(oportunidades, rng) };
    else evento = { tipo: "tranquilo", texto: "Dia tranquilo." };
    return { ...evento, dia, teste: `d10 ${teste.d10} contra Fator ${estado.caos}` };
  }

  const ehAtaque = (evento) => evento.tipo === "ataque-personagem" || evento.tipo === "ataque-local";

  return { maxDias, iniciar, jogarDia, eventoDoDia, ehAtaque };
})();

if (typeof module !== "undefined" && module.exports) module.exports = downtimeSolo;
