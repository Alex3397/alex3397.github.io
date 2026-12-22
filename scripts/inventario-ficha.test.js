const test = require("node:test");
const assert = require("node:assert/strict");
const inventario = require("./inventario-ficha.js");
const equipamentos = require("./equipamentos-ficha.js");

const modelo = (valores = {}) => ({ nome: "Mochila", descricao: "", peso: 1, colunas: 3, linhas: 3, equipado: true, itens: [], ...valores });
const entrada = (item, valores = {}) => ({ tipo: "item", item, quantidade: 1, x: 0, y: 0, rotacao: false, ...valores });

test("bolsos têm quatro células, persistem sem mochila e contam apenas para peso", () => {
  const legado = { mochila: null, rig: null };
  assert.equal(inventario.valido(legado), true);
  let dados = inventario.vazio();
  for (let i = 0; i < 4; i++) {
    const item = entrada({ nome: `Item ${i}`, peso: 2.5 }, { x: i % 2, y: Math.floor(i / 2) });
    dados = { ...dados, bolsos: inventario.adicionar(dados.bolsos, "bolsos", item) };
  }
  assert.deepEqual(inventario.resumoContainer(dados.bolsos, "bolsos"), { peso: 10, ocupadas: 4, capacidade: 4 });
  assert.deepEqual(inventario.carga(dados), { peso: 10, passosPeso: 0, passosVolume: 0, ocupadas: 0 });
  assert.throws(() => inventario.adicionar(dados.bolsos, "bolsos", entrada({ nome: "Excesso" })), /espaço/);
  assert.equal(inventario.valido({ ...dados, bolsos: { ...dados.bolsos, colunas: 3 } }), false);
  assert.equal(inventario.valido({ ...dados, bolsos: { ...dados.bolsos, equipado: false } }), false);
  assert.equal(inventario.valido(JSON.parse(JSON.stringify(dados))), true);
});

test("transfere itens entre mochila e bolsos sem perda e permite equipar dos bolsos", () => {
  const arma = entrada({ nome: "Faca", bonus: "1", dano: "1d6", peso: 1, largura: 1, altura: 2 }, { tipo: "arma" });
  let dados = { ...inventario.vazio(), mochila: inventario.adicionar(modelo(), "mochila", arma) };
  dados = inventario.transferir(dados, "mochila", "bolsos", 0);
  assert.equal(dados.mochila.itens.length, 0);
  assert.equal(dados.bolsos.itens[0].item.nome, "Faca");
  assert.throws(() => inventario.transferir({ ...dados, mochila: { ...dados.mochila, equipado: false } }, "bolsos", "mochila", 0), /Equipe/);
  const equipado = inventario.equiparDaMochila(dados, equipamentos.vazio(), "7", 0, "bolsos");
  assert.equal(equipado.equipamentos.armas[0].nome, "Faca");
  assert.equal(equipado.inventario.bolsos.itens.length, 0);
  const cheia = { ...dados, mochila: inventario.adicionar(modelo({ colunas: 2, linhas: 2 }), "mochila",
    entrada({ nome: "Grande", largura: 2, altura: 2 })) };
  assert.throws(() => inventario.transferir(cheia, "bolsos", "mochila", 0), /espaço/);
  assert.equal(cheia.bolsos.itens[0].item.nome, "Faca");
  const devolvido = inventario.transferir(dados, "bolsos", "mochila", 0);
  assert.equal(devolvido.mochila.itens[0].item.nome, "Faca");
  assert.equal(devolvido.bolsos.itens.length, 0);
});

test("esconde retiradas recebidas ou de terceiros, preservando recuperação da própria retirada", () => {
  const personagem = { id: "ana" };
  const item = { id: "item", retirado: true, reservado: personagem };
  assert.equal(inventario.visivelNoChao({}, { ...item, retirado: false }, null), true);
  assert.equal(inventario.visivelNoChao({}, item, personagem), true);
  assert.equal(inventario.visivelNoChao({ recebimentosChao: ["item"] }, item, personagem), false);
  assert.equal(inventario.visivelNoChao({}, item, { id: "bia" }), false);
  assert.equal(inventario.visivelNoChao({}, item, null), false);
});

