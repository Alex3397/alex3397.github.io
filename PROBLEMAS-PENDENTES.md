# Problemas encontrados e não resolvidos

## 1. Ficha jogável: primeira abertura por `?local=`
- **Sintoma:** em fichas recém-copiadas, a primeira leitura do IndexedDB às vezes volta vazia ("Esta ficha não foi encontrada neste navegador") ou a validação mostra "dados inválidos". Reler na mesma página funciona.
- **Já corrigido:** `ativa: false` gravado pelo solo em habilidades persistentes (a ficha só aceita `ativa` ausente ou `true`).
- **Não confirmado:** causa do restante. `armazenamento-fichas.js` reutiliza a conexão e a ficha não recarrega sozinha. Pode ser artefato do navegador de teste (página em "Loading…" por 12–17 s, service worker). Nunca visto pelo fluxo normal menu → ficha.
- **Próximo passo:** reproduzir no seu navegador; se ocorrer, anotar a mensagem exata e se o service worker já estava instalado.

## 2. Ritual "Lâminas de Titânio"
- Removido no branch `modo-solo`, mas continua em `master`, no histórico do git e no catálogo do mestre (que lê do `master`) até o PR #90 ser mesclado.
- Apagar antes direto do `master` exige autorização.

## 3. Testes antigos que falham (2)
- "catálogo de itens contém os recursos solicitados…"
- "cada imagem de armadura, mochila e colete…"
- Anteriores ao modo solo; não investigados.

## 4. Itens do catálogo
- "Mãos Sepulcrais" aparece como "Sem descrição".

## 5. Classes sem arquivo em `rpg/progressao/`
- atirador, lutador, ocultista, elementalista, ojubo, bardo, iyawo, engenheiro: 404 no console; o solo não tem a progressão delas.

## 6. Chão real
- `rpg/Chão/itens.json` nunca foi escrito em testes (publicaria no repositório real). O fluxo com o chão real não foi testado ponta a ponta.
