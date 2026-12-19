// Rolagem da ficha de criatura: mesma regra das fichas de personagem (quantidade e bônus por passo do dado, críticos e habilidades), sem equipamentos, rituais ou custo em PD.
const criaturaRolagem = (() => {
  const ataques = ["pontaria", "luta", "bruxaria"];

  function tornarGuardavel(furtividade, item, lados, valor) {
    item.classList.add("dado-guardavel");
    item.setAttribute("role", "button");
    item.tabIndex = 0;
    item.setAttribute("aria-pressed", "false");
    item.title = "Clique para guardar este dado de Furtividade";
    const guardar = () => {
      if (item.getAttribute("aria-pressed") === "true") return;
      if (furtividade.guardar({ lados, valor })) {
        item.setAttribute("aria-pressed", "true");
        item.title = "Dado guardado";
      } else {
        item.title = "Limite de 6 dados guardados atingido";
        item.setAttribute("aria-live", "polite");
        item.querySelector("span").textContent += " (limite de 6 dados guardados atingido)";
      }
    };
    item.addEventListener("click", guardar);
    item.addEventListener("keydown", (evento) => {
      if (evento.key !== "Enter" && evento.key !== " ") return;
      evento.preventDefault();
      guardar();
    });
  }

  function criar({ formulario, corpo, interfaceHabilidades, painel, resultado, areaDados, animacao, furtividade }) {
    const nivelCampo = formulario.elements.nivel;
    const vidaAtual = formulario.elements["vida-atual"];
    const vidaMaxima = formulario.elements.vida;
    let cancelarAnimacao = null;

    const campoDado = (dado) => dado.querySelector(".dado-valor");
    const rotuloDado = (dado) => campoDado(dado).getAttribute("aria-label").replace(/^Valor de /, "");
    const campoOculto = (campo) => corpo.classList.contains("ficha-npc-valores-ocultos") && !campo.classList.contains("valor-npc-revelado");
    const dadoOculto = (dado) => campoOculto(campoDado(dado));
    const camposHabilidade = (poder) => [...poder.querySelectorAll(".nome-habilidade input, .custo-habilidade input, .descricao-poder textarea")];
    const habilidadeOculta = (poder) => [...camposHabilidade(poder), nivelCampo].some(campoOculto);

    function fechar() {
      if (cancelarAnimacao) cancelarAnimacao();
      cancelarAnimacao = null;
      areaDados.hidden = true;
      areaDados.replaceChildren();
      painel.hidden = true;
    }

    function mostrar(conteudo, titulo = "Rolagem de dados") {
      if (cancelarAnimacao) cancelarAnimacao();
      cancelarAnimacao = null;
      painel.querySelector(".cabecalho-rolagem strong").textContent = titulo;
      resultado.replaceChildren(conteudo);
      painel.hidden = false;
      painel.scrollTop = 0;
    }

    function mostrarErro(mensagem) {
      const texto = document.createElement("p");
      texto.textContent = mensagem;
      mostrar(texto);
      return false;
    }

    function criarTotal(rotulo, classe) {
      const caixa = document.createElement("div");
      caixa.className = `caixa-total ${classe}`;
      const titulo = document.createElement("span");
      titulo.className = "rotulo-total";
      titulo.textContent = rotulo;
      const operacao = document.createElement("span");
      operacao.className = "operacao-total";
      const valor = document.createElement("strong");
      caixa.append(titulo, operacao, valor);
      return { caixa, operacao, valor };
    }

    function criarCenasDano(dados, indicesCriticos, lista, cura = false) {
      return dados.map((dado, indice) => {
        const linha = document.createElement("li");
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 120;
        canvas.setAttribute("aria-hidden", "true");
        const texto = document.createElement("span");
        const critico = indicesCriticos.has(indice);
        linha.classList.toggle(cura ? "dado-critico-cura" : "dado-critico-dano", critico);
        texto.textContent = `${cura ? "Cura" : "Dano"} (d${dado.lados}): ${dado.valor}${critico ? " (crítico)" : ""}`;
        linha.append(canvas, texto);
        lista.append(linha);
        return { ...dado, canvas, dano: !cura, cura, critico };
      });
    }

    function criarAplicacaoCura(valor, estado) {
      const container = document.createElement("div");
      container.className = "aplicacao-cura";
      const label = document.createElement("label");
      const escolha = document.createElement("input");
      escolha.type = "checkbox";
      label.append(escolha, document.createTextNode(" A cura é para esta criatura"));
      const status = document.createElement("span");
      status.setAttribute("role", "status");
      if (estado.aplicada) {
        escolha.checked = true;
        escolha.disabled = true;
        status.textContent = "Cura já aplicada.";
      }
      escolha.addEventListener("change", () => {
        if (!escolha.checked || estado.aplicada) return;
        if (campoOculto(vidaAtual) || campoOculto(vidaMaxima)) {
          escolha.checked = false;
          status.textContent = "Revele a vida atual e máxima da criatura antes de aplicar a cura.";
          return;
        }
        let novoValor;
        try {
          novoValor = progressaoFicha.aplicarEfeitoRecurso(vidaAtual.value, vidaMaxima.value, valor, "cura");
        } catch (erro) {
          if (!(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
          escolha.checked = false;
          status.textContent = erro.message;
          return;
        }
        estado.aplicada = true;
        escolha.disabled = true;
        vidaAtual.value = String(novoValor);
        status.textContent = `Cura aplicada. Vida atual: ${novoValor}.`;
      });
      container.append(label, status);
      return container;
    }

    function prepararSelecionadas(elementos) {
      const nivel = nivelCampo.value;
      const nomesSelecionados = new Set();
      return elementos.map((elemento) => {
        const nome = elemento.querySelector(".nome-habilidade input").value.trim();
        const normalizado = habilidadesFicha.normalizarNome(nome);
        if (!nome) throw new Error("Informe o nome de cada habilidade selecionada.");
        if (nomesSelecionados.has(normalizado)) throw new Error(`A habilidade ${nome} foi selecionada mais de uma vez.`);
        nomesSelecionados.add(normalizado);
        const custo = elemento.querySelector(".custo-habilidade input").value.trim();
        const detalhes = interfaceHabilidades.detalhesParaRolagem(elemento);
        const efetiva = detalhes ? progressaoClasses.habilidade(nome, "", "", nivel, { ...detalhes }) : null;
        for (const campo of ["bonusPericia", "bonusAtributo"]) {
          const bonus = efetiva && efetiva[campo];
          if (bonus && bonus.bonus !== undefined && (!Number.isSafeInteger(Number(bonus.bonus)) || Number(bonus.bonus) < 0)) {
            throw new Error(`Bônus inválido em ${nome}.`);
          }
        }
        const configuracao = efetiva && (efetiva.isDano !== undefined || efetiva.isCura !== undefined)
          ? equipamentosFicha.dadosRolagem(efetiva, "Ritual")
          : { dano: "", cura: "", bonusDano: 0, bonusCura: 0, temDano: false, temCura: false };
        equipamentosFicha.interpretarDano(configuracao.dano);
        equipamentosFicha.interpretarDano(configuracao.cura);
        return { nome, custo, efetiva, configuracao, ativa: interfaceHabilidades.estaAtiva(elemento) };
      });
    }

    function prepararHabilidades(elementos, dados) {
      const principais = prepararSelecionadas(elementos);
      const nomesDados = dados.map((dado) => dado.nome);
      const ataque = dados.some((dado) => dado.ataque);
      const jaUsadas = new Set(elementos);
      const automaticas = [];
      for (const elemento of interfaceHabilidades.listarAtivas()) {
        if (jaUsadas.has(elemento) || habilidadeOculta(elemento)) continue;
        try {
          const [poder] = prepararSelecionadas([elemento]);
          if (principais.some((outro) => habilidadesFicha.normalizarNome(outro.nome) === habilidadesFicha.normalizarNome(poder.nome))) continue;
          if (habilidadesFicha.persistenteCompativel(poder.efetiva, nomesDados, ataque)) automaticas.push(poder);
        } catch (erro) {
          // Habilidade ativa incompleta não deve impedir a rolagem.
        }
      }
      return [...principais, ...automaticas];
    }

    function rolar(elementosDados, habilidades = []) {
      if (elementosDados.some(dadoOculto) || habilidades.some(habilidadeOculta)) {
        return mostrarErro("Revele os valores selecionados da criatura antes de fazer a rolagem. Segure o dado ou a habilidade por um segundo, ou segure a imagem para revelar tudo.");
      }
      const dados = elementosDados.map((elemento) => {
        const campo = campoDado(elemento);
        const lados = Number(campo.value);
        return {
          nome: rotuloDado(elemento),
          ataque: Boolean(elemento.closest(".grade-pericias")) && ataques.includes(campo.name),
          lados,
          valido: campo.value !== "" && Number.isInteger(lados) && lados >= 2 && lados <= 20 && lados % 2 === 0
        };
      });
      const invalido = dados.find((dado) => !dado.valido);
      if (invalido) return mostrarErro(`${invalido.nome}: o valor do dado deve ser par entre 4 e 20.`);
      if (!progressaoFicha.nivelValido(nivelCampo.value)) return mostrarErro("O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.");

      let poderes;
      try {
        poderes = prepararHabilidades(habilidades, dados);
      } catch (erro) {
        return mostrarErro(erro.message);
      }

      const conteudo = document.createDocumentFragment();
      const lista = document.createElement("ul");
      const cenas = [];
      const nivelRolagem = Number(nivelCampo.value);

      const basesDados = dados.map((dado) => progressaoFicha.quantidadeDados(dado.lados));
      const quantidadesDados = window.ajusteDados.quantidades(dados.map((dado, grupo) => ({ lados: dado.lados, base: basesDados[grupo] })));
      dados.forEach((dado, grupo) => {
        const quantidadeBase = basesDados[grupo];
        const quantidade = quantidadesDados[grupo];
        for (let indice = 1; indice <= quantidade; indice += 1) {
          const valor = Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * dado.lados) + 1;
          const item = document.createElement("li");
          const canvas = document.createElement("canvas");
          canvas.width = 120;
          canvas.height = 120;
          canvas.setAttribute("aria-hidden", "true");
          const texto = document.createElement("span");
          const descricao = dado.lados === 2 ? "moeda" : `${quantidade}d${dado.lados}, dado ${indice}/${quantidade}`;
          const rotuloAjuste = quantidade > quantidadeBase && indice > quantidadeBase ? ", dado extra de vantagem"
            : quantidade < quantidadeBase && indice === 1 ? `, desvantagem: ${quantidadeBase - quantidade} dado(s) a menos` : "";
          texto.textContent = `${dado.nome} (${descricao}${rotuloAjuste}): ${valor}`;
          item.append(canvas, texto);
          if (furtividade && dado.nome === "Furtividade") tornarGuardavel(furtividade, item, dado.lados, valor);
          lista.append(item);
          cenas.push({ canvas, lados: dado.lados, valor, grupo });
        }
      });

      const grupos = dados.map((dado, indice) => cenas.filter((cena) => cena.grupo === indice));
      const calculoAtaque = dados.some((dado) => dado.ataque) ? progressaoFicha.calcularDano(nivelRolagem, grupos, 0) : null;
      const critico = Boolean(calculoAtaque && calculoAtaque.criticos.length);
      const dadosFurtivos = furtividade && calculoAtaque ? furtividade.consumirTodos() : [];
      const bonusFurtivo = dadosFurtivos.reduce((soma, dado) => soma + dado.valor, 0);
      const textoFurtivo = dadosFurtivos.length ? ` + ${bonusFurtivo} (Furtividade guardada: ${dadosFurtivos.map((dado) => dado.valor).join(" + ")})` : "";
      const calculo = cenas.length ? progressaoFicha.calcularRolagem(nivelRolagem, cenas, critico) : null;
      if (calculo) calculo.indices.forEach((indice) => {
        const item = lista.children[indice];
        item.classList.add("dado-contabilizado");
        item.querySelector("span").textContent += " (considerado)";
      });

      const totais = document.createElement("div");
      totais.className = "totais-rolagem";
      let resultadoTeste = 0;
      const atualizadoresPoderes = [];
      if (calculo) {
        const parcelasBonus = poderes.flatMap((poder) => ["bonusPericia", "bonusAtributo"].flatMap((campo) => {
          const bonus = poder.efetiva && poder.efetiva[campo];
          const nomes = bonus ? String(bonus.nome || "").split(/\s+ou\s+/i).map(habilidadesFicha.normalizarNome) : [];
          const dado = dados.find((entrada) => nomes.includes(habilidadesFicha.normalizarNome(entrada.nome)));
          return bonus && dado ? [{ nome: `${poder.nome} (${dado.nome})`, valor: Number(bonus.bonus || 0) }] : [];
        }));
        const total = criarTotal("Resultado do teste", "total-teste");
        const maiorPasso = Math.max(...dados.map((dado) => dado.lados));
        const bonusTotal = parcelasBonus.reduce((soma, parcela) => soma + parcela.valor, 0);
        resultadoTeste = calculo.total + bonusTotal * (critico ? 2 : 1) + bonusFurtivo;
        const parcelas = [`${calculo.soma} (dados)`, `${calculo.bonus} (passo d${maiorPasso})`,
          ...parcelasBonus.map((parcela) => `${parcela.valor} (${parcela.nome})`)];
        total.operacao.textContent = `${critico ? `(${parcelas.join(" + ")}) × 2 (crítico)` : parcelas.join(" + ")}${textoFurtivo} =`;
        total.valor.textContent = resultadoTeste;
        totais.append(total.caixa);
      }
      const temDanoHabilidade = poderes.some((poder) => poder.configuracao.temDano);
      const resultadoDano = calculoAtaque || temDanoHabilidade ? criarTotal("Dano total", "total-dano") : null;
      let danoHabilidades = 0;
      const parcelasDanoHabilidades = [];
      if (resultadoDano) totais.append(resultadoDano.caixa);
      conteudo.append(totais);
      const detalhes = document.createElement("p");
      detalhes.textContent = calculo
        ? `Maiores dados: ${calculo.indices.map((indice) => `${cenas[indice].valor} (${dados[cenas[indice].grupo].nome}, d${cenas[indice].lados})`).join(" + ")} = ${calculo.soma} · Bônus do maior passo d${Math.max(...dados.map((dado) => dado.lados))}: +${calculo.bonus}`
        : "Habilidades selecionadas sem teste de perícia ou atributo.";
      conteudo.append(detalhes);

      const cenasHabilidades = [];
      poderes.forEach((poder) => {
        const secao = document.createElement("section");
        secao.className = "resultado-dano";
        const titulo = document.createElement("h3");
        titulo.textContent = [poder.nome, poder.ativa ? "persistente ativa" : "", poder.custo].filter(Boolean).join(" · ");
        secao.append(titulo);
        if (poder.efetiva) {
          equipamentosFicha.detalhesInformativos(poder.efetiva).forEach(([rotulo, valor]) => {
            const linha = document.createElement("p");
            linha.textContent = `${rotulo}: ${valor}`;
            secao.append(linha);
          });
        }
        for (const [tipo, cura] of [["dano", false], ["cura", true]]) {
          if (!poder.configuracao[cura ? "temCura" : "temDano"]) continue;
          const rolagem = equipamentosFicha.rolarDano(poder.configuracao[tipo]);
          const calculoPoder = progressaoFicha.calcularDadosDano(nivelRolagem, rolagem.dados);
          const bonus = poder.configuracao[cura ? "bonusCura" : "bonusDano"];
          const totalPoder = criarTotal(cura ? "Cura da habilidade" : "Dano da habilidade", cura ? "total-cura" : "total-dano");
          const dadosTexto = rolagem.dados.map((dado) => dado.valor).join(" + ") || "0";
          const parcelaDados = calculoPoder.criticos.length ? `(${dadosTexto}) × 2 (crítico)` : `(${dadosTexto})`;
          const valorPoder = progressaoFicha.calcularEfeitoHabilidade(calculoPoder.total, bonus, cura ? resultadoTeste : 0);
          totalPoder.operacao.textContent = `${parcelaDados} + ${bonus} (bônus fixo)${cura && calculo ? ` + ${resultadoTeste} (teste)` : ""} =`;
          totalPoder.valor.textContent = valorPoder;
          if (!cura) {
            danoHabilidades += valorPoder;
            parcelasDanoHabilidades.push(`${valorPoder} (${poder.nome})`);
          }
          const listaPoder = document.createElement("ul");
          cenasHabilidades.push(...criarCenasDano(rolagem.dados, new Set(calculoPoder.criticos), listaPoder, cura));
          secao.append(totalPoder.caixa, listaPoder);
          if (cura) secao.append(criarAplicacaoCura(valorPoder, { aplicada: false }));
        }
        if (!poder.configuracao.temDano && !poder.configuracao.temCura) {
          const aviso = document.createElement("p");
          aviso.textContent = "Sem dados de dano ou cura cadastrados; aplique os demais efeitos conforme a descrição.";
          secao.append(aviso);
        }
        conteudo.append(secao);
      });

      if (calculoAtaque) {
        calculoAtaque.criticos.forEach(({ grupo, indices }) => {
          indices.forEach((indice) => {
            const cena = grupos[grupo][indice];
            cena.critico = true;
            const item = lista.children[cenas.indexOf(cena)];
            item.classList.add("dado-critico");
            item.querySelector("span").textContent += " (crítico)";
          });
        });
        const secaoDano = document.createElement("section");
        secaoDano.className = "resultado-dano";
        const titulo = document.createElement("h3");
        titulo.textContent = critico ? "Ataque crítico!" : "Dano do ataque";
        const parcelasAtaque = calculoAtaque.maiores.map((indices, grupo) =>
          `${dados[grupo].nome}: ${indices.map((indice) => grupos[grupo][indice].valor).join(" + ")}`);
        const detalhesDano = document.createElement("p");
        detalhesDano.textContent = `${parcelasAtaque.join(" · ")} · Nível: +${calculoAtaque.bonusNivel}`;
        secaoDano.append(titulo, detalhesDano);
        conteudo.append(secaoDano);
        const ataqueTexto = `${calculoAtaque.somaDados} (dados) + ${calculoAtaque.bonusNivel} (nível)`;
        resultadoDano.operacao.textContent = `${calculoAtaque.criticos.length ? `(${ataqueTexto}) × 2 (crítico)` : ataqueTexto}${textoFurtivo}${parcelasDanoHabilidades.map((parcela) => ` + ${parcela}`).join("")} =`;
        resultadoDano.valor.textContent = calculoAtaque.total + bonusFurtivo + danoHabilidades;
      } else if (resultadoDano) {
        resultadoDano.operacao.textContent = `${parcelasDanoHabilidades.join(" + ")} =`;
        resultadoDano.valor.textContent = danoHabilidades;
      }

      if (furtividade && dados.some((dado) => dado.nome === "Furtividade")) {
        const dica = document.createElement("p");
        dica.className = "dica-guardar-dado";
        dica.textContent = "Clique em um dado de Furtividade para guardá-lo (até 6).";
        conteudo.append(dica);
      }
      conteudo.append(lista);
      mostrar(conteudo);
      cancelarAnimacao = window.animarDados3D([...cenas, ...cenasHabilidades], animacao(), { ficha: formulario, painel, area: areaDados });
      return true;
    }

    const dialogoVida = document.querySelector(".dialogo-dano-continuo");
    const formularioVida = document.querySelector(".formulario-dano-continuo");
    const tipoEfeito = document.querySelector("#tipo-efeito-continuo");
    const valorEfeito = document.querySelector("#valor-efeito-continuo");
    const seletorDados = document.querySelector(".seletor-dados-continuo");
    const statusVida = document.querySelector("#status-dano-continuo");
    const configuracaoVida = { dano: "", tipoEfeito: "dano" };

    function abrirVida() {
      tipoEfeito.value = configuracaoVida.tipoEfeito;
      valorEfeito.value = "";
      seletorDados.replaceChildren(criarCampoDadosDano(configuracaoVida, () => { statusVida.textContent = ""; }));
      statusVida.textContent = "";
      simbolosPopups.sortear(dialogoVida);
      dialogoVida.showModal();
      tipoEfeito.focus();
    }

    const dialogoArmadura = document.querySelector(".dialogo-armadura");
    const formularioArmadura = document.querySelector(".formulario-armadura");
    const seletorArmadura = document.querySelector(".seletor-dados-armadura");
    const statusArmadura = document.querySelector("#status-armadura");
    const configuracaoArmadura = { dano: "" };

    function mostrarArmadura() {
      const campo = formulario.elements.armadura;
      dialogoArmadura.querySelector(".valor-armadura-dialogo").textContent = campoOculto(campo) ? "oculta" : campo.value || "0";
      seletorArmadura.replaceChildren(criarCampoDadosDano(configuracaoArmadura, () => { statusArmadura.textContent = ""; }));
      statusArmadura.textContent = "";
      simbolosPopups.sortear(dialogoArmadura);
      dialogoArmadura.showModal();
      return true;
    }

    document.querySelector(".fechar-armadura").addEventListener("click", () => dialogoArmadura.close());
    document.querySelector(".cancelar-armadura").addEventListener("click", () => dialogoArmadura.close());
    dialogoArmadura.addEventListener("click", (evento) => { if (evento.target === dialogoArmadura) dialogoArmadura.close(); });
    formularioArmadura.addEventListener("submit", (evento) => {
      evento.preventDefault();
      if (!progressaoFicha.nivelValido(nivelCampo.value)) {
        statusArmadura.textContent = "O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.";
        return;
      }
      let rolagem;
      try {
        rolagem = equipamentosFicha.rolarDano(configuracaoArmadura.dano);
      } catch (erro) {
        if (!(erro instanceof equipamentosFicha.ErroDadosDano)) throw erro;
        statusArmadura.textContent = erro.message;
        return;
      }
      if (!rolagem.dados.length) {
        statusArmadura.textContent = "Informe pelo menos um dado para rolar.";
        return;
      }
      const calculo = progressaoFicha.calcularDadosDano(Number(nivelCampo.value), rolagem.dados);
      const conteudo = document.createDocumentFragment();
      const totais = document.createElement("div");
      totais.className = "totais-rolagem";
      const total = criarTotal("Dano da armadura", "total-dano");
      total.operacao.textContent = calculo.criticos.length ? `${calculo.soma} × 2 =` : rolagem.dados.map((dado) => dado.valor).join(" + ");
      total.valor.textContent = calculo.total;
      totais.append(total.caixa);
      const detalhes = document.createElement("p");
      detalhes.textContent = `${campoOculto(formulario.elements.armadura) ? "" : `Armadura: ${formulario.elements.armadura.value || "0"} · `}${configuracaoArmadura.dano}${calculo.criticos.length ? " (crítico)" : ""}`;
      const lista = document.createElement("ul");
      lista.className = "dados-dano-rolados";
      const cenas = criarCenasDano(rolagem.dados, new Set(calculo.criticos), lista);
      conteudo.append(totais, detalhes, lista);
      dialogoArmadura.close();
      mostrar(conteudo, "Dano da armadura");
      cancelarAnimacao = window.animarDados3D(cenas, animacao(), { ficha: formulario, painel, area: areaDados });
    });

    tipoEfeito.addEventListener("change", () => { configuracaoVida.tipoEfeito = tipoEfeito.value; statusVida.textContent = ""; });
    valorEfeito.addEventListener("input", () => { statusVida.textContent = ""; });
    document.querySelector(".fechar-dano-continuo").addEventListener("click", () => dialogoVida.close());
    document.querySelector(".cancelar-dano-continuo").addEventListener("click", () => dialogoVida.close());
    dialogoVida.addEventListener("click", (evento) => { if (evento.target === dialogoVida) dialogoVida.close(); });
    formularioVida.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const tipo = tipoEfeito.value;
      const manual = evento.submitter && evento.submitter.value === "manual";
      let rolagem = null;
      let calculo;
      try {
        progressaoFicha.aplicarEfeitoRecurso(vidaAtual.value, vidaMaxima.value, 0, tipo);
        if (manual) {
          const quantidade = Number(valorEfeito.value);
          if (!/^\d+$/.test(valorEfeito.value) || !Number.isSafeInteger(quantidade)) {
            statusVida.textContent = "Informe um valor inteiro maior ou igual a zero.";
            return;
          }
          calculo = { total: quantidade };
        } else {
          if (!progressaoFicha.nivelValido(nivelCampo.value)) {
            statusVida.textContent = "O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.";
            return;
          }
          rolagem = equipamentosFicha.rolarDano(configuracaoVida.dano);
          if (!rolagem.dados.length) {
            statusVida.textContent = "Informe pelo menos um dado para rolar.";
            return;
          }
          calculo = progressaoFicha.calcularDadosDano(Number(nivelCampo.value), rolagem.dados);
        }
      } catch (erro) {
        if (!(erro instanceof equipamentosFicha.ErroDadosDano) && !(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
        statusVida.textContent = erro.message;
        return;
      }
      const cura = tipo === "cura";
      const anterior = Number(vidaAtual.value);
      vidaAtual.value = progressaoFicha.aplicarEfeitoRecurso(vidaAtual.value, vidaMaxima.value, calculo.total, tipo);
      vidaAtual.dispatchEvent(new Event("input", { bubbles: true }));
      const conteudo = document.createDocumentFragment();
      const totais = document.createElement("div");
      totais.className = "totais-rolagem";
      const total = criarTotal(`${cura ? "Cura" : "Dano"} de vida`, cura ? "total-cura" : "total-dano");
      if (rolagem) total.operacao.textContent = calculo.criticos.length ? `${calculo.soma} × 2 =` : rolagem.dados.map((dado) => dado.valor).join(" + ");
      total.valor.textContent = calculo.total;
      totais.append(total.caixa);
      const detalhes = document.createElement("p");
      detalhes.textContent = campoOculto(vidaAtual) || campoOculto(vidaMaxima) ? "Vida atualizada" : `Vida: ${anterior} → ${vidaAtual.value}`;
      if (rolagem) detalhes.textContent += ` · ${configuracaoVida.dano}`;
      conteudo.append(totais, detalhes);
      let cenas = [];
      if (rolagem) {
        const lista = document.createElement("ul");
        lista.className = "dados-dano-rolados";
        cenas = criarCenasDano(rolagem.dados, new Set(calculo.criticos), lista, cura);
        conteudo.append(lista);
      }
      dialogoVida.close();
      mostrar(conteudo, manual ? "Efeito aplicado" : "Rolagem de dados");
      if (rolagem) cancelarAnimacao = window.animarDados3D(cenas, animacao(), { ficha: formulario, painel, area: areaDados });
    });

    return { rolar, fechar, dadoOculto, habilidadeOculta, rotuloDado, abrirVida, mostrarArmadura };
  }

  return { criar };
})();