test("posiciona e gira itens sem colisão e conserva o original após falha", () => {
  const inicial = modelo();
  const mochila = inventario.adicionar(inicial, "mochila", entrada({ nome: "Pistola", largura: 1, altura: 2 }));
  assert.equal(inicial.itens.length, 0);
  assert.deepEqual(mochila.itens[0].item, { nome: "Pistola", largura: 1, altura: 2, peso: 1 });
  assert.throws(() => inventario.adicionar(mochila, "mochila", entrada({ nome: "Atadura" })), /espaço/);
  const girada = inventario.mover(mochila, 0, 1, 2, true, "mochila");
  assert.equal(girada.itens[0].rotacao, true);
  assert.throws(() => inventario.mover(girada, 0, 2, 2, true, "mochila"), /espaço/);
  assert.equal(girada.itens[0].x, 1);
});

test("encontra posição com a orientação escolhida antes de adicionar um item", () => {
  const mochila = modelo({ colunas: 2, linhas: 1 });
  const item = entrada({ nome: "Kit", largura: 1, altura: 2, peso: 1 });
  assert.throws(() => inventario.primeiraPosicao(mochila, item), /espaço/);
  const girado = { ...item, rotacao: true };
  const posicao = inventario.primeiraPosicao(mochila, girado);
  assert.deepEqual(posicao, { x: 0, y: 0, rotacao: true });
  assert.equal(inventario.adicionar(mochila, "mochila", { ...girado, ...posicao }).itens[0].rotacao, true);
});

test("rig só aceita categorias permitidas que caibam em sua grade", () => {
  const rig = modelo({ nome: "Rig", colunas: 2, linhas: 2, armaduraEmbutida: true, reducaoDano: 2 });
  assert.throws(() => inventario.adicionar(rig, "rig", entrada({ nome: "Corda", categoria: "ferramenta" })), /aceita/);
  assert.throws(() => inventario.adicionar(rig, "rig", entrada({ nome: "Fuzil", categoria: "tatico" }, { tipo: "arma" })), /aceita/);
  const novo = inventario.adicionar(rig, "rig", entrada({ nome: "Kit", categoria: "cura", largura: 2, altura: 2 }));
  assert.equal(novo.itens.length, 1);
  assert.throws(() => inventario.adicionar(rig, "rig", entrada({ nome: "Grande", categoria: "cura", largura: 3 })), /espaço/);
});

test("recusa cargas inválidas, colisões e modelos que não acomodam os itens", () => {
  const mochila = inventario.adicionar(modelo(), "mochila", entrada({ nome: "Kit", largura: 2, altura: 2, peso: 0 }));
  assert.equal(mochila.itens[0].item.peso, 0);
  assert.throws(() => inventario.trocarModelo(mochila, modelo({ colunas: 1 }), "mochila"), /não cabem/);
  assert.equal(inventario.valido({ mochila: { ...mochila, itens: [...mochila.itens, mochila.itens[0]] }, rig: null }), false);
  assert.equal(inventario.valido({ mochila: { ...mochila, itens: [null] }, rig: null }), false);
  assert.throws(() => inventario.dimensoes({ nome: "X", peso: -1 }), /peso/);
});

