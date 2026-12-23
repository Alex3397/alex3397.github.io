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

  function montar(raiz) {
    const documento = raiz.ownerDocument;
    const aviso = documento.createElement("p");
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
        const olho = tipo === "vida" && valor === 7 ? ` Olho sorteado: ${Math.random() < 0.5 ? "direito" : "esquerdo"}.` : "";
        saida.textContent = `${valor}: ${resultado(tipo, valor)}${olho}`;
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

  return { resultado, montar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = consequenciasRpg;
if (typeof document !== "undefined") document.querySelectorAll("[data-tabelas-consequencias]").forEach(consequenciasRpg.montar);
