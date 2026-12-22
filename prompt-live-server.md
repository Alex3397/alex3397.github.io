Contexto do Projeto

Estou desenvolvendo um sistema de RPG de mesa que roda localmente no navegador usando HTML, CSS e JavaScript puro (vanilla JS). Atualmente utilizo live-server para servir os arquivos, mas preciso evoluir a arquitetura para suportar múltiplos dispositivos na mesma rede local (LAN).

Objetivo

Substituir o live-server por um servidor backend em Node.js usando Express e WebSockets (ws), permitindo que os jogadores controlem seus personagens pelos próprios celulares/tablets e que a tela principal (Mestre/Mesa) e os demais jogadores recebam as atualizações em tempo real.

Requisitos Técnicos


1. Servidor (server.js)

• Configurar um servidor HTTP com express servindo os arquivos estáticos da pasta public/ (onde ficarão meu HTML, CSS e JS atuais).
• Acoplar um servidor WebSocket (ws) na mesma porta HTTP, escutando no host 0.0.0.0 (porta 3000) para aceitar conexões externas da rede local (Wi-Fi/LAN).
• Manter um objeto em memória representando o estado atual da mesa (ex: lista de personagens, pontos de vida, atributos, última rolagem de dados).
• Quando um cliente se conectar, enviar imediatamente o estado atual da mesa para sincronizar a tela dele.
• Quando receber uma mensagem JSON de um cliente (ex: { tipo: "atualizar_vida", personagemId: "p1", valor: -5 } ou { tipo: "rolagem_dado", autor: "Guerreiro", resultado: 18 }), atualizar o estado no servidor e fazer broadcast (retransmitir) da atualização para todos os dispositivos conectados.

2. Cliente (public/ - HTML/JS)

• Criar uma conexão WebSocket dinâmica usando ws://${window.location.host} para funcionar automaticamente em qualquer dispositivo que acessar pelo IP local do servidor.
• Implementar funções modulares no front-end para:
	• Enviar ações do jogador para o servidor em formato JSON.
	• Escutar o evento onmessage e atualizar o DOM da interface reativamente conforme o tipo de evento recebido.
• Separar ou identificar visualmente a visão do Jogador (controles da ficha e rolagens) e a visão do Mestre/Mesa (painel geral com todos os personagens e histórico de ações).

O que preciso que você faça agora

1. Gere a estrutura de pastas recomendada e o arquivo package.json com as dependências necessárias (express e ws).
2. Escreva o código completo e comentado do server.js.
3. Crie um exemplo funcional mínimo de public/index.html e public/client.js demonstrando o envio de uma ação (como alterar vida ou rolar um d20) e a atualização em tempo real na tela.