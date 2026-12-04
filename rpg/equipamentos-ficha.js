const equipamentosFicha = (() => {
  class ErroDadosDano extends Error {}
  const camposComuns = ["nome", "bonus", "efeito", "dano", "rodadas", "resistencia"];
  const campos = { armas: camposComuns, rituais: camposComuns, armaduras: camposComuns };

  function vazio() {
    return { armas: [], rituais: [], armaduras: [], armaduraEquipada: null, defesaSemArmadura: "" };
  }

  function valido(dados) {
    if (dados === undefined) return true;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return false;
    if (!Object.entries(campos).every(([tipo, nomes]) => Array.isArray(dados[tipo])
      && dados[tipo].every((item) => item && typeof item === "object" && !Array.isArray(item)
        && ["nome", "bonus"].every((nome) => typeof item[nome] === "string")
        && [...nomes.slice(2), "descricao", "cura"].every((nome) => item[nome] === undefined || typeof item[nome] === "string")
        && (item.tipoEfeito === undefined || ["dano", "cura"].includes(item.tipoEfeito))
        && item.bonus.trim() !== "" && Number.isSafeInteger(Number(item.bonus)) && Number(item.bonus) >= 0))) return false;
    if (typeof dados.defesaSemArmadura !== "string"
      || (dados.defesaSemArmadura !== "" && !Number.isFinite(Number(dados.defesaSemArmadura)))) return false;
    return dados.armaduraEquipada === null || (Number.isInteger(dados.armaduraEquipada)
      && dados.armaduraEquipada >= 0 && dados.armaduraEquipada < dados.armaduras.length);
  }

  function interpretarDano(expressao) {
    if (typeof expressao !== "string") throw new ErroDadosDano("Os dados de dano devem ser informados como texto.");
    if (!expressao.trim()) return [];

    const partes = expressao.split("+");
    const grupos = partes.map((parte) => {
      const resultado = /^\s*(\d*)d(\d+)\s*$/i.exec(parte);
      if (!resultado) throw new ErroDadosDano("Use dados no formato 2d6 ou 2d6 + 1d8.");
      const quantidade = resultado[1] === "" ? 1 : Number(resultado[1]);
      const lados = Number(resultado[2]);
      if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade > 100
          || !Number.isSafeInteger(lados) || lados < 2 || lados > 1000) {
        throw new ErroDadosDano("Use de 1 a 100 dados, com 2 a 1000 lados cada.");
      }
      return { quantidade, lados };
    });
    if (grupos.reduce((total, grupo) => total + grupo.quantidade, 0) > 100) {
      throw new ErroDadosDano("Use no máximo 100 dados de dano por equipamento.");
    }

    return grupos;
  }

  function rolarDano(expressao, aleatorio = Math.random) {
    const dados = interpretarDano(expressao).flatMap(({ quantidade, lados }) =>
      Array.from({ length: quantidade }, () => ({ lados, valor: Math.floor(aleatorio() * lados) + 1 })));
    return { dados, total: dados.reduce((soma, dado) => soma + dado.valor, 0) };
  }

  function unificarDados(item) {
    const { cura, ...restante } = item;
    if (cura && cura.trim()) {
      restante.dano = [restante.dano, cura].filter((valor) => valor && valor.trim()).join(" + ");
    }
    return restante;
  }

  return { campos, vazio, valido, interpretarDano, rolarDano, unificarDados, ErroDadosDano };
})();

if (typeof module !== "undefined" && module.exports) module.exports = equipamentosFicha;

