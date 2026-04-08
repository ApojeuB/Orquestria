# Orquestria

## Visao Geral

**Orquestria** e um jogo de estrategia tatico para `1v1`, `2v2` e `Battle Royale` em que cada jogador controla um **Mago Real**, tres **Nucleos do Vazio** e um exercito moldado por um arquétipo de poder. O sistema central gira em torno de:

- sacrificio para gerar recursos
- alternancia entre `Dia` e `Noite`
- disputa por territorios
- evolucao de soldados em variantes
- ativacao de uma identidade unica por faccao

O objetivo e destruir ou corromper os Nucleos inimigos antes que seu proprio reino colapse.

## Pilares do Jogo

1. Cada faccao precisa parecer diferente em mesa, nao apenas em tema.
2. O ciclo `Dia/Noite` altera decisivamente o ritmo da partida.
3. Sacrificio e expansao territorial devem gerar escolhas dolorosas.
4. O Mago Real e o centro estrategico, nao apenas uma unidade forte.
5. Variantes de soldados devem permitir personalizacao sem explodir a complexidade.

## Componentes Base

- 1 tabuleiro modular por modo
- 4 faccoes base
- 1 baralho de territorios
- 1 baralho de eventos solares e noturnos
- 1 baralho de evolucoes de soldados
- marcadores de `Essencia`, `Ferida`, `Raiz`, `Ossos`, `Instinto` e `Escama`
- miniaturas ou cartas para:
  - 1 Mago Real por jogador
  - 3 Nucleos do Vazio por jogador
  - 12 soldados base por jogador
  - 6 elites opcionais por jogador

## Recursos

### 1. Essencia

Recurso principal. Usado para invocar, evoluir, conjurar e ativar habilidades.

Ganho de Essencia por rodada:

- `+2` por Mago Real vivo
- `+1` por territorio controlado
- `+1` por cada sacrificio realizado na rodada
- `+1` adicional se controlar o territorio central no `Dia`

### 2. Corpo

Representa disponibilidade militar. Toda unidade ocupa um slot de campo. Se o jogador perder muitas unidades sem gerar Essencia, entra em colapso de pressao.

### 3. Vinculo de Nucleo

Cada jogador comeca com `3 Nucleos do Vazio`. Cada Nucleo destruido reduz:

- `-1` Essencia maxima por rodada
- `-1` limite de tropas no campo
- `-1` alcance de influencia do Mago

Com `0 Nucleos`, o jogador e eliminado.

## Estrutura da Rodada

Cada rodada tem 5 fases:

1. `Aurora` ou `Crepusculo`
2. `Sacrificio`
3. `Comando`
4. `Conflito`
5. `Dominio`

### 1. Aurora ou Crepusculo

O jogo alterna `Dia` e `Noite` a cada rodada. Rodada 1 sempre comeca em `Dia`.

- `Dia`: expansao, cura leve e controle de territorio ficam mais fortes.
- `Noite`: emboscada, corrupcao e habilidades explosivas ficam mais fortes.

### 2. Sacrificio

Cada jogador escolhe uma opcao:

- sacrificar `1` soldado aliado para ganhar `+2 Essencia`
- ferir `1` Nucleo para ganhar `+3 Essencia` e comprar `1` evolucao
- nao sacrificar e ganhar `+1` carta tatica

Melhoria de mecanica:
O sacrificio deixa de ser obrigatorio e vira uma decisao de economia. Isso evita partidas decididas cedo demais por snowball.

### 3. Comando

Cada jogador pode, em sua vez:

- mover ate `3` grupos
- invocar tropas
- evoluir soldados
- ativar habilidade do Mago
- usar carta tatico-territorial

### 4. Conflito

Combates acontecem quando tropas compartilham o mesmo territorio.

Resolucao simples:

- cada unidade possui `Ataque`, `Vida`, `Alcance` e `Traço`
- dano simultaneo
- excedente de dano nao transborda
- o Mago pode apoiar um unico combate por rodada

### 5. Dominio

