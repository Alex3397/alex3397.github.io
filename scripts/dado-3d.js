(() => {
  // Modelos geométricos são reutilizados entre rolagens; o resultado sorteado é definido fora da animação.
  const cache = new Map();
  const subtrair = (a, b) => a.map((valor, indice) => valor - b[indice]);
  const produtoEscalar = (a, b) => a.reduce((soma, valor, indice) => soma + valor * b[indice], 0);
  const produtoVetorial = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
  const normalizar = (vetor) => {
    const tamanho = Math.hypot(...vetor);
    return vetor.map((valor) => valor / tamanho);
  };

  function criarFaces(vertices) {
    // Agrupa vértices coplanares da superfície convexa; a tolerância absorve erros de ponto flutuante.
    const faces = new Map();
    const tolerancia = 0.00001;
    for (let a = 0; a < vertices.length - 2; a += 1) {
      for (let b = a + 1; b < vertices.length - 1; b += 1) {
        for (let c = b + 1; c < vertices.length; c += 1) {
          let normal = produtoVetorial(subtrair(vertices[b], vertices[a]), subtrair(vertices[c], vertices[a]));
          if (Math.hypot(...normal) < tolerancia) continue;
          normal = normalizar(normal);
          const distancias = vertices.map((vertice) => produtoEscalar(subtrair(vertice, vertices[a]), normal));
          if (distancias.some((distancia) => distancia > tolerancia)
            && distancias.some((distancia) => distancia < -tolerancia)) continue;
          if (produtoEscalar(normal, vertices[a]) < 0) normal = normal.map((valor) => -valor);
          const indices = distancias.reduce((lista, distancia, indice) => {
            if (Math.abs(distancia) < tolerancia) lista.push(indice);
            return lista;
          }, []);
          const chave = indices.join(",");
          if (faces.has(chave)) continue;
          const centro = [0, 1, 2].map((eixo) => indices.reduce((soma, indice) => soma + vertices[indice][eixo], 0) / indices.length);
          const eixoX = normalizar(subtrair(vertices[indices[0]], centro));
          const eixoY = produtoVetorial(normal, eixoX);
          indices.sort((primeiro, segundo) => {
            const angulo = (indice) => {
              const deslocamento = subtrair(vertices[indice], centro);
              return Math.atan2(produtoEscalar(deslocamento, eixoY), produtoEscalar(deslocamento, eixoX));
            };
            return angulo(primeiro) - angulo(segundo);
          });
          faces.set(chave, { indices, normal, centro });
        }
      }
    }
    return [...faces.values()];
  }

  function criarModelo(lados) {
    if (cache.has(lados)) return cache.get(lados);
    const phi = (1 + Math.sqrt(5)) / 2;
    const vertices = [];
    if (lados === 4) {
      vertices.push([1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]);
    } else if (lados === 6 || lados === 12) {
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) vertices.push([x, y, z]);
      if (lados === 12) {
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          vertices.push([0, a / phi, b * phi], [a / phi, b * phi, 0], [b * phi, 0, a / phi]);
        }
      }
    } else if (lados === 8) {
      vertices.push([1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]);
    } else if (lados === 20) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        vertices.push([0, a, b * phi], [a, b * phi, 0], [b * phi, 0, a]);
      }
    } else if (lados === 2) {
      for (const z of [-0.12, 0.12]) {
        for (let indice = 0; indice < 20; indice += 1) {
          const angulo = indice * Math.PI * 2 / 20;
          vertices.push([Math.cos(angulo), Math.sin(angulo), z]);
        }
      }
    } else {
      // Para os demais valores pares, usa uma bipirâmide com uma face por lado.
      const verticesEquador = lados / 2;
      vertices.push([0, 0, 1.15], [0, 0, -1.15]);
      for (let indice = 0; indice < verticesEquador; indice += 1) {
        const angulo = indice * Math.PI * 2 / verticesEquador;
        vertices.push([Math.cos(angulo), Math.sin(angulo), 0]);
      }
    }

    const faces = criarFaces(vertices);
    if (faces.length !== (lados === 2 ? 22 : lados)) {
      throw new Error(`Não foi possível criar o modelo 3D de ${lados} lados.`);
    }
    if (lados === 2) faces.sort((a, b) => b.indices.length - a.indices.length);
    // Orienta a primeira face para a câmera; na renderização ela recebe o valor efetivamente sorteado.
    const faceInicial = faces[0];
    const eixoX = normalizar(subtrair(vertices[faceInicial.indices[0]], faceInicial.centro));
    const eixoY = produtoVetorial(faceInicial.normal, eixoX);
    const orientar = (vetor) => [
      produtoEscalar(vetor, eixoX),
      produtoEscalar(vetor, eixoY),
      produtoEscalar(vetor, faceInicial.normal)
    ];
    const raio = Math.max(...vertices.map((vertice) => Math.hypot(...vertice)));
    const modelo = {
      vertices: vertices.map((vertice) => orientar(vertice).map((valor) => valor / raio)),
      faces: faces.map((face, indice) => ({
        indices: face.indices,
        normal: orientar(face.normal),
        numero: lados === 2 && indice > 1 ? null : indice + 1
      }))
    };
    cache.set(lados, modelo);
    return modelo;
  }

  function girar([x, y, z], anguloX, anguloY, anguloZ) {
    const cx = Math.cos(anguloX), sx = Math.sin(anguloX);
    const cy = Math.cos(anguloY), sy = Math.sin(anguloY);
    const cz = Math.cos(anguloZ), sz = Math.sin(anguloZ);
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    const x2 = x * cy + z1 * sy;
    const z2 = -x * sy + z1 * cy;
    return [x2 * cz - y1 * sz, x2 * sz + y1 * cz, z2];
  }

  function desenhar(contexto, dado, progresso, fase) {
    const { modelo, valor, lados } = dado;
    const restante = (1 - progresso) ** 2;
    const inclinacao = lados === 16 || lados === 18 ? 0.12 : 0.25;
    const anguloX = inclinacao + restante * (Math.PI * 5 + fase);
    const anguloY = -inclinacao + restante * (Math.PI * 6 + fase);
    const anguloZ = restante * (Math.PI * 3 + fase);
    const girarPonto = (ponto) => girar(ponto, anguloX, anguloY, anguloZ);
    const vertices = modelo.vertices.map(girarPonto);
    const salto = Math.abs(Math.sin(progresso * Math.PI * 3)) * restante * 9;
    const centroX = 60 + Math.sin(progresso * Math.PI * 3 + fase) * restante * 7;
    const centroY = 58 - salto;
    const projetar = ([x, y, z]) => {
      const perspectiva = 3.8 / (3.8 - z);
      return [centroX + x * 43 * perspectiva, centroY - y * 43 * perspectiva];
    };

    contexto.clearRect(0, 0, 120, 120);
    contexto.fillStyle = `rgba(0, 0, 0, ${0.35 - salto * 0.015})`;
    contexto.beginPath();
    contexto.ellipse(60, 106, 34 - salto, 6, 0, 0, Math.PI * 2);
    contexto.fill();

    const facesVisiveis = modelo.faces.map((face) => ({
      ...face,
      normalGirada: girarPonto(face.normal),
      profundidade: face.indices.reduce((soma, indice) => soma + vertices[indice][2], 0) / face.indices.length
    })).filter((face) => face.normalGirada[2] > 0.001).sort((a, b) => a.profundidade - b.profundidade);

    facesVisiveis.forEach((face) => {
      const pontos = face.indices.map((indice) => projetar(vertices[indice]));
      const luz = Math.max(0, Math.min(1, 0.58 + face.normalGirada[1] * 0.22 + face.normalGirada[0] * 0.12));
      const cor = Math.round(155 + luz * 85);
      const faceResultado = progresso === 1 && face.numero === 1;
      contexto.beginPath();
      pontos.forEach(([x, y], indice) => indice ? contexto.lineTo(x, y) : contexto.moveTo(x, y));
      contexto.closePath();
      contexto.fillStyle = dado.cura
        ? (faceResultado ? "#8befa7" : `rgb(${Math.round(cor * 0.13)}, ${Math.round(cor * 0.65)}, ${Math.round(cor * 0.25)})`)
        : dado.dano
        ? (faceResultado ? "#ff8585" : `rgb(${Math.round(cor * 0.8)}, ${Math.round(cor * 0.16)}, ${Math.round(cor * 0.2)})`)
        : (faceResultado ? "#ffe5a3" : `rgb(${cor}, ${Math.round(cor * 0.91)}, ${Math.round(cor * 0.72)})`);
      contexto.fill();
      contexto.strokeStyle = dado.cura ? "#07551a" : dado.dano ? "#66000d" : (faceResultado ? "#a96a16" : "#765b2b");
      contexto.lineWidth = faceResultado ? 2 : 1.4;
      contexto.stroke();
      if (face.numero === null || face.normalGirada[2] < 0.3) return;
      const numero = face.numero === 1 ? valor : face.numero === valor ? 1 : face.numero;
      const centro = pontos.reduce((soma, ponto) => [soma[0] + ponto[0] / pontos.length, soma[1] + ponto[1] / pontos.length], [0, 0]);
      const largura = Math.max(...pontos.map((ponto) => ponto[0])) - Math.min(...pontos.map((ponto) => ponto[0]));
      const altura = Math.max(...pontos.map((ponto) => ponto[1])) - Math.min(...pontos.map((ponto) => ponto[1]));
      const tamanhoFonte = Math.min(faceResultado ? 18 : lados === 2 ? 19 : lados >= 14 ? 12 : 15, altura * 0.65, largura * (numero >= 10 ? 0.7 : 1));
      if (tamanhoFonte < 7 && face.numero !== 1) return;
      contexto.fillStyle = dado.cura || dado.dano ? "#fff3e8" : (faceResultado ? "#870025" : "#2b1920");
      contexto.font = `bold ${Math.max(7, tamanhoFonte)}px Georgia, serif`;
      contexto.textAlign = "center";
      contexto.textBaseline = "middle";
      contexto.fillText(numero, centro[0], centro[1]);
    });

    if (progresso === 1) {
      contexto.beginPath();
      contexto.moveTo(46, 94);
      contexto.lineTo(74, 94);
      contexto.arcTo(79, 94, 79, 99, 5);
      contexto.lineTo(79, 112);
      contexto.arcTo(79, 117, 74, 117, 5);
      contexto.lineTo(46, 117);
      contexto.arcTo(41, 117, 41, 112, 5);
      contexto.lineTo(41, 99);
      contexto.arcTo(41, 94, 46, 94, 5);
      contexto.closePath();
      contexto.fillStyle = dado.cura ? "#07551a" : "#520018";
      contexto.fill();
      contexto.strokeStyle = dado.cura ? "#8befa7" : dado.dano ? "#ff8585" : "#f4d276";
      contexto.lineWidth = 2;
      contexto.stroke();
      contexto.fillStyle = "#fff8df";
      contexto.font = "bold 19px Georgia, serif";
      contexto.textAlign = "center";
      contexto.textBaseline = "middle";
      contexto.fillText(valor, 60, 106);
    }
  }

  function posicionarDados(cenas, area, ficha, painel, progresso, somenteDano) {
    // Distribui os dados na parte visível da ficha, evitando sobrepor o painel de resultados quando possível.
    const cartao = ficha.getBoundingClientRect();
    const esquerda = Math.max(0, cartao.left);
    const direita = Math.min(window.innerWidth, cartao.right);
    const topo = Math.max(0, cartao.top);
    let base = Math.min(window.innerHeight, cartao.bottom);
    const painelRetangulo = painel.getBoundingClientRect();
    if (!painel.hidden && painelRetangulo.top - topo >= 120
      && painelRetangulo.left < direita && painelRetangulo.right > esquerda) {
      base = Math.min(base, painelRetangulo.top - 8);
    }
    const largura = direita - esquerda;
    const altura = base - topo;
    area.hidden = largura <= 0 || altura <= 0;
    if (area.hidden) return;

    let colunas = 1;
    let tamanho = 0;
    for (let quantidade = 1; quantidade <= cenas.length; quantidade += 1) {
      const linhas = Math.ceil(cenas.length / quantidade);
      const disponivel = Math.min(120, largura / quantidade, altura / linhas);
      if (disponivel > tamanho) {
        tamanho = disponivel;
        colunas = quantidade;
      }
    }
    const linhas = Math.ceil(cenas.length / colunas);
    const origemY = topo + (altura - linhas * tamanho) / 2;
    cenas.forEach((cena, indice) => {
      const linha = Math.floor(indice / colunas);
      const quantidadeNaLinha = Math.min(colunas, cenas.length - linha * colunas);
      const origemX = esquerda + (largura - quantidadeNaLinha * tamanho) / 2;
      const x = origemX + (indice % colunas) * tamanho;
      const y = origemY + linha * tamanho;
      const progressoDado = somenteDano && !cena.dano && !cena.cura ? 1 : progresso;
      let deslocamentoY = 0;
      if (progressoDado < 0.6) {
        const etapa = progressoDado / 0.6;
        const alturaInicial = window.innerHeight - y + tamanho;
        deslocamentoY = alturaInicial + (-tamanho * 0.55 - alturaInicial) * (1 - (1 - etapa) ** 3);
      } else if (progressoDado < 0.8) {
        const etapa = (progressoDado - 0.6) / 0.2;
        deslocamentoY = -tamanho * 0.55 * (1 - etapa ** 2);
      } else if (progressoDado < 1) {
        const etapa = (progressoDado - 0.8) / 0.2;
        deslocamentoY = -tamanho * 0.18 * Math.sin(etapa * Math.PI) * (1 - etapa);
      }
      cena.canvasFicha.style.width = `${tamanho}px`;
      cena.canvasFicha.style.height = `${tamanho}px`;
      cena.canvasFicha.style.transform = `translate(${x}px, ${y + deslocamentoY}px)`;
    });
  }

  window.animarDados3D = (dados, comAnimacao, { area, ficha, painel, somenteDano = false }) => {
    const cenas = dados.map((dado, indice) => ({
      ...dado,
      modelo: criarModelo(dado.lados <= 20 && dado.lados % 2 === 0 ? dado.lados : 20),
      contexto: dado.canvas.getContext("2d"),
      canvasFicha: document.createElement("canvas"),
      fase: indice * 0.7
    }));
    cenas.forEach((cena) => {
      cena.canvasFicha.classList.toggle("dado-critico", Boolean(cena.critico && !cena.dano && !cena.cura));
      cena.canvasFicha.classList.toggle("dado-critico-dano", Boolean(cena.critico && cena.dano));
      cena.canvasFicha.classList.toggle("dado-critico-cura", Boolean(cena.critico && cena.cura));
      cena.canvasFicha.width = 120;
      cena.canvasFicha.height = 120;
      cena.contextoFicha = cena.canvasFicha.getContext("2d");
    });
    if (cenas.some((cena) => !cena.contexto || !cena.contextoFicha)) {
      console.error("Não foi possível iniciar a animação dos dados 3D.");
      return () => {};
    }
    area.replaceChildren(...cenas.map((cena) => cena.canvasFicha));
    // A função de limpeza abaixo desconecta observadores e eventos ao substituir ou fechar a rolagem.
    const duracao = comAnimacao ? 1800 : 0;
    let inicio;
    let quadro;
    let progressoAtual = duracao ? 0 : 1;
    const reposicionar = () => posicionarDados(cenas, area, ficha, painel, progressoAtual, somenteDano);
    const observadorTamanho = new ResizeObserver(reposicionar);
    observadorTamanho.observe(ficha);
    observadorTamanho.observe(ficha.parentElement);
    observadorTamanho.observe(painel);
    const observadorConteudo = new MutationObserver(reposicionar);
    observadorConteudo.observe(ficha.parentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden"]
    });
    window.addEventListener("resize", reposicionar);
    window.addEventListener("scroll", reposicionar, true);
    reposicionar();
    function animar(instante) {
      if (inicio === undefined) inicio = instante;
      progressoAtual = duracao ? Math.min((instante - inicio) / duracao, 1) : 1;
      cenas.forEach((cena) => {
        const progressoDado = somenteDano && !cena.dano && !cena.cura ? 1 : progressoAtual;
        desenhar(cena.contexto, cena, progressoDado, cena.fase);
        desenhar(cena.contextoFicha, cena, progressoDado, cena.fase);
      });
      reposicionar();
      if (progressoAtual < 1) quadro = requestAnimationFrame(animar);
    }
    quadro = requestAnimationFrame(animar);
    return () => {
      cancelAnimationFrame(quadro);
      cenas.forEach((cena) => desenhar(cena.contexto, cena, 1, cena.fase));
      window.removeEventListener("resize", reposicionar);
      window.removeEventListener("scroll", reposicionar, true);
      observadorTamanho.disconnect();
      observadorConteudo.disconnect();
      area.replaceChildren();
      area.hidden = true;
    };
  };
})();
