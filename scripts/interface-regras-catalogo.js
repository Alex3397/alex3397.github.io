(() => {
  const secao = document.querySelector("#secao-regras-catalogo");
  const alternar = secao.querySelector(".alternar-secao-catalogo");
  const lista = document.querySelector("#lista-regras-catalogo");
  const cartoes = document.querySelector("#cartoes-regras-catalogo");
  const filtro = document.querySelector("#filtro-catalogo");
  const busca = document.querySelector("#buscar-catalogo");
  const dialogo = document.querySelector("#editar-regra-catalogo");
  const formulario = document.querySelector("#form-regra-catalogo");
  const tipo = formulario.elements.tipo;
  const nome = formulario.elements.nome;
  const descricao = formulario.elements.descricao;
  const parametros = document.querySelector("#parametros-regra-catalogo");
  const status = document.querySelector("#status-regra-catalogo");
  const rotulos = {
    mov: "Movimento", bloqueia: "Ação bloqueada", teste: "Penalidade nos testes",
    dano: "Penalidade no dano", defesa: "Ajuste de defesa", pv: "PV por turno", pd: "PD por turno",
    perdeTurno: "Perde o turno", alcance1: "Limita alcance a uma casa", ignoraDefesa: "Ignora a defesa",
    medo: "Dado de medo", aleatorio: "Alvo aleatório", surdo: "Surdez", benefico: "Efeito benéfico para a IA",
    dominio: "Aplicável em",
    iniciativa: "Bônus de iniciativa", alcanceExtra: "Bônus de alcance", alcanceMin: "Alcance mínimo",
    perfura: "Defesa ignorada", naoLetal: "Não letal", nota: "Anotação narrativa", reducao: "Bônus de defesa",
    pericias: "Bônus por perícia", passivas: "Condições passivas", imunidades: "Imunidades"
  };
  let chaveOriginal = null;
  let valoresAtuais = {};

  function entradas(tipoRegra) {
    const tabela = tipoRegra === "condicao" ? propriedadesEquipamento.condicoes
      : tipoRegra === "arma" ? propriedadesEquipamento.arma : propriedadesEquipamento.armadura;
    return Object.entries(tabela).map(([chave, dados]) => ({
      tipo: tipoRegra, chave, nome: dados.rotulo || chave, descricao: dados.descricao || "",
      parametros: tipoRegra === "condicao" ? combateSolo.efeitosCondicao[chave] || {} : dados
    }));
  }

  function atualizarLista() {
    secao.hidden = Boolean(filtro.value && filtro.value !== "Regras");
    const termo = busca.value.trim().toLocaleLowerCase("pt-BR");
    cartoes.replaceChildren();
    for (const [tipoRegra, titulo] of [["condicao", "Efeitos e condições"], ["arma", "Propriedades de armas"], ["armadura", "Características de armaduras"]]) {
      const regras = entradas(tipoRegra).filter((r) => r.nome.toLocaleLowerCase("pt-BR").includes(termo));
      if (!regras.length) continue;
      const grupo = document.createElement("section");
      grupo.className = "grupo-regras-catalogo";
      const cabecalho = document.createElement("h4");
      cabecalho.textContent = titulo;
      grupo.append(cabecalho);
      for (const regra of regras) {
        const cartao = document.createElement("article");
        cartao.className = "item-equipamento cartao-catalogo";
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "abrir-detalhes-catalogo";
        botao.textContent = regra.nome;
        botao.addEventListener("click", () => abrir(regra));
        const texto = document.createElement("p");
        texto.textContent = regra.descricao || "Sem descrição.";
        cartao.append(botao, texto);
        grupo.append(cartao);
      }
      cartoes.append(grupo);
    }
  }

  function opcoes(campo, definicao) {
    if (definicao === "boolean") return [[false, "Não"], [true, "Sim"]];
    if (campo === "bloqueia") return [["", "Nenhuma"], ["Habilidade", "Habilidades e rituais"], ["Arma", "Armas"], ["Ofensiva", "Ações ofensivas"]];
    if (campo === "dominio") return [["fisico", "Vida: físico"], ["mental", "Sanidade: mental e emocional"], ["ambos", "Vida e sanidade"]];
    if (campo === "mov") return [["", "Normal"], ["zero", "Sem movimento"], ["metade", "Metade"], ...Array.from({ length: 41 }, (_, i) => [i - 20, `Ajuste ${i - 20}`])];
    return Array.from({ length: definicao[1] - definicao[0] + 1 }, (_, i) => [i + definicao[0], String(i + definicao[0])]);
  }

  function renderizarParametros() {
    parametros.replaceChildren();
    for (const [campo, definicao] of Object.entries(regrasCatalogo.campos[tipo.value])) {
      if (definicao === "pericias") {
        const grupo = document.createElement("fieldset");
        const legenda = document.createElement("legend");
        legenda.textContent = rotulos[campo];
        grupo.append(legenda);
        for (const pericia of regrasCatalogo.pericias) {
          const label = document.createElement("label");
          label.textContent = pericia.charAt(0).toUpperCase() + pericia.slice(1);
          const select = document.createElement("select");
          select.name = `pericia.${pericia}`;
          for (let bonus = -20; bonus <= 20; bonus++) select.add(new Option(String(bonus), String(bonus), false, bonus === (valoresAtuais.pericias?.[pericia] || 0)));
          label.append(select);
          grupo.append(label);
        }
        parametros.append(grupo);
        continue;
      }
      const label = document.createElement("label");
      label.textContent = tipo.value === "arma" && campo === "teste" ? "Bônus nos testes"
        : tipo.value === "arma" && campo === "dano" ? "Bônus no dano" : rotulos[campo] || campo;
      const select = document.createElement("select");
      select.name = `parametro.${campo}`;
      if (definicao === "condicoes") {
        select.multiple = true;
        const atuais = valoresAtuais[campo] || [];
        for (const [valor, texto] of equipamentosFicha.condicoes.slice(1)) {
          select.add(new Option(texto, valor, false, atuais.includes(valor)));
        }
        label.append(select);
        parametros.append(label);
        continue;
      }
      const valor = valoresAtuais[campo] ?? (campo === "dominio" ? "ambos" : definicao === "boolean" ? false : campo === "mov" || campo === "bloqueia" ? "" : 0);
      for (const [opcao, texto] of opcoes(campo, definicao)) {
        const elemento = document.createElement("option");
        elemento.value = JSON.stringify(opcao);
        elemento.textContent = texto;
        elemento.selected = opcao === valor;
        select.append(elemento);
      }
      label.append(select);
      parametros.append(label);
    }
  }

  function abrir(regra) {
    chaveOriginal = regra?.chave ?? null;
    tipo.disabled = Boolean(regra);
    tipo.value = regra?.tipo || "condicao";
    nome.value = regra?.nome || "";
    descricao.value = regra?.descricao || "";
    valoresAtuais = regra?.parametros || {};
    status.textContent = "";
    renderizarParametros();
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
  }

  alternar.addEventListener("click", () => {
    lista.hidden = !lista.hidden;
    alternar.setAttribute("aria-expanded", String(!lista.hidden));
    alternar.lastElementChild.textContent = lista.hidden ? "+" : "−";
  });
  filtro.addEventListener("change", atualizarLista);
  busca.addEventListener("input", atualizarLista);
  document.querySelector("#criar-regra-catalogo").addEventListener("click", () => abrir(null));
  const publicar = document.querySelector("#publicar-regras-catalogo");
  const statusPublicacao = document.querySelector("#status-publicar-regras");
  publicar.addEventListener("click", async () => {
    publicar.disabled = true;
    statusPublicacao.textContent = "Publicando regras no GitHub...";
    try {
      const token = document.querySelector("#token").value.trim() || localStorage.getItem("fichas-github-token-sessao");
      await regrasCatalogo.publicar(token, (mensagem) => window.confirm(mensagem));
      statusPublicacao.textContent = "Regras publicadas no GitHub.";
    } catch (erro) {
      statusPublicacao.textContent = erro.message;
    } finally {
      publicar.disabled = false;
    }
  });
  document.querySelector("#fechar-regra-catalogo").addEventListener("click", () => dialogo.close());
  tipo.addEventListener("change", () => { valoresAtuais = {}; renderizarParametros(); });
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    try {
      const nomeRegra = nome.value.trim();
      const chave = chaveOriginal || (tipo.value === "condicao" ? regrasCatalogo.identificador(nomeRegra) : nomeRegra);
      if (!chaveOriginal && entradas(tipo.value).some((r) => regrasCatalogo.identificador(r.chave) === regrasCatalogo.identificador(chave))) {
        throw new Error("Já existe uma regra deste tipo com esse nome.");
      }
      const dados = Object.fromEntries([...parametros.querySelectorAll('select[name^="parametro."]')].map((select) => [
        select.name.slice("parametro.".length), select.multiple ? [...select.selectedOptions].map((o) => o.value) : JSON.parse(select.value)
      ]));
      if (tipo.value === "armadura") dados.pericias = Object.fromEntries([...parametros.querySelectorAll('select[name^="pericia."]')]
        .map((select) => [select.name.slice("pericia.".length), Number(select.value)]).filter(([, bonus]) => bonus !== 0));
      regrasCatalogo.salvar({ tipo: tipo.value, chave, nome: nomeRegra, descricao: descricao.value, parametros: dados });
      dialogo.close();
    } catch (erro) {
      status.textContent = `Não foi possível salvar: ${erro.message}`;
    }
  });
  regrasCatalogo.assinar(atualizarLista);
})();
