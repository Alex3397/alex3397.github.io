# Tamanho: referência e adaptação ao combate

Este resumo, escrito para a adaptação do RPG, usa como referência o livro básico de Lancer: tamanho e medidas (p. 59), movimento e engajamento (p. 62–63), ataques e cobertura (p. 64–66), objetos (p. 68) e ações (p. 69). As regras do livro e a implementação deste projeto não são equivalentes em todos os detalhes.

## Espaço e medidas

- Tamanho representa o espaço de influência e a altura usada nas regras, não necessariamente as dimensões físicas exatas. Pessoas e alguns mechas pequenos têm tamanho ½; um mecha comum tem tamanho 1; veículos e mechas maiores podem ter tamanho 2, 3 ou mais.
- Na grade, tamanhos menores que 1 ainda ocupam um espaço. No livro, um espaço normalmente representa 3 metros, mas a escala pode variar.
- Este projeto usa hexágonos: ½ e 1 ocupam uma casa; 2 ocupa três; 3, sete; e 4, doze. As formas são uma adaptação adotada pelo projeto. Tamanhos acima de 4 e altura tridimensional ainda não são suportados.
- Distância, adjacência e alcance são medidos entre as partes mais próximas dos espaços ocupados. Uma ação de área pode atingir uma unidade se alguma parte de seu espaço estiver dentro dela.

## Movimento e engajamento

- Uma unidade pode atravessar uma obstrução menor que ela, mas não pode terminar o movimento sobre ela. Aliados não obstruem a passagem, embora não se possa terminar sobre eles. No livro, mechas também podem atravessar pessoas a pé.
- Ao ficar adjacente a um hostil, ambos ficam engajados. No livro, o engajamento dificulta ataques à distância; entrar em engajamento com um hostil de tamanho igual ou maior interrompe o deslocamento em curso. A regra de reação e as opções de desengajamento devem ser consideradas separadamente.
- O motor já usa ocupação por tamanho, passagem por aliados e inimigos menores e interrupção ao entrar em engajamento com inimigos iguais ou maiores. A penalidade de ataque à distância e o desengajamento completo de Lancer não estão implementados.
- Paredes com tamanho informado podem ser atravessadas por unidades maiores, mas não ocupadas ao encerrar o movimento. Paredes antigas sem tamanho continuam bloqueando a passagem.

## Visão e cobertura

- Uma ação que exige linha de visão precisa de um caminho até alguma parte do alvo. O livro permite atirar por cima de obstáculos de tamanho igual ou inferior ao observador; cobertura, visibilidade e linha de efeito não são a mesma coisa.
- No livro, cobertura leve dificulta ataques à distância; cobertura pesada impõe dificuldade maior, exige proximidade da obstrução e que ela seja pelo menos do tamanho de quem se protege. Uma obstrução pesada que não satisfaz esses requisitos ainda pode conceder cobertura leve. Os benefícios não se acumulam. Em geral, personagens não fornecem cobertura, salvo regras especiais.
- Na adaptação escolhida para este projeto, a casa pintada como cobertura concede **+2 de armadura**, não dados de dificuldade. Uma cobertura com tamanho definido só protege uma unidade de tamanho igual ou menor; vale se qualquer casa ocupada pela unidade estiver nela. Coberturas antigas sem tamanho continuam protegendo todos. Essa é uma simplificação: direção do disparo, cobertura leve/pesada, adjacência ao obstáculo e sua aplicação apenas a ataques à distância ainda não seguem Lancer.
- O motor verifica linha de visão entre casas ocupadas e considera a altura das paredes em relação ao observador. Ainda não há elevação independente de tamanho.

## Levantar e arrastar

- No livro, um mecha pode arrastar personagem ou objeto de até o dobro do próprio tamanho; enquanto o faz, fica lento. Pode levantar acima de si algo de tamanho igual ou menor, mas fica imobilizado. Nos dois casos não pode usar reações enquanto mantiver a carga.
- O livro restringe personagens a pé ao tamanho ½, mesmo para arrastar. Para este RPG foi escolhida uma adaptação diferente: aplicar a todos os combatentes os limites proporcionais ao seu próprio tamanho, sem a restrição de personagem a pé.
- **Ainda não implementado:** escolher e soltar carga, mover a carga junto com quem arrasta, restringir movimento e reações, impedir sobreposições e lidar com interrupção, derrota e salvamento. Objetos independentes também não possuem um modelo completo no mapa.

## Agarrar, empurrar e outros efeitos

- Em Lancer, agarrar depende de um ataque adjacente; os envolvidos ficam engajados e sem reações, e o menor fica imobilizado e acompanha o maior. Tamanhos iguais usam disputa; em agarrões coletivos, somam-se os tamanhos de cada lado. Há formas de encerrar ou escapar do agarrão.
- Empurrar exige alvo adjacente de tamanho igual ou menor e um ataque bem-sucedido. O resultado pode derrubar e deslocar o alvo.
- Para saltos verticais, o livro relaciona a altura alcançada ao tamanho. Objetos e obstáculos também têm regras próprias de dano e durabilidade em função do tamanho; equipamentos e talentos podem alterar limites, tamanhos efetivos ou oferecer exceções.
- **Ainda não implementado integralmente:** agarrões proporcionais ao tamanho, disputa e agarrão coletivo, empurrão, saltos, elevação, destruição de objetos e exceções de equipamentos e talentos. A condição genérica `agarrado` não substitui esse conjunto.

## Fases e auras

Quando uma fase de chefe muda de tamanho, o motor tenta preservar sua posição e, se necessário, procura outra posição livre; se não houver espaço, rejeita a mudança. A entrada em auras causada pela nova ocupação também é verificada. Essas são regras de integração deste projeto, não regras gerais de Lancer, e ainda precisam de testes adicionais para mudanças encadeadas e demais formas de dano.

Consulte [PENDENCIAS.md](../../PENDENCIAS.md) para o estado do trabalho. O estado **morrendo** pertence às regras próprias deste RPG, não às regras de tamanho de Lancer.