- resolve captura de territorios
- aplica efeitos de `Dia` ou `Noite`
- verifica eliminacao de Nucleos
- compra `1` carta de evento para o primeiro jogador da proxima rodada

## Ciclo Dia e Noite

O ciclo nao e apenas cosmetico. Ele define postura e timing.

### Efeitos Globais do Dia

- unidades recuperam `1` de Vida se nao lutaram
- territorios de recurso geram `+1 Essencia`
- alcance de visao do Mago aumenta em `+1`
- capturas exigem menos presenca: basta `1` unidade sobrevivente

### Efeitos Globais da Noite

- a primeira habilidade ofensiva usada por cada jogador custa `-1 Essencia`
- emboscadas recebem `+1 Ataque`
- territorios neutros podem gerar `Criaturas Noturnas`
- capturas exigem `2` unidades ou `1` elite

### Eventos Diurnos

- Sol Alto: curas recebem `+1`
- Colheita Arcana: cada territorio gera `+1 Essencia`
- Vento Claro: unidades com `Alcance` se reposicionam apos atacar

### Eventos Noturnos

- Eclipse Parcial: Magos nao podem apoiar combate fora do proprio territorio
- Uivo do Vazio: criaturas noturnas surgem nas bordas
- Sangue Frio: toda unidade derrotada deixa um marcador residual

## Criaturas Diurnas e Noturnas

Essas unidades neutras reforcam o mundo e variam o mapa.

### Diurnas

- **Cervo de Lumia**: neutro pacifico; quem o escolta ate um santuario ganha `+2 Essencia`
- **Falco Solar**: concede visao adicional e evita emboscada em um territorio
- **Guardiao de Musgo**: unidade defensiva neutra que protege florestas
- **Serpe de Cristal**: controla rios e melhora deslocamento

### Noturnas

- **Lobo do Eco**: ataca o exercito mais enfraquecido da borda adjacente
- **Mariposa do Eclipse**: reduz custo de magia noturna para quem a controlar
- **Ceifador Oco**: recolhe marcadores de morte e evolui
- **Draco Sombrio Jovem**: mini-chefe que aparece em rodadas longas; derrotar concede reliquia

Melhoria de mecanica:
As criaturas diurnas recompensam controle e escolta; as noturnas recompensam risco e presenca agressiva. Isso torna o ciclo mais vivo.

## Faccoes Jogaveis

Cada arquétipo tem uma mecanica exclusiva, um estilo de sacrificio e um conjunto de variantes.

---

## Draco Fury

### Fantasia

Uma ordem nascida do odio aos dragoes que aprendeu que proteger o ciclo e a unica forma de sobreviver.

### Mecanica Unica: **Furia Guardiã**

Toda vez que uma unidade aliada sofre dano sem morrer, Draco Fury ganha `1 Escama`.

Uso de Escamas:

- `2 Escamas`: reduzir em `1` o dano recebido por uma unidade
- `3 Escamas`: contra-atacar apos sobreviver
- `5 Escamas`: despertar forma draconica em uma elite por uma rodada

Identidade:
Draco Fury fica mais forte quando segura a linha e transforma dor em resposta controlada.

### Estilo de Jogo

- frente resistente
- contra-ataque
- elites monstruosas
- defesa de territorios-chave

### Mago Real: **Draco Aegis**

Habilidade:
Escolha uma unidade aliada. Ate o fim da rodada, ela recebe `+2 Vida`; se sobreviver a um combate, gere `2 Escamas`.

### Soldados Base

- **Escudeiro Escamado**
  - defensor barato
  - recebe `+1 Armadura` no `Dia`
- **Lancador de Brasas**
  - atacante de medio alcance
  - aplica `Queimadura 1`
- **Vigia Alado**
  - mobilidade alta
  - intercepta criaturas noturnas

### Variantes de Soldados

- **Dracoguarda**
  - evolucao do Escudeiro
  - ao bloquear, gera `1 Escama`
- **Incinerador Carmesim**
  - evolucao do Lancador
  - se atacar unidade ja ferida, causa `+1`
