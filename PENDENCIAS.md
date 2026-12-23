# Pendências

## Fichas e combate

- Implementar componentes ritualísticos das invocações, seu consumo persistente e os descontos de custo conforme a disponibilidade.
- Concluir e validar a integração das auras com a IA, efeitos persistentes, resistência, concentração e morte do conjurador.
- Validar a invocação do Arauto dos Sussurros na batalha relatada: o bloqueio por participantes já derrotados foi corrigido e a ficha real passou em teste automatizado, mas outras causas na cena original ainda são possíveis.
- Ajustar a distribuição dos textos para evitar sobreposição com retratos grandes sem reduzir o tamanho original da imagem, e verificar as fichas em telas de diferentes tamanhos.
- Validar presencialmente no celular e no tablet a abertura do bestiário e o botão manual de tela cheia; os testes automatizados simulam essas situações.

## Mesa na rede local

- Integrar o exemplo de servidor LAN às fichas e à cena de combate existentes. O desenvolvimento foi adiado; o exemplo atual sincroniza apenas seus próprios dados.
- Definir persistência do estado, autenticação e autorização antes de usar a mesa em redes não confiáveis. Atualmente o estado é perdido ao reiniciar e qualquer cliente conectado pode alterá-lo.

## Ficha de Vampiro

- Automatizar penalidades de ferimento e outros efeitos que hoje dependem de acompanhamento manual.
- Avaliar suporte a valores acima de 5 para gerações que os permitam; os controles atuais vão de 0 a 5.