test("calcula peso exato nos limiares, volume e penalidades apenas de itens equipados", () => {
  let mochila = modelo({ peso: 9.5 });
  mochila = inventario.adicionar(mochila, "mochila", entrada({ nome: "Munição", categoria: "municao",
    peso: 0.1, largura: 1, altura: 1, empilhavel: true }, { quantidade: 5 }));
  mochila = inventario.adicionar(mochila, "mochila", entrada({ nome: "Kit", peso: 0, largura: 2, altura: 2 }, { x: 1 }));
  const dados = { mochila, rig: null };
  assert.deepEqual(inventario.carga(dados), { peso: 10, passosPeso: 0, passosVolume: 1, ocupadas: 5 });
  assert.equal(inventario.dadoComPenalidade(10, "Furtividade", dados), 8);
  assert.equal(inventario.dadoComPenalidade(4, "Físico", dados), 4);
  assert.equal(inventario.dadoComPenalidade(10, "Mente", dados), 10);
  assert.deepEqual(inventario.carga({ mochila: { ...mochila, equipado: false }, rig: null }),
    { peso: 0, passosPeso: 0, passosVolume: 0, ocupadas: 0 });
});

test("combina carga de mochila e rig sem arredondar pesos abaixo do limite", () => {
  const mochila = modelo({ peso: 19.9 });
  const rig = modelo({ nome: "Rig", peso: 0.099999999999, armaduraEmbutida: true, reducaoDano: 2 });
  assert.equal(inventario.carga({ mochila, rig }).passosPeso, 0);
  assert.equal(inventario.carga({ mochila, rig: { ...rig, peso: 0.1 } }).passosPeso, 1);
  assert.equal(inventario.carga({ mochila: { ...mochila, peso: 29.9 }, rig: { ...rig, peso: 0.1 } }).passosPeso, 2);
  assert.equal(inventario.carga({ mochila: { ...mochila, equipado: false }, rig }).peso, 0.099999999999);
});

test("soma peso e volume dos itens em contêineres aninhados sem alterar o espaço da grade", () => {
  const kit = entrada({ nome: "Kit", peso: 0.5, largura: 2, altura: 2, empilhavel: true }, { quantidade: 4 });
  const pequena = { ...modelo({ nome: "Pequena", peso: 3, colunas: 2, linhas: 2, itens: [kit] }), largura: 1, altura: 1 };
  delete pequena.equipado;
  const media = { ...modelo({ nome: "Média", peso: 2, colunas: 2, linhas: 2,
    itens: [entrada(pequena, { tipo: "mochila" })] }), largura: 2, altura: 2 };
  delete media.equipado;
  const mochila = modelo({ peso: 1, itens: [entrada(media, { tipo: "mochila" })] });
  const dados = { mochila, rig: null };
  assert.equal(inventario.valido(dados), true);
  assert.deepEqual(inventario.resumoContainer(mochila, "mochila"), { peso: 8, ocupadas: 4, capacidade: 9 });
  assert.deepEqual(inventario.carga(dados), { peso: 8, passosPeso: 0, passosVolume: 1, ocupadas: 9 });
  assert.equal(inventario.dadoComPenalidade(10, "Furtividade", dados), 8);
  assert.equal(inventario.carga({ mochila: { ...mochila, equipado: false }, rig: null }).peso, 0);
});

test("resumo mostra o peso e espaço usados mesmo com o contêiner desequipado", () => {
  const mochila = inventario.adicionar(modelo({ peso: 1, equipado: false }), "mochila",
    entrada({ nome: "Kit", peso: 0.1, largura: 2, altura: 1, empilhavel: true }, { quantidade: 3 }));
  assert.deepEqual(inventario.resumoContainer(mochila, "mochila"), { peso: 1.3, ocupadas: 2, capacidade: mochila.colunas * mochila.linhas });
});

test("guarda e equipa arma legada preservando propriedades e usando rotação quando necessário", () => {
  const dados = { mochila: modelo({ colunas: 2, linhas: 1 }), rig: null };
  const arma = { nome: "Espada", bonus: "2", dano: "1d6", altura: 2, imagem: "data:image/png;base64,AAAA" };
  const ativos = { ...equipamentos.vazio(), armas: [arma] };
  const guardado = inventario.guardarEquipamento(dados, ativos, "7", "arma", 0);
  assert.equal(ativos.armas.length, 1);
  assert.equal(dados.mochila.itens.length, 0);
  assert.equal(guardado.equipamentos.armas.length, 0);
  assert.deepEqual(guardado.inventario.mochila.itens[0], {
    tipo: "arma", item: { ...arma, largura: 1, peso: 1 }, quantidade: 1, x: 0, y: 0, rotacao: true
  });
  const equipado = inventario.equiparDaMochila(guardado.inventario, guardado.equipamentos, "7", 0);
  assert.equal(equipado.inventario.mochila.itens.length, 0);
  assert.deepEqual(equipado.equipamentos.armas[0], { ...arma, largura: 1, peso: 1 });
});