function criarCampoDadosDano(item, aoAlterar) {
    const campo = document.createElement("div");
    campo.className = "campo-dados-dano";
    const titulo = document.createElement("span");
    titulo.textContent = "Dados de dano ou cura";
    campo.append(titulo);
    const conteudo = document.createElement("div");
    campo.append(conteudo);

    function renderizarDados() {
      conteudo.replaceChildren();
      let lados;
      try {
        lados = equipamentosFicha.interpretarDano(item.dano === undefined ? "" : item.dano)
          .flatMap((grupo) => Array(grupo.quantidade).fill(grupo.lados));
      } catch (erro) {
        if (!(erro instanceof equipamentosFicha.ErroDadosDano)) throw erro;
        const aviso = document.createElement("p");
        aviso.textContent = `Dano salvo não reconhecido: ${erro.message} Corrija o texto para editar os dados.`;
        const entrada = document.createElement("textarea");
        entrada.rows = 2;
        entrada.setAttribute("aria-label", "Corrigir dados de dano");
        entrada.value = item.dano;
        entrada.addEventListener("input", () => {
          item.dano = entrada.value;
          aoAlterar();
        });
        entrada.addEventListener("change", renderizarDados);
        conteudo.append(aviso, entrada);
        return;
      }

      const lista = document.createElement("div");
      lista.className = "dados-dano-editaveis";
      function salvarDados() {
        item.dano = lados.map((valor) => `1d${valor}`).join(" + ");
        aoAlterar();
      }
      lados.forEach((valor, indice) => {
        const grupo = document.createElement("div");
        grupo.className = "dado-dano-editavel";
        const formato = document.createElement("span");
        formato.className = "dado-pericia";
        formato.dataset.lados = String(valor);
        const seletor = document.createElement("select");
        seletor.className = "dado-dano-lados";
        seletor.setAttribute("aria-label", `Tipo do dado de dano ${indice + 1}`);
        const opcoes = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20];
        if (!opcoes.includes(valor)) opcoes.push(valor);
        opcoes.sort((a, b) => a - b).forEach((opcao) => seletor.add(new Option(String(opcao), String(opcao))));
        seletor.value = String(valor);
        seletor.addEventListener("change", () => {
          lados[indice] = Number(seletor.value);
          formato.dataset.lados = seletor.value;
          salvarDados();
        });
        const remover = document.createElement("button");
        remover.type = "button";
        remover.className = "remover-dado-dano";
        remover.textContent = "×";
        remover.setAttribute("aria-label", `Remover dado de dano ${indice + 1}`);
        remover.addEventListener("click", () => {
          lados.splice(indice, 1);
          salvarDados();
          renderizarDados();
        });
        formato.append(seletor);
        grupo.append(formato, remover);
        lista.append(grupo);
      });
      const adicionar = document.createElement("button");
      adicionar.type = "button";
      adicionar.textContent = "+ Adicionar dado";
      adicionar.disabled = lados.length >= 100;
      adicionar.addEventListener("click", () => {
        lados.push(4);
        salvarDados();
        renderizarDados();
      });
      conteudo.append(lista, adicionar);
    }

    renderizarDados();
    return campo;
}