- **Rastreador Celeste**
  - evolucao do Vigia
  - pode se mover apos revelar emboscada

### Elite

- **Paladino Draconico**
  - ignora o primeiro dano recebido a cada `Noite`

---

## Necrovaley

### Fantasia

Entidades devolvidas pelo vazio que enxergam a morte como estado puro.

### Mecanica Unica: **Retorno Perfeito**

Toda unidade derrotada, aliada ou inimiga, deixa `1 Osso`. Necrovaley pode consumir Ossos para:

- `1 Osso`: curar `1`
- `2 Ossos`: levantar um `Servo Oco`
- `4 Ossos`: reanimar uma variante derrotada com `1 Vida`

Identidade:
Necrovaley cresce com o desgaste geral da mesa. Quanto mais mortes, maior seu poder.

### Estilo de Jogo

- atricao
- reanimacao
- pressao inevitavel
- dominio noturno

### Mago Real: **O Condutor Sem Nome**

Habilidade:
Escolha um territorio. Unidades derrotadas nele nesta rodada viram Ossos dobrados.

### Soldados Base

- **Oco Marchante**
  - barato
  - ao morrer, deixa `1 Osso` extra na `Noite`
- **Arqueiro da Cripta**
  - alcance longo
  - dano menor, mas ignora cobertura leve
- **Sacerdote Funebre**
  - suporte
  - converte Ossos em cura ou invocacao

### Variantes de Soldados

- **Guardiao Sepulcral**
  - evolucao do Oco Marchante
  - volta ao campo virado ao consumir `2 Ossos`
- **Viuva de Cinzas**
  - evolucao do Arqueiro
  - se eliminar alvo, gera `1 Osso`
- **Arauto da Ultima Porta**
  - evolucao do Sacerdote
  - reanima servos em massa, mas nao elites

### Elite

- **Cavaleiro Exumado**
  - ao entrar em combate, reduz o Ataque inimigo em `1` por cada `2 Ossos` consumidos

---

## Adaptaveis

### Fantasia

Uma faccao sem forma fixa, cuja maior forca e aprender mais rapido do que o inimigo consegue responder.

### Mecanica Unica: **Mutacao Reativa**

Sempre que uma unidade Adaptavel sobrevive a um combate ou falha numa captura, recebe `1 Instinto`.

Uso de Instintos:

- `1 Instinto`: ganhar um traco temporario entre `Alcance`, `Investida` ou `Camuflagem`
- `2 Instintos`: trocar posicao com unidade aliada adjacente
- `3 Instintos`: evoluir gratuitamente uma unidade base em campo

Identidade:
Adaptaveis recompensam leitura de mesa, improviso e reposicionamento.

### Estilo de Jogo

- mobilidade
- resposta situacional
- anti-meta
- flexibilidade tatica

### Mago Real: **O Exemplo Vivo**

Habilidade:
Copie o traco basico ou a habilidade passiva de uma variante inimiga visivel ate o fim da rodada.

### Soldados Base

- **Mimetico**
  - estatisticas medianas
  - escolhe `+1 Ataque` ou `+1 Movimento` quando invocado
- **Andarilho Torsional**
  - atravessa terreno dificil sem penalidade
- **Tecelao de Reflexos**
  - suporte
  - redistribui Instintos entre aliados

### Variantes de Soldados

- **Predador Modular**
  - evolucao do Mimetico
  - escolhe traco novo no inicio de cada rodada
- **Saltador de Fenda**
  - evolucao do Andarilho
  - move entre dois territorios conectados sem ser interceptado
- **Curador Assimetrico**
  - evolucao do Tecelao
  - cura ou converte cura em `+1 Ataque`

### Elite

- **Quimera de Resposta**
  - muda entre forma ofensiva e defensiva no inicio de cada combate

---

## Sylvarion

### Fantasia

Guardioes do canto antigo da natureza, chamados para restaurar conexao e equilibrio.

### Mecanica Unica: **Canto das Raizes**

Sempre que Sylvarion controla um territorio por uma rodada completa, ele recebe `1 Raiz`.

Uso de Raizes:

