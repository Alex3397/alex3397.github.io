(() => {
  const $ = (seletor) => document.querySelector(seletor);
  const status = $("#status");
  const aplicacao = $("#aplicacao");
  const chave = "vampiro:idade-das-trevas-20";
  const titulos = { fisicos: "Físicos", sociais: "Sociais", mentais: "Mentais", talentos: "Talentos", pericias: "Perícias", conhecimentos: "Conhecimentos" };
  const identidades = { nome: "Nome", jogador: "Jogador", cronica: "Crônica", natureza: "Natureza", comportamento: "Comportamento", conceito: "Conceito", cla: "Clã", geracao: "Geração", senhor: "Senhor" };
  let estado;
  let confirmada;
  let editando = true;
  let fila = Promise.resolve();
  let pendentes = 0;
  const criar = (tag, texto) => {
    const elemento = document.createElement(tag);
    if (texto !== undefined) elemento.textContent = texto;
    return elemento;
  };
  const ficha = () => estado.fichas.find((item) => item.id === estado.atual).dados;
  const mensagem = (texto) => { status.textContent = texto; };

  function salvar() {
    const copia = structuredClone(estado);
    pendentes++;
    mensagem("Salvando…");
    fila = fila.then(async () => {
      try {
        await armazenamentoFichas.salvarSeIgual(chave, copia, confirmada);
        confirmada = copia;
        if (pendentes === 1) mensagem("Ficha salva neste dispositivo.");
      } catch (erro) {
        mensagem(`Não foi possível salvar: ${erro.message}. Exporte a ficha para não perder as alterações.`);
      } finally {
        pendentes--;
      }
    });
  }
  window.addEventListener("beforeunload", (evento) => {
    if (pendentes) { evento.preventDefault(); evento.returnValue = ""; }
  });

  function atualizarPersonagens() {
    const seletor = $("#personagem");
    seletor.replaceChildren(...estado.fichas.map((item, i) => {
      const opcao = criar("option", item.dados.identidade.nome.trim() || `Personagem ${i + 1}`);
      opcao.value = item.id;
      return opcao;
    }));
    seletor.value = estado.atual;
  }

  function campo(rotulo, elemento) {
    const label = criar("label");
    label.append(rotulo, elemento);
    return label;
  }

  function texto(valor, aoAlterar, longo = false) {
    const input = criar(longo ? "textarea" : "input");
    if (!longo) input.type = "text";
    input.value = valor;
    input.disabled = !editando;
    input.addEventListener("input", () => { aoAlterar(input.value); salvar(); });
    return input;
  }

  function seletor(valor, opcoes, aoAlterar, editavel = true) {
    const select = criar("select");
    for (const [chaveOpcao, rotulo] of opcoes) {
      const opcao = criar("option", rotulo);
      opcao.value = chaveOpcao;
      select.append(opcao);
    }
    select.value = valor;
    select.disabled = editavel && !editando;
    select.addEventListener("change", () => aoAlterar(select));
    return select;
  }

  function bolinhas(nome, valor, maximo, aoAlterar) {
    const grupo = criar("div");
    grupo.className = "bolinhas";
    grupo.setAttribute("role", "group");
    grupo.setAttribute("aria-label", `${nome}: ${valor} de ${maximo}`);
    for (let n = 1; n <= maximo; n++) {
      const botao = criar("button");
      botao.type = "button";
      botao.setAttribute("aria-label", `${nome}: ${n}`);
      botao.setAttribute("aria-pressed", String(n <= valor));
      botao.addEventListener("click", () => {
        aoAlterar(n === valor ? n - 1 : n);
        salvar();
        renderizar();
      });
      grupo.append(botao);
    }
    return grupo;
  }

  function linha(nome, valor, maximo, aoAlterar, controleNome) {
    const div = criar("div");
    div.className = "traco";
    const rotulo = controleNome || criar("span", nome);
    div.append(rotulo, bolinhas(nome, valor, maximo, aoAlterar));
    return div;
  }

  function renderizar() {
    const dados = ficha();
    atualizarPersonagens();
    $("#modo").textContent = editando ? "Jogar" : "Editar personagem";
    const identidade = $("#identidade");
    identidade.replaceChildren();
    for (const [chaveCampo, rotulo] of Object.entries(identidades)) {
      let controle;
      if (chaveCampo === "geracao") {
        controle = seletor(dados.identidade.geracao, Object.keys(vampiroRegras.geracoes).map((g) => [g, `${g}ª`]), (select) => {
          if (dados.sangue > vampiroRegras.geracoes[select.value][0]) {
            select.value = dados.identidade.geracao;
            mensagem("Reduza os pontos de sangue antes de mudar para essa geração.");
            return;
          }
          dados.identidade.geracao = select.value;
          salvar();
          renderizar();
        });
      } else {
        controle = texto(dados.identidade[chaveCampo], (valor) => {
          dados.identidade[chaveCampo] = valor;
          if (chaveCampo === "nome") atualizarPersonagens();
        });
      }
      controle.name = chaveCampo;
      identidade.append(campo(rotulo, controle));
    }
    for (const [id, grupos] of [["atributos", ["fisicos", "sociais", "mentais"]], ["habilidades", ["talentos", "pericias", "conhecimentos"]]]) {
      const destino = $(`#${id}`);
      destino.replaceChildren();
      for (const grupo of grupos) {
        const coluna = criar("div");
        coluna.append(criar("h3", titulos[grupo]));
        for (const nome of vampiroRegras.grupos[grupo]) {
          coluna.append(linha(nome, dados.tracos[grupo][nome], 5, (valor) => { dados.tracos[grupo][nome] = valor; }));
        }
        destino.append(coluna);
      }
    }
    for (const grupo of ["disciplinas", "antecedentes"]) {
      const destino = $(`#${grupo}`);
      destino.replaceChildren();
      dados[grupo].forEach((item, indice) => {
        const nome = texto(item.nome, (valor) => { item.nome = valor; });
        nome.placeholder = grupo === "disciplinas" ? "Disciplina" : "Antecedente";
        nome.setAttribute("aria-label", `${nome.placeholder} ${indice + 1}`);
        destino.append(linha(`${nome.placeholder} ${indice + 1}`, item.valor, 5, (valor) => { item.valor = valor; }, nome));
      });
    }
    const virtudes = $("#virtudes");
    virtudes.replaceChildren();
    for (const [chaveCampo, opcoes, valorCampo] of [
      ["moral", ["Consciência", "Convicção"], "moralValor"],
      ["controle", ["Autocontrole", "Instinto"], "controleValor"]
    ]) {
      const controle = seletor(dados.virtudes[chaveCampo], opcoes.map((v) => [v, v]), (select) => {
        dados.virtudes[chaveCampo] = select.value; salvar(); renderizar();
      });
      controle.setAttribute("aria-label", "Tipo de virtude");
      virtudes.append(linha(dados.virtudes[chaveCampo], dados.virtudes[valorCampo], 5, (valor) => { dados.virtudes[valorCampo] = valor; }, controle));
    }
    virtudes.append(linha("Coragem", dados.virtudes.coragem, 5, (valor) => { dados.virtudes.coragem = valor; }));
    const recursos = $("#recursos");
    recursos.replaceChildren();
    const estrada = criar("div");
    estrada.append(campo("Estrada", texto(dados.estrada.nome, (valor) => { dados.estrada.nome = valor; })),
      linha("Estrada", dados.estrada.valor, 10, (valor) => { dados.estrada.valor = valor; }));
    const vontade = criar("div");
    vontade.append(criar("strong", "Força de Vontade permanente"),
      bolinhas("Força de Vontade permanente", dados.vontade.permanente, 10, (valor) => {
        dados.vontade.permanente = valor;
        if (dados.vontade.atual > valor) dados.vontade.atual = valor;
      }),
      criar("p", "Pontos atuais"),
      bolinhas("Força de Vontade atual", dados.vontade.atual, dados.vontade.permanente, (valor) => { dados.vontade.atual = valor; }));
    const sangue = criar("div");
    const [maximo, porTurno] = vampiroRegras.geracoes[dados.identidade.geracao];
    const numero = criar("input");
    numero.type = "number"; numero.min = "0"; numero.max = String(maximo); numero.step = "1"; numero.value = String(dados.sangue);
    numero.addEventListener("change", () => {
      const n = Number(numero.value);
      if (numero.value === "" || !Number.isSafeInteger(n) || n < 0 || n > maximo) {
        mensagem(`Pontos de sangue devem estar entre 0 e ${maximo}.`);
        numero.value = String(dados.sangue);
        return;
      }
      dados.sangue = n; salvar();
    });
    sangue.append(campo(`Pontos de sangue (máximo ${maximo})`, numero), criar("p", `Até ${porTurno} por turno.`));
    recursos.append(estrada, vontade, sangue);
    const saude = $("#saude");
    saude.replaceChildren();
    const estados = ["", "contusao", "letal", "agravado"];
    const nomes = ["Escoriado", "Machucado", "Ferido", "Lesionado", "Espancado", "Aleijado", "Incapacitado"];
    const rotulos = { "": "vazio", contusao: "contusão", letal: "letal", agravado: "agravado" };
    dados.saude.forEach((valor, i) => {
      const botao = criar("button", `${nomes[i]}: ${rotulos[valor]}`);
      botao.type = "button";
      botao.addEventListener("click", () => { dados.saude[i] = estados[(estados.indexOf(valor) + 1) % estados.length]; salvar(); renderizar(); });
      saude.append(botao);
    });
    for (const nome of ["fraqueza", "anotacoes"]) {
      const controle = $(`#${nome}`);
      controle.value = dados[nome];
      controle.disabled = !editando;
    }
    for (const [id, grupos] of [["dado-atributo", ["fisicos", "sociais", "mentais"]], ["dado-habilidade", ["talentos", "pericias", "conhecimentos"]]]) {
      const select = $(`#${id}`);
      const anterior = select.value;
      select.replaceChildren(criar("option", "Nenhum"));
      select.options[0].value = "";
      for (const grupo of grupos) for (const nome of vampiroRegras.grupos[grupo]) {
        const opcao = criar("option", `${nome} (${dados.tracos[grupo][nome]})`);
        opcao.value = `${grupo}|${nome}`; select.append(opcao);
      }
      select.value = [...select.options].some((opcao) => opcao.value === anterior) ? anterior : "";
    }
  }

  for (const nome of ["fraqueza", "anotacoes"]) {
    $(`#${nome}`).addEventListener("input", (evento) => { ficha()[nome] = evento.target.value; salvar(); });
  }
  $("#modo").addEventListener("click", () => { editando = !editando; renderizar(); });
  $("#personagem").addEventListener("change", (evento) => { estado.atual = evento.target.value; salvar(); renderizar(); });
  $("#novo").addEventListener("click", () => {
    const id = crypto.randomUUID();
    estado.fichas.push({ id, dados: vampiroRegras.novaFicha() });
    estado.atual = id; editando = true; salvar(); renderizar();
  });
  $("#exportar").addEventListener("click", () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(ficha(), null, 2)], { type: "application/json" }));
    const link = criar("a"); link.href = url; link.download = "ficha-vampiro.json"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("#importar").addEventListener("change", async (evento) => {
    const arquivo = evento.target.files[0];
    if (!arquivo) return;
    try {
      if (arquivo.size > 1024 * 1024) throw new Error("O arquivo excede 1 MB.");
      const dados = vampiroRegras.validar(JSON.parse(await arquivo.text()));
      const id = crypto.randomUUID();
      estado.fichas.push({ id, dados }); estado.atual = id; editando = true; salvar(); renderizar();
    } catch (erro) {
      mensagem(`Não foi possível importar: ${erro.message}`);
    } finally { evento.target.value = ""; }
  });
  $("#rolagem").addEventListener("submit", (evento) => {
    evento.preventDefault();
    try {
      const dados = ficha();
      const valorSelecionado = (id) => {
        const [grupo, nome] = $(`#${id}`).value.split("|");
        return grupo && nome ? dados.tracos[grupo][nome] : 0;
      };
      const atributo = valorSelecionado("dado-atributo");
      const habilidade = valorSelecionado("dado-habilidade");
      const extra = Number($("#dado-extra").value);
      const dificuldade = Number($("#dificuldade").value);
      const especialidade = $("#especialidade").checked;
      const gastar = $("#usar-vontade").checked;
      if (!Number.isSafeInteger(extra) || extra < -30 || extra > 30 || $("#dado-extra").value === "") throw new Error("Informe um modificador de dados entre -30 e 30.");
      if (especialidade && atributo < 4 && habilidade < 4) throw new Error("A especialidade exige pelo menos quatro pontos no atributo ou na habilidade selecionada.");
      if (gastar && dados.vontade.atual < 1) throw new Error("Não há pontos de Força de Vontade disponíveis.");
      const valores = Array.from({ length: Math.max(0, atributo + habilidade + extra) }, () => Math.floor(Math.random() * 10) + 1);
      const r = vampiroRegras.resultado(valores, dificuldade, especialidade, gastar ? 1 : 0);
      if (gastar) { dados.vontade.atual--; $("#usar-vontade").checked = false; salvar(); renderizar(); }
      $("#resultado").textContent = `Dados: ${r.dados.join(", ") || "nenhum"} · ${r.sucessos} sucesso(s) · ${r.tipo}.`;
    } catch (erro) { $("#resultado").textContent = `Não foi possível rolar: ${erro.message}`; }
  });

  async function iniciar() {
    try {
      const salvo = await armazenamentoFichas.ler(chave);
      confirmada = structuredClone(salvo);
      if (salvo === undefined) {
        const id = crypto.randomUUID();
        estado = { atual: id, fichas: [{ id, dados: vampiroRegras.novaFicha() }] };
      } else {
        if (!salvo || !Array.isArray(salvo.fichas) || !salvo.fichas.length
          || salvo.fichas.some((item) => !item || typeof item.id !== "string")
          || new Set(salvo.fichas.map((item) => item.id)).size !== salvo.fichas.length
          || !salvo.fichas.some((item) => item.id === salvo.atual)) throw new Error("Lista de fichas inválida.");
        salvo.fichas.forEach((item) => vampiroRegras.validar(item.dados));
        estado = salvo;
      }
      renderizar();
      aplicacao.disabled = false;
      mensagem("Ficha pronta. As alterações são salvas neste dispositivo.");
    } catch (erro) {
      mensagem(`Não foi possível abrir as fichas: ${erro.message}`);
    }
  }
  iniciar();
})();