test("transfere armadura equipada, restaura defesa e bloqueia conflitos sem alterar a ficha", () => {
  const dados = { mochila: modelo(), rig: null };
  const ativos = { ...equipamentos.vazio(), armaduras: [{ nome: "Cota", reducaoDano: 25, peso: 0 }],
    armaduraEquipada: 0, defesaSemArmadura: "7" };
  const guardado = inventario.guardarEquipamento(dados, ativos, "25", "armadura", 0);
  assert.equal(guardado.defesa, "7");
  assert.equal(guardado.equipamentos.armaduraEquipada, null);
  assert.equal(guardado.inventario.mochila.itens[0].item.peso, 0);
  const equipado = inventario.equiparDaMochila(guardado.inventario, guardado.equipamentos, "7", 0);
  assert.equal(equipado.defesa, "25");
  assert.equal(equipado.equipamentos.defesaSemArmadura, "7");
  assert.equal(equipado.equipamentos.armaduraEquipada, 0);
  const ocupado = equipamentos.definirSelecao({ ...guardado.equipamentos, armaduras: [{ nome: "Outra", reducaoDano: 5 }] },
    { cabeca: null, tronco: 0, pernas: null });
  assert.throws(() => inventario.equiparDaMochila(guardado.inventario, ocupado, "5", 0), /armadura atual/);
  const rig = modelo({ armaduraEmbutida: true, reducaoDano: 4 });
  assert.throws(() => inventario.equiparDaMochila({ ...guardado.inventario, rig }, guardado.equipamentos, "4", 0), /colete/);
  assert.equal(guardado.inventario.mochila.itens.length, 1);
});

test("recusa transferência sem espaço, mochila equipada ou dados físicos válidos", () => {
  const dados = { mochila: modelo({ colunas: 1, linhas: 1 }), rig: null };
  const ativos = { ...equipamentos.vazio(), armas: [{ nome: "Espada", bonus: "1", largura: 2 }] };
  assert.throws(() => inventario.guardarEquipamento(dados, ativos, "7", "arma", 0), /espaço/);
  assert.equal(ativos.armas.length, 1);
  assert.throws(() => inventario.guardarEquipamento({ ...dados, mochila: { ...dados.mochila, equipado: false } }, ativos, "7", "arma", 0), /Equipe/);
  assert.throws(() => inventario.guardarEquipamento(dados, { ...ativos, armas: [{ ...ativos.armas[0], peso: -1 }] }, "7", "arma", 0), /peso/);
});

test("mantém armadura equipada ao guardar outra e rejeita dados inválidos vindos da mochila", () => {
  const dados = { mochila: modelo(), rig: null };
  const ativos = { ...equipamentos.vazio(), armaduras: [{ nome: "Primeira", reducaoDano: 3 },
    { nome: "Segunda", reducaoDano: 5 }], armaduraEquipada: 1, defesaSemArmadura: "7" };
  const guardado = inventario.guardarEquipamento(dados, ativos, "5", "armadura", 0);
  assert.equal(guardado.defesa, "5");
  assert.equal(guardado.equipamentos.armaduraEquipada, 0);
  const itemInvalido = entrada({ nome: "Espada", largura: 1, altura: 1, peso: 1 }, { tipo: "arma" });
  const mochila = inventario.adicionar(modelo(), "mochila", itemInvalido);
  assert.throws(() => inventario.equiparDaMochila({ mochila, rig: null }, equipamentos.vazio(), "7", 0), /inválidos/);
  assert.equal(mochila.itens.length, 1);
});