function criarInterfaceEquipamentos({ raiz, defesa, aoAlterar, aoAtualizarDefesa }) {
  const nomes = { armas: "Armas", rituais: "Rituais", armaduras: "Armaduras" };
  const singular = { armas: "Arma", rituais: "Ritual", armaduras: "Armadura" };
  const rotulos = {
    nome: "Nome", bonus: "Bônus", efeito: "Efeito no alvo",
    rodadas: "Duração de rodadas", resistencia: "Condição de resistência"
  };
  const listas = {};
  const status = raiz.querySelector(".status-equipamentos");
  const seletorArmadura = raiz.querySelector(".armadura-equipada");
  let dados = equipamentosFicha.vazio();

  function atualizarDefesa() {
    const equipada = dados.armaduraEquipada !== null;
    defesa.readOnly = equipada;
    if (equipada) defesa.value = dados.armaduras[dados.armaduraEquipada].bonus;
    aoAtualizarDefesa();
  }

  function atualizarSeletor() {
    seletorArmadura.replaceChildren(new Option("Nenhuma armadura", ""));
    dados.armaduras.forEach((item, indice) => {
      seletorArmadura.add(new Option(item.nome || `Armadura ${indice + 1}`, String(indice)));
    });
    seletorArmadura.value = dados.armaduraEquipada === null ? "" : String(dados.armaduraEquipada);
  }

  function criarItem(tipo, item, indice) {
    const bloco = document.createElement("fieldset");
    bloco.className = "item-equipamento";
    const legenda = document.createElement("legend");
    legenda.textContent = `${singular[tipo]} ${indice + 1}`;
    bloco.append(legenda);

    if (tipo === "armaduras") {
      const label = document.createElement("label");
      label.className = "controle-armadura-equipada";
      const marcar = document.createElement("input");
      marcar.type = "checkbox";
      marcar.className = "marcar-armadura-equipada";
      marcar.checked = dados.armaduraEquipada === indice;
      marcar.addEventListener("change", () => selecionarArmadura(marcar.checked ? indice : null));
      label.append(marcar, document.createTextNode("Equipada"));
      bloco.append(label);
    }

    if (tipo === "rituais") {
      const label = document.createElement("label");
      label.textContent = "Tipo de efeito";
      const seletor = document.createElement("select");
      seletor.setAttribute("aria-label", `Tipo de efeito do ritual ${indice + 1}`);
      seletor.add(new Option("Dano", "dano"));
      seletor.add(new Option("Cura", "cura"));
      seletor.value = item.tipoEfeito || "dano";
      seletor.addEventListener("change", () => {
        item.tipoEfeito = seletor.value;
        aoAlterar();
      });
      label.append(seletor);
      bloco.append(label);
    }

    equipamentosFicha.campos[tipo].forEach((campo) => {
      if (campo === "dano") {
        bloco.append(criarCampoDadosDano(item, aoAlterar));
        return;
      }
      const label = document.createElement("label");
      label.textContent = rotulos[campo];
      const entrada = document.createElement(["resistencia", "efeito", "rodadas"].includes(campo) ? "textarea" : "input");
      if (campo === "bonus") {
        entrada.type = "number";
        entrada.min = "0";
        entrada.step = "1";
        entrada.required = true;
      } else if (entrada.tagName === "TEXTAREA") {
        entrada.rows = 2;
      }
      entrada.value = item[campo] === undefined ? "" : item[campo];
      entrada.addEventListener("input", () => {
        item[campo] = entrada.value;
        if (tipo === "armaduras" && campo === "nome") atualizarSeletor();
        if (tipo === "armaduras" && campo === "bonus" && dados.armaduraEquipada === indice) atualizarDefesa();
        status.textContent = campo === "bonus" && !entrada.validity.valid ? "Informe um bônus inteiro não negativo." : "";
        aoAlterar();
      });
      label.append(entrada);
      bloco.append(label);
    });

    const remover = document.createElement("button");
    remover.type = "button";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", `Remover ${singular[tipo].toLowerCase()} ${indice + 1}`);
    remover.addEventListener("click", () => {
      if (tipo === "armaduras" && dados.armaduraEquipada === indice) {
        defesa.value = dados.defesaSemArmadura;
        dados.armaduraEquipada = null;
      } else if (tipo === "armaduras" && dados.armaduraEquipada > indice) {
        dados.armaduraEquipada -= 1;
      }
      dados[tipo].splice(indice, 1);
      renderizar();
      atualizarDefesa();
      aoAlterar();
    });
    bloco.append(remover);
    return bloco;
  }

  function renderizar() {
    Object.keys(nomes).forEach((tipo) => {
      listas[tipo].replaceChildren(...dados[tipo].map((item, indice) => criarItem(tipo, item, indice)));
    });
    atualizarSeletor();
  }

  Object.keys(nomes).forEach((tipo) => {
    const secao = document.createElement("section");
    const titulo = document.createElement("h3");
    titulo.textContent = nomes[tipo];
    const lista = document.createElement("div");
    lista.className = "lista-equipamentos";
    listas[tipo] = lista;
    const adicionar = document.createElement("button");
    adicionar.type = "button";
    adicionar.textContent = `+ Adicionar ${singular[tipo].toLowerCase()}`;
    adicionar.addEventListener("click", () => {
      const item = Object.fromEntries(equipamentosFicha.campos[tipo].map((campo) => [campo, campo === "bonus" ? "0" : ""]));
      dados[tipo].push(item);
      renderizar();
      aoAlterar();
    });
    secao.append(titulo, lista, adicionar);
    raiz.querySelector(".grupos-equipamentos").append(secao);
  });

  function selecionarArmadura(indice) {
    if (dados.armaduraEquipada === null && indice !== null) dados.defesaSemArmadura = defesa.value;
    dados.armaduraEquipada = indice;
    if (dados.armaduraEquipada === null) defesa.value = dados.defesaSemArmadura;
    seletorArmadura.value = indice === null ? "" : String(indice);
    listas.armaduras.querySelectorAll(".marcar-armadura-equipada").forEach((marcar, posicao) => {
      marcar.checked = posicao === indice;
    });
    atualizarDefesa();
    aoAlterar();
  }

  seletorArmadura.addEventListener("change", () => {
    selecionarArmadura(seletorArmadura.value === "" ? null : Number(seletorArmadura.value));
  });

  function carregar(novos) {
    if (!equipamentosFicha.valido(novos)) throw new Error("Os equipamentos da ficha são inválidos.");
    dados = novos === undefined ? equipamentosFicha.vazio() : {
      ...novos,
      armas: novos.armas.map(equipamentosFicha.unificarDados),
      rituais: novos.rituais.map(equipamentosFicha.unificarDados),
      armaduras: novos.armaduras.map(equipamentosFicha.unificarDados)
    };
    status.textContent = "";
    renderizar();
    atualizarDefesa();
  }

  function podeSalvar() {
    const invalido = raiz.querySelector('.item-equipamento input[type="number"]:invalid');
    if (invalido || !equipamentosFicha.valido(dados)) {
      status.textContent = "Informe um bônus inteiro não negativo em cada equipamento.";
      raiz.open = true;
      return false;
    }
    return true;
  }

  renderizar();
  return {
    carregar,
    podeSalvar,
    coletar: () => structuredClone(dados),
    armaduraEquipada: () => dados.armaduraEquipada === null ? null : { ...dados.armaduras[dados.armaduraEquipada] },
    listarAtaque: () => [
      ...dados.armas.map((item) => ({ ...item, tipo: "Arma" })),
      ...dados.rituais.map((item) => ({ ...item, tipo: "Ritual" }))
    ]
  };
}
