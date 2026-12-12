const assimilacoesCatalogo = (() => {
  const TIPOS = {
    evolutiva: { id: "evolutiva", rotulo: "Evolutivas", nome: "Assimilações Evolutivas", naipe: "Copas", simbolo: "♥" },
    adaptativa: { id: "adaptativa", rotulo: "Adaptativas", nome: "Assimilações Adaptativas", naipe: "Ouros", simbolo: "♦" },
    inoportuna: { id: "inoportuna", rotulo: "Inoportunas", nome: "Assimilações Inoportunas", naipe: "Espadas", simbolo: "♠" }
  };
  const VALORES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

  // Cada entrada: [id, título, descrições dos níveis 1 a 5]. A ordem define o valor da carta (Ás a Rei).
  const dados = {
    evolutiva: [
      ["astuta", "Astuta", [
        "+1 em Intuição e Inspecionar.",
        "+2 em Intuição e Inspecionar; ao investigar ou ler intenções, pode rolar +1 dado e descartar o menor.",
        "+3 em Intuição e Inspecionar; reduz em 1 o custo de PD para analisar fraquezas ou pistas.",
        "+4 em Intuição e Inspecionar; em testes de Intuição ou Inspecionar, soma Mente como bônus extra na jogada.",
        "+5 em Intuição e Inspecionar; antecipa ações hostis na cena, ganhando iniciativa/vantagem tática automática e podendo refazer 1 falha crítica por cena."]],
      ["alto-reflexo", "Alto Reflexo", [
        "+1 em Acrobacia e Furtividade.",
        "+2 em Acrobacia e Furtividade; ganha +1 dado ao reagir a ataques ou armadilhas rápidas.",
        "+3 em Acrobacia e Furtividade; pode gastar 1 PD para esquivar-se de um golpe após ver o resultado do ataque.",
        "+4 em Acrobacia e Furtividade; soma Físico como bônus extra em testes de Acrobacia e Furtividade.",
        "+5 em Acrobacia e Furtividade; reflexos sobre-humanos permitem agir antes de ameaças e anular completamente 1 ataque ou perigo por cena."]],
      ["atenta", "Atenta", [
        "+1 em Percepção e Intuição.",
        "+2 em Percepção e Intuição; não pode ser surpreendida facilmente e detecta emboscadas com +1 dado.",
        "+3 em Percepção e Intuição; percebe detalhes ocultos e alterações no ambiente sem exigir teste simples.",
        "+4 em Percepção e Intuição; soma Mente em testes de Percepção e concede +1 de bônus de acerto/leitura para aliados na cena.",
        "+5 em Percepção e Intuição; sentidos aguçados ao extremo revelam alvos invisíveis/ocultos e garantem +2 em testes de reação e investigação."]],
      ["vigorosa", "Vigorosa", [
        "+1 em Vigor e Atletismo, além de +20 de Vida máxima.",
        "+2 em Vigor e Atletismo, e +40 de Vida máxima; resiste melhor a fadiga e exaustão.",
        "+3 em Vigor e Atletismo, e +60 de Vida máxima; recupera +10 de Vida extra ao descansar ou receber cura.",
        "+4 em Vigor e Atletismo, e +80 de Vida máxima; soma Físico em testes de Vigor e Atletismo.",
        "+5 em Vigor e Atletismo, e +100 de Vida máxima; ignora penalidades de cansaço/ferimento grave e pode continuar agindo mesmo com Vida zerada até o fim do turno."]],
      ["silvestre", "Silvestre", [
        "+1 em Sobrevivência e Furtividade em áreas naturais.",
        "+2 em Sobrevivência e Furtividade; orienta-se sem erro em ermos, florestas e ruínas tomadas pela natureza.",
        "+3 em Sobrevivência e Furtividade; encontra alimento, água limpa e abrigo seguro com facilidade mesmo em cenários hostis.",
        "+4 em Sobrevivência e Furtividade; soma Físico ou Mente em testes de Sobrevivência e Furtividade ao ar livre.",
        "+5 em Sobrevivência e Furtividade; funde-se ao ambiente selvagem, tornando-se praticamente indetectável enquanto imóvel ou em movimento lento."]],
      ["pujante", "Pujante", [
        "+1 em Atletismo e Luta; +1 de bônus de dano físico corpo a corpo.",
        "+2 em Atletismo e Luta; +2 de bônus de dano corpo a corpo e +1 dado em testes de força/impacto.",
        "+3 em Atletismo e Luta; +3 de bônus de dano corpo a corpo e derruba/empurra alvos médios com mais facilidade.",
        "+4 em Atletismo e Luta; soma Físico ao dano de ataques físicos e em testes de Atletismo e Luta.",
        "+5 em Atletismo e Luta; golpes físicos causam impacto devastador, quebram barreiras/defesas e podem atingir múltiplos alvos próximos."]],
      ["imponente", "Imponente", [
        "+1 em Carisma e Intimidar.",
        "+2 em Carisma e Intimidar; presença marcante concede +1 dado ao impor respeito ou comandar uma cena.",
        "+3 em Carisma e Intimidar; inimigos hesitam ou sofrem penalidade em testes contra sua presença/ameaça.",
        "+4 em Carisma e Intimidar; soma Emoção em testes de Carisma e Intimidar.",
        "+5 em Carisma e Intimidar; sua autoridade domina a cena, podendo intimidar ou inspirar aliados e alvos com custo reduzido de PD."]],
      ["esguia", "Esguia", [
        "+1 em Acrobacia e Furtividade.",
        "+2 em Acrobacia e Furtividade; passa por espaços estreitos e terrenos difíceis sem perder movimento.",
        "+3 em Acrobacia e Furtividade; ganha +1 dado ao escapar de agarrões, bloqueios ou cercos.",
        "+4 em Acrobacia e Furtividade; soma Físico ou Emoção em testes de Acrobacia e Furtividade.",
        "+5 em Acrobacia e Furtividade; movimentação fluida e imprevisível concede evasão constante e reduz o acerto de ataques contra você."]],
      ["sensitiva", "Sensitiva", [
        "+1 em Intuição e Percepção; sente emoções intensas e tensões ao redor.",
        "+2 em Intuição e Percepção; percebe mentiras, segredos ou presenças ocultas com +1 dado.",
        "+3 em Intuição e Percepção; capta sinais sutis de perigo iminente antes mesmo do ataque começar.",
        "+4 em Intuição e Percepção; soma Emoção em testes de Intuição e Percepção.",
        "+5 em Intuição e Percepção; sintonia sensorial profunda permite ler intenções com precisão e alertar aliados contra surpresas."]],
      ["presa", "Presa", [
        "+1 em Furtividade e Acrobacia para fugir, esconder-se ou evitar perseguições.",
        "+2 em Furtividade e Acrobacia; ganha +1 dado em testes de fuga, despiste e ocultação.",
        "+3 em Furtividade e Acrobacia; quando é caçado ou cercado, ganha bônus extra para romper o cerco e reposicionar-se.",
        "+4 em Furtividade e Acrobacia; soma Físico em testes para fugir, esconder-se ou evitar ser rastreado.",
        "+5 em Furtividade e Acrobacia; instinto de sobrevivência extremo permite desaparecer da linha de visão e contra-atacar na fuga."]],
      ["feromonios", "Feromônios", [
        "+1 em Carisma e Animais.",
        "+2 em Carisma e Animais; influencia reações sociais e animais com +1 dado.",
        "+3 em Carisma e Animais; pode acalmar ou agitar criaturas e pessoas próximas usando sinais químicos/emocionais.",
        "+4 em Carisma e Animais; soma Emoção em testes de Carisma e Animais.",
        "+5 em Carisma e Animais; projeta feromônios potentes capazes de alterar o humor de um grupo inteiro ou induzir obediência/afastamento."]],
      ["flora", "Flora", [
        "+1 em Sobrevivência e Medicina ligadas a plantas, ervas e toxinas naturais.",
        "+2 em Sobrevivência e Medicina; identifica plantas medicinais, venenos e raízes com +1 dado.",
        "+3 em Sobrevivência e Medicina; prepara remédios naturais ou antídotos improvisados com maior eficácia.",
        "+4 em Sobrevivência e Medicina; soma Mente em testes de Sobrevivência e Medicina com recursos vegetais.",
        "+5 em Sobrevivência e Medicina; domínio botânico permite extrair curas potentes, manipular vegetação do cenário e resistir a toxinas vegetais."]],
      ["fauna", "Fauna", [
        "+1 em Animais e Sobrevivência.",
        "+2 em Animais e Sobrevivência; lê comportamentos animais e rastros de criaturas com +1 dado.",
        "+3 em Animais e Sobrevivência; reduz hostilidade de animais e melhora o vínculo com companheiros/criaturas.",
        "+4 em Animais e Sobrevivência; soma Emoção em testes de Animais e Sobrevivência ligados a criaturas.",
        "+5 em Animais e Sobrevivência; comunhão instintiva com a fauna permite acalmar feras ferozes ou coordená-las em cenas de exploração/combate."]]
    ],
    adaptativa: [
      ["anatomica", "Anatômica", [
        "+1 em Vigor e Luta; adaptações corporais leves aumentam sua resistência física (+15 de Vida).",
        "+2 em Vigor e Luta, e +30 de Vida; ganha +1 dado em testes físicos de esforço ou combate próximo.",
        "+3 em Vigor e Luta, e +45 de Vida; reduz em 1 o dano físico recebido de ataques diretos.",
        "+4 em Vigor e Luta, e +60 de Vida; soma Físico em testes de Vigor e Luta.",
        "+5 em Vigor e Luta, e +80 de Vida; corpo moldado para o combate permite ataques mais pesados e resistência superior a ferimentos."]],
      ["fisiologica", "Fisiológica", [
        "+1 em Vigor e Disciplina; metabolismo mais eficiente contra frio, calor e fome.",
        "+2 em Vigor e Disciplina; ganha +1 dado para resistir a venenos, doenças, exaustão e ambientes extremos.",
        "+3 em Vigor e Disciplina; recupera +15 de PD ou Vida extra em descansos/recuperações.",
        "+4 em Vigor e Disciplina; soma Físico ou Mente em testes de Vigor e Disciplina contra desgaste.",
        "+5 em Vigor e Disciplina; fisiologia otimizada permite sustentar esforços prolongados e anular 1 efeito negativo contínuo por cena."]],
      ["anfibia", "Anfíbia", [
        "+1 em Atletismo e Furtividade; desloca-se e nada com facilidade sem perder o fôlego rápido.",
        "+2 em Atletismo e Furtividade; ganha +1 dado em ações na água, superfícies molhadas ou ambientes úmidos.",
        "+3 em Atletismo e Furtividade; prende a respiração por muito mais tempo e move-se sem penalidade em áreas alagadas.",
        "+4 em Atletismo e Furtividade; soma Físico em testes de Atletismo e Furtividade em meio aquático ou escorregadio.",
        "+5 em Atletismo e Furtividade; agilidade anfíbia completa permite nadar/mover-se com velocidade total e emboscar a partir da água."]],
      ["reptil", "Réptil", [
        "+1 em Vigor e Furtividade; pele reforçada concede +1 de redução de dano físico.",
        "+2 em Vigor e Furtividade; +2 de redução de dano físico e +1 dado para se esgueirar ou esperar imóvel.",
        "+3 em Vigor e Furtividade; +3 de redução de dano físico e alta resistência a variações bruscas de temperatura.",
        "+4 em Vigor e Furtividade; soma Físico à redução de dano/resistência em testes de Vigor e Furtividade.",
        "+5 em Vigor e Furtividade; carapaça/pele reptiliana concede +5 de redução de dano e sangue-frio contra pânico ou intimidação."]],
      ["gisoles-vegetal", "Gisoles/Vegetal", [
        "+1 em Sobrevivência e Vigor; absorve melhor energia/nutrientes do ambiente natural.",
        "+2 em Sobrevivência e Vigor; ganha +1 dado em testes de resistência física e sobrevivência em áreas com vegetação.",
        "+3 em Sobrevivência e Vigor; recupera Vida ou PD extra quando passa tempo exposto à luz natural e à natureza.",
        "+4 em Sobrevivência e Vigor; soma Físico ou Mente em testes de Sobrevivência e Vigor ligados ao ambiente.",
        "+5 em Sobrevivência e Vigor; simbiose vegetal profunda confere alta resiliência, regeneração em cenários naturais e imunidade a toxinas comuns."]],
      ["fungi", "Fungi", [
        "+1 em Medicina e Sobrevivência; resistência natural a esporos, mofo e contaminações.",
        "+2 em Medicina e Sobrevivência; ganha +1 dado para resistir a doenças, toxinas ou ambientes insalubres.",
        "+3 em Medicina e Sobrevivência; identifica e neutraliza infecções ou substâncias nocivas com mais facilidade.",
        "+4 em Medicina e Sobrevivência; soma Mente em testes de Medicina e Sobrevivência ligados a contágios/fungos.",
        "+5 em Medicina e Sobrevivência; rede fúngica interna amplia sua percepção de perigos no ambiente e fortalece sua recuperação."]],
      ["primata", "Primata", [
        "+1 em Atletismo e Acrobacia.",
        "+2 em Atletismo e Acrobacia; ganha +1 dado para escalar, saltar, equilibrar-se e manusear objetos com destreza.",
        "+3 em Atletismo e Acrobacia; excelente coordenação permite usar mãos e pés com agilidade em terrenos verticais ou instáveis.",
        "+4 em Atletismo e Acrobacia; soma Físico em testes de Atletismo e Acrobacia.",
        "+5 em Atletismo e Acrobacia; mobilidade e destreza primata permitem manobras acrobáticas extremas e ataques ágeis de qualquer ângulo."]],
      ["cavalo", "Cavalo", [
        "+1 em Atletismo e Vigor; maior fôlego para correr e viajar longas distâncias.",
        "+2 em Atletismo e Vigor; ganha +1 dado em testes de corrida, perseguição, resistência e deslocamento contínuo.",
        "+3 em Atletismo e Vigor; mantém ritmo alto por muito mais tempo sem sofrer penalidade de cansaço.",
        "+4 em Atletismo e Vigor; soma Físico em testes de Atletismo e Vigor ligados a velocidade e resistência.",
        "+5 em Atletismo e Vigor; arrancada e resistência excepcionais permitem superar perseguições, cobrir grandes distâncias e impactar alvos em movimento."]],
      ["marinha", "Marinha", [
        "+1 em Atletismo e Sobrevivência em ambientes aquáticos ou costeiros.",
        "+2 em Atletismo e Sobrevivência; ganha +1 dado para nadar, enfrentar correntezas e sobreviver no mar/rios.",
        "+3 em Atletismo e Sobrevivência; excelente orientação e resistência em águas profundas ou tempestades.",
        "+4 em Atletismo e Sobrevivência; soma Físico ou Mente em testes de Atletismo e Sobrevivência na água.",
        "+5 em Atletismo e Sobrevivência; domínio completo do meio aquático permite deslocamento rápido, mergulhos longos e vantagem em conflitos na água."]],
      ["girafa", "Girafa", [
        "+1 em Percepção e Atletismo; alcance visual superior e passos amplos.",
        "+2 em Percepção e Atletismo; ganha +1 dado para observar à distância, enxergar sobre obstáculos e avançar com passadas longas.",
        "+3 em Percepção e Atletismo; identifica ameaças distantes antes do grupo e alcança pontos elevados com facilidade.",
        "+4 em Percepção e Atletismo; soma Físico ou Mente em testes de Percepção e Atletismo.",
        "+5 em Percepção e Atletismo; visão panorâmica aguçada e passada potente garantem vantagem de posicionamento e alerta precoce na cena."]],
      ["aguia", "Águia", [
        "+1 em Percepção e Pontaria.",
        "+2 em Percepção e Pontaria; ganha +1 dado para mirar, avaliar distâncias e enxergar detalhes ao longe.",
        "+3 em Percepção e Pontaria; ataques à distância ou de precisão ganham +2 de bônus de acerto/dano.",
        "+4 em Percepção e Pontaria; soma Mente ou Físico em testes de Percepção e Pontaria.",
        "+5 em Percepção e Pontaria; acuidade visual e precisão de rapina permitem acertar alvos distantes ou em movimento com margem mínima de erro."]],
      ["preguica", "Preguiça", [
        "+1 em Disciplina e Furtividade quando age com calma ou permanece imóvel/oculto.",
        "+2 em Disciplina e Furtividade; ganha +1 dado para manter paciência, esperar o momento certo ou permanecer escondido.",
        "+3 em Disciplina e Furtividade; economiza energia e PD quando não realiza ações bruscas, reduzindo desgaste em cenas longas.",
        "+4 em Disciplina e Furtividade; soma Mente ou Emoção em testes de Disciplina e Furtividade pacientes/cautelosos.",
        "+5 em Disciplina e Furtividade; controle absoluto da respiração e do ritmo torna você quase imperceptível e extremamente calmo sob pressão."]],
      ["capivara", "Capivara", [
        "+1 em Carisma e Sobrevivência; presença tranquila reduz tensões ao redor.",
        "+2 em Carisma e Sobrevivência; ganha +1 dado para acalmar ânimos, conviver em grupos e sobreviver em áreas alagadas/florestais.",
        "+3 em Carisma e Sobrevivência; facilita acordos, tréguas e convivência com aliados ou criaturas não agressivas.",
        "+4 em Carisma e Sobrevivência; soma Emoção em testes de Carisma e Sobrevivência sociais/ambientais.",
        "+5 em Carisma e Sobrevivência; serenidade contagiante acalma conflitos sociais na cena e reforça a estabilidade emocional do grupo."]]
    ],
    inoportuna: [
      ["instavel", "Instável", [
        "-1 em Disciplina; oscilações da mutação podem gerar pequenos lapsos de foco.",
        "-2 em Disciplina; ao falhar em um teste de Disciplina, perde 1 PD extra.",
        "-3 em Disciplina; sofre -1 dado ao tentar manter concentração ou resistir a efeitos mentais/emocionais.",
        "-4 em Disciplina; desconta Mente ou Emoção como penalidade em testes difíceis de Disciplina.",
        "-5 em Disciplina; instabilidade severa faz o controle oscilar constantemente, exigindo teste ou gasto de PD para evitar perder o turno/ação."]],
      ["insegura", "Insegura", [
        "-1 em Carisma e Enganação; hesitação transparece em interações sociais.",
        "-2 em Carisma e Enganação; ganha -1 dado ao tentar convencer, mentir ou liderar sob pressão.",
        "-3 em Carisma e Enganação; sofre penalidade extra ao falar em público ou negociar com desconfiança.",
        "-4 em Carisma e Enganação; desconta Emoção em testes sociais arriscados de Carisma ou Enganação.",
        "-5 em Carisma e Enganação; insegurança aguda dificulta severamente persuadir ou blefar, podendo travar ações sociais críticas."]],
      ["desordenada", "Desordenada", [
        "-1 em Furtividade e Crime; movimentos ou passos pouco coordenados chamam atenção.",
        "-2 em Furtividade e Crime; ganha -1 dado em ações que exigem precisão, silêncio ou execução limpa.",
        "-3 em Furtividade e Crime; falhas em Furtividade ou Crime têm maior chance de gerar barulho, rastro ou complicação extra.",
        "-4 em Furtividade e Crime; desconta Físico ou Mente em testes de Furtividade e Crime.",
        "-5 em Furtividade e Crime; desorganização motora/mental torna ações furtivas ou técnicas extremamente arriscadas sem preparo extra."]],
      ["inquieta", "Inquieta", [
        "-1 em Disciplina e Furtividade; dificuldade para ficar parada ou aguardar sem agir.",
        "-2 em Disciplina e Furtividade; ganha -1 dado em testes de espera, emboscada ou autocontrole.",
        "-3 em Disciplina e Furtividade; a agitação constante dificulta o descanso pleno, reduzindo em 10 a recuperação de Vida ou PD.",
        "-4 em Disciplina e Furtividade; desconta Emoção ou Mente ao tentar conter impulsos em cenas tensas.",
        "-5 em Disciplina e Furtividade; inquietação extrema impede agir com cautela prolongada e pode forçar reações impulsivas na cena."]],
      ["desgastada", "Desgastada", [
        "-1 em Vigor e Atletismo; sensação de fadiga precoce.",
        "-2 em Vigor e Atletismo, e -15 de Vida máxima; ganha -1 dado em esforços físicos prolongados.",
        "-3 em Vigor e Atletismo, e -30 de Vida máxima; esforços físicos intensos custam 1 PD adicional.",
        "-4 em Vigor e Atletismo, e -45 de Vida máxima; desconta Físico em testes de Vigor e Atletismo.",
        "-5 em Vigor e Atletismo, e -60 de Vida máxima; desgaste corporal severo limita muito a resistência física e exige descanso redobrado."]],
      ["hedionda", "Hedionda", [
        "-1 em Carisma; aparência mutante causa estranhamento imediato.",
        "-2 em Carisma e Intimidar; ganha -1 dado em interações sociais cordiais ou de confiança.",
        "-3 em Carisma e Enganação; pessoas comuns reagem com medo, repulsa ou hostilidade inicial.",
        "-4 em Carisma e Enganação; desconta Emoção em testes sociais onde a aparência importa.",
        "-5 em Carisma; aspecto grotesco torna interações sociais diretas muito difíceis, exigindo disfarce, ocultação ou negociação forçada."]],
      ["sensivel", "Sensível", [
        "-1 em Vigor; maior sensibilidade a dor, impactos e estímulos bruscos.",
        "-2 em Vigor; sofre +1 de dano extra ao ser atingida por ataques físicos ou perigos ambientais.",
        "-3 em Vigor; sofre +2 de dano extra e ganha -1 dado para resistir a dor ou ferimentos.",
        "-4 em Vigor; sofre +3 de dano extra e desconta Físico em testes para suportar dano.",
        "-5 em Vigor; hipersensibilidade severa faz qualquer golpe ou impacto ser muito mais punitivo, exigindo cautela máxima."]],
      ["desfocada", "Desfocada", [
        "-1 em Percepção e Pontaria; visão ou foco oscilam em distâncias médias/longas.",
        "-2 em Percepção e Pontaria; ganha -1 dado para notar detalhes distantes ou acertar disparos precisos.",
        "-3 em Percepção e Pontaria; alvos em movimento ou em pouca luz impõem penalidade extra nos seus testes.",
        "-4 em Percepção e Pontaria; desconta Mente em testes de Percepção e Pontaria.",
        "-5 em Percepção e Pontaria; perda grave de foco visual/mental prejudica severamente observação e ataques à distância."]],
      ["calcificada", "Calcificada", [
        "-1 em Acrobacia; rigidez pontual em articulações ou tecidos.",
        "-2 em Acrobacia e Atletismo; ganha -1 dado em movimentos ágeis, saltos ou manobras flexíveis.",
        "-3 em Acrobacia e Atletismo; a rigidez dificulta esquivas rápidas e reduz sua mobilidade em terrenos irregulares.",
        "-4 em Acrobacia e Atletismo; desconta Físico em testes que exijam flexibilidade ou agilidade.",
        "-5 em Acrobacia e Atletismo; calcificação avançada enrijece fortemente o corpo, limitando movimentos rápidos e acrobáticos."]],
      ["involuntaria", "Involuntária", [
        "-1 em Pontaria; espasmos leves afetam a precisão em disparos ou ações à distância.",
        "-2 em Pontaria e Disciplina; espasmos dificultam manter o foco ou a estabilidade em cenas tensas.",
        "-3 em Pontaria e Disciplina; ganha -1 dado ao tentar controlar movimentos bruscos ou manter a concentração.",
        "-4 em Pontaria e Disciplina; desconta Físico ou Mente em ações que exijam firmeza e autocontrole.",
        "-5 em Pontaria e Disciplina; contrações involuntárias intensas podem fazer o corpo agir ou travar sem querer em momentos críticos."]],
      ["sudoripara", "Sudorípara", [
        "-1 em Vigor; suor excessivo acelera a perda de água e o desgaste físico.",
        "-2 em Vigor e Pontaria; o suor ardente e o cansaço impõem -1 dado em esforços prolongados ou mira.",
        "-3 em Vigor e Carisma; a desidratação e o estado físico/higiene penalizam interações próximas e resistência.",
        "-4 em Vigor; desconta Físico em testes para suportar calor, esforço contínuo ou falta de hidratação.",
        "-5 em Vigor; desregulação térmica severa torna ambientes quentes ou esforços longos muito mais desgastantes."]],
      ["atrofiada", "Atrofiada", [
        "-1 em Atletismo; perda de tônus e vigor muscular em ações físicas.",
        "-2 em Atletismo e Vigor; ganha -1 dado em testes de força, deslocamento pesado ou resistência.",
        "-3 em Atletismo e Vigor; em cenas longas ou combates estendidos, o cansaço físico pesa ainda mais nas jogadas.",
        "-4 em Atletismo e Vigor; desconta Físico em testes físicos exigentes e reduz a reserva física na cena.",
        "-5 em Atletismo e Vigor; atrofia acentuada limita drasticamente esforços físicos e impede realizar múltiplas ações físicas pesadas sem esforço extra."]],
      ["corroida", "Corroída", [
        "-1 em Animais e Vigor; odor metálico e irritação orgânica incomodam animais e desgastam o corpo.",
        "-2 em Vigor e Disciplina; sinais de intoxicação/fadiga penalizam testes em cenas prolongadas.",
        "-3 em Vigor e Metalurgia; o contato/desgaste metálico e a intoxicação prejudicam o manuseio de metais e a resistência.",
        "-4 em Vigor; desconta Físico ou Mente em testes de resistência à intoxicação e ao desgaste contínuo.",
        "-5 em Vigor; intoxicação avançada impõe penalidade constante em testes físicos/de resistência e exige recuperação cuidadosa."]]
    ]
  };

  const CARTAS = Object.entries(dados).flatMap(([tipo, cartas]) => cartas.map(([id, nome, niveis], indice) => ({
    id, nome, tipo, niveis,
    valor: VALORES[indice],
    simbolo: TIPOS[tipo].simbolo,
    naipe: TIPOS[tipo].naipe,
    canto: `${VALORES[indice]} ${TIPOS[tipo].simbolo}`
  })));

  const porId = (id) => CARTAS.find((carta) => carta.id === id);

  return { TIPOS, CARTAS, porId };
})();

if (typeof module !== "undefined" && module.exports) module.exports = assimilacoesCatalogo;
