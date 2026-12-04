const equipamentosFicha = (() => {
  const campos = {
    armas: ["nome", "bonus"],
    rituais: ["nome", "bonus", "descricao", "resistencia", "efeito", "dano", "cura", "rodadas"],
    armaduras: ["nome", "bonus"]
  };

  function vazio() {
    return { armas: [], rituais: [], armaduras: [], armaduraEquipada: null, defesaSemArmadura: "" };
  }

  function valido(dados) {
    if (dados === undefined) return true;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) return false;
    if (!Object.entries(campos).every(([tipo, nomes]) => Array.isArray(dados[tipo])
      && dados[tipo].every((item) => item && typeof item === "object" && !Array.isArray(item)
        && nomes.every((nome) => typeof item[nome] === "string")
        && item.bonus.trim() !== "" && Number.isSafeInteger(Number(item.bonus)) && Number(item.bonus) >= 0))) return false;
    if (typeof dados.defesaSemArmadura !== "string"
      || (dados.defesaSemArmadura !== "" && !Number.isFinite(Number(dados.defesaSemArmadura)))) return false;
    return dados.armaduraEquipada === null || (Number.isInteger(dados.armaduraEquipada)
      && dados.armaduraEquipada >= 0 && dados.armaduraEquipada < dados.armaduras.length);
  }

  return { campos, vazio, valido };
})();

if (typeof module !== "undefined" && module.exports) module.exports = equipamentosFicha;

function criarInterfaceEquipamentos({ raiz, defesa, aoAlterar, aoAtualizarDefesa }) {
  const nomes = { armas: "Armas", rituais: "Rituais", armaduras: "Armaduras" };
  const singular = { armas: "Arma", rituais: "Ritual", armaduras: "Armadura" };
  const rotulos = {
    nome: "Nome", bonus: "Bônus", descricao: "Descrição", resistencia: "Condição de resistência",
    efeito: "Efeito no alvo", dano: "Informação sobre dano", cura: "Cura", rodadas: "Duração em rodadas"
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

    equipamentosFicha.campos[tipo].forEach((campo) => {
      const label = document.createElement("label");
      label.textContent = rotulos[campo];
      const entrada = document.createElement(["descricao", "resistencia", "efeito", "dano", "cura", "rodadas"].includes(campo) ? "textarea" : "input");
      if (campo === "bonus") {
        entrada.type = "number";
        entrada.min = "0";
        entrada.step = "1";
        entrada.required = true;
      } else if (entrada.tagName === "TEXTAREA") {
        entrada.rows = 2;
      }
      entrada.value = item[campo];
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

  seletorArmadura.addEventListener("change", () => {
    if (dados.armaduraEquipada === null) dados.defesaSemArmadura = defesa.value;
    dados.armaduraEquipada = seletorArmadura.value === "" ? null : Number(seletorArmadura.value);
    if (dados.armaduraEquipada === null) defesa.value = dados.defesaSemArmadura;
    atualizarDefesa();
    aoAlterar();
  });

  function carregar(novos) {
    if (!equipamentosFicha.valido(novos)) throw new Error("Os equipamentos da ficha são inválidos.");
    dados = novos === undefined ? equipamentosFicha.vazio() : {
      ...novos,
      armas: novos.armas.map((item) => ({ ...item })),
      rituais: novos.rituais.map((item) => ({ ...item })),
      armaduras: novos.armaduras.map((item) => ({ ...item }))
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
    listarAtaque: () => [
      ...dados.armas.map((item) => ({ ...item, tipo: "Arma" })),
      ...dados.rituais.map((item) => ({ ...item, tipo: "Ritual" }))
    ]
  };
}
