# Kingdom of Peace

App de treinos feito pra usar no celular, na academia. Calendário com o plano da semana, check-in de presença, cronômetro e registro de carga, séries e repetições.

Os dados ficam salvos no próprio aparelho (`localStorage`) e, se você entrar com o Google em Ajustes, também na nuvem (Firebase: Authentication e Firestore), sincronizando entre aparelhos. O login é obrigatório: o app só abre depois de entrar. Dá pra instalar na tela inicial como se fosse um app (PWA) e ele abre mesmo sem internet.

## O que ele faz

- **Hoje**: mostra o treino do dia. Você pode começar o treino, marcar "Já fui" informando o tempo, ou "Hoje não vou". Resumo da semana (treinos, tempo, carga levantada) e sequência de treinos seguidos.
- **Treino ao vivo**: cronômetro, e cada série com carga e repetições ajustadas por `−`/`+` (ou digitando). As séries já vêm preenchidas com o que você fez da última vez, então muitas vezes é só tocar no check. Dá pra adicionar série de aquecimento na hora (botão + Aquecimento) e excluir qualquer série. Cada exercício (e o cardio) tem "Não vou fazer hoje": fica de fora das contas do dia. As séries de aquecimento aparecem separadas, também contam o descanso e não entram no volume, nos recordes nem na contagem de séries. Timer de descanso (60s, 90s, 2min, 3min) que vibra no fim, e a tela fica acesa durante o treino. Se o treino tem cardio (dá pra marcar "Não vou fazer hoje"), ele aparece depois dos exercícios com um temporizador regressivo (continua contando se você sair da tela).
- **Calendário**: o mês inteiro com o que foi feito, o que faltou, o que está planejado e o que foi pulado. Tocando em um dia você vê o treino, confirma que foi (com o tempo), marca que não foi, ou abre o registro. Resumo do mês com a % do plano cumprido.
- **Treinos**: a lista dos seus treinos em cima (cada um com uma cor) e a semana embaixo mostrando qual treino cai em cada dia. Cada treino tem nome, dias da semana, exercícios (séries, repetições alvo e quantas séries são de aquecimento, ordem editável) e, se quiser, **Cardio** com a meta em minutos.
- **Evolução**: treinos por semana, totais, e a curva de carga, 1RM estimado ou volume de cada exercício, com a melhor série.
- **Grupo**: painel pra treinar com amigos, em abas. Placar (pódio e classificação por treinos, tempo, volume e sequência), Evolução de cada pessoa, Recordes por exercício e Comparar (todo mundo no mesmo gráfico). Entra-se com um código de convite, e cada pessoa compartilha só números, nunca séries, observações ou nomes de treino.
- **Água**: cartão na tela Hoje pra anotar (+200, +300, +500 ml), meta diária ajustável (o histórico guarda a meta de cada dia), gráfico da semana e lembretes por notificação enquanto o app está aberto ou em segundo plano.
- **Registro**: qualquer treino pode ser reaberto depois pra editar tempo, séries, cargas e observações.
- **Ajustes**: login com Google e sincronização, tema (Automático, Claro ou Escuro), backup em arquivo `.json` (baixar e importar) e instruções de instalação.

## Rodando

Precisa de Node 20 ou mais novo.

```bash
npm install
npm run dev        # http://localhost:3000
```

Pra testar como app de verdade (service worker só roda em produção):

```bash
npm run build
npm start
```

Outros comandos:

```bash
npm run typecheck  # checa os tipos
npm run icons      # regera os ícones do app em public/icons e src/app
```

## Instalando no celular

Precisa abrir por `https` (ou `localhost`). Depois de publicar, por exemplo na Vercel:

- **iPhone**: abra no Safari, toque em Compartilhar e escolha Adicionar à Tela de Início.
- **Android**: abra no Chrome, toque no menu e escolha Instalar app.

## Firebase

O projeto usa o Firebase `kingdom-of-peace-e6c8a`. Os dados ficam em `users/{uid}/routines` e `users/{uid}/sessions`. Os grupos ficam em `groups/{código}`, com o resumo de cada pessoa em `groups/{código}/members/{uid}`. As regras de segurança estão em `firestore.rules` (cada pessoa acessa só o que é dela) e precisam ser publicadas no console do Firebase. A config pode ser trocada por variáveis `NEXT_PUBLIC_FIREBASE_*`.

## Aviso de fim de descanso com o app fechado

O fim do descanso chega como notificação com vibração mesmo com o app em segundo plano. Isso usa push de verdade (`src/app/api/rest-push` agenda e `src/app/api/send-push` envia) e o QStash (Upstash, plano grátis) pra marcar a hora. Variáveis de ambiente na Vercel: `VAPID_PRIVATE_KEY`, `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` e, opcional, `VAPID_SUBJECT` (um `mailto:`). Se usar a região US do QStash, defina também `QSTASH_URL` com o endereço que aparece na página da região (na região EU não precisa). Sem elas o app funciona igual, só sem o aviso em segundo plano.

## Sobre os dados

Os dados ficam só no aparelho em que você usou o app. Trocar de celular ou limpar os dados do navegador apaga tudo, então use **Ajustes → Baixar backup** de vez em quando. Pra sincronizar entre aparelhos vai ser preciso um back-end, que é o próximo passo natural.

## Estrutura

```
src/
  app/            telas (Hoje, calendario, treinos, sessao, registro, evolucao, config)
  components/     interface reaproveitada (painel do dia, cartão de exercício, gráficos...)
  lib/            dados e regras
    store.ts        estado salvo no aparelho (zustand + localStorage)
    stats.ts        sequência, status dos dias, histórico e recordes
    dates.ts        datas e formatação em pt-BR
    catalog.ts      sugestões de nome de exercício
public/
  sw.js           service worker (abre sem internet)
  icons/          ícones do app
```

## Tecnologias

Next.js (App Router), React, TypeScript, Tailwind CSS v4, zustand. Fonte Bricolage Grotesque.