test("transfere peças separadamente, reindexa os espaços e mantém a defesa das peças restantes", () => {
  const dados = { mochila: modelo(), rig: null };
  const ativos = equipamentos.definirSelecao({ ...equipamentos.vazio(), defesaSemArmadura: "7", armaduras: [
    { nome: "Elmo", slot: "cabeca", reducaoDano: 3 },
    { nome: "Cota", slot: "tronco", reducaoDano: 8 },
    { nome: "Grevas", slot: "pernas", reducaoDano: 15 }
  ] }, { cabeca: 0, tronco: 1, pernas: 2 });
  const guardado = inventario.guardarEquipamento(dados, ativos, "26", "armadura", 1);
  assert.equal(guardado.defesa, "18");
  assert.deepEqual(guardado.equipamentos.armadurasEquipadas, { cabeca: 0, tronco: null, pernas: 1 });
  const equipado = inventario.equiparDaMochila(guardado.inventario, guardado.equipamentos, "18", 0);
  assert.equal(equipado.defesa, "26");
  assert.equal(equipado.equipamentos.defesaSemArmadura, "7");
  assert.deepEqual(equipado.equipamentos.armadurasEquipadas, { cabeca: 0, tronco: 2, pernas: 1 });
  const rig = modelo({ armaduraEmbutida: true, reducaoDano: 8 });
  assert.throws(() => inventario.equiparDaMochila({ ...guardado.inventario, rig }, guardado.equipamentos, "26", 0), /colete/);
});

test("soma peso de peças equipadas e aplica os modificadores apenas às perícias indicadas", () => {
  const dados = { mochila: modelo({ peso: 9.9 }), rig: null };
  const ativos = equipamentos.definirSelecao({ ...equipamentos.vazio(), armaduras: [
    { nome: "Elmo", slot: "cabeca", reducaoDano: 3, categoriaPeso: "leve", bonusPericias: 2, peso: 0.1 },
    { nome: "Grevas", slot: "pernas", reducaoDano: 15, categoriaPeso: "pesada", peso: 0 }
  ] }, { cabeca: 0, tronco: null, pernas: 1 });
  assert.equal(inventario.carga(dados, ativos).peso, 10);
  assert.equal(inventario.dadoComPenalidade(10, "Furtividade", dados, ativos), 8);
  assert.equal(inventario.dadoComPenalidade(10, "Luta", dados, ativos), 10);
  assert.equal(inventario.dadoComPenalidade(10, "Mente", dados, ativos), 10);
  assert.equal(inventario.bonusArmadura("Atletismo", ativos, null), 2);
  assert.equal(inventario.bonusArmadura("Luta", ativos, null), 0);
});

test("aplica bônus e penalidade da armadura do rig somente quando equipada e blindada", () => {
  const ativos = equipamentos.vazio();
  const rig = modelo({ armaduraEmbutida: true, reducaoDano: 10, categoriaPeso: "pesada", bonusPericias: 0 });
  const dados = { mochila: null, rig };
  assert.equal(inventario.dadoComPenalidade(10, "Furtividade", dados, ativos), 8);
  assert.equal(inventario.dadoComPenalidade(10, "Luta", dados, ativos), 10);
  assert.equal(inventario.dadoComPenalidade(10, "Furtividade", { ...dados, rig: { ...rig, equipado: false } }, ativos), 10);
  assert.equal(inventario.dadoComPenalidade(10, "Furtividade", { ...dados, rig: { ...rig, armaduraEmbutida: false } }, ativos), 10);
  assert.equal(inventario.bonusArmadura("Atletismo", ativos, { ...rig, categoriaPeso: "leve", bonusPericias: 3 }), 3);
  assert.equal(inventario.bonusArmadura("Luta", ativos, { ...rig, categoriaPeso: "leve", bonusPericias: 3 }), 0);
  assert.equal(inventario.valido({ ...dados, rig: { ...rig, categoriaPeso: "inválida" } }), false);
});