- `1 Raiz`: criar cobertura viva em um territorio
- `2 Raizes`: curar uma unidade e mover outra gratuitamente
- `4 Raizes`: despertar um territorio, tornando-o hostil a inimigos

Identidade:
Sylvarion nao vence por explosao. Ele cria mapa favoravel, sustenta linha e pune invasores.

### Estilo de Jogo

- controle de mapa
- cura
- invocacoes naturais
- dominio diurno

### Mago Real: **Voz da Floresta Antiga**

Habilidade:
Desperta um territorio. Ate a proxima rodada, inimigos que entrarem nele sofrem `1` dano e perdem `1` Movimento.

### Soldados Base

- **Guardaraiz**
  - defensor territorial
  - recebe `+1 Vida` em floresta
- **Flecheiro do Bosque**
  - alcance medio
  - `Dia`: pode atacar e recuar
- **Pastor de Feras**
  - suporte invocador
  - chama criaturas diurnas neutras para seu lado

### Variantes de Soldados

- **Anciao de Casca**
  - evolucao do Guardaraiz
  - ganha Armadura em territorios despertos
- **Cantor de Espinhos**
  - evolucao do Flecheiro
  - contra-ataca a distancia uma vez por rodada
- **Vinculador Selvagem**
  - evolucao do Pastor
  - domestica criaturas diurnas e as fortalece

### Elite

- **Avatar do Bosque**
  - cada Raiz armazenada concede `+1 Vida` temporaria quando ele entra em campo

## Sistema de Variantes

Cada soldado base pode evoluir para uma de duas linhas:

- linha `Marcial`: foco em combate direto
- linha `Mistica`: foco em suporte, controle ou interacao com a mecanica unica

Regra de evolucao:

- pagar `2 Essencia` + cumprir condicao do arquétipo
- so pode haver `3` variantes por jogador no `1v1`
- no `2v2`, o limite sobe para `4`
- no `Battle Royale`, o limite permanece `3`

Melhoria de mecanica:
Limitar variantes preserva legibilidade em mesa e faz a escolha de evolucao ser mais importante.

## Tipos de Territorio

- **Santuario**: gera `+1 Essencia` no `Dia`
- **Ruina**: melhora sacrificio e cartas de vazio
- **Floresta Viva**: bonus para Sylvarion e cobertura
- **Ossario**: gera `1 Osso` gratis para Necrovaley se controlado na `Noite`
- **Pinaculo**: bonus de visao e ataque para tropas de alcance
- **Covil Draconico**: Draco Fury gera `1 Escama` adicional ao defender
- **Fenda Mutable**: Adaptaveis podem trocar um traco ao entrar
- **Nucleo Central**: vale `2` pontos de dominio e acelera fim de partida

## Vitoria

### Vitoria Primaria

- destruir os `3 Nucleos do Vazio` de um oponente
- no `2v2`, destruir os `6 Nucleos` da equipe inimiga
- no `Battle Royale`, ser o ultimo jogador com pelo menos `1 Nucleo`

### Vitoria Secundaria por Colapso

Se o limite de rodadas for atingido:

- `1v1`: vence quem tiver mais Nucleos, depois territorios, depois Essencia
- `2v2`: mesma ordem por equipe
- `Battle Royale`: vence quem tiver mais Nucleos; empate vai para eliminacoes e depois territorios

## Modos de Jogo

### 1v1 - Duelo

- `2` jogadores
- `3` Nucleos por lado
- tabuleiro padrao
- duracao alvo de `30` a `50` minutos

Regras especificas:

- cada jogador escolhe `1` faccao
- criaturas diurnas sao opcionais
- criaturas noturnas sao recomendadas
- maximo de `3` variantes em campo

Foco:
aprendizado, contrajogo, leitura de arquétipo e gestao de sacrificio.

### 2v2 - Alianca

- `4` jogadores
- `6` Nucleos por equipe, divididos em `3` por jogador
- tabuleiro expandido
- duracao alvo de `60` a `90` minutos

Regras especificas:

