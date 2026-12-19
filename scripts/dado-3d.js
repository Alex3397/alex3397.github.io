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
    const anguloX = restante * (Math.PI * 5 + fase);
    const anguloY = restante * (Math.PI * 6 + fase);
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
      const paletas = [
        { face: [0.18, 0.39, 0.62], destaque: "#a9e3ff", borda: "#133451" },
        { face: [0.38, 0.19, 0.55], destaque: "#e1c4ff", borda: "#31164b" },
        { face: [0.63, 0.32, 0.13], destaque: "#ffe0a3", borda: "#58300d" },
        { face: [0.15, 0.43, 0.37], destaque: "#b2ffe6", borda: "#0d463c" }
      ];
      const paleta = paletas[Math.floor(lados / 2) % paletas.length];
      contexto.fillStyle = dado.cura
        ? (faceResultado ? "#8befa7" : `rgb(${Math.round(cor * 0.13)}, ${Math.round(cor * 0.65)}, ${Math.round(cor * 0.25)})`)
        : dado.dano
        ? (faceResultado ? "#ff8585" : `rgb(${Math.round(cor * 0.8)}, ${Math.round(cor * 0.16)}, ${Math.round(cor * 0.2)})`)
        : (faceResultado ? paleta.destaque : `rgb(${paleta.face.map((valor) => Math.round(cor * valor)).join(", ")})`);
      contexto.fill();
      contexto.strokeStyle = dado.cura ? "#07551a" : dado.dano ? "#66000d" : paleta.borda;
      contexto.lineWidth = faceResultado ? 2 : 1.4;
      contexto.stroke();
      const centro = pontos.reduce((soma, ponto) => [soma[0] + ponto[0] / pontos.length, soma[1] + ponto[1] / pontos.length], [0, 0]);
      contexto.save();
      contexto.clip();
      contexto.strokeStyle = faceResultado ? "rgba(50, 20, 25, 0.35)" : "rgba(255, 232, 175, 0.32)";
      contexto.lineWidth = 0.8;
      contexto.beginPath();
      pontos.forEach(([x, y], indice) => {
        const proximo = pontos[(indice + 1) % pontos.length];
        contexto.moveTo(centro[0] + (x - centro[0]) * 0.7, centro[1] + (y - centro[1]) * 0.7);
        contexto.lineTo(centro[0] + (proximo[0] - centro[0]) * 0.7, centro[1] + (proximo[1] - centro[1]) * 0.7);
        const anterior = pontos[(indice + pontos.length - 1) % pontos.length];
        const ponto = (vizinho) => [
          centro[0] + (x * 0.72 + vizinho[0] * 0.12 - centro[0] * 0.84),
          centro[1] + (y * 0.72 + vizinho[1] * 0.12 - centro[1] * 0.84)
        ];
        contexto.moveTo(...ponto(anterior));
        contexto.lineTo(centro[0] + (x - centro[0]) * 0.58, centro[1] + (y - centro[1]) * 0.58);
        contexto.lineTo(...ponto(proximo));
      });
      contexto.closePath();
      contexto.stroke();
      contexto.restore();
      if (face.numero === null || face.normalGirada[2] < 0.3) return;
      const numero = face.numero === 1 ? valor : face.numero === valor ? 1 : face.numero;
      const largura = Math.max(...pontos.map((ponto) => ponto[0])) - Math.min(...pontos.map((ponto) => ponto[0]));
      const altura = Math.max(...pontos.map((ponto) => ponto[1])) - Math.min(...pontos.map((ponto) => ponto[1]));
      const tamanhoFonte = Math.min(faceResultado ? 18 : lados === 2 ? 19 : lados >= 14 ? 12 : 15, altura * 0.65, largura * (numero >= 10 ? 0.7 : 1));
      if (tamanhoFonte < 7 && face.numero !== 1) return;
      contexto.fillStyle = faceResultado && !dado.cura && !dado.dano ? "#281c30" : "#fff3e8";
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

  function posicionarDados(cenas, area, ficha, painel, confinar) {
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
    const celula = tamanho;
    tamanho *= 0.76;
    const limites = confinar ? { x0: esquerda, y0: topo, x1: direita, y1: base } : { x0: 0, y0: 0, x1: window.innerWidth, y1: window.innerHeight };
    const origemY = topo + (altura - linhas * celula) / 2;
    cenas.forEach((cena, indice) => {
      const linha = Math.floor(indice / colunas);
      const quantidadeNaLinha = Math.min(colunas, cenas.length - linha * colunas);
      const origemX = esquerda + (largura - quantidadeNaLinha * celula) / 2;
      const x = origemX + (indice % colunas) * celula + cena.posicaoX * (celula - tamanho);
      const y = origemY + linha * celula + cena.posicaoY * (celula - tamanho);
      const minX = limites.x0;
      const minY = limites.y0;
      const limiteX = Math.max(minX, limites.x1 - tamanho);
      const limiteY = Math.max(minY, limites.y1 - tamanho);
      cena.limites = { minX, minY };
      if (cena.imovel) {
        cena.x = x;
        cena.y = y;
      } else if (cena.x === undefined) {
        cena.x = cena.lado === 0 ? minX : cena.lado === 1 ? limiteX : minX + cena.entrada * (limiteX - minX);
        cena.y = cena.lado === 2 ? limiteY : minY + cena.entrada * (limiteY - minY);
        if (!painel.hidden) {
          if (cena.lado === 0 && painelRetangulo.left < tamanho && cena.y + tamanho > painelRetangulo.top) {
            cena.y = Math.max(0, painelRetangulo.top - tamanho);
          }
          if (cena.lado === 2 && cena.x < painelRetangulo.right && cena.x + tamanho > painelRetangulo.left
              && painelRetangulo.right <= limiteX) {
            cena.x = painelRetangulo.right;
          }
        }
      }
      cena.x = Math.max(minX, Math.min(limiteX, cena.x));
      cena.y = Math.max(minY, Math.min(limiteY, cena.y));
      cena.limites.maxX = limiteX;
      cena.limites.maxY = limiteY;
      cena.tamanho = tamanho;
      cena.canvasFicha.style.width = `${tamanho}px`;
      cena.canvasFicha.style.height = `${tamanho}px`;
      cena.canvasFicha.style.transform = `translate(${cena.x}px, ${cena.y}px)`;
    });
  }

  function simularDados(cenas, painel, intervalo, progresso) {
    const passos = Math.max(1, Math.ceil(intervalo * 120));
    const dt = intervalo / passos;
    const obstaculo = painel.hidden ? null : painel.getBoundingClientRect();
    for (let passo = 0; passo < passos; passo += 1) {
      const progressoPasso = progresso - (intervalo - passo * dt) / 1.8;
      const amortecimento = Math.pow(progressoPasso < 0.72 ? 0.92 : 0.005, dt);
      for (const cena of cenas) {
        if (cena.imovel) continue;
        cena.x += cena.velocidadeX * dt;
        cena.y += cena.velocidadeY * dt;
        cena.velocidadeX *= amortecimento;
        cena.velocidadeY *= amortecimento;
        const { minX = 0, minY = 0, maxX = window.innerWidth - cena.tamanho, maxY = window.innerHeight - cena.tamanho } = cena.limites || {};
        const limiteX = Math.max(minX, maxX);
        const limiteY = Math.max(minY, maxY);
        if (cena.x < minX || cena.x > limiteX) {
          cena.x = Math.max(minX, Math.min(limiteX, cena.x));
          cena.velocidadeX *= -0.8;
        }
        if (cena.y < minY || cena.y > limiteY) {
          cena.y = Math.max(minY, Math.min(limiteY, cena.y));
          cena.velocidadeY *= -0.8;
        }
        if (obstaculo && cena.x < obstaculo.right && cena.x + cena.tamanho > obstaculo.left
            && cena.y < obstaculo.bottom && cena.y + cena.tamanho > obstaculo.top) {
          const saidas = [
            { distancia: cena.x + cena.tamanho - obstaculo.left, eixo: "x", posicao: obstaculo.left - cena.tamanho, sinal: -1 },
            { distancia: obstaculo.right - cena.x, eixo: "x", posicao: obstaculo.right, sinal: 1 },
            { distancia: cena.y + cena.tamanho - obstaculo.top, eixo: "y", posicao: obstaculo.top - cena.tamanho, sinal: -1 },
            { distancia: obstaculo.bottom - cena.y, eixo: "y", posicao: obstaculo.bottom, sinal: 1 }
          ].filter((saida) => saida.posicao >= 0 && saida.posicao <= (saida.eixo === "x" ? limiteX : limiteY))
            .sort((a, b) => a.distancia - b.distancia);
          if (saidas.length) {
            const saida = saidas[0];
            const velocidade = saida.eixo === "x" ? "velocidadeX" : "velocidadeY";
            cena[saida.eixo] = saida.posicao;
            if (cena[velocidade] * saida.sinal < 0) cena[velocidade] *= -0.8;
          }
        }
      }
      for (let i = 0; i < cenas.length; i += 1) {
        for (let j = i + 1; j < cenas.length; j += 1) {
          const a = cenas[i], b = cenas[j];
          if (a.imovel && b.imovel) continue;
          const dx = b.x + b.tamanho / 2 - a.x - a.tamanho / 2;
          const dy = b.y + b.tamanho / 2 - a.y - a.tamanho / 2;
          const distancia = Math.hypot(dx, dy);
          const distanciaMinima = (a.tamanho + b.tamanho) * 0.4;
          if (distancia >= distanciaMinima) continue;
          const nx = distancia ? dx / distancia : 1;
          const ny = distancia ? dy / distancia : 0;
          const massaA = a.imovel ? 0 : 1;
          const massaB = b.imovel ? 0 : 1;
          const massaTotal = massaA + massaB;
          const sobreposicao = distanciaMinima - distancia;
          a.x -= nx * sobreposicao * massaA / massaTotal;
          a.y -= ny * sobreposicao * massaA / massaTotal;
          b.x += nx * sobreposicao * massaB / massaTotal;
          b.y += ny * sobreposicao * massaB / massaTotal;
          const aproximacao = (b.velocidadeX - a.velocidadeX) * nx + (b.velocidadeY - a.velocidadeY) * ny;
          if (aproximacao < 0) {
            const impulso = -1.8 * aproximacao / massaTotal;
            a.velocidadeX -= impulso * nx * massaA;
            a.velocidadeY -= impulso * ny * massaA;
            b.velocidadeX += impulso * nx * massaB;
            b.velocidadeY += impulso * ny * massaB;
          }
        }
      }
    }
  }

  const CORES_CRITICO = { critico: "#ffd700", dano: "#ff2a2a", cura: "#39e46b" };
  const NS_SVG = "http://www.w3.org/2000/svg";

  // Caminho irregular a partir do centro; usado para raios e rachaduras.
  const caminhoIrregular = (x, y, angulo, comprimento, passos, desvio) => {
    let pontos = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    for (let i = 1; i <= passos; i += 1) {
      const distancia = (comprimento * i) / passos;
      const lateral = (Math.random() - 0.5) * desvio;
      const px = x + Math.cos(angulo) * distancia + Math.cos(angulo + Math.PI / 2) * lateral;
      const py = y + Math.sin(angulo) * distancia + Math.sin(angulo + Math.PI / 2) * lateral;
      pontos += ` L${px.toFixed(1)} ${py.toFixed(1)}`;
    }
    return pontos;
  };

  const criarTraco = (svg, d, cor, largura, classe, atraso) => {
    const traco = document.createElementNS(NS_SVG, "path");
    traco.setAttribute("d", d);
    traco.setAttribute("stroke", cor);
    traco.setAttribute("stroke-width", largura);
    traco.setAttribute("class", classe);
    traco.style.animationDelay = `${atraso}s`;
    traco.setAttribute("pathLength", "1");
    svg.append(traco);
  };

  const efeitoCritico = (cenas, area, ficha) => {
    const criticos = cenas.filter((cena) => cena.critico);
    if (!criticos.length) return;
    const svg = document.createElementNS(NS_SVG, "svg");
    svg.setAttribute("class", "efeito-critico");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    const areaCaixa = area.getBoundingClientRect();
    criticos.forEach((cena) => {
      const caixa = cena.canvasFicha.getBoundingClientRect();
      const x = caixa.left - areaCaixa.left + caixa.width / 2;
      const y = caixa.top - areaCaixa.top + caixa.height / 2;
      const cor = CORES_CRITICO[cena.dano ? "dano" : cena.cura ? "cura" : "critico"];
      svg.style.setProperty("--cor-critico", cor);
      const grupo = document.createElementNS(NS_SVG, "g");
      grupo.style.setProperty("--cor-critico", cor);
      svg.append(grupo);
      const rachaduras = 9 + Math.floor(Math.random() * 4);
      for (let i = 0; i < rachaduras; i += 1) {
        const angulo = (Math.PI * 2 * i) / rachaduras + (Math.random() - 0.5) * 0.4;
        const d = caminhoIrregular(x, y + 16, angulo, 140 + Math.random() * 160, 8, 34);
        criarTraco(grupo, d, cor, 7, "rachadura-brilho", Math.random() * 0.12);
        criarTraco(grupo, d, "#120b08", 2.5, "rachadura-nucleo", Math.random() * 0.12);
      }
      const raios = 7 + Math.floor(Math.random() * 4);
      for (let i = 0; i < raios; i += 1) {
        const angulo = Math.random() * Math.PI * 2;
        const d = caminhoIrregular(x, y, angulo, 110 + Math.random() * 170, 7, 50);
        const atraso = Math.random() * 0.35;
        criarTraco(grupo, d, cor, 6, "raio-brilho", atraso);
        criarTraco(grupo, d, "#ffffff", 2, "raio-nucleo", atraso);
      }
    });
    area.append(svg);
    const alvo = ficha;
    if (alvo && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      alvo.classList.remove("tela-tremendo");
      void alvo.offsetWidth;
      alvo.classList.add("tela-tremendo");
      setTimeout(() => alvo.classList.remove("tela-tremendo"), 700);
    }
  };

  window.animarDados3D = (dados, comAnimacao, { area, ficha, painel, somenteDano = false, confinar = false }) => {
    const ladoInicial = Math.floor(Math.random() * 3);
    const cenas = dados.map((dado, indice) => ({
      ...dado,
      modelo: criarModelo(dado.lados <= 20 && dado.lados % 2 === 0 ? dado.lados : 20),
      contexto: dado.canvas.getContext("2d"),
      canvasFicha: document.createElement("canvas"),
      fase: indice * 0.7,
      lado: (ladoInicial + indice) % 3,
      entrada: (Math.random() + Math.floor(indice / 3) * 0.618) % 1,
      posicaoX: Math.random(),
      posicaoY: Math.random(),
      imovel: !comAnimacao || (somenteDano && !dado.dano && !dado.cura)
    }));
    cenas.forEach((cena) => {
      const velocidade = 750 + Math.random() * 250;
      const desvio = (Math.random() - 0.5) * velocidade;
      cena.velocidadeX = cena.imovel ? 0 : cena.lado === 0 ? velocidade : cena.lado === 1 ? -velocidade : desvio;
      cena.velocidadeY = cena.imovel ? 0 : cena.lado === 2 ? -velocidade : desvio;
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
    let ultimoInstante;
    let quadro;
    let efeitoExibido = false;
    let progressoAtual = duracao ? 0 : 1;
    const reposicionar = () => posicionarDados(cenas, area, ficha, painel, confinar);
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
      if (ultimoInstante !== undefined && duracao && !area.hidden) {
        const intervalo = Math.max(0, Math.min(instante, inicio + duracao) - ultimoInstante) / 1000;
        simularDados(cenas, painel, intervalo, progressoAtual);
      }
      ultimoInstante = instante;
      cenas.forEach((cena) => {
        if (cena.imovel && cena.renderizada) return;
        const progressoDado = somenteDano && !cena.dano && !cena.cura ? 1 : progressoAtual;
        desenhar(cena.contexto, cena, progressoDado, cena.fase);
        cena.contextoFicha.clearRect(0, 0, 120, 120);
        cena.contextoFicha.drawImage(cena.canvas, 0, 0);
        cena.renderizada = true;
      });
      if (confinar && duracao && progressoAtual >= 1) cenas.forEach((cena) => { cena.imovel = true; });
      reposicionar();
      if (progressoAtual < 1) quadro = requestAnimationFrame(animar);
      else if (duracao && !efeitoExibido) {
        efeitoExibido = true;
        efeitoCritico(cenas, area, ficha);
      }
    }
    quadro = requestAnimationFrame(animar);
    return () => {
      cancelAnimationFrame(quadro);
      ficha.classList?.remove("tela-tremendo");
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
