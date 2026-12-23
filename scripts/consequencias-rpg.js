const consequenciasRpg = (() => {
  const tabelas = {
    vida: [
      ["1–2", "Morte; não pode ser revertida por meios mundanos."],
      ["3", "Perda permanente do braço direito; −2 passos em Físico; não usa armas de duas mãos nem itens na mão direita."],
      ["4", "Perda permanente do braço esquerdo; −2 passos em Físico; não usa armas de duas mãos nem itens na mão esquerda."],
      ["5–6", "Perda permanente da perna direita (5) ou esquerda (6); −2 passos em Físico; deslocamento pela metade; não corre nem salta sem prótese ou apoio."],
      ["7", "Perda permanente de um olho, escolhido por 1d2; −1 passo em Percepção, Pontaria e ataques à distância."],
      ["8", "Hemorragia interna; −1 passo em Físico e perda de 1d4 PV no início de cada turno até sucesso em Medicina, dificuldade 20."],
      ["9", "Costelas fraturadas; −1 passo em Físico até tratamento médico adequado e descanso."],
      ["10", "Concussão severa; −1 passo em Físico e Percepção até o fim da cena ou tratamento."],
      ["11", "Tendão rompido; deslocamento reduzido em 3 metros e −1 passo em Físico até tratamento."],
      ["12", "Fatigado por 3 turnos; não realiza movimento extra."],
      ["13", "Fatigado por 2 turnos."],
      ["14", "Fatigado por 1 turno e −2 na Defesa até o início do próximo turno."],
      ["15", "Abalado por 2 turnos."],
      ["16", "Abalado por 1 turno."],
      ["17–19", "Sem penalidade mecânica adicional."],
      ["20", "Sem penalidade adicional; estabiliza automaticamente."]
    ],
    sanidade: [
      ["1", "−2 passos permanentes em Mente e Emoção; paralisado pelo restante da cena."],
      ["2", "−2 passos permanentes em Mente e Emoção diante de ameaças semelhantes à fonte do trauma."],
      ["3", "−1 passo permanente em Mente e Emoção; desvantagem em Percepção em ambientes escuros."],
      ["4", "−1 passo permanente em Mente e Emoção."],
      ["5", "Alquebrado por 4 turnos; perde a reação no turno atual."],
      ["6", "Alquebrado por 3 turnos; não se aproxima voluntariamente da fonte do medo."],
      ["7", "Alquebrado por 3 turnos."],
      ["8", "Alquebrado por 2 turnos; esquece os últimos minutos da cena."],
      ["9", "Confuso por 3 turnos; confunde aliados com ameaças."],
      ["10", "Confuso por 2 turnos e derrubado."],
      ["11", "Confuso por 2 turnos."],
      ["12", "Confuso por 1 turno."],
      ["13–14", "Abalado por 2 turnos."],
      ["15–16", "Abalado por 1 turno."],
      ["17–19", "Sem penalidade mecânica adicional."],
      ["20", "Sem penalidade adicional; recupera 1 PD/sanidade."]
    ]
  };

  function resultado(tipo, valor) {
    if (!Object.hasOwn(tabelas, tipo) || !Number.isInteger(valor) || valor < 1 || valor > 20) {
      throw new Error("Tabela ou resultado de 1d20 inválido.");
    }
    return tabelas[tipo].find(([faixa]) => {
      const [inicio, fim = inicio] = faixa.split("–").map(Number);
      return valor >= inicio && valor <= fim;
    })[1];
  }

  function criarCondicao(tipo, valor, olho) {
    resultado(tipo, valor);
    if (olho !== undefined && !["direito", "esquerdo"].includes(olho)) throw new Error("Olho inválido.");
    if (tipo === "vida" && valor === 7 && !olho) throw new Error("É necessário sortear o olho afetado.");
    const turnosVida = { 12: 3, 13: 2, 14: 1, 15: 2, 16: 1 };
    const turnosSanidade = { 5: 4, 6: 3, 7: 3, 8: 2, 9: 3, 10: 2, 11: 2, 12: 1, 13: 2, 14: 2, 15: 1, 16: 1 };
    const turnos = tipo === "vida" ? turnosVida[valor] : turnosSanidade[valor];
    return { tipo, valor, ...(tipo === "vida" && valor === 7 ? { olho } : {}), ...(turnos ? { turnos } : {}) };
  }

  function valido(dados) {
    return dados === undefined || Boolean(dados && typeof dados === "object" && Array.isArray(dados.condicoes)
      && Number.isSafeInteger(dados.dificuldadeMorte) && dados.dificuldadeMorte >= 10
      && (dados.estabilizado === undefined || typeof dados.estabilizado === "boolean")
      && (dados.efeitosAplicados === undefined || (Array.isArray(dados.efeitosAplicados)
        && dados.efeitosAplicados.length <= 10
        && new Set(dados.efeitosAplicados.map((e) => e?.tipo)).size === dados.efeitosAplicados.length
        && dados.efeitosAplicados.every((e) => e && typeof e.tipo === "string" && e.tipo.length > 0
          && Number.isSafeInteger(e.rodadas) && e.rodadas >= 1 && e.rodadas <= 100)))
      && dados.condicoes.every((c) => c && ["vida", "sanidade"].includes(c.tipo)
        && Number.isInteger(c.valor) && c.valor >= 1 && c.valor <= 20
        && (c.condicional === undefined || typeof c.condicional === "boolean")
        && (c.turnos === undefined || (Number.isSafeInteger(c.turnos) && c.turnos >= 1 && c.turnos <= 4))
        && (c.olho === undefined || ["direito", "esquerdo"].includes(c.olho))));
  }

  function passos(condicoes, nome) {
    return (condicoes || []).reduce((total, c) => {
      if (c.tipo === "vida") {
        if ([3, 4, 5, 6].includes(c.valor) && nome === "fisico") return total + 2;
        if ([8, 9, 10, 11].includes(c.valor) && nome === "fisico") return total + 1;
        if ([7, 10].includes(c.valor) && nome === "percepcao") return total + 1;
        if (c.valor === 7 && nome === "pontaria") return total + 1;
      } else {
        if (c.valor === 1 && ["mente", "emocao"].includes(nome)) return total + 2;
        if ([3, 4].includes(c.valor) && ["mente", "emocao"].includes(nome)) return total + 1;
        if (c.valor === 2 && c.condicional && ["mente", "emocao"].includes(nome)) return total + 2;
      }
      return total;
    }, 0);
  }

  function efeitos(condicoes) {
    return (condicoes || []).reduce((total, c) => {
      if (c.tipo === "vida") {
        if ([12, 13, 14, 15, 16].includes(c.valor)) total.teste += 1;
        if (c.valor === 14) total.defesa -= 2;
        if ([5, 6].includes(c.valor)) total.movimentoMetade = true;
        if (c.valor === 11) total.movimentoReduzido += 2;
      } else {
        if ([5, 6, 7, 8, 9, 10, 11, 12].includes(c.valor)) total.teste += 2;
        if ([5, 6, 7, 8].includes(c.valor)) total.dano += 1;
        if ([13, 14, 15, 16].includes(c.valor)) total.teste += 1;
        if (c.valor === 3 && c.condicional) total.desvantagemPercepcao = true;
      }
      return total;
    }, { teste: 0, dano: 0, defesa: 0, movimentoMetade: false, movimentoReduzido: 0, desvantagemPercepcao: false });
  }

  function criarControle(raiz, { dadosFicha, aoAlterar, aoMudarRecurso }) {
    let dados = { condicoes: [], dificuldadeMorte: 10 };
    const documento = raiz.ownerDocument;
    const gaveta = raiz.closest(".gaveta-consequencias");
    const abrirBotao = documento.querySelector(".abrir-consequencias");
    const fundo = documento.querySelector(".consequencias-fundo");
    const fecharBotao = gaveta?.querySelector(".fechar-consequencias");
    let focoAnterior = null;
    function abrirGaveta() {
      if (!gaveta) {
        const detalhes = raiz.closest("details");
        if (detalhes) detalhes.open = true;
        return;
      }
      if (gaveta.classList.contains("aberta")) return;
      focoAnterior = documento.activeElement;
      gaveta.inert = false;
      gaveta.classList.add("aberta");
      fundo.hidden = false;
      abrirBotao.setAttribute("aria-expanded", "true");
      fecharBotao.focus({ preventScroll: true });
    }
    function fecharGaveta() {
      if (!gaveta?.classList.contains("aberta")) return;
      gaveta.classList.remove("aberta");
      gaveta.inert = true;
      fundo.hidden = true;
      abrirBotao.setAttribute("aria-expanded", "false");
      if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
    }
    if (gaveta) {
      documento.body.append(abrirBotao, fundo, gaveta);
      abrirBotao.addEventListener("click", abrirGaveta);
      fecharBotao.addEventListener("click", fecharGaveta);
      fundo.addEventListener("click", fecharGaveta);
      documento.addEventListener("keydown", (evento) => {
        if (evento.key === "Escape" && gaveta.classList.contains("aberta")) fecharGaveta();
      });
      let inicioToque = null;
      documento.addEventListener("touchstart", (evento) => {
        const toque = evento.touches[0];
        inicioToque = evento.touches.length === 1 && toque
          ? { x: toque.clientX, y: toque.clientY, cabecalho: gaveta.querySelector("header").contains(evento.target) } : null;
      }, { passive: true });
      documento.addEventListener("touchend", (evento) => {
        const inicio = inicioToque;
        inicioToque = null;
        const toque = evento.changedTouches[0];
        if (!inicio || !toque) return;
        const dy = toque.clientY - inicio.y;
        if (Math.abs(dy) <= Math.abs(toque.clientX - inicio.x) * 1.5) return;
        if (!gaveta.classList.contains("aberta") && inicio.y >= documento.defaultView.innerHeight - 40 && dy <= -60) abrirGaveta();
        else if (gaveta.classList.contains("aberta") && inicio.cabecalho && dy >= 60) fecharGaveta();
      }, { passive: true });
    }
    const lista = documento.createElement("div");
    const status = documento.createElement("p");
    status.setAttribute("role", "status");
    raiz.prepend(lista, status);
    const aviso = raiz.querySelector("[data-aviso-consequencias]");
    if (aviso) aviso.textContent = "As condições são guardadas na ficha. Avance os turnos e remova condições quando terminarem.";
    const regrasCondicoes = () => {
      if (typeof combateSolo !== "undefined") return combateSolo.efeitosCondicao;
      if (typeof module !== "undefined" && module.exports) return require("./combate-solo.js").efeitosCondicao;
      throw new Error("As regras de condições não estão disponíveis.");
    };
    function atualizar() {
      lista.replaceChildren();
      const titulo = documento.createElement("strong");
      titulo.textContent = "Consequências ativas";
      lista.append(titulo);
      if (!dados.condicoes.length) lista.append(documento.createTextNode(": nenhuma."));
      if (dados.estabilizado) {
        const estado = documento.createElement("p");
        estado.textContent = "Estabilizado com 0 PV. ";
        const voltar = documento.createElement("button");
        voltar.type = "button";
        voltar.textContent = "Voltar a morrer";
        voltar.addEventListener("click", () => { dados.estabilizado = false; atualizar(); aoAlterar(); });
        estado.append(voltar);
        lista.append(estado);
      }
      dados.condicoes.forEach((c, indice) => {
        const linha = documento.createElement("p");
        linha.textContent = `${c.tipo === "vida" ? "Vida" : "Sanidade"} ${c.valor}: ${resultado(c.tipo, c.valor)}${c.olho ? ` Olho ${c.olho}.` : ""}${c.turnos ? ` Restam ${c.turnos} turno(s).` : ""} `;
        if (c.tipo === "sanidade" && [2, 3].includes(c.valor)) {
          const label = documento.createElement("label");
          const caixa = documento.createElement("input");
          caixa.type = "checkbox";
          caixa.checked = Boolean(c.condicional);
          caixa.addEventListener("change", () => { c.condicional = caixa.checked; aoAlterar(); });
          label.append(caixa, c.valor === 2 ? " Ameaça semelhante presente " : " Ambiente escuro ");
          linha.append(label);
        }
        const remover = documento.createElement("button");
        remover.type = "button";
        remover.textContent = "Remover condição";
        remover.addEventListener("click", () => { dados.condicoes.splice(indice, 1); atualizar(); aoAlterar(); });
        linha.append(remover);
        lista.append(linha);
      });
      (dados.efeitosAplicados || []).forEach((efeito, indice) => {
        const linha = documento.createElement("p");
        const nome = typeof propriedadesEquipamento !== "undefined"
          ? propriedadesEquipamento.condicoes[efeito.tipo]?.rotulo : efeito.tipo;
        const indisponivel = !Object.hasOwn(regrasCondicoes(), efeito.tipo);
        linha.textContent = `${nome || efeito.tipo}: ${efeito.rodadas} turno(s).${indisponivel ? " Regra indisponível neste dispositivo." : ""} `;
        const remover = documento.createElement("button");
        remover.type = "button";
        remover.textContent = "Remover condição";
        remover.addEventListener("click", () => { dados.efeitosAplicados.splice(indice, 1); atualizar(); aoAlterar(); });
        linha.append(remover);
        lista.append(linha);
      });
      if (dados.condicoes.some((c) => c.turnos || (c.tipo === "vida" && c.valor === 8)) || dados.efeitosAplicados?.length) {
        const avancar = documento.createElement("button");
        avancar.type = "button";
        avancar.textContent = "Avançar turno das condições";
        avancar.addEventListener("click", () => {
          const regras = regrasCondicoes();
          const desconhecida = (dados.efeitosAplicados || []).find((c) => !Object.hasOwn(regras, c.tipo));
          if (desconhecida) {
            status.textContent = `Não foi possível avançar: condição "${desconhecida.tipo}" indisponível no catálogo.`;
            return;
          }
          const hemorragias = dados.condicoes.filter((c) => c.tipo === "vida" && c.valor === 8);
          if (hemorragias.length) {
            const dano = hemorragias.reduce((total) => total + Math.floor(Math.random() * 4) + 1, 0);
            aoMudarRecurso("vida", -dano);
            status.textContent = `Hemorragia interna: ${dano} PV de dano.`;
          }
          for (const efeito of dados.efeitosAplicados || []) {
            const regra = regras[efeito.tipo];
            if (regra.pv) aoMudarRecurso("vida", regra.pv);
            if (regra.pd) aoMudarRecurso("determinacao", regra.pd);
          }
          dados.condicoes = dados.condicoes.map((c) => c.turnos ? { ...c, turnos: c.turnos - 1 } : c)
            .filter((c) => c.turnos !== 0);
          if (dados.efeitosAplicados) dados.efeitosAplicados = dados.efeitosAplicados
            .map((c) => ({ ...c, rodadas: c.rodadas - 1 })).filter((c) => c.rodadas > 0);
          atualizar();
          aoAlterar();
        });
        lista.append(avancar);
      }
    }
    function registrar(tipo, valor, olho) {
      const c = criarCondicao(tipo, valor, tipo === "vida" && valor === 7 ? olho || (Math.random() < 0.5 ? "direito" : "esquerdo") : olho);
      if ((tipo === "vida" && valor <= 16) || (tipo === "sanidade" && valor <= 16)) dados.condicoes.push(c);
      if (tipo === "vida" && valor === 20 && Number(dadosFicha().recursos["vida-atual"]) === 0) dados.estabilizado = true;
      if (tipo === "sanidade" && valor === 20) aoMudarRecurso("determinacao", 1);
      status.textContent = `${tipo === "vida" ? "Vida" : "Sanidade"} ${valor}: ${resultado(tipo, valor)}${c.olho ? ` Olho ${c.olho}.` : ""}`;
      atualizar();
      aoAlterar();
    }
    raiz.addEventListener("consequencia-sorteada", (evento) => registrar(evento.detail.tipo, evento.detail.valor, evento.detail.olho));
    function rolar(tipo) {
      if (tipo === "vida") {
        const ficha = dadosFicha();
        if (Number(ficha.recursos["vida-atual"]) > 0) throw new Error("O teste de morte exige vida igual a zero.");
        if (dados.estabilizado) throw new Error("O personagem está estabilizado.");
        if (dados.condicoes.some((c) => c.tipo === "vida" && c.valor <= 2)) throw new Error("O personagem está morto.");
        const r = simulacaoCombate.resolver({ nome: ficha.identificacao.nome, tipo: "Personagem", dados: ficha },
          { tipo: "Teste", atributo: "fisico", pericia: "vigor", dano: "", cura: "", ataque: false });
        const dificuldade = dados.dificuldadeMorte;
        dados.dificuldadeMorte += 2;
        if (r.teste.total >= dificuldade && r.teste.critico) {
          aoMudarRecurso("vida", Math.max(1, Math.ceil(Number(ficha.recursos["vida-maxima"]) * 0.1)));
          status.textContent = `Teste ${r.teste.total} contra ${dificuldade}: acerto crítico, recupera 10% da vida.`;
        } else if (r.teste.total >= dificuldade) {
          status.textContent = `Teste ${r.teste.total} contra ${dificuldade}: sucesso.`;
        } else if (r.dados.filter((d) => d.tipo === "teste" && d.valor === 1).length >= 2) {
          registrar("vida", 1);
          status.textContent = `Teste ${r.teste.total} contra ${dificuldade}: falha crítica. Morte.`;
        } else {
          const valor = Math.floor(Math.random() * 20) + 1;
          registrar("vida", valor);
          status.textContent = `Teste ${r.teste.total} contra ${dificuldade}: falha. ${status.textContent}`;
        }
        if (r.medo) status.textContent += ` Dado de medo: ${r.medo.valor}; ${r.medo.invalidados} dado(s) anulado(s).`;
        aoAlterar();
      } else {
        registrar("sanidade", Math.floor(Math.random() * 20) + 1);
      }
      abrirGaveta();
      raiz.scrollIntoView?.({ block: "nearest" });
    }
    atualizar();
    if (typeof regrasCatalogo !== "undefined") regrasCatalogo.assinar(atualizar);
    return {
      rolar,
      aplicarCondicao(tipo, rodadas) {
        if (!Object.hasOwn(regrasCondicoes(), tipo) || !Number.isSafeInteger(rodadas) || rodadas < 1 || rodadas > 100) {
          throw new Error("Escolha uma condição válida e uma duração de 1 a 100 turnos.");
        }
        if ((dados.efeitosAplicados || []).length >= 10 && !dados.efeitosAplicados.some((c) => c.tipo === tipo)) {
          throw new Error("A ficha aceita até 10 condições aplicadas.");
        }
        dados.efeitosAplicados = [...(dados.efeitosAplicados || []).filter((c) => c.tipo !== tipo), { tipo, rodadas }];
        atualizar();
        aoAlterar();
      },
      carregar(valor) { if (!valido(valor)) throw new Error("Consequências da ficha inválidas."); dados = structuredClone(valor || { condicoes: [], dificuldadeMorte: 10 }); atualizar(); },
      recuperar() {
        if (dados.dificuldadeMorte !== 10 || dados.estabilizado) {
          dados.dificuldadeMorte = 10;
          delete dados.estabilizado;
          atualizar();
          aoAlterar();
        }
      },
      coletar: () => structuredClone(dados)
    };
  }

  function montar(raiz) {
    const documento = raiz.ownerDocument;
    const aviso = documento.createElement("p");
    aviso.dataset.avisoConsequencias = "";
    aviso.textContent = "Consulta e rolagem manual: aplique e registre as consequências na ficha.";
    raiz.append(aviso);
    for (const [tipo, titulo] of [["vida", "Consequências de vida"], ["sanidade", "Consequências de sanidade"]]) {
      const secao = documento.createElement("details");
      const resumo = documento.createElement("summary");
      resumo.textContent = titulo;
      const botao = documento.createElement("button");
      botao.type = "button";
      botao.textContent = "Rolar 1d20";
      const saida = documento.createElement("p");
      saida.setAttribute("role", "status");
      saida.setAttribute("aria-live", "polite");
      botao.addEventListener("click", () => {
        const valor = Math.floor(Math.random() * 20) + 1;
        const olho = tipo === "vida" && valor === 7 ? (Math.random() < 0.5 ? "direito" : "esquerdo") : undefined;
        saida.textContent = `${valor}: ${resultado(tipo, valor)}${olho ? ` Olho sorteado: ${olho}.` : ""}`;
        raiz.dispatchEvent(new documento.defaultView.CustomEvent("consequencia-sorteada", { detail: { tipo, valor, olho } }));
      });
      const lista = documento.createElement("table");
      const cabecalho = documento.createElement("tr");
      for (const texto of ["1d20", "Consequência"]) {
        const coluna = documento.createElement("th");
        coluna.scope = "col";
        coluna.textContent = texto;
        cabecalho.append(coluna);
      }
      const topo = documento.createElement("thead");
      topo.append(cabecalho);
      const corpo = documento.createElement("tbody");
      for (const [faixa, texto] of tabelas[tipo]) {
        const linha = documento.createElement("tr");
        const termo = documento.createElement("th");
        const descricao = documento.createElement("td");
        termo.scope = "row";
        termo.textContent = faixa;
        descricao.textContent = texto;
        linha.append(termo, descricao);
        corpo.append(linha);
      }
      lista.append(topo, corpo);
      secao.append(resumo, botao, saida, lista);
      raiz.append(secao);
    }
  }

  return { resultado, criarCondicao, montar, valido, passos, efeitos, criarControle };
})();

if (typeof module !== "undefined" && module.exports) module.exports = consequenciasRpg;
if (typeof document !== "undefined") document.querySelectorAll("[data-tabelas-consequencias]").forEach(consequenciasRpg.montar);