- cada aliado faz seu proprio turno, mas compartilha vitoria
- `1` vez por rodada, uma unidade pode receber suporte do Mago aliado adjacente
- aliados podem trocar `1 Essencia` entre si no `Dia`
- na `Noite`, aliados podem planejar emboscada conjunta no mesmo territorio

Melhoria de mecanica:
O `2v2` precisa incentivar sinergia real. Por isso, suporte cruzado e transferencia limitada de Essencia criam parceria sem remover identidade.

### Battle Royale

- `3` a `6` jogadores
- `3` Nucleos por jogador
- tabuleiro multi-zona
- duracao alvo de `90` a `150` minutos

Regras especificas:

- zona de exclusao ativa apos a rodada `3`
- a cada rodada, a borda externa colapsa
- criaturas noturnas sao obrigatorias
- aliancas sao temporarias e nao vinculantes
- o jogador com mais territorios no fim do `Dia` compra `1` carta politica

Melhoria de mecanica:
Ao inves de apenas encolher mapa, a zona de exclusao tambem corrompe territorios abandonados, fazendo o centro ficar cada vez mais valioso e perigoso.

## Cartas Taticas

Cada faccao monta um mini-deck de `8` cartas:

- `4` universais
- `4` exclusivas da faccao

Exemplos universais:

- **Marcha Forcada**: mova um grupo extra
- **Sacrificio Calculado**: gere `+1 Essencia` e compre `1` carta
- **Postura Defensiva**: reduza `1` dano em ate duas unidades
- **Concentracao Arcana**: o Mago apoia um combate adicional

Exemplos exclusivas:

- Draco Fury: **Asas sobre a Muralha**
- Necrovaley: **Chamado do Ossario**
- Adaptaveis: **Reescrever a Carne**
- Sylvarion: **A Floresta Responde**

## Balanceamento Inicial

### Draco Fury

- melhor contra burst e invasao direta
- vulneravel a controle e exilio

### Necrovaley

- melhor em partidas longas e mapas com choke points
- vulneravel a exilio de corpos e eliminacao limpa sem morte

### Adaptaveis

- melhor contra faccoes previsiveis
- vulneravel a pressao muito rapida e dano em area

### Sylvarion

- melhor em mapas de dominio territorial
- vulneravel quando forcado a abandonar posicoes cedo

## Loop de Partida Ideal

1. disputar recursos e territórios-chave no `Dia`
2. usar `Noite` para atacar, reanimar, emboscar ou explodir vantagem
3. sacrificar de forma inteligente sem quebrar seu proprio motor
4. evoluir soldados conforme a leitura do inimigo
5. pressionar Nucleos quando o arquétipo entrar em pico

## Exemplo de Composicao Inicial por Jogador

- 1 Mago Real
- 3 Nucleos do Vazio
- 4 soldados corpo a corpo
- 3 soldados de alcance
- 2 suportes
- 2 unidades flexiveis
- 1 elite reservada para meio de jogo

## Sugestoes de Expansao

- faccao adicional focada em metal e runas
- boss cooperativo controlado pelo tabuleiro
- reliquias lendarias por criatura neutra abatida
- campanha com persistencia de variantes
- draft de territorios antes da partida

## O Que Foi Melhorado em Relacao ao Nucleo

- o ciclo `Dia/Noite` agora altera economia, captura e surgimento de criaturas
- cada arquétipo recebeu uma mecanica exclusiva realmente jogavel
- soldados base foram organizados em linhas claras de evolucao
- criaturas diurnas e noturnas criam mundo vivo e variacao de ritmo
- `2v2` ganhou sinergia real entre parceiros
- `Battle Royale` ganhou centro de mapa mais disputado e colapso significativo
- sacrificio virou decisao estrategica, nao imposto automatico

## Resumo Curto das Identidades

- **Draco Fury**: sofrer, resistir e devolver melhor
- **Necrovaley**: transformar morte em inevitabilidade
- **Adaptaveis**: aprender durante a luta e trocar de forma
- **Sylvarion**: controlar mapa, curar e fazer o mundo lutar junto

