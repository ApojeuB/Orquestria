import { ApiClient } from "./frontend/services/api.js";
import { drawIntoHand, discardFromHand, recycleDiscardPile } from "./frontend/game/cards.js";
import { canRetaliate, computeAttackDamage, computeResolvedDamage, pickLowestHealthTarget } from "./frontend/game/combat.js";
import { activateFieldEffect, assignEffectSet, emitGameEvent, getActivatedEffectsForUnit, getPendingChoicesForPlayer, resolvePendingChoice, tickEffectCooldowns } from "./frontend/game/effects.js";
import { GAME_BETA_VERSION, GAME_STATE_SCHEMA, createInitialState, hydrateGameState, serializeGameState } from "./frontend/game/state.js";
import { resolveSkillDefinition } from "./frontend/game/skills.js";
import { sanitizeRoomClient } from "./frontend/online/auth.js";

const factionDefinitions = {
  draco: {
    id: "draco",
    name: "Draco Fury",
    css: "draco",
    lore: "A furia que aprendeu a proteger.",
    mechanicName: "Sistema Draconico Expandido",
    mechanicSummary: "Gemas draconicas surgem por ataque, abate e comando. A Furia so desperta quando o comandante chama a linhagem certa para a guerra.",
    resource: "Gemas",
    mage: { name: "Draco Aegis", description: "Protege sobreviventes e fortalece a linha." },
    bases: [
      {
        name: "Escudeiro Escamado",
        stats: { attack: 1, health: 5, range: 1, move: 1 },
        passive: "No Dia recebe +1 armadura.",
        variants: [
          { name: "Dracoguarda", path: "Marcial", stats: { attack: 2, health: 6, range: 1, move: 1 }, passive: "Ao bloquear, gera 1 Escama." },
          { name: "Bastiao Rubro", path: "Mistica", stats: { attack: 1, health: 7, range: 1, move: 1 }, passive: "Aliados adjacentes recebem -1 dano a Noite." },
        ],
      },
      {
        name: "Lancador de Brasas",
        stats: { attack: 2, health: 3, range: 2, move: 1 },
        passive: "Aplica queimadura leve em alvos feridos.",
        variants: [
          { name: "Incinerador Carmesim", path: "Marcial", stats: { attack: 3, health: 4, range: 2, move: 1 }, passive: "Se atacar alvo ferido, causa +1 dano." },
          { name: "Arauto da Brasa", path: "Mistica", stats: { attack: 2, health: 4, range: 3, move: 1 }, passive: "Sua primeira magia ofensiva noturna custa menos." },
        ],
      },
      {
        name: "Vigia Alado",
        stats: { attack: 2, health: 4, range: 1, move: 2 },
        passive: "Intercepta criaturas noturnas.",
        variants: [
          { name: "Rastreador Celeste", path: "Marcial", stats: { attack: 3, health: 4, range: 1, move: 3 }, passive: "Pode se mover apos revelar emboscada." },
          { name: "Sentinela do Eclipse", path: "Mistica", stats: { attack: 2, health: 5, range: 2, move: 2 }, passive: "Diurno: concede visao e captura facilitada." },
        ],
      },
    ],
    elite: "Paladino Draconico",
  },
  necro: {
    id: "necro",
    name: "Necrovaley",
    css: "necro",
    lore: "A vida que nasce da morte.",
    mechanicName: "Eco da Morte",
    mechanicSummary: "Toda morte deixa Ossos e Ecos. Necrovaley invoca formas profanas e corrompe o campo conforme a partida se arrasta.",
    resource: "Ossos",
    mage: { name: "O Condutor Sem Nome", description: "Marca o territorio onde a morte gera abundancia." },
    bases: [
      {
        name: "Oco Marchante",
        stats: { attack: 1, health: 4, range: 1, move: 1 },
        passive: "Ao morrer a Noite, deixa 1 Osso extra.",
        variants: [
          { name: "Guardiao Sepulcral", path: "Marcial", stats: { attack: 2, health: 5, range: 1, move: 1 }, passive: "Pode retornar com 1 vida ao consumir 2 Ossos." },
          { name: "Portador da Lapide", path: "Mistica", stats: { attack: 1, health: 5, range: 1, move: 1 }, passive: "Sua morte enfraquece inimigos adjacentes." },
        ],
      },
      {
        name: "Arqueiro da Cripta",
        stats: { attack: 2, health: 3, range: 3, move: 1 },
        passive: "Ignora cobertura leve.",
        variants: [
          { name: "Viuva de Cinzas", path: "Marcial", stats: { attack: 3, health: 3, range: 3, move: 1 }, passive: "Se eliminar um alvo, gera 1 Osso." },
          { name: "Corista do Vazio", path: "Mistica", stats: { attack: 2, health: 4, range: 3, move: 1 }, passive: "Aplica maldicao e reduz cura inimiga." },
        ],
      },
      {
        name: "Sacerdote Funebre",
        stats: { attack: 1, health: 4, range: 1, move: 1 },
        passive: "Converte Ossos em cura ou servos.",
        variants: [
          { name: "Arauto da Ultima Porta", path: "Marcial", stats: { attack: 2, health: 4, range: 1, move: 1 }, passive: "Reanima servos em massa, mas nao elites." },
          { name: "Liturgista Oco", path: "Mistica", stats: { attack: 1, health: 5, range: 2, move: 1 }, passive: "Dobra a cura gerada por Ossos." },
        ],
      },
    ],
    elite: "Cavaleiro Exumado",
  },
  adapt: {
    id: "adapt",
    name: "Adaptaveis",
    css: "adapt",
    lore: "Aqueles que se tornam.",
    mechanicName: "Evolucao Controlada",
    mechanicSummary: "Instintos agora obedecem uma cadeia adaptativa. Sem comandante, nao ha mutacao; excesso de mudanca cobra um preco.",
    resource: "Instintos",
    mage: { name: "O Exemplo Vivo", description: "Copia tracos de variantes visiveis." },
    bases: [
      {
        name: "Mimetico",
        stats: { attack: 2, health: 4, range: 1, move: 1 },
        passive: "Escolhe +1 ataque ou +1 movimento quando invocado.",
        variants: [
          { name: "Predador Modular", path: "Marcial", stats: { attack: 3, health: 4, range: 1, move: 2 }, passive: "Escolhe novo traco no inicio da rodada." },
          { name: "Eco de Pele", path: "Mistica", stats: { attack: 2, health: 5, range: 2, move: 2 }, passive: "Copia bonus do territorio." },
        ],
      },
      {
        name: "Andarilho Torsional",
        stats: { attack: 2, health: 3, range: 1, move: 2 },
        passive: "Atravessa terreno dificil sem penalidade.",
        variants: [
          { name: "Saltador de Fenda", path: "Marcial", stats: { attack: 3, health: 3, range: 1, move: 3 }, passive: "Salta entre territorios conectados sem ser interceptado." },
          { name: "Cartografo Vivo", path: "Mistica", stats: { attack: 1, health: 4, range: 2, move: 2 }, passive: "Ao entrar em terreno neutro, gera 1 Instinto." },
        ],
      },
      {
        name: "Tecelao de Reflexos",
        stats: { attack: 1, health: 4, range: 2, move: 1 },
        passive: "Redistribui Instintos entre aliados.",
        variants: [
          { name: "Curador Assimetrico", path: "Marcial", stats: { attack: 2, health: 4, range: 2, move: 1 }, passive: "Converte cura em +1 ataque temporario." },
          { name: "Regente Fluido", path: "Mistica", stats: { attack: 1, health: 5, range: 3, move: 1 }, passive: "Troca de lugar com um aliado adjacente sem custo." },
        ],
      },
    ],
    elite: "Quimera de Resposta",
  },
  sylvarion: {
    id: "sylvarion",
    name: "Sylvarion",
    css: "sylvarion",
    lore: "O canto antigo das raizes.",
    mechanicName: "Ciclo Natural",
    mechanicSummary: "Atacar, defender e permanecer moldam crescimento. Sylvarion domina pelo territorio vivo, despertar ancestral e espirito da floresta.",
    resource: "Raizes",
    mage: { name: "Voz da Floresta Antiga", description: "Desperta o solo e pune invasores." },
    bases: [
      {
        name: "Guardaraiz",
        stats: { attack: 1, health: 5, range: 1, move: 1 },
        passive: "Recebe +1 vida em floresta.",
        variants: [
          { name: "Anciao de Casca", path: "Marcial", stats: { attack: 2, health: 6, range: 1, move: 1 }, passive: "Ganha armadura em territorios despertos." },
          { name: "Muralha Verdejante", path: "Mistica", stats: { attack: 1, health: 7, range: 1, move: 1 }, passive: "Expande cobertura viva para aliados adjacentes." },
        ],
      },
      {
        name: "Flecheiro do Bosque",
        stats: { attack: 2, health: 3, range: 2, move: 1 },
        passive: "Dia: pode atacar e recuar.",
        variants: [
          { name: "Cantor de Espinhos", path: "Marcial", stats: { attack: 3, health: 3, range: 2, move: 1 }, passive: "Contra-ataca a distancia uma vez por rodada." },
          { name: "Arauto da Seiva", path: "Mistica", stats: { attack: 2, health: 4, range: 3, move: 1 }, passive: "Seu ataque cura um aliado proximo no Dia." },
        ],
      },
      {
        name: "Pastor de Feras",
        stats: { attack: 1, health: 4, range: 1, move: 1 },
        passive: "Atrai criaturas diurnas neutras.",
        variants: [
          { name: "Vinculador Selvagem", path: "Marcial", stats: { attack: 2, health: 5, range: 1, move: 1 }, passive: "Domestica criaturas diurnas e fortalece seu dano." },
          { name: "Corifeu das Vinhas", path: "Mistica", stats: { attack: 1, health: 5, range: 2, move: 1 }, passive: "Cria raizes ao terminar turno em territorio controlado." },
        ],
      },
    ],
    elite: "Avatar do Bosque",
  },
};

const terrainCycle = ["sanctuary", "forest", "ossuary", "pinnacle", "drake", "mutable", "center"];
const terrainNames = {
  sanctuary: "Santuario",
  forest: "Floresta Viva",
  ossuary: "Ossario",
  pinnacle: "Pinaculo",
  drake: "Covil Draconico",
  mutable: "Fenda Mutavel",
  center: "Nucleo Central",
};

const eventsByCycle = {
  day: [
    { name: "Sol Alto", text: "Unidades que nao lutaram recuperam 1 de vida." },
    { name: "Colheita Arcana", text: "Territorios de recurso rendem +1 Essencia adicional." },
    { name: "Vento Claro", text: "Atiradores podem recuar apos atacar." },
  ],
  night: [
    { name: "Eclipse Parcial", text: "Apoio de magos fica restrito ao territorio atual." },
    { name: "Uivo do Vazio", text: "Criaturas noturnas emergem nas bordas." },
    { name: "Sangue Frio", text: "Toda derrota deixa um marcador residual." },
  ],
};

const creatures = {
  day: [
    { name: "Cervo de Lumia", attack: 0, health: 3, move: 1, bonus: "Escolta: +2 Essencia." },
    { name: "Falcao Solar", attack: 1, health: 2, move: 2, bonus: "Concede visao e evita emboscada." },
    { name: "Guardiao de Musgo", attack: 2, health: 5, move: 1, bonus: "Defende florestas adjacentes." },
    { name: "Serpe de Cristal", attack: 2, health: 4, move: 2, bonus: "Melhora deslocamento em linha." },
  ],
  night: [
    { name: "Lobo do Eco", attack: 2, health: 3, move: 2, bonus: "Persegue o exercito enfraquecido." },
    { name: "Mariposa do Eclipse", attack: 1, health: 2, move: 2, bonus: "Reduz custo da primeira magia noturna." },
    { name: "Ceifador Oco", attack: 3, health: 4, move: 1, bonus: "Cresce ao recolher mortes." },
    { name: "Draco Sombrio Jovem", attack: 4, health: 6, move: 2, bonus: "Mini-chefe noturno de rodada longa." },
  ],
};

const modeDefinitions = {
  duel: { id: "duel", label: "1v1 - Duelo", boardSize: 5, playerCount: 2, description: "Precisao tatica e mapa compacto.", turnOrder: [0, 1], resourcesPerTurn: 2 },
  alliance: { id: "alliance", label: "2v2 - Alianca", boardSize: 6, playerCount: 4, description: "Duplas se alternam e combinam ataques.", turnOrder: [0, 2, 1, 3], resourcesPerTurn: 2 },
  royale: { id: "royale", label: "Battle Royale", boardSize: 7, playerCount: 4, description: "Mapa maior, zona de exclusao e politica.", turnOrder: [0, 1, 2, 3], resourcesPerTurn: 2 },
};

const tacticalCardDefinitions = {
  universal: [
    { id: "marcha-forcada", name: "Marcha Forcada", text: "Mova um grupo extra: renova o movimento de uma unidade aliada.", type: "tempo" },
    { id: "sacrificio-calculado", name: "Sacrificio Calculado", text: "Gere +1 Essencia e compre 1 carta.", type: "economia" },
    { id: "postura-defensiva", name: "Postura Defensiva", text: "Reduz 1 dano nas proximas duas defesas aliadas.", type: "defesa" },
    { id: "concentracao-arcana", name: "Concentracao Arcana", text: "O Mago pode usar a habilidade novamente nesta rodada.", type: "magia" },
  ],
  draco: [
    { id: "asas-sobre-a-muralha", name: "Asas sobre a Muralha", text: "Gere 1 Gema Ferrifera e 1 Aurea; a linha de frente recupera 1 vida.", type: "faccao" },
    { id: "brasa-dominante", name: "Brasa Dominante", text: "A primeira unidade Draco a atacar nesta rodada causa +1 dano.", type: "faccao" },
    { id: "voo-tempestario", name: "Voo Tempestario", text: "Duas unidades Draco ganham +1 movimento nesta rodada.", type: "faccao" },
    { id: "legado-abissal", name: "Legado Abissal", text: "Gere 1 Gema Abissal e enfraqueça um inimigo em -1 ataque.", type: "faccao" },
  ],
  necro: [
    { id: "chamado-do-ossario", name: "Chamado do Ossario", text: "Gere 2 Ecos da Morte e convoque um Servo Oco se houver espaco.", type: "faccao" },
    { id: "forma-profana", name: "Forma Profana", text: "Uma unidade Necro recebe +1 ataque ou +1 alcance até o fim da rodada.", type: "faccao" },
    { id: "presenca-tumular", name: "Presenca Tumular", text: "Aumenta em 1 a Presenca do Vazio e corrói um territorio marcado.", type: "faccao" },
    { id: "eco-inevitavel", name: "Eco Inevitavel", text: "Recicle 1 carta do descarte e compre 1 carta.", type: "faccao" },
  ],
  adapt: [
    { id: "reescrever-a-carne", name: "Reescrever a Carne", text: "Uma unidade aliada ganha +1 etapa adaptativa e remove 1 Sobrecarga.", type: "faccao" },
    { id: "espelho-de-combate", name: "Espelho de Combate", text: "Uma unidade Adaptavel copia a defesa inimiga reduzida.", type: "faccao" },
    { id: "cadeia-instintiva", name: "Cadeia Instintiva", text: "Duas unidades ganham +1 etapa de Cadeia Adaptativa.", type: "faccao" },
    { id: "sobrevivencia-bruta", name: "Sobrevivencia Bruta", text: "Recupere 2 de vida em uma unidade e aprenda resistencia.", type: "faccao" },
  ],
  sylvarion: [
    { id: "a-floresta-responde", name: "A Floresta Responde", text: "Desperte um territorio aliado e gere 2 de Crescimento distribuido.", type: "faccao" },
    { id: "seiva-perene", name: "Seiva Perene", text: "Ganhe 2 de Espirito da Floresta.", type: "faccao" },
    { id: "ciclo-sereno", name: "Ciclo Sereno", text: "Duas unidades que permaneceram recebem +1 Crescimento.", type: "faccao" },
    { id: "vinhas-da-fronteira", name: "Vinhas da Fronteira", text: "Inimigos em territorio desperto sofrem 1 dano.", type: "faccao" },
  ],
};

const mageSkillDefinitions = {
  draco: {
    principal: [
      { id: "legado-fornalha", name: "Legado da Fornalha", description: "Uma vez por partida: gere 1 Gema Ignea e 1 Aurea, depois desperte a Furia por 1 turno." },
      { id: "voo-interceptacao", name: "Voo de Interceptacao", description: "Uma vez por partida: duas unidades draconicas recuperam movimento e ganham +1 movimento." },
      { id: "escama-imperial", name: "Escama Imperial", description: "Uma vez por partida: cure 2 e conceda guarda draconica a ate duas unidades." },
    ],
    minor: [
      { id: "sangue-braseiro", name: "Sangue Braseiro", description: "Comece a partida com 1 Gema Ferrifera." },
      { id: "escama-de-guerra", name: "Escama de Guerra", description: "A primeira unidade aliada que sobreviver com 1 de vida por rodada gera 1 Gema extra." },
    ],
  },
  necro: {
    principal: [
      { id: "liturgia-restante", name: "Liturgia do Restante", description: "Uma vez por partida: ganhe 2 Ecos e marque o territorio do Mago." },
      { id: "camara-profana", name: "Camara Profana", description: "Uma vez por partida: convoque um Servo Oco fortalecido." },
      { id: "vazio-persistente", name: "Vazio Persistente", description: "Uma vez por partida: +2 Presenca do Vazio e +1 Corrupcao." },
    ],
    minor: [
      { id: "eco-ampliado", name: "Eco Ampliado", description: "A primeira morte da rodada gera +1 Eco adicional." },
      { id: "lodo-tumular", name: "Lodo Tumular", description: "Comece com 1 Eco da Morte." },
    ],
  },
  adapt: {
    principal: [
      { id: "instinto-primario", name: "Instinto Primario", description: "Uma vez por partida: duas unidades recebem +1 etapa adaptativa." },
      { id: "aprendizado-cruel", name: "Aprendizado Cruel", description: "Uma vez por partida: todas as unidades aprendem Resistencia ate o fim da rodada." },
      { id: "mutacao-estavel", name: "Mutacao Estavel", description: "Uma vez por partida: remova Sobrecarga e cure 2 em ate duas unidades." },
    ],
    minor: [
      { id: "cadeia-aberta", name: "Cadeia Aberta", description: "Comece com uma unidade base em etapa 1 da Cadeia Adaptativa." },
      { id: "sobrecarga-fria", name: "Sobrecarga Fria", description: "A primeira Sobrecarga da rodada nao causa dano." },
    ],
  },
  sylvarion: {
    principal: [
      { id: "raiz-fundadora", name: "Raiz Fundadora", description: "Uma vez por partida: ganhe 2 Espirito e desperte um territorio aliado." },
      { id: "respiracao-bosque", name: "Respiracao do Bosque", description: "Uma vez por partida: ate duas unidades recebem +2 Crescimento e 1 cura." },
      { id: "memoria-verde", name: "Memoria Verde", description: "Uma vez por partida: recupere 3 de vida distribuida e ganhe 1 Espirito." },
    ],
    minor: [
      { id: "semente-antiga", name: "Semente Antiga", description: "Comece com 1 Espirito da Floresta." },
      { id: "raiz-imovel", name: "Raiz Imovel", description: "A primeira unidade que Fortificar por rodada ganha +1 Crescimento extra." },
    ],
  },
};

const grimoireDefinitions = {
  universal: [
    { id: "arcane-bolt", name: "Raio Arcano", text: "Cause 2 de dano a uma unidade inimiga.", type: "spell", cost: 2, target: "enemy-unit" },
    { id: "ward-thread", name: "Fio de Guarda", text: "Conceda guarda e +1 de vida a uma unidade aliada.", type: "spell", cost: 2, target: "ally-unit" },
  ],
  draco: [
    { id: "inferno-sigil", name: "Sigilo do Inferno", text: "Uma unidade Draco entra em Furia e recebe +1 ataque.", type: "spell", cost: 3, target: "ally-unit" },
    { id: "golden-command", name: "Comando Aureo", text: "Recupere o movimento de um aliado e gere 1 Essencia.", type: "spell", cost: 2, target: "ally-unit" },
  ],
  necro: [
    { id: "grave-pull", name: "Puxao Funebre", text: "Ganhe 2 Ecos e enfraqueça 1 inimigo em -1 ataque.", type: "spell", cost: 2, target: "enemy-unit" },
    { id: "void-rite", name: "Rito do Vazio", text: "Corrompa um territorio e cure 1 aliado.", type: "spell", cost: 3, target: "owned-tile" },
  ],
  adapt: [
    { id: "mutable-copy", name: "Copia Mutavel", text: "Uma unidade aliada ganha +1 etapa adaptativa e aprende resistencia.", type: "spell", cost: 2, target: "ally-unit" },
    { id: "counter-schema", name: "Esquema de Contra", text: "Reduza 1 ataque de um inimigo e ganhe 1 XP de Mago.", type: "spell", cost: 2, target: "enemy-unit" },
  ],
  sylvarion: [
    { id: "root-snare", name: "Laco de Raizes", text: "Plante uma armadilha em um territorio aliado.", type: "spell", cost: 2, target: "owned-tile" },
    { id: "ancestral-bloom", name: "Florescer Ancestral", text: "Uma unidade aliada recebe +2 crescimento e 1 cura.", type: "spell", cost: 3, target: "ally-unit" },
  ],
};

const magePerkDefinitions = {
  "tempo-arcano": {
    id: "tempo-arcano",
    name: "Tempo Arcano",
    description: "Comece cada Dia comprando 1 spell extra do grimorio.",
  },
  "mente-tatica": {
    id: "mente-tatica",
    name: "Mente Tatica",
    description: "Seu limite de cartas taticas por turno aumenta para 2.",
  },
  "reserva-vital": {
    id: "reserva-vital",
    name: "Reserva Vital",
    description: "O Mago ganha +2 de vida maxima e se cura 1 ao subir de nivel.",
  },
};

const mageBuildDefinitions = {
  vanguard: {
    id: "vanguard",
    name: "Vanguarda Arcana",
    climaxWindow: "early",
    description: "Build generica de abertura. Comeca com pressao, 1 Essencia extra e avanco veloz.",
  },
  engine: {
    id: "engine",
    name: "Convergencia Tatica",
    climaxWindow: "mid",
    description: "Build generica de meio de jogo. Cresce com captura, evolucao e controle de espaco.",
  },
  cataclysm: {
    id: "cataclysm",
    name: "Cataclismo Tardio",
    climaxWindow: "late",
    description: "Build generica de fim de jogo. Acumula valor e explode quando o mapa ja esta aberto.",
  },
  mirror: {
    id: "mirror",
    name: "Espelho de Leitura",
    climaxWindow: "adaptive",
    description: "Build generica de contrajogo. Observa o oponente e adapta o auge para o melhor timing.",
  },
};

const mageItemDefinitions = {
  "pulseira-ritual": {
    id: "pulseira-ritual",
    name: "Pulseira Ritual",
    description: "Uso unico: ganhe 2 Essencia e compre 1 carta tatica.",
  },
  "selo-da-ruptura": {
    id: "selo-da-ruptura",
    name: "Selo da Ruptura",
    description: "Uso unico: reduz 1 de ataque do inimigo mais forte e abre espaco para pressionar.",
  },
  "totem-de-marcha": {
    id: "totem-de-marcha",
    name: "Totem de Marcha",
    description: "Uso unico: ate duas unidades aliadas recuperam movimento e recebem +1 movimento.",
  },
  "frasco-de-eco": {
    id: "frasco-de-eco",
    name: "Frasco de Eco",
    description: "Uso unico: concede 1 Essencia e reforca o recurso central da faccao.",
  },
};

const mageFamiliarDefinitions = {
  "escriba-aurico": {
    id: "escriba-aurico",
    name: "Escriba Aurico",
    sprite: "A-01",
    description: "Conselheiro de ritmo e economia. Ele aponta quando o deck esta pronto para crescer.",
    burstText: "Uso unico: compra 1 carta, concede 1 Essencia e anuncia a melhor janela de pressao.",
  },
  "raposa-de-orvalho": {
    id: "raposa-de-orvalho",
    name: "Raposa de Orvalho",
    sprite: "B-02",
    description: "Guia de posicionamento. Ajuda a escolher recuos, avancos e trocas seguras.",
    burstText: "Uso unico: cura 1 as duas unidades aliadas mais feridas e concede +1 movimento.",
  },
  "corvo-do-vazio": {
    id: "corvo-do-vazio",
    name: "Corvo do Vazio",
    sprite: "C-03",
    description: "Observador de brechas. Le linhas inimigas, cristais expostos e momentos de colapso.",
    burstText: "Uso unico: enfraquece o inimigo mais forte e gera 1 recurso de faccao.",
  },
};

const neutralRegistry = {};
const state = createInitialState(modeDefinitions.duel);
const api = new ApiClient();

const modeSelect = document.getElementById("mode-select");
const playerConfigsEl = document.getElementById("player-configs");
const playerTemplate = document.getElementById("player-config-template");
const startButton = document.getElementById("start-game");
const endTurnButton = document.getElementById("end-turn");
const authPanelEl = document.getElementById("auth-panel");
const roomPanelEl = document.getElementById("room-panel");
const boosterPanelEl = document.getElementById("booster-panel");
const boardEl = document.getElementById("board");
const battleLogEl = document.getElementById("battle-log");
const selectionCardEl = document.getElementById("selection-card");
const activePlayerCardEl = document.getElementById("active-player-card");
const handPanelEl = document.getElementById("hand-panel");
const cycleLabelEl = document.getElementById("cycle-label");
const roundLabelEl = document.getElementById("round-label");
const turnLabelEl = document.getElementById("turn-label");
const eventLabelEl = document.getElementById("event-label");
const factionSummaryEl = document.getElementById("faction-summary");
const boardTitleEl = document.getElementById("board-title");

const effectHelpers = {
  getPlayer,
  getUnitById,
  getTileById,
  allUnitsOnBoard,
  livingFieldUnits,
  allEnemyUnits,
  createTrap(player, tileId, trapConfig) {
    return createUnit(player, "trap", trapConfig.name, { attack: 0, health: 1, range: 0, move: 0 }, tileId, false, {
      passive: trapConfig.passive,
      effectSetId: trapConfig.effectSetId,
      suppressEffectEntry: true,
      trapArmed: true,
    });
  },
  getTileName(tileId) {
    const tile = getTileById(tileId);
    return tile ? terrainNames[tile.terrain] : "territorio";
  },
  pushLog,
  gainFactionResource,
  syncFactionResource,
  checkUnitDeath,
};

function init() {
  renderFactionSummary();
  populateModes();
  renderPlayerConfigs();
  startButton.addEventListener("click", startGame);
  endTurnButton.addEventListener("click", async () => endTurn());
  document.getElementById("clear-log").addEventListener("click", () => {
    state.log = [];
    renderLog();
  });
  modeSelect.addEventListener("change", () => {
    state.mode = modeDefinitions[modeSelect.value];
    renderPlayerConfigs();
  });
  bootOnline();
  startGame();
}

function renderFactionSummary() {
  factionSummaryEl.innerHTML = Object.values(factionDefinitions).map((faction) => `
    <article class="faction-card ${faction.css}">
      <p class="eyebrow">${faction.resource}</p>
      <h3>${faction.name}</h3>
      <p>${faction.lore}</p>
      <ul>
        <li><strong>${faction.mechanicName}:</strong> ${faction.mechanicSummary}</li>
        <li><strong>Mago:</strong> ${faction.mage.name}</li>
        <li><strong>Elite:</strong> ${faction.elite}</li>
      </ul>
    </article>
  `).join("");
  boardTitleEl.textContent = `Mapa Tatico • beta ${GAME_BETA_VERSION} • schema ${GAME_STATE_SCHEMA}`;
}

function populateModes() {
  modeSelect.innerHTML = Object.values(modeDefinitions)
    .map((mode) => `<option value="${mode.id}">${mode.label}</option>`)
    .join("");
  modeSelect.value = state.mode.id;
}

function renderPlayerConfigs() {
  const mode = modeDefinitions[modeSelect.value];
  state.preGameDrafts = [];
  playerConfigsEl.innerHTML = "";
  for (let i = 0; i < mode.playerCount; i += 1) {
    const fragment = playerTemplate.content.cloneNode(true);
    fragment.querySelector(".player-index").textContent = i + 1;
    const configEl = fragment.querySelector(".player-config");
    const select = fragment.querySelector(".faction-select");
    select.innerHTML = Object.values(factionDefinitions)
      .map((faction) => `<option value="${faction.id}">${faction.name}</option>`)
      .join("");
    select.value = Object.keys(factionDefinitions)[i % Object.keys(factionDefinitions).length];
      const buildSelect = configEl.querySelector(".mage-build-select");
      buildSelect.innerHTML = Object.values(mageBuildDefinitions)
        .map((build) => `<option value="${build.id}">${build.name}</option>`)
        .join("");
      buildSelect.value = Object.keys(mageBuildDefinitions)[i % Object.keys(mageBuildDefinitions).length];
      const itemSelect = configEl.querySelector(".mage-item-select");
      itemSelect.innerHTML = Object.values(mageItemDefinitions)
        .map((item) => `<option value="${item.id}">${item.name}</option>`)
        .join("");
      itemSelect.value = Object.keys(mageItemDefinitions)[i % Object.keys(mageItemDefinitions).length];
      const familiarSelect = configEl.querySelector(".mage-familiar-select");
      familiarSelect.innerHTML = Object.values(mageFamiliarDefinitions)
        .map((familiar) => `<option value="${familiar.id}">${familiar.name} • sprite ${familiar.sprite}</option>`)
        .join("");
      familiarSelect.value = Object.keys(mageFamiliarDefinitions)[i % Object.keys(mageFamiliarDefinitions).length];
      state.preGameDrafts[i] = randomTerrainDraft();
      renderTerrainDraftPreview(configEl, i);
    configEl.querySelector(".reroll-terrains").addEventListener("click", () => {
      state.preGameDrafts[i] = randomTerrainDraft();
      renderTerrainDraftPreview(configEl, i);
    });
    setupSkillSelects(configEl, select.value);
    select.addEventListener("change", () => {
      setupSkillSelects(configEl, select.value);
    });
    playerConfigsEl.appendChild(fragment);
  }
}

function renderTerrainDraftPreview(configEl, index) {
  configEl.querySelector(".terrain-draft-preview").innerHTML = state.preGameDrafts[index]
    .map((terrain) => `<span class="pill">${terrainNames[terrain]}</span>`)
    .join("");
}

function randomTerrainDraft() {
  return shuffle(terrainCycle.filter((terrain) => terrain !== "center")).slice(0, 3);
}

function setupSkillSelects(configEl, factionId) {
  const principalSelect = configEl.querySelector(".principal-skill-select");
  principalSelect.innerHTML = mageSkillDefinitions[factionId].principal
      .map((skill) => `<option value="${skill.id}">${skill.name}</option>`)
      .join("");
}

function startGame() {
  state.mode = modeDefinitions[modeSelect.value];
  state.cycle = "day";
  state.round = 1;
  state.turnCursor = 0;
  state.selectedTileId = null;
  state.selectedUnitId = null;
  state.log = [];
  state.lastEvent = null;
  state.neutralSeed = 0;
  state.effectState = { pendingChoices: [], eventLog: [], nextDecisionId: 1 };
  Object.keys(neutralRegistry).forEach((key) => delete neutralRegistry[key]);
  resetTurnState();

  const playerConfigEls = [...document.querySelectorAll(".player-config")];
    state.players = playerConfigEls.map((configEl, index) => createPlayer(
      index,
      configEl.querySelector(".faction-select").value,
      state.mode,
      {
        build: configEl.querySelector(".mage-build-select").value,
        principal: configEl.querySelector(".principal-skill-select").value,
        item: configEl.querySelector(".mage-item-select").value,
        familiar: configEl.querySelector(".mage-familiar-select").value,
        terrainDraft: [...state.preGameDrafts[index]],
      },
    ));
  state.eventDecks = buildEventDecks();
  state.board = createBoard(state.mode.boardSize, state.players);
  placeStartingForces();
  applyProfileRelic();
  state.players.forEach(applyStartingSkills);
  state.players.forEach(syncFactionResource);
  state.players.forEach((player) => drawCards(player, 3));
  state.players.forEach((player) => drawSpells(player, 2));
  state.players.forEach((player) => { player.sacrificeDone = false; });
  resetSkillRoundFlags();
  applyRoundIncome(true);
  refreshPeakMoments();
  state.players.forEach(evaluateClimaxWindow);
  pushLog("O campo foi moldado. O Dia comeca e os Magos assumem suas posicoes.");
  if (currentPlayer()) emitGameEvent(state, { type: "TURN_STARTED", playerId: currentPlayer().id }, effectHelpers);
  emitFamiliarHint(currentPlayer());
  render();
}

function createPlayer(index, factionId, mode, equippedSkills) {
  const faction = factionDefinitions[factionId];
  const team = mode.id === "alliance" ? (index < 2 ? 1 : 2) : index + 1;
  const build = mageBuildDefinitions[equippedSkills.build];
  const defaultMinor = mageSkillDefinitions[factionId].minor[0]?.id || null;
  return {
    id: index + 1,
    name: `Jogador ${index + 1}`,
    factionId,
    faction,
    team,
    essence: 4,
    maxUnits: mode.id === "royale" ? 7 : 8,
    cores: 3,
    factionResource: 0,
    units: [],
    deck: buildTacticalDeck(factionId),
    hand: [],
    discard: [],
    grimoireDeck: buildSpellbook(factionId),
    grimoireHand: [],
    grimoireDiscard: [],
    eliminations: 0,
    alive: true,
    captureProgress: 0,
    sacrificeDone: false,
    terrainDraft: equippedSkills.terrainDraft,
    build: {
      id: build.id,
      name: build.name,
      climaxWindow: build.climaxWindow,
      description: build.description,
      climaxReady: false,
      climaxReason: "",
      climaxTriggered: false,
      genericTestEffect: null,
    },
    skills: {
      build: equippedSkills.build,
      principal: equippedSkills.principal,
      minor: defaultMinor,
      principalUsed: false,
      roundFlags: {},
    },
    item: {
      id: equippedSkills.item,
      used: false,
    },
    familiar: {
      id: equippedSkills.familiar,
      used: false,
      hint: null,
      lastHintKey: null,
    },
    mageProgress: {
      xp: 0,
      level: 1,
      unspent: 0,
      perks: [],
    },
    special: {
      dracoGems: { igneo: 0, tempestario: 0, ferrifero: 0, aureo: 0, abissal: 0 },
      furyActive: false,
      furyTurns: 0,
      deathEchoes: 0,
      voidPresence: 0,
      corruption: 0,
      spirit: 0,
      breachBonus: 0,
      peakMoments: [],
    },
  };
}

function createBoard(size, players) {
  const tiles = [];
  const draftPlacements = buildDraftPlacements(size, players);
  const remainingPool = shuffle(players.flatMap((player) => player.terrainDraft));
  let terrainIndex = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const placementKey = `${x}-${y}`;
      let terrain = draftPlacements[placementKey];
      if (!terrain) {
        terrain = x === Math.floor(size / 2) && y === Math.floor(size / 2)
          ? "center"
          : remainingPool.shift() || terrainCycle[terrainIndex++ % terrainCycle.length];
      }
      tiles.push({ id: `${x}-${y}`, x, y, terrain, ownerId: null, awakenedBy: null, markedBy: null, crystalPressure: 0, units: [] });
    }
  }
  return tiles;
}

function buildDraftPlacements(size, players) {
  const placements = {};
  const anchorsByPlayers = {
    2: [
      [[0, 0], [1, 0], [0, 1]],
      [[size - 1, size - 1], [size - 2, size - 1], [size - 1, size - 2]],
    ],
    4: [
      [[0, 0], [1, 0], [0, 1]],
      [[size - 1, size - 1], [size - 2, size - 1], [size - 1, size - 2]],
      [[size - 1, 0], [size - 2, 0], [size - 1, 1]],
      [[0, size - 1], [1, size - 1], [0, size - 2]],
    ],
  };
  const anchors = anchorsByPlayers[players.length] || anchorsByPlayers[2];
  players.forEach((player, index) => {
    const coords = anchors[index] || anchors[0];
    coords.forEach(([x, y], terrainIndex) => {
      placements[`${x}-${y}`] = player.terrainDraft[terrainIndex];
    });
  });
  return placements;
}

function buildTacticalDeck(factionId) {
  return shuffle([
    ...tacticalCardDefinitions.universal.map((card) => ({ ...card, ownerFaction: factionId })),
    ...tacticalCardDefinitions[factionId].map((card) => ({ ...card, ownerFaction: factionId })),
  ]).map((card, index) => ({ ...card, instanceId: `${factionId}-${card.id}-${index}-${Math.random().toString(16).slice(2, 5)}` }));
}

function buildSpellbook(factionId) {
  return shuffle([
    ...grimoireDefinitions.universal.map((card) => ({ ...card, ownerFaction: factionId })),
    ...grimoireDefinitions[factionId].map((card) => ({ ...card, ownerFaction: factionId })),
  ]).map((card, index) => ({ ...card, instanceId: `grim-${factionId}-${card.id}-${index}-${Math.random().toString(16).slice(2, 5)}` }));
}

function buildEventDecks() {
  return {
    day: shuffle(eventsByCycle.day.map((event, index) => ({ ...event, instanceId: `day-${index}` }))),
    night: shuffle(eventsByCycle.night.map((event, index) => ({ ...event, instanceId: `night-${index}` }))),
    dayDiscard: [],
    nightDiscard: [],
  };
}

function getSkillDefinition(player, slot) {
  return resolveSkillDefinition(player, slot, mageSkillDefinitions);
}

function getItemDefinition(player) {
  return mageItemDefinitions[player.item?.id] || null;
}

function getFamiliarDefinition(player) {
  return mageFamiliarDefinitions[player.familiar?.id] || null;
}

function buildClimaxLabel(window) {
  if (window === "early") return "Inicio";
  if (window === "mid") return "Meio";
  if (window === "late") return "Fim";
  return "Adaptativo";
}

function updateFamiliarHint(player) {
  if (!player || player.familiar.used) {
    if (player?.familiar) player.familiar.hint = null;
    return;
  }
  const enemyReference = state.players.find((other) => other.id !== player.id && other.alive) || null;
  const territoryCount = controlledTerritories(player);
  const climaxText = player.build.climaxReady
    ? `Sua janela de clímax esta aberta: ${player.build.climaxReason || "aproveite suas mecanicas agora"}.`
    : `Seu clímax ideal e ${buildClimaxLabel(player.build.climaxWindow)} de jogo.`;
  let hint = climaxText;
  if (player.factionId === "draco") hint = `${climaxText} Draco Fury cresce melhor quando transforma trocas em Gemas e prepara a Furia no meio do mapa.`;
  if (player.factionId === "necro") hint = `${climaxText} Necrovaley quer alongar a mesa ate ecos, mortes e corrupcao se acumularem.`;
  if (player.factionId === "sylvarion") hint = `${climaxText} Sylvarion deve travar terreno cedo, espalhar armadilhas e impedir a corrida inimiga.`;
  if (player.factionId === "adapt") {
    const enemyPressure = enemyReference ? livingFieldUnits(enemyReference).length : 0;
    hint = `${climaxText} Adaptaveis devem ler o rival antes de decidir o auge; o oponente mostra ${enemyPressure} unidades em campo e voce controla ${territoryCount} territorios.`;
  }
  player.familiar.hint = hint;
}

function emitFamiliarHint(player) {
  if (!player || player.familiar.used) return;
  updateFamiliarHint(player);
  const turnKey = `${state.round}-${state.cycle}-${player.id}`;
  if (player.familiar.lastHintKey === turnKey || !player.familiar.hint) return;
  player.familiar.lastHintKey = turnKey;
  const familiar = getFamiliarDefinition(player);
  pushLog(`${familiar?.name || "Familiar"} aconselha ${player.name}: ${player.familiar.hint}`);
}

function gainMageXp(player, amount, reason) {
  if (!player?.mageProgress) return;
  player.mageProgress.xp += amount;
  pushLog(`${player.name} ganhou ${amount} XP de Mago: ${reason}.`);
  const nextLevelXp = player.mageProgress.level * 2;
  if (player.mageProgress.xp >= nextLevelXp) {
    player.mageProgress.level += 1;
    player.mageProgress.unspent += 1;
    const mage = player.units.find((unit) => unit.isMage);
    if (mage) mage.health = Math.min(mage.maxHealth, mage.health + 1);
    pushLog(`${player.name} elevou o Mago ao nivel ${player.mageProgress.level} e ganhou 1 escolha de progressao.`);
  }
}

function unlockMagePerk(player, perkId) {
  if (!player?.mageProgress || player.mageProgress.unspent < 1) return;
  if (player.mageProgress.perks.includes(perkId)) return;
  player.mageProgress.perks.push(perkId);
  player.mageProgress.unspent -= 1;
  const perk = magePerkDefinitions[perkId];
  if (perkId === "reserva-vital") {
    const mage = player.units.find((unit) => unit.isMage);
    if (mage) {
      mage.maxHealth += 2;
      mage.health = Math.min(mage.maxHealth, mage.health + 2);
    }
  }
  pushLog(`${player.name} desbloqueou a progressao ${perk?.name || perkId}.`);
}

function peakMomentSummary(player) {
  return (player.special.peakMoments || []).map((peak) => peak.label).join(", ");
}

function refreshPeakMoments() {
  state.players.forEach((player) => {
    const peaks = [];
    if (player.factionId === "draco" && player.special.furyActive) peaks.push({ id: "fury-turn", label: "Turno de Furia" });
    if (state.cycle === "night" && state.round >= 3) peaks.push({ id: "critical-night", label: "Noite Critica" });
    if (player.factionId === "sylvarion" && player.units.some((unit) => unit.awakenedForm)) peaks.push({ id: "ancestral-awakening", label: "Despertar Ancestral" });
    const collapsedCores = state.players.reduce((total, entry) => total + (3 - countAliveCores(entry)), 0);
    if (collapsedCores >= 3 || (state.mode.id === "royale" && state.round >= 6)) peaks.push({ id: "map-collapse", label: "Colapso do Mapa" });
    player.special.peakMoments = peaks;
  });
}

function applyStartingSkills(player) {
  const minor = getSkillDefinition(player, "minor");
  applyMageBuildOpening(player);
  if (!minor) return;
  if (minor.id === "sangue-braseiro") gainDracoGem(player, "ferrifero", 1, "ativou Sangue Braseiro");
  if (minor.id === "lodo-tumular") {
    player.special.deathEchoes += 1;
  }
  if (minor.id === "cadeia-aberta") {
    const unit = player.units.find((entry) => entry.type === "soldier");
    if (unit) unit.adaptationStage = 1;
  }
  if (minor.id === "semente-antiga") {
    player.special.spirit += 1;
  }
  player.skills.roundFlags = {};
}

function applyMageBuildOpening(player) {
  if (player.build.id === "vanguard") {
    player.essence += 1;
  }
  if (player.build.id === "engine") {
    drawCards(player, 1);
    drawSpells(player, 1);
  }
  if (player.build.id === "cataclysm") {
    player.maxUnits += 1;
  }
  if (player.build.id === "mirror") {
    player.build.genericTestEffect = "observacao";
  }
}

function resetSkillRoundFlags() {
  state.players.forEach((player) => {
    player.skills.roundFlags = {};
  });
}

function shuffle(items) {
  const clone = [...items];
  for (let i = clone.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [clone[i], clone[j]] = [clone[j], clone[i]];
  }
  return clone;
}

async function bootOnline() {
  await fetchCurrentUser();
  renderAuthPanel();
  renderRoomPanel();
  renderBoosterPanel();
}

async function fetchCurrentUser() {
  try {
    const payload = await api.me();
    state.auth.user = payload.user;
    state.auth.profile = payload.profile;
    await refreshBoosters();
    await refreshRooms();
  } catch {
    state.auth.user = null;
    state.auth.profile = null;
    state.auth.rooms = [];
    state.auth.activeRoom = null;
    state.auth.roomRevision = 0;
    state.auth.boosters = [];
  }
}

function renderAuthPanel() {
  if (state.auth.user) {
    authPanelEl.innerHTML = `
      <p>Conectado como <strong>${state.auth.user.username}</strong>.</p>
      <div class="actions single-column">
        <button data-auth-action="logout">Sair</button>
      </div>
    `;
    authPanelEl.querySelector("[data-auth-action='logout']").addEventListener("click", logout);
    return;
  }
  authPanelEl.innerHTML = `
    <label>Usuario<input id="auth-username" type="text" /></label>
    <label>Senha<input id="auth-password" type="password" /></label>
    <div class="actions">
      <button data-auth-action="login">Entrar</button>
      <button data-auth-action="register">Cadastrar</button>
    </div>
  `;
  authPanelEl.querySelector("[data-auth-action='login']").addEventListener("click", () => submitAuth("login"));
  authPanelEl.querySelector("[data-auth-action='register']").addEventListener("click", () => submitAuth("register"));
}

function renderBoosterPanel() {
  if (!state.auth.user || !state.auth.profile) {
    boosterPanelEl.innerHTML = "<p>Faca login para comprar, abrir e equipar boosters e reliquias.</p>";
    return;
  }
  const profile = state.auth.profile;
  boosterPanelEl.innerHTML = `
    <p>Sigilos: <strong>${profile.wallet.sigils}</strong> • Boosters abertos: <strong>${profile.stats.boostersOpened}</strong></p>
    <p>Reliquia equipada: <strong>${profile.loadout.equippedRelic || "nenhuma"}</strong></p>
    ${state.auth.boosters.map((booster) => `
      <article class="card-entry">
        <h4>${booster.name}</h4>
        <p>Custo: ${booster.cost} sigilos • Possui: ${booster.owned}</p>
        <div class="actions">
          <button data-buy-booster="${booster.id}">Comprar</button>
          <button data-open-booster="${booster.id}" ${booster.owned > 0 ? "" : "disabled"}>Abrir</button>
        </div>
      </article>
    `).join("")}
    <div class="card-entry">
      <h4>Reliquias</h4>
      <p>${profile.inventory.relics.length ? profile.inventory.relics.join(", ") : "Nenhuma reliquia desbloqueada."}</p>
      <div class="actions single-column">
        ${profile.inventory.relics.map((relic) => `<button data-equip-relic="${relic}" ${profile.loadout.equippedRelic === relic ? "disabled" : ""}>Equipar ${relic}</button>`).join("") || "<button disabled>Abra boosters para obter reliquias</button>"}
      </div>
    </div>
  `;
  boosterPanelEl.querySelectorAll("[data-buy-booster]").forEach((button) => {
    button.addEventListener("click", () => buyBooster(button.dataset.buyBooster));
  });
  boosterPanelEl.querySelectorAll("[data-open-booster]").forEach((button) => {
    button.addEventListener("click", () => openBooster(button.dataset.openBooster));
  });
  boosterPanelEl.querySelectorAll("[data-equip-relic]").forEach((button) => {
    button.addEventListener("click", () => equipRelic(button.dataset.equipRelic));
  });
}

function renderRoomPanel() {
  if (!state.auth.user) {
    roomPanelEl.innerHTML = "<p>Faca login para criar ou entrar em salas online.</p>";
    return;
  }
  roomPanelEl.innerHTML = `
    <label>Nome da sala<input id="room-name-input" type="text" placeholder="Sala de Orquestria" /></label>
    <div class="actions">
      <button data-room-action="create">Criar sala</button>
      <button data-room-action="sync" ${state.auth.activeRoom ? "" : "disabled"}>Publicar estado</button>
    </div>
    <p>${state.auth.activeRoom ? `Sala ativa: ${state.auth.activeRoom.name} (#${state.auth.activeRoom.id}) • rev ${state.auth.roomRevision || state.auth.activeRoom.revision || 0}` : "Nenhuma sala ativa."}</p>
    <div class="resource-pills">
      ${state.auth.rooms.map((room) => `<span class="pill">${room.name} (${room.members.length})</span>`).join("") || "<span class='pill'>Sem salas</span>"}
    </div>
    ${state.auth.rooms.map((room) => `
      <article class="card-entry">
        <h4>${room.name}</h4>
        <p>Dono: ${room.owner} • membros: ${room.members.join(", ")}</p>
        <small>${room.hasState ? `Estado autoritativo rev ${room.revision} por ${room.lastEditor || room.owner}` : "Sem estado inicial publicado"}</small>
        <div class="actions">
          <button data-room-join="${room.id}">Entrar</button>
          <button data-room-load="${room.id}" ${room.hasState ? "" : "disabled"}>Carregar</button>
        </div>
      </article>
    `).join("")}
  `;
  roomPanelEl.querySelector("[data-room-action='create']").addEventListener("click", createRoom);
  roomPanelEl.querySelector("[data-room-action='sync']").addEventListener("click", syncActiveRoom);
  roomPanelEl.querySelectorAll("[data-room-join]").forEach((button) => {
    button.addEventListener("click", () => joinRoom(button.dataset.roomJoin));
  });
  roomPanelEl.querySelectorAll("[data-room-load]").forEach((button) => {
    button.addEventListener("click", () => loadRoom(button.dataset.roomLoad));
  });
}

async function submitAuth(action) {
  const username = document.getElementById("auth-username")?.value || "";
  const password = document.getElementById("auth-password")?.value || "";
  try {
    const payload = action === "login" ? await api.login(username, password) : await api.register(username, password);
    state.auth.user = payload.user;
    state.auth.profile = payload.profile;
    await refreshBoosters();
    await refreshRooms();
    renderAuthPanel();
    renderRoomPanel();
    renderBoosterPanel();
    pushLog(`Sessao iniciada para ${payload.user.username}.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function logout() {
  try {
    await api.logout();
  } catch {}
  stopRoomPolling();
  state.auth.user = null;
  state.auth.profile = null;
  state.auth.rooms = [];
  state.auth.activeRoom = null;
  state.auth.roomRevision = 0;
  state.auth.boosters = [];
  renderAuthPanel();
  renderRoomPanel();
  renderBoosterPanel();
}

async function refreshRooms() {
  if (!state.auth.user) return;
  const payload = await api.rooms();
  state.auth.rooms = payload.rooms;
  if (state.auth.activeRoom) {
    state.auth.activeRoom = payload.rooms.find((room) => room.id === state.auth.activeRoom.id) || state.auth.activeRoom;
  }
  renderRoomPanel();
}

async function refreshBoosters() {
  if (!state.auth.user) return;
  const payload = await api.boosters();
  state.auth.profile = payload.profile;
  state.auth.boosters = payload.boosters;
  renderBoosterPanel();
}

async function buyBooster(boosterId) {
  try {
    const payload = await api.buyBooster(boosterId);
    state.auth.profile = payload.profile;
    await refreshBoosters();
    pushLog(`Booster ${boosterId} comprado.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function openBooster(boosterId) {
  try {
    const payload = await api.openBooster(boosterId);
    state.auth.profile = payload.profile;
    await refreshBoosters();
    pushLog(`Booster ${boosterId} aberto: ${payload.rewards.map((reward) => `${reward.type}:${reward.value}`).join(", ")}.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function equipRelic(relicId) {
  try {
    const payload = await api.equipRelic(relicId);
    state.auth.profile = payload.profile;
    renderBoosterPanel();
    pushLog(`Reliquia ${relicId} equipada.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function createRoom() {
  try {
    const name = document.getElementById("room-name-input")?.value || "Sala de Orquestria";
    const payload = await api.createRoom(name);
    state.auth.activeRoom = payload.room;
    state.auth.roomRevision = payload.room.revision || 0;
    await refreshRooms();
    startRoomPolling();
    pushLog(`Sala ${payload.room.name} criada.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function joinRoom(roomId) {
  try {
    const payload = await api.joinRoom(roomId);
    state.auth.activeRoom = payload.room;
    state.auth.roomRevision = payload.room.revision || 0;
    await refreshRooms();
    startRoomPolling();
    await fetchRoomState(true);
    pushLog(`Entrou na sala ${payload.room.name}.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function syncActiveRoom() {
  if (!state.auth.activeRoom) return;
  try {
    const payload = await api.publishRoomState(state.auth.activeRoom.id, serializeState());
    state.auth.activeRoom = payload.room;
    state.auth.roomRevision = payload.revision;
    await refreshRooms();
    pushLog(`Estado inicial publicado na sala ${state.auth.activeRoom.name}.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function loadRoom(roomId) {
  try {
    state.auth.activeRoom = sanitizeRoomClient((await api.room(roomId)).room);
    await fetchRoomState(true);
    render();
    renderRoomPanel();
    pushLog(`Estado autoritativo da sala ${state.auth.activeRoom.name} carregado.`);
  } catch (error) {
    pushLog(error.message);
  }
}

async function fetchRoomState(force = false) {
  if (!state.auth.activeRoom) return null;
  const sinceRevision = force ? -1 : (state.auth.roomRevision ?? -1);
  const payload = await api.roomState(state.auth.activeRoom.id, sinceRevision);
  if (payload.changed && payload.state) {
    hydrateState(payload.state);
    state.auth.roomRevision = payload.revision;
    state.auth.activeRoom = payload.room;
    render();
  } else {
    state.auth.roomRevision = payload.revision;
    if (payload.room) state.auth.activeRoom = payload.room;
  }
  return payload;
}

function isAuthoritativeRoomActive() {
  return Boolean(state.auth.activeRoom?.id && (state.auth.activeRoom?.hasState || state.auth.roomRevision > 0));
}

async function dispatchRoomCommand(command) {
  if (!isAuthoritativeRoomActive()) return false;
  try {
    const payload = await api.sendRoomCommand(state.auth.activeRoom.id, state.auth.roomRevision ?? 0, command);
    state.auth.roomRevision = payload.revision;
    state.auth.activeRoom = payload.room;
    hydrateState(payload.state);
    render();
    return true;
  } catch (error) {
    if (error.message?.includes("defasado")) {
      await fetchRoomState(true);
    }
    pushLog(error.message);
    return true;
  }
}

function startRoomPolling() {
  stopRoomPolling();
  state.auth.pollId = window.setInterval(async () => {
    try {
      await refreshRooms();
      await fetchRoomState(false);
    } catch {}
  }, 5000);
}

function stopRoomPolling() {
  if (state.auth.pollId) {
    window.clearInterval(state.auth.pollId);
    state.auth.pollId = null;
  }
}

function serializeState() {
  return serializeGameState(state);
}

function hydrateState(snapshot) {
  hydrateGameState(state, snapshot, modeDefinitions, resetTurnState);
  modeSelect.value = state.mode.id;
}

function applyProfileRelic() {
  const relic = state.auth.profile?.loadout?.equippedRelic;
  const player = state.players[0];
  if (!relic || !player) return;
  if (relic === "cronica-do-sol") {
    player.essence += 1;
    drawCards(player, 1);
  }
  if (relic === "escama-ritual") {
    if (player.factionId === "draco") gainDracoGem(player, "ferrifero", 1, "recebeu a reliquia Escama Ritual");
    else {
      const mage = player.units.find((unit) => unit.isMage);
      if (mage) mage.health = Math.min(mage.maxHealth, mage.health + 1);
    }
  }
  if (relic === "osso-lunar") {
    player.special.deathEchoes += 1;
  }
  if (relic === "mente-espelhada") {
    const unit = player.units.find((entry) => entry.type === "soldier");
    if (unit) unit.adaptationStage = Math.min(1, unit.adaptationStage + 1);
  }
  if (relic === "broto-antigo") {
    player.special.spirit += 1;
  }
}

function placeStartingForces() {
  const size = state.mode.boardSize;
  const corners = {
    2: [[0, 0], [size - 1, size - 1]],
    4: [[0, 0], [size - 1, size - 1], [size - 1, 0], [0, size - 1]],
  };
  const positions = corners[state.players.length];
  state.players.forEach((player, index) => {
    const [x, y] = positions[index];
    const homeTile = getTile(x, y);
    const adjacentOne = getTile(Math.min(size - 1, x + (x === 0 ? 1 : -1)), y);
    const adjacentTwo = getTile(x, Math.min(size - 1, y + (y === 0 ? 1 : -1)));
    createUnit(player, "mage", player.faction.mage.name, { attack: 2, health: 8, range: 1, move: 1 }, homeTile.id, true, { suppressEffectEntry: true });
    createUnit(player, "core", "Nucleo Primario", { attack: 0, health: 8, range: 0, move: 0 }, homeTile.id, false, { suppressEffectEntry: true });
    createUnit(player, "core", "Nucleo Anciao", { attack: 0, health: 5, range: 0, move: 0 }, adjacentOne.id, false, { suppressEffectEntry: true });
    createUnit(player, "core", "Nucleo Fraturado", { attack: 0, health: 5, range: 0, move: 0 }, adjacentTwo.id, false, { suppressEffectEntry: true });
    player.faction.bases.forEach((base, baseIndex) => {
      const tile = baseIndex === 0 ? homeTile : baseIndex === 1 ? adjacentOne : adjacentTwo;
      createUnit(player, "soldier", base.name, { ...base.stats }, tile.id, false, {
        baseName: base.name,
        baseIndex,
        passive: base.passive,
        suppressEffectEntry: true,
      });
    });
  });
}

function createUnit(player, type, name, stats, tileId, isMage = false, extra = {}) {
  const unit = {
    id: `${player.id}-${type}-${player.units.length + 1}-${Math.random().toString(16).slice(2, 6)}`,
    ownerId: player.id,
    team: player.team,
    factionId: player.factionId,
    factionName: player.faction.name,
    type,
    name,
    attack: stats.attack,
    maxHealth: stats.health,
    health: stats.health,
    range: stats.range,
    move: stats.move,
    isMage,
    evolved: false,
    variantPath: null,
    actionTraits: [],
    passive: extra.passive || "",
    baseName: extra.baseName || null,
    baseIndex: Number.isInteger(extra.baseIndex) ? extra.baseIndex : null,
    tileId,
    ownerClass: `player-${player.id}`,
    neutral: false,
    furyPassive: false,
    dracoSubgenre: null,
    ecoMarked: false,
    profaneForm: null,
    adaptationStage: 0,
    adaptiveOverload: 0,
    learnedEffect: null,
    growth: 0,
    awakenedForm: false,
    effectSetId: extra.effectSetId || null,
    triggeredFlags: {},
    effectCooldowns: {},
    summonDecisionDone: false,
    trapArmed: Boolean(extra.trapArmed),
  };
  unit.effectSetId = assignEffectSet(unit);
  assignUnitIdentity(player, unit);
  player.units.push(unit);
  getTileById(tileId).units.push(unit.id);
  if (type === "core") {
    unit.passive = "Se cair, seu reino perde Essencia maxima e espaco de campo.";
  }
  if (!extra.suppressEffectEntry) {
    emitGameEvent(state, { type: "UNIT_SUMMONED", unitId: unit.id, playerId: player.id, tileId }, effectHelpers);
  }
  return unit;
}

function createNeutralCreature(cycle, tileId) {
  const pool = creatures[cycle];
  const data = pool[state.neutralSeed % pool.length];
  state.neutralSeed += 1;
  const unit = {
    id: `neutral-${cycle}-${state.neutralSeed}`,
    ownerId: 0,
    team: 0,
    factionId: cycle,
    factionName: cycle === "day" ? "Criatura Diurna" : "Criatura Noturna",
    type: "creature",
    name: data.name,
    attack: data.attack,
    maxHealth: data.health,
    health: data.health,
    range: 1,
    move: data.move,
    isMage: false,
    evolved: false,
    variantPath: null,
    actionTraits: [],
    passive: data.bonus,
    baseName: null,
    baseIndex: null,
    tileId,
    ownerClass: "neutral",
    neutral: true,
  };
  neutralRegistry[unit.id] = unit;
  getTileById(tileId).units.push(unit.id);
  return unit;
}

function drawCards(player, amount) {
  drawIntoHand(player, amount, shuffle, pushLog);
}

function drawSpells(player, amount) {
  for (let i = 0; i < amount; i += 1) {
    if (!player.grimoireDeck.length) {
      if (!player.grimoireDiscard.length) return;
      player.grimoireDeck = shuffle(player.grimoireDiscard);
      player.grimoireDiscard = [];
      pushLog(`${player.name} recicla o Grimorio.`);
    }
    const spell = player.grimoireDeck.shift();
    if (spell) player.grimoireHand.push(spell);
  }
}

function discardSpell(player, spell) {
  player.grimoireHand = player.grimoireHand.filter((entry) => entry.instanceId !== spell.instanceId);
  player.grimoireDiscard.push(spell);
}

function resolveSacrifice(player, choice) {
  if (player.sacrificeDone) return;
  if (choice === "unit") {
    const sacrifice = livingFieldUnits(player).find((unit) => !unit.isMage);
    if (!sacrifice) {
      pushLog(`${player.name} nao tem soldado disponivel para sacrificar.`);
      return;
    }
    sacrifice.health = 0;
    checkUnitDeath(sacrifice);
    player.essence += 2;
    pushLog(`${player.name} sacrificou ${sacrifice.name} e ganhou +2 Essencia.`);
  } else if (choice === "core") {
    const core = player.units.find((unit) => unit.type === "core");
    if (!core) {
      pushLog(`${player.name} nao possui Nucleo para ferir.`);
      return;
    }
    core.health -= 1;
    player.essence += 3;
    drawCards(player, 1);
    pushLog(`${player.name} feriu um Nucleo do Vazio, ganhou +3 Essencia e comprou 1 carta.`);
    checkUnitDeath(core);
  } else {
    drawCards(player, 1);
    pushLog(`${player.name} recusou o sacrificio e comprou 1 carta tatica.`);
  }
  player.sacrificeDone = true;
}

function discardCard(player, card) {
  discardFromHand(player, card);
}

function useCard(player, cardId) {
  if (isAuthoritativeRoomActive()) return dispatchRoomCommand({ type: "USE_CARD", cardId });
  if (currentPlayer()?.id !== player.id) return;
  const tacticalLimit = player.mageProgress?.perks.includes("mente-tatica") ? 2 : 1;
  if (state.turnState.cardsPlayed >= tacticalLimit) {
    pushLog(`${player.name} ja usou a carta tatica permitida neste turno.`);
    return;
  }
  if (!player.sacrificeDone) {
    pushLog(`${player.name} precisa resolver a fase de sacrificio antes de usar cartas.`);
    return;
  }
  const card = player.hand.find((entry) => entry.instanceId === cardId);
  if (!card) return;
  const allies = livingFieldUnits(player);
  const enemies = allEnemyUnits(player);
  if (card.id === "marcha-forcada") {
    const unit = allies.find((entry) => state.turnState.movedUnits.has(entry.id));
    if (unit) {
      state.turnState.movedUnits.delete(unit.id);
      pushLog(`${player.name} usou Marcha Forcada e renovou o movimento de ${unit.name}.`);
    } else {
      pushLog(`${player.name} nao tinha grupo desgastado para Marcha Forcada.`);
    }
  } else if (card.id === "sacrificio-calculado") {
    player.essence += 1;
    drawCards(player, 1);
    pushLog(`${player.name} usou Sacrificio Calculado: +1 Essencia e 1 carta.`);
  } else if (card.id === "postura-defensiva") {
    allies.slice(0, 2).forEach((unit) => {
      unit.actionTraits.push("guardado");
    });
    pushLog(`${player.name} preparou Postura Defensiva em ate duas unidades.`);
  } else if (card.id === "concentracao-arcana") {
    state.turnState.mageUsed = false;
    pushLog(`${player.name} concentrou o Mago para um apoio adicional.`);
  } else if (card.id === "asas-sobre-a-muralha") {
    gainDracoGem(player, "ferrifero", 1, "acionou Asas sobre a Muralha");
    gainDracoGem(player, "aureo", 1, "estendeu a defesa draconica");
    allies.slice(0, 2).forEach((unit) => {
      unit.health = Math.min(unit.maxHealth, unit.health + 1);
    });
  } else if (card.id === "brasa-dominante") {
    const unit = allies.find((entry) => entry.dracoSubgenre === "igneo");
    if (unit) {
      unit.actionTraits.push("brasa-dominante");
      pushLog(`${unit.name} recebeu +1 dano no proximo ataque.`);
    }
  } else if (card.id === "voo-tempestario") {
    allies.filter((entry) => entry.dracoSubgenre === "tempestario").slice(0, 2).forEach((unit) => {
      unit.move += 1;
      unit.actionTraits.push("voo-tempestario");
    });
    pushLog(`${player.name} acelerou os Dracos Tempestarios.`);
  } else if (card.id === "legado-abissal") {
    gainDracoGem(player, "abissal", 1, "despertou Legado Abissal");
    const enemy = enemies[0];
    if (enemy) enemy.attack = Math.max(0, enemy.attack - 1);
  } else if (card.id === "chamado-do-ossario") {
    player.special.deathEchoes += 2;
    syncFactionResource(player);
    if (livingFieldUnits(player).length < player.maxUnits) {
      createUnit(player, "soldier", "Servo Oco", { attack: 1, health: 2, range: 1, move: 1 }, player.units.find((unit) => unit.isMage).tileId, false, {
        baseName: "Servo Oco",
        baseIndex: 0,
        passive: "Invocado por carta tatica do Ossario.",
      });
    }
    pushLog(`${player.name} abriu o Ossario e convocou reforcos profanos.`);
  } else if (card.id === "forma-profana") {
    const unit = allies[0];
    if (unit) {
      unit.attack += 1;
      unit.range += 1;
      unit.actionTraits.push("forma-profana");
    }
  } else if (card.id === "presenca-tumular") {
    player.special.voidPresence += 1;
    player.special.corruption += 1;
    syncFactionResource(player);
    const marked = state.board.find((tile) => tile.markedBy === player.id);
    if (marked) marked.awakenedBy = player.id;
  } else if (card.id === "eco-inevitavel") {
    const recycled = player.discard.pop();
    if (recycled) player.deck.unshift(recycled);
    drawCards(player, 1);
    pushLog(`${player.name} reutilizou um Eco Inevitavel do descarte.`);
  } else if (card.id === "reescrever-a-carne") {
    const unit = allies[0];
    if (unit) {
      unit.adaptationStage = Math.min(3, unit.adaptationStage + 1);
      unit.adaptiveOverload = Math.max(0, unit.adaptiveOverload - 1);
      syncFactionResource(player);
    }
  } else if (card.id === "espelho-de-combate") {
    const unit = allies[0];
    const enemy = enemies[0];
    if (unit && enemy) unit.learnedEffect = "resistencia";
  } else if (card.id === "cadeia-instintiva") {
    allies.slice(0, 2).forEach((unit) => {
      unit.adaptationStage = Math.min(3, unit.adaptationStage + 1);
    });
    syncFactionResource(player);
  } else if (card.id === "sobrevivencia-bruta") {
    const unit = allies[0];
    if (unit) {
      unit.health = Math.min(unit.maxHealth, unit.health + 2);
      unit.learnedEffect = "resistencia";
    }
  } else if (card.id === "a-floresta-responde") {
    const tile = state.board.find((entry) => entry.ownerId === player.id) || getTileById(player.units.find((unit) => unit.isMage).tileId);
    if (tile) tile.awakenedBy = player.id;
    allies.slice(0, 2).forEach((unit) => {
      unit.growth += 1;
      maybeAwakenSylvarionUnit(unit);
    });
    syncFactionResource(player);
  } else if (card.id === "seiva-perene") {
    player.special.spirit += 2;
    syncFactionResource(player);
  } else if (card.id === "ciclo-sereno") {
    allies.slice(0, 2).forEach((unit) => {
      unit.growth += 1;
      maybeAwakenSylvarionUnit(unit);
    });
    syncFactionResource(player);
  } else if (card.id === "vinhas-da-fronteira") {
    enemies.filter((unit) => getTileById(unit.tileId).awakenedBy === player.id).forEach((unit) => {
      unit.health -= 1;
      checkUnitDeath(unit);
    });
  }
  discardCard(player, card);
  state.turnState.cardsPlayed += 1;
}

function assignUnitIdentity(player, unit) {
  if (player.factionId === "draco") {
    if (unit.isMage) {
      unit.dracoSubgenre = "aureo";
      return;
    }
    if (unit.baseName === "Escudeiro Escamado" || unit.baseName === "Servo Oco") {
      unit.dracoSubgenre = "ferrifero";
      unit.furyPassive = true;
    } else if (unit.baseName === "Lancador de Brasas") {
      unit.dracoSubgenre = "igneo";
      unit.furyPassive = true;
    } else if (unit.baseName === "Vigia Alado") {
      unit.dracoSubgenre = "tempestario";
      unit.furyPassive = true;
    } else {
      unit.dracoSubgenre = unit.variantPath === "Mistica" ? "abissal" : "aureo";
      unit.furyPassive = true;
    }
  }
  if (player.factionId === "necro" && unit.type === "soldier") {
    unit.profaneForm = state.cycle === "night" ? "agressiva" : "controle";
    if (unit.profaneForm === "agressiva") {
      unit.attack += 1;
      unit.maxHealth = Math.max(1, unit.maxHealth - 1);
      unit.health = Math.min(unit.health, unit.maxHealth);
    } else {
      unit.range += 1;
    }
  }
}

function hasCommanderOnline(player) {
  return player.units.some((unit) => unit.isMage && unit.health > 0);
}

function gemLabel(key) {
  return {
    igneo: "Ignea",
    tempestario: "Tempestaria",
    ferrifero: "Ferrifera",
    aureo: "Aurea",
    abissal: "Abissal",
  }[key];
}

function totalDracoGems(player) {
  return Object.values(player.special.dracoGems).reduce((sum, value) => sum + value, 0);
}

function syncFactionResource(player) {
  if (player.factionId === "draco") {
    player.factionResource = totalDracoGems(player);
  }
  if (player.factionId === "necro") {
    player.factionResource = player.special.deathEchoes + player.special.corruption;
  }
  if (player.factionId === "adapt") {
    player.factionResource = player.units.reduce((sum, unit) => sum + unit.adaptationStage, 0);
  }
  if (player.factionId === "sylvarion") {
    player.factionResource = player.special.spirit + player.units.reduce((sum, unit) => sum + unit.growth, 0);
  }
}

function highestAdaptationStage(player) {
  return player.units.reduce((max, unit) => Math.max(max, unit.adaptationStage || 0), 0);
}

function totalAdaptiveOverload(player) {
  return player.units.reduce((sum, unit) => sum + (unit.adaptiveOverload || 0), 0);
}

function totalGrowth(player) {
  return player.units.reduce((sum, unit) => sum + (unit.growth || 0), 0);
}

function consumeGrowth(player, amount) {
  let remaining = amount;
  player.units
    .filter((unit) => unit.growth > 0)
    .sort((a, b) => b.growth - a.growth)
    .forEach((unit) => {
      if (remaining <= 0) return;
      const spend = Math.min(unit.growth, remaining);
      unit.growth -= spend;
      remaining -= spend;
    });
  syncFactionResource(player);
}

function maybeAwakenSylvarionUnit(unit) {
  if (unit.factionId !== "sylvarion" || unit.awakenedForm || unit.growth < 3) return;
  unit.awakenedForm = true;
  unit.growth = 0;
  if (unit.range >= 2) {
    unit.move += 1;
    unit.passive = `${unit.passive} Despertar Ancestral: tornou-se um arqueiro movel.`;
  } else {
    unit.attack += 1;
    unit.maxHealth += 1;
    unit.health += 1;
    unit.passive = `${unit.passive} Despertar Ancestral: mudou para forma de guarda vivente.`;
  }
}

function healingPenaltyFor(player) {
  return state.players.reduce((penalty, enemy) => {
    if (enemy.id === player.id) return penalty;
    if (enemy.factionId !== "necro") return penalty;
    return Math.max(penalty, enemy.special.voidPresence >= 3 ? 1 : 0);
  }, 0);
}

function gainDracoGem(player, subgenre, amount, reason) {
  const key = subgenre || "aureo";
  player.special.dracoGems[key] += amount;
  syncFactionResource(player);
  pushLog(`${player.name} ${reason} e gerou +${amount} Gema ${gemLabel(key)}.`);
}

function spendDracoGem(player, priorities) {
  for (const key of priorities) {
    if (player.special.dracoGems[key] > 0) {
      player.special.dracoGems[key] -= 1;
      syncFactionResource(player);
      return key;
    }
  }
  return null;
}

function render() {
  refreshPeakMoments();
  renderBoard();
  renderSelection();
  renderLog();
  renderLabels();
  renderActivePlayerCard();
  renderHandPanel();
}

function renderLabels() {
  cycleLabelEl.textContent = state.cycle === "day" ? "Dia" : "Noite";
  cycleLabelEl.className = state.cycle === "day" ? "day-banner" : "night-banner";
  roundLabelEl.textContent = String(state.round);
  const player = currentPlayer();
  turnLabelEl.textContent = player ? `${player.name} • ${player.faction.name}` : "-";
    eventLabelEl.textContent = player && peakMomentSummary(player) ? peakMomentSummary(player) : state.lastEvent ? state.lastEvent.name : "-";
  boardTitleEl.textContent = `${state.mode.label} • ${state.mode.description}`;
}

function renderBoard() {
  const size = state.mode.boardSize;
  boardEl.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
  boardEl.innerHTML = state.board.map((tile) => {
    const units = tile.units.map(getUnitById).filter(Boolean);
    const ownerClass = tile.ownerId ? `owner-team-${getPlayer(tile.ownerId)?.team || tile.ownerId}` : "";
    return `
      <button class="tile ${tile.terrain} ${ownerClass} ${state.selectedTileId === tile.id ? "selected" : ""}" data-tile-id="${tile.id}">
        <div class="tile-header">
          <span class="tile-name">${terrainNames[tile.terrain]}</span>
          <small>${tile.x},${tile.y}</small>
        </div>
        <small>${tile.ownerId ? `Controle: ${getPlayer(tile.ownerId).name}` : "Neutro"}</small>
        <div class="unit-list">
          ${units.map((unit) => `
            <article class="unit-chip ${unit.ownerClass} ${state.selectedUnitId === unit.id ? "selected" : ""}" data-unit-id="${unit.id}">
              <header>
                <strong>${unit.name}</strong>
                <small>${unit.health}/${unit.maxHealth}</small>
              </header>
              <small>${unit.type === "core" ? "Nucleo" : unit.isMage ? "Mago Real" : unit.type === "creature" ? "Criatura" : unit.evolved ? unit.variantPath : "Base"} • ATQ ${unit.attack} • AL ${unit.range}</small>
            </article>
          `).join("")}
        </div>
      </button>
    `;
  }).join("");

  [...boardEl.querySelectorAll("[data-tile-id]")].forEach((button) => {
    button.addEventListener("click", (event) => {
      const unitButton = event.target.closest("[data-unit-id]");
      if (unitButton) {
        selectUnit(unitButton.dataset.unitId);
        return;
      }
      state.selectedTileId = button.dataset.tileId;
      state.selectedUnitId = null;
      renderSelection();
      renderBoard();
    });
  });

  [...boardEl.querySelectorAll("[data-unit-id]")].forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      selectUnit(button.dataset.unitId);
    });
  });
}

function renderActivePlayerCard() {
  const player = currentPlayer();
  if (!player) {
    activePlayerCardEl.innerHTML = "<p>Nao ha jogador ativo.</p>";
    endTurnButton.disabled = true;
    return;
  }
  endTurnButton.disabled = false;
  activePlayerCardEl.innerHTML = `
    <h3>${player.name}</h3>
    <p>${player.faction.name} • Time ${player.team}</p>
    <p>${player.faction.mechanicName}: ${player.faction.mechanicSummary}</p>
    <div class="resource-pills">
      <span class="pill">Essencia ${player.essence}</span>
      <span class="pill">${player.faction.resource} ${player.factionResource}</span>
      <span class="pill">Nucleos ${countAliveCores(player)}</span>
      <span class="pill">Exercitos ${livingFieldUnits(player).length}/${player.maxUnits}</span>
    </div>
    ${renderBuildPanel(player)}
    ${renderSpecialResourceSummary(player)}
    ${renderSkillPanel(player)}
    ${renderMageProgressPanel(player)}
    ${renderPeakMomentPanel(player)}
    ${renderEffectDecisionPanel(player)}
    ${renderSacrificePanel(player)}
  `;
  activePlayerCardEl.querySelectorAll("[data-sacrifice]").forEach((button) => {
    button.addEventListener("click", () => {
      resolveSacrifice(player, button.dataset.sacrifice);
      render();
    });
  });
  activePlayerCardEl.querySelectorAll("[data-skill-activate]").forEach((button) => {
    button.addEventListener("click", async () => {
      await activatePrincipalSkill(player);
      render();
    });
  });
  activePlayerCardEl.querySelectorAll("[data-item-activate]").forEach((button) => {
    button.addEventListener("click", async () => {
      await activateMageItem(player);
      render();
    });
  });
  activePlayerCardEl.querySelectorAll("[data-familiar-activate]").forEach((button) => {
    button.addEventListener("click", async () => {
      await activateFamiliar(player);
      render();
    });
  });
  activePlayerCardEl.querySelectorAll("[data-effect-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      resolvePendingChoice(state, button.dataset.effectChoice, button.dataset.effectAccept === "yes", effectHelpers);
      render();
    });
  });
  activePlayerCardEl.querySelectorAll("[data-mage-perk]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockMagePerk(player, button.dataset.magePerk);
      render();
    });
  });
}

function renderEffectDecisionPanel(player) {
  const pending = getPendingChoicesForPlayer(state, player.id);
  if (!pending.length) {
    return `<div class="resource-pills"><span class="pill">Sem janelas de efeito pendentes</span></div>`;
  }
  return `
    <div class="selection-card">
      <h3>Janela de Efeitos</h3>
      ${pending.map((decision) => `
        <article class="card-entry">
          <h4>${decision.label}</h4>
          <p>${decision.text}</p>
          <div class="actions">
            <button data-effect-choice="${decision.id}" data-effect-accept="yes">Ativar</button>
            <button data-effect-choice="${decision.id}" data-effect-accept="no">Ignorar</button>
          </div>
        </article>
      `).join("")}
    </div>
  `;
}

function renderMageProgressPanel(player) {
  const progress = player.mageProgress;
  const nextLevelAt = progress.level * 2;
  const availablePerks = Object.values(magePerkDefinitions).filter((perk) => !progress.perks.includes(perk.id));
  return `
    <div class="selection-card">
      <h3>Progressao do Mago</h3>
      <p><strong>Nivel ${progress.level}</strong> â€¢ XP ${progress.xp}/${nextLevelAt}</p>
      <p>Perks: ${progress.perks.length ? progress.perks.map((perkId) => magePerkDefinitions[perkId]?.name || perkId).join(", ") : "Nenhuma ainda"}</p>
      ${progress.unspent > 0 ? `
        <p>Escolhas disponiveis: ${progress.unspent}</p>
        <div class="actions single-column">
          ${availablePerks.map((perk) => `<button data-mage-perk="${perk.id}">${perk.name}</button>`).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function renderPeakMomentPanel(player) {
  return `
    <div class="selection-card">
      <h3>Momentos de Pico</h3>
      <p>${peakMomentSummary(player) || "Nenhum pico dominante no momento."}</p>
      <div class="resource-pills">
        ${(player.special.peakMoments || []).map((peak) => `<span class="pill">${peak.label}</span>`).join("") || "<span class='pill'>Estado estavel</span>"}
      </div>
    </div>
  `;
}

function renderBuildPanel(player) {
  const item = getItemDefinition(player);
  const familiar = getFamiliarDefinition(player);
  updateFamiliarHint(player);
  return `
    <div class="selection-card">
      <h3>Build do Mago</h3>
      <p><strong>${player.build.name}</strong></p>
      <p>${player.build.description}</p>
      <div class="resource-pills">
        <span class="pill">Climax ${buildClimaxLabel(player.build.climaxWindow)}</span>
        <span class="pill">${player.build.climaxTriggered ? "Janela capitalizada" : player.build.climaxReady ? "Janela aberta" : "Em preparo"}</span>
        ${player.build.genericTestEffect ? `<span class="pill">Efeito ${player.build.genericTestEffect}</span>` : ""}
      </div>
      <p><strong>Momento ideal:</strong> ${player.build.climaxReason || "Ainda preparando o melhor uso das mecanicas do deck."}</p>
      <p><strong>Item:</strong> ${item?.name || "-"} ${player.item.used ? "• usado" : "• pronto"}</p>
      <p><strong>Familiar:</strong> ${familiar?.name || "-"} ${familiar ? `• sprite ${familiar.sprite}` : ""} ${player.familiar.used ? "• em silencio" : "• comentando a partida"}</p>
      ${player.familiar.hint ? `<p><strong>Dica do Familiar:</strong> ${player.familiar.hint}</p>` : ""}
      <div class="resource-pills">
        ${player.terrainDraft.map((terrain) => `<span class="pill">${terrainNames[terrain]}</span>`).join("")}
      </div>
    </div>
  `;
}

function renderSpecialResourceSummary(player) {
  if (player.factionId === "draco") {
    const gems = player.special.dracoGems;
    return `<div class="resource-pills">
      <span class="pill">Igneas ${gems.igneo}</span>
      <span class="pill">Tempestarias ${gems.tempestario}</span>
      <span class="pill">Ferriferas ${gems.ferrifero}</span>
      <span class="pill">Aureas ${gems.aureo}</span>
      <span class="pill">Abissais ${gems.abissal}</span>
      <span class="pill">Furia ${player.special.furyActive ? "Ativa" : "Latente"}</span>
    </div>`;
  }
  if (player.factionId === "necro") {
    return `<div class="resource-pills">
      <span class="pill">Ecos ${player.special.deathEchoes}</span>
      <span class="pill">Presenca ${player.special.voidPresence}</span>
      <span class="pill">Corrupcao ${player.special.corruption}</span>
    </div>`;
  }
  if (player.factionId === "adapt") {
    return `<div class="resource-pills">
      <span class="pill">Cadeia ${highestAdaptationStage(player)}</span>
      <span class="pill">Sobrecarga ${totalAdaptiveOverload(player)}</span>
    </div>`;
  }
  return `<div class="resource-pills">
    <span class="pill">Espirito ${player.special.spirit}</span>
    <span class="pill">Crescimento ${totalGrowth(player)}</span>
  </div>`;
}

function renderSkillPanel(player) {
  const principal = getSkillDefinition(player, "principal");
  const minor = getSkillDefinition(player, "minor");
  const item = getItemDefinition(player);
  const familiar = getFamiliarDefinition(player);
  return `
    <div class="selection-card">
      <h3>Carga do Mago</h3>
      <p><strong>Skill:</strong> ${principal?.name || "-"}</p>
      <p>${principal?.description || ""}</p>
      <p><strong>Item:</strong> ${item?.name || "-"}</p>
      <p>${item?.description || ""}</p>
      <p><strong>Familiar:</strong> ${familiar?.name || "-"}</p>
      <p>${familiar?.description || ""}</p>
      <p><strong>Passiva:</strong> ${minor?.name || "-"}</p>
      <p>${minor?.description || ""}</p>
      <div class="actions single-column">
        <button data-skill-activate="principal" ${player.skills.principalUsed ? "disabled" : ""}>${player.skills.principalUsed ? "Skill esgotada" : "Ativar Skill"}</button>
        <button data-item-activate="mage-item" ${player.item.used ? "disabled" : ""}>${player.item.used ? "Item consumido" : "Usar Item"}</button>
        <button data-familiar-activate="familiar" ${player.familiar.used ? "disabled" : ""}>${player.familiar.used ? "Familiar silenciado" : "Invocar Familiar"}</button>
      </div>
    </div>
  `;
}

function useSpell(player, spellId) {
  if (currentPlayer()?.id !== player.id) return;
  if (state.turnState.spellsPlayed >= 1) {
    pushLog(`${player.name} ja conjurou a magia permitida neste turno.`);
    return;
  }
  const spell = player.grimoireHand.find((entry) => entry.instanceId === spellId);
  if (!spell) return;
  if (player.essence < spell.cost) {
    pushLog(`${player.name} precisa de ${spell.cost} Essencia para conjurar ${spell.name}.`);
    return;
  }
  startTargetSelection({
    kind: "spell",
    playerId: player.id,
    sourceId: spell.instanceId,
    target: spell.target,
    prompt: `${player.name} prepara ${spell.name}. Escolha um alvo valido.`,
  });
}

function resolveSpellTarget(player, spell, unit, tile) {
  player.essence -= spell.cost;
  if (spell.id === "arcane-bolt" && unit) {
    unit.health -= 2;
    pushLog(`${player.name} conjurou ${spell.name} em ${unit.name}.`);
    checkUnitDeath(unit);
  }
  if (spell.id === "ward-thread" && unit) {
    unit.health = Math.min(unit.maxHealth, unit.health + 1);
    unit.actionTraits.push("guardado");
    pushLog(`${player.name} protegeu ${unit.name} com ${spell.name}.`);
  }
  if (spell.id === "inferno-sigil" && unit) {
    unit.attack += 1;
    unit.actionTraits.push("brasa-dominante");
    pushLog(`${unit.name} entrou em Furia por ${spell.name}.`);
  }
  if (spell.id === "golden-command" && unit) {
    state.turnState.movedUnits.delete(unit.id);
    unit.move += 1;
    player.essence += 1;
    pushLog(`${player.name} reposicionou ${unit.name} com ${spell.name}.`);
  }
  if (spell.id === "grave-pull" && unit) {
    player.special.deathEchoes += 2;
    unit.attack = Math.max(0, unit.attack - 1);
    syncFactionResource(player);
    pushLog(`${player.name} usou ${spell.name} para drenar ${unit.name}.`);
  }
  if (spell.id === "void-rite" && tile) {
    tile.markedBy = player.id;
    const ally = livingFieldUnits(player).find((entry) => entry.health < entry.maxHealth);
    if (ally) ally.health = Math.min(ally.maxHealth, ally.health + 1);
    pushLog(`${player.name} corrompeu ${terrainNames[tile.terrain]} com ${spell.name}.`);
  }
  if (spell.id === "mutable-copy" && unit) {
    unit.adaptationStage = Math.min(3, unit.adaptationStage + 1);
    unit.learnedEffect = "resistencia";
    syncFactionResource(player);
    pushLog(`${player.name} fortaleceu ${unit.name} com ${spell.name}.`);
  }
  if (spell.id === "counter-schema" && unit) {
    unit.attack = Math.max(0, unit.attack - 1);
    gainMageXp(player, 1, spell.name);
    pushLog(`${player.name} desmontou o ritmo de ${unit.name} com ${spell.name}.`);
  }
  if (spell.id === "root-snare" && tile) {
    effectHelpers.createTrap(player, tile.id, {
      name: "Armadilha de Raiz",
      passive: "Quando um inimigo entrar, sofre 1 de dano.",
      effectSetId: "sylvarion-vine-trap",
    });
    pushLog(`${player.name} plantou uma armadilha em ${terrainNames[tile.terrain]} com ${spell.name}.`);
  }
  if (spell.id === "ancestral-bloom" && unit) {
    unit.growth += 2;
    unit.health = Math.min(unit.maxHealth, unit.health + 1);
    maybeAwakenSylvarionUnit(unit);
    pushLog(`${player.name} impulsionou ${unit.name} com ${spell.name}.`);
  }
  discardSpell(player, spell);
  state.turnState.spellsPlayed += 1;
  if (player.build.climaxReady && !player.build.climaxTriggered) triggerClimax(player, `Grimorio ${spell.name}`);
}

function resolveSkillTarget(player, skillId, unit, tile) {
  if (skillId === "escama-imperial" && unit) {
    unit.health = Math.min(unit.maxHealth, unit.health + 2);
    unit.actionTraits.push("guardado");
    player.skills.principalUsed = true;
    pushLog(`${player.name} canalizou Escama Imperial sobre ${unit.name}.`);
  }
  if (skillId === "raiz-fundadora" && tile) {
    tile.awakenedBy = player.id;
    player.special.spirit += 2;
    syncFactionResource(player);
    player.skills.principalUsed = true;
    pushLog(`${player.name} despertou ${terrainNames[tile.terrain]} com Raiz Fundadora.`);
  }
  if (skillId === "memoria-verde" && unit) {
    unit.health = Math.min(unit.maxHealth, unit.health + 3);
    player.special.spirit += 1;
    syncFactionResource(player);
    player.skills.principalUsed = true;
    pushLog(`${player.name} restaurou ${unit.name} com Memoria Verde.`);
  }
  if (player.build.climaxReady && !player.build.climaxTriggered) triggerClimax(player, `Skill ${skillId}`);
}

function startTargetSelection(config) {
  state.targeting = config;
  pushLog(config.prompt || "Escolha um alvo no campo.");
}

function clearTargetSelection() {
  state.targeting = null;
}

function targetMatches(unit, tile, targeting) {
  if (!targeting) return false;
  if (targeting.target === "ally-unit") {
    return Boolean(unit) && unit.ownerId === targeting.playerId && unit.type !== "core";
  }
  if (targeting.target === "enemy-unit") {
    return Boolean(unit) && unit.ownerId !== targeting.playerId && !unit.neutral;
  }
  if (targeting.target === "owned-tile") {
    return Boolean(tile) && tile.ownerId === targeting.playerId;
  }
  return false;
}

function resolveManualTarget(unitId = null, tileId = null) {
  const targeting = state.targeting;
  if (!targeting) return;
  const player = getPlayer(targeting.playerId);
  const unit = unitId ? getUnitById(unitId) : null;
  const tile = tileId ? getTileById(tileId) : unit ? getTileById(unit.tileId) : null;
  if (!targetMatches(unit, tile, targeting)) {
    pushLog("Alvo invalido para esta magia ou habilidade.");
    return;
  }
  if (targeting.kind === "spell") {
    const spell = player.grimoireHand.find((entry) => entry.instanceId === targeting.sourceId);
    if (!spell) {
      clearTargetSelection();
      return;
    }
    resolveSpellTarget(player, spell, unit, tile);
  }
  if (targeting.kind === "skill") {
    resolveSkillTarget(player, targeting.effectId, unit, tile);
  }
  clearTargetSelection();
}

function activatePrincipalSkill(player) {
  if (isAuthoritativeRoomActive()) return dispatchRoomCommand({ type: "ACTIVATE_SKILL" });
  if (currentPlayer()?.id !== player.id || player.skills.principalUsed) return;
  const skill = getSkillDefinition(player, "principal");
  if (!skill) return;
  if (skill.id === "escama-imperial") {
    startTargetSelection({ kind: "skill", playerId: player.id, sourceId: player.id, effectId: skill.id, target: "ally-unit", prompt: "Escolha um aliado para receber Escama Imperial." });
    return;
  }
  if (skill.id === "raiz-fundadora") {
    startTargetSelection({ kind: "skill", playerId: player.id, sourceId: player.id, effectId: skill.id, target: "owned-tile", prompt: "Escolha um territorio aliado para despertar." });
    return;
  }
  if (skill.id === "memoria-verde") {
    startTargetSelection({ kind: "skill", playerId: player.id, sourceId: player.id, effectId: skill.id, target: "ally-unit", prompt: "Escolha um aliado para receber Memoria Verde." });
    return;
  }
  const allies = livingFieldUnits(player);
  const mage = player.units.find((unit) => unit.isMage);
  if (skill.id === "legado-fornalha") {
    gainDracoGem(player, "igneo", 1, "ativou Legado da Fornalha");
    gainDracoGem(player, "aureo", 1, "ativou Legado da Fornalha");
    player.special.furyActive = true;
    player.special.furyTurns = 1;
  }
  if (skill.id === "voo-interceptacao") {
    allies.filter((unit) => unit.furyPassive).slice(0, 2).forEach((unit) => {
      state.turnState.movedUnits.delete(unit.id);
      unit.move += 1;
      unit.actionTraits.push("voo-tempestario");
    });
  }
  if (skill.id === "escama-imperial") {
    allies.slice(0, 2).forEach((unit) => {
      unit.health = Math.min(unit.maxHealth, unit.health + 2);
      unit.actionTraits.push("guardado");
    });
  }
  if (skill.id === "liturgia-restante") {
    player.special.deathEchoes += 2;
    if (mage) getTileById(mage.tileId).markedBy = player.id;
    syncFactionResource(player);
  }
  if (skill.id === "camara-profana") {
    if (mage && livingFieldUnits(player).length < player.maxUnits) {
      const servo = createUnit(player, "soldier", "Servo Oco", { attack: 2, health: 3, range: 1, move: 1 }, mage.tileId, false, {
        baseName: "Servo Oco",
        baseIndex: 0,
        passive: "Servo fortalecido pela Skill Principal.",
      });
      servo.profaneForm = "agressiva";
    }
  }
  if (skill.id === "vazio-persistente") {
    player.special.voidPresence += 2;
    player.special.corruption += 1;
    syncFactionResource(player);
  }
  if (skill.id === "instinto-primario") {
    allies.slice(0, 2).forEach((unit) => {
      unit.adaptationStage = Math.min(3, unit.adaptationStage + 1);
    });
    syncFactionResource(player);
  }
  if (skill.id === "aprendizado-cruel") {
    allies.forEach((unit) => { unit.learnedEffect = "resistencia"; });
  }
  if (skill.id === "mutacao-estavel") {
    allies.slice(0, 2).forEach((unit) => {
      unit.adaptiveOverload = 0;
      unit.health = Math.min(unit.maxHealth, unit.health + 2);
    });
  }
  if (skill.id === "raiz-fundadora") {
    player.special.spirit += 2;
    if (mage) getTileById(mage.tileId).awakenedBy = player.id;
    syncFactionResource(player);
  }
  if (skill.id === "respiracao-bosque") {
    allies.slice(0, 2).forEach((unit) => {
      unit.growth += 2;
      unit.health = Math.min(unit.maxHealth, unit.health + 1);
      maybeAwakenSylvarionUnit(unit);
    });
    syncFactionResource(player);
  }
  if (skill.id === "memoria-verde") {
    allies.slice(0, 2).forEach((unit, index) => {
      unit.health = Math.min(unit.maxHealth, unit.health + (index === 0 ? 2 : 1));
    });
    player.special.spirit += 1;
    syncFactionResource(player);
  }
  player.skills.principalUsed = true;
  if (player.build.climaxReady && !player.build.climaxTriggered) triggerClimax(player, `Skill ${skill.name}`);
  pushLog(`${player.name} ativou a Skill Principal ${skill.name}.`);
}

function activateMageItem(player) {
  if (isAuthoritativeRoomActive()) {
    pushLog("Item do Mago ainda nao foi migrado para o multiplayer autoritativo.");
    return;
  }
  if (currentPlayer()?.id !== player.id || player.item.used) return;
  const item = getItemDefinition(player);
  if (!item) return;
  const allies = livingFieldUnits(player);
  const enemies = allEnemyUnits(player).sort((a, b) => (b.attack + b.health) - (a.attack + a.health));
  if (item.id === "pulseira-ritual") {
    player.essence += 2;
    drawCards(player, 1);
  }
  if (item.id === "selo-da-ruptura") {
    const target = enemies[0];
    if (target) {
      target.attack = Math.max(0, target.attack - 1);
      target.actionTraits.push("fragilizado");
      pushLog(`${target.name} foi fragilizado pelo Selo da Ruptura.`);
    }
  }
  if (item.id === "totem-de-marcha") {
    allies.slice(0, 2).forEach((unit) => {
      state.turnState.movedUnits.delete(unit.id);
      unit.move += 1;
      unit.actionTraits.push("voo-tempestario");
    });
  }
  if (item.id === "frasco-de-eco") {
    player.essence += 1;
    gainFactionResource(player, 1, `usou ${item.name}`);
  }
  player.item.used = true;
  if (player.build.climaxReady && !player.build.climaxTriggered) triggerClimax(player, `Item ${item.name}`);
  pushLog(`${player.name} usou o Item ${item.name}.`);
}

function activateFamiliar(player) {
  if (isAuthoritativeRoomActive()) {
    pushLog("Familiar ainda nao foi migrado para o multiplayer autoritativo.");
    return;
  }
  if (currentPlayer()?.id !== player.id || player.familiar.used) return;
  const familiar = getFamiliarDefinition(player);
  if (!familiar) return;
  const allies = livingFieldUnits(player).sort((a, b) => a.health - b.health);
  const enemies = allEnemyUnits(player).sort((a, b) => (b.attack + b.health) - (a.attack + a.health));
  if (familiar.id === "escriba-aurico") {
    drawCards(player, 1);
    player.essence += 1;
    updateFamiliarHint(player);
  }
  if (familiar.id === "raposa-de-orvalho") {
    allies.slice(0, 2).forEach((unit) => {
      unit.health = Math.min(unit.maxHealth, unit.health + 1);
      unit.move += 1;
      unit.actionTraits.push("voo-tempestario");
    });
  }
  if (familiar.id === "corvo-do-vazio") {
    const target = enemies[0];
    if (target) {
      target.attack = Math.max(0, target.attack - 1);
      target.health -= 1;
      pushLog(`${target.name} foi marcado pelo ${familiar.name}.`);
      checkUnitDeath(target);
    }
    gainFactionResource(player, 1, `ativou ${familiar.name}`);
  }
  player.familiar.used = true;
  player.familiar.hint = null;
  if (player.build.climaxReady && !player.build.climaxTriggered) triggerClimax(player, `Familiar ${familiar.name}`);
  pushLog(`${player.name} invocou o Familiar ${familiar.name} e ele silenciou apos liberar seu poder.`);
}

function renderSacrificePanel(player) {
  if (player.sacrificeDone) {
    return `<div class="resource-pills"><span class="pill">Sacrificio da rodada resolvido</span><span class="pill">Deck ${player.deck.length} • Mao ${player.hand.length} • Descarte ${player.discard.length}</span></div>`;
  }
  return `
    <div class="actions single-column">
      <button data-sacrifice="unit">Sacrificar 1 soldado: +2 Essencia</button>
      <button data-sacrifice="core">Ferir 1 Nucleo: +3 Essencia e comprar 1 carta</button>
      <button data-sacrifice="none">Nao sacrificar: comprar 1 carta tatica</button>
    </div>
    <div class="resource-pills">
      <span class="pill">Deck ${player.deck.length}</span>
      <span class="pill">Mao ${player.hand.length}</span>
      <span class="pill">Descarte ${player.discard.length}</span>
    </div>
  `;
}

function renderHandPanel() {
  const player = currentPlayer();
  if (!player) {
    handPanelEl.innerHTML = "<p>Nao ha jogador ativo.</p>";
    return;
  }
  const lockedBySacrifice = !player.sacrificeDone;
  const tacticalLimit = player.mageProgress?.perks.includes("mente-tatica") ? 2 : 1;
  const lockedByLimit = state.turnState.cardsPlayed >= tacticalLimit;
  const spellLimitReached = state.turnState.spellsPlayed >= 1;
  handPanelEl.innerHTML = `
    <p>${lockedBySacrifice ? "Resolva o sacrificio da rodada para liberar cartas." : lockedByLimit ? `Limite de ${tacticalLimit} carta(s) taticas por turno atingido.` : `Cartas taticas: ${state.turnState.cardsPlayed}/${tacticalLimit}`}</p>
    <p>${player.name} • mini-deck de ${player.faction.name}</p>
    ${player.hand.length ? player.hand.map((card) => `
      <article class="card-entry">
        <h4>${card.name}</h4>
        <p>${card.text}</p>
        <small>${card.type} • Deck ${player.deck.length} • Descarte ${player.discard.length}</small>
        <button data-card-id="${card.instanceId}" ${lockedBySacrifice || lockedByLimit ? "disabled" : ""}>Usar carta</button>
      </article>
    `).join("") : "<p>Sem cartas na mao.</p>"}
  `;
  handPanelEl.querySelectorAll("[data-card-id]").forEach((button) => {
    button.addEventListener("click", async () => {
      await useCard(player, button.dataset.cardId);
      render();
    });
  });
  handPanelEl.innerHTML += `
    <div class="card-entry">
      <h4>Grimorio</h4>
      <small>Deck ${player.grimoireDeck.length} â€¢ Mao ${player.grimoireHand.length} â€¢ Descarte ${player.grimoireDiscard.length}</small>
      ${player.grimoireHand.length ? player.grimoireHand.map((spell) => `
        <article class="card-entry">
          <h4>${spell.name}</h4>
          <p>${spell.text}</p>
          <small>Spell â€¢ Custo ${spell.cost} â€¢ Alvo ${spell.target}</small>
          <button data-spell-id="${spell.instanceId}" ${spellLimitReached ? "disabled" : ""}>Conjurar</button>
        </article>
      `).join("") : "<p>Sem magias na mao.</p>"}
    </div>
  `;
  handPanelEl.querySelectorAll("[data-spell-id]").forEach((button) => {
    button.addEventListener("click", () => {
      useSpell(player, button.dataset.spellId);
      render();
    });
  });
}

function renderSelection() {
  if (state.selectedUnitId) {
    const unit = getUnitById(state.selectedUnitId);
    if (!unit) {
      selectionCardEl.innerHTML = "<p>A selecao nao esta mais em campo.</p>";
      return;
    }
    const player = getPlayer(unit.ownerId);
    const activatedEffects = player ? getActivatedEffectsForUnit(unit, player, effectHelpers) : [];
    const manualTarget = state.targeting && targetMatches(unit, getTileById(unit.tileId), state.targeting);
    selectionCardEl.innerHTML = `
      <h3>${unit.name}</h3>
      <div class="selection-meta">
        <span>${unit.factionName}</span>
        <span>${unit.health}/${unit.maxHealth} Vida</span>
      </div>
      <ul>
        <li>Tipo: ${unit.type === "core" ? "Nucleo do Vazio" : unit.isMage ? "Mago Real" : unit.type === "creature" ? "Criatura" : unit.evolved ? `Variante ${unit.variantPath}` : "Soldado Base"}</li>
        <li>Ataque ${unit.attack} • Alcance ${unit.range} • Movimento ${unit.move}</li>
        <li>Territorio: ${terrainNames[getTileById(unit.tileId).terrain]}</li>
        <li>${unit.passive || "Sem passiva especial."}</li>
        ${unit.dracoSubgenre ? `<li>Subgenero draconico: ${gemLabel(unit.dracoSubgenre)}</li>` : ""}
        ${unit.profaneForm ? `<li>Forma profana: ${unit.profaneForm}</li>` : ""}
        ${unit.adaptationStage ? `<li>Cadeia adaptativa: ${unit.adaptationStage}</li>` : ""}
        ${unit.growth ? `<li>Crescimento: ${unit.growth}</li>` : ""}
        ${unit.awakenedForm ? `<li>Despertar ancestral: ativo</li>` : ""}
        ${player ? `<li>Recursos de faccao: ${player.factionResource} ${player.faction.resource}</li>` : ""}
      </ul>
      <div class="actions">${buildActionButtons(unit)}</div>
      ${manualTarget ? `<div class="actions single-column"><button data-target-unit="${unit.id}">Escolher como alvo</button></div>` : ""}
      ${activatedEffects.length ? `
        <div class="selection-card">
          <h3>Efeitos em Campo</h3>
          ${activatedEffects.map((effect) => `
            <article class="card-entry">
              <h4>${effect.label}</h4>
              <p>${effect.text}</p>
              <button data-unit-effect="${effect.id}" data-unit-id="${unit.id}">Ativar efeito</button>
            </article>
          `).join("")}
        </div>
      ` : ""}
    `;
    selectionCardEl.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", async () => handleAction(button.dataset.action, unit.id));
    });
    selectionCardEl.querySelectorAll("[data-target-unit]").forEach((button) => {
      button.addEventListener("click", () => {
        resolveManualTarget(button.dataset.targetUnit, null);
        render();
      });
    });
    selectionCardEl.querySelectorAll("[data-unit-effect]").forEach((button) => {
      button.addEventListener("click", () => {
        activateUnitFieldEffect(button.dataset.unitId, button.dataset.unitEffect);
        render();
      });
    });
    return;
  }

  if (state.selectedTileId) {
    const tile = getTileById(state.selectedTileId);
    const occupants = tile.units.map(getUnitById).filter(Boolean);
    const manualTarget = state.targeting && targetMatches(null, tile, state.targeting);
    selectionCardEl.innerHTML = `
      <h3>${terrainNames[tile.terrain]}</h3>
      <p>${tile.ownerId ? `${getPlayer(tile.ownerId).name} controla este territorio.` : "Territorio neutro."}</p>
      <ul>
        <li>Posicao: ${tile.x}, ${tile.y}</li>
        <li>Bonus: ${terrainBonusText(tile)}</li>
        <li>Unidades presentes: ${occupants.length}</li>
        ${tile.awakenedBy ? `<li>Desperto por ${getPlayer(tile.awakenedBy).name}</li>` : ""}
        ${tile.markedBy ? `<li>Marcado por ${getPlayer(tile.markedBy).name}</li>` : ""}
      </ul>
      ${manualTarget ? `<div class="actions single-column"><button data-target-tile="${tile.id}">Escolher territorio</button></div>` : ""}
    `;
    selectionCardEl.querySelectorAll("[data-target-tile]").forEach((button) => {
      button.addEventListener("click", () => {
        resolveManualTarget(null, button.dataset.targetTile);
        render();
      });
    });
    return;
  }

  selectionCardEl.innerHTML = state.targeting
    ? `<p>${state.targeting.prompt || "Escolha um alvo no campo."}</p>`
    : "<p>Selecione uma unidade ou territorio para ver detalhes e acoes.</p>";
}

function buildActionButtons(unit) {
  const player = currentPlayer();
  if (!player || unit.ownerId !== player.id) {
    return `<button disabled>Somente o dono pode agir</button><button disabled>Observe o campo</button>`;
  }
  const disabledMove = state.turnState.movedUnits.has(unit.id) || unit.move === 0;
  const disabledAct = state.turnState.actedUnits.has(unit.id);
  const canRecruit = unit.isMage && !state.turnState.recruited;
  const canMage = unit.isMage && !state.turnState.mageUsed;
  const canEvolve = unit.type === "soldier" && !unit.evolved && player.essence >= 2;
  return `
    <button data-action="move" ${disabledMove ? "disabled" : ""}>Mover</button>
    <button data-action="attack" ${disabledAct || unit.attack === 0 ? "disabled" : ""}>Atacar</button>
    <button data-action="capture" ${disabledAct || unit.type === "core" ? "disabled" : ""}>Capturar</button>
    <button data-action="evolve" ${!canEvolve ? "disabled" : ""}>Evoluir</button>
    <button data-action="recruit" ${!canRecruit ? "disabled" : ""}>Invocar</button>
    <button data-action="faction" ${disabledAct ? "disabled" : ""}>Mecanica</button>
    <button data-action="mage" ${!canMage ? "disabled" : ""}>Magia</button>
    <button data-action="rest" ${disabledAct ? "disabled" : ""}>Fortificar</button>
  `;
}

async function handleAction(action, unitId) {
  const unit = getUnitById(unitId);
  if (!unit) return;
  if (isAuthoritativeRoomActive() && action !== "move") {
    pushLog("Esta acao ainda nao foi migrada para o multiplayer autoritativo.");
    render();
    return;
  }
  if (action === "move") await moveUnit(unit);
  if (action === "attack") attackWithUnit(unit);
  if (action === "capture") captureWithUnit(unit);
  if (action === "evolve") evolveUnit(unit);
  if (action === "recruit") recruitUnit(unit);
  if (action === "faction") useFactionAction(unit);
  if (action === "mage") useMageAbility(unit);
  if (action === "rest") fortifyUnit(unit);
  render();
}

function activateUnitFieldEffect(unitId, effectId) {
  const unit = getUnitById(unitId);
  if (!unit) return;
  if (unit.ownerId !== currentPlayer()?.id) {
    pushLog("Somente o jogador ativo pode ativar efeitos em campo.");
    return;
  }
  const activated = activateFieldEffect(state, unitId, effectId, effectHelpers);
  if (!activated) {
    pushLog("Nao foi possivel ativar este efeito agora.");
    return;
  }
  if (currentPlayer().build.climaxReady && !currentPlayer().build.climaxTriggered) {
    triggerClimax(currentPlayer(), `Efeito em campo de ${unit.name}`);
  }
}

function moveUnit(unit) {
  if (isAuthoritativeRoomActive()) return dispatchRoomCommand({ type: "MOVE_UNIT", unitId: unit.id });
  const destinations = neighboringTiles(getTileById(unit.tileId)).filter((tile) => isTileAccessible(unit, tile));
  if (!destinations.length) {
    pushLog(`${unit.name} nao encontrou rota segura para avancar.`);
    return;
  }
  const target = destinations.sort(tilePreference(unit))[0];
  relocateUnit(unit, target.id);
  state.turnState.movedUnits.add(unit.id);
  pushLog(`${ownerPrefix(unit)} moveu para ${terrainNames[target.terrain]}.`);
  emitGameEvent(state, { type: "UNIT_ENTERED_TILE", unitId: unit.id, unitOwnerId: unit.ownerId, tileId: target.id }, effectHelpers);
  if (state.mode.id === "royale" && isInExclusionZone(target)) {
    unit.health -= 1;
    pushLog(`A Zona de Exclusao queimou ${unit.name} por 1 de dano.`);
    checkUnitDeath(unit);
  }
}

function attackWithUnit(unit) {
  const enemies = enemiesInRange(unit);
  if (!enemies.length) {
    pushLog(`${unit.name} nao encontrou alvo no alcance.`);
    return;
  }
  const target = pickLowestHealthTarget(enemies);
  const damage = computeAttackDamage(unit, target, computeAttackBonus);
  dealDamage(unit, target, damage);
  state.turnState.actedUnits.add(unit.id);
  if (canRetaliate(unit, target, distanceBetween)) {
    const retaliation = Math.max(1, target.attack - computeDefenseReduction(unit));
    dealDamage(target, unit, retaliation, true);
  }
}

function captureWithUnit(unit) {
  const tile = getTileById(unit.tileId);
  const player = currentPlayer();
  if (tile.ownerId === player.id) {
    pushLog(`${unit.name} ja esta em territorio aliado.`);
    state.turnState.actedUnits.add(unit.id);
    return;
  }
  const requiredPresence = state.cycle === "day" ? 1 : 2;
  const owner = tile.ownerId ? getPlayer(tile.ownerId) : null;
  const breachDiscount = owner && owner.cores < 3 ? 1 : 0;
  const alliesHere = tile.units
    .map(getUnitById)
    .filter((other) => other && other.ownerId === player.id && other.type !== "core").length;
  if (alliesHere < Math.max(1, requiredPresence - breachDiscount) && !unit.evolved) {
    if (player.factionId === "adapt") gainFactionResource(player, 1, "ganhou Instinto por falha de captura");
    pushLog(`Captura falhou em ${terrainNames[tile.terrain]}: presenca insuficiente para ${state.cycle === "day" ? "o Dia" : "a Noite"}.`);
    state.turnState.actedUnits.add(unit.id);
    return;
  }
  tile.ownerId = player.id;
  player.captureProgress += tile.terrain === "center" ? 2 : 1;
  gainMageXp(player, 1, `capturou ${terrainNames[tile.terrain]}`);
  if (player.factionId === "sylvarion") gainFactionResource(player, 1, "transformou dominio em Raiz");
  if (player.factionId === "adapt") gainFactionResource(player, 1, "aprendeu com a ocupacao do terreno");
  pushLog(`${player.name} capturou ${terrainNames[tile.terrain]} com ${unit.name}.`);
  state.turnState.actedUnits.add(unit.id);
}

function evolveUnit(unit) {
  const player = currentPlayer();
  if (player.factionId === "adapt" && (!hasCommanderOnline(player) || unit.adaptationStage < 1)) {
    pushLog(`${player.name} precisa do comandante em campo e de pelo menos 1 etapa adaptativa para evoluir.`);
    return;
  }
  const base = player.faction.bases[unit.baseIndex];
  if (!base) {
    pushLog(`${unit.name} nao possui linha de evolucao registrada.`);
    return;
  }
  const preferredPath = player.factionId === "draco" || player.factionId === "sylvarion" ? "Marcial" : "Mistica";
  const chosen = pickVariant(base, preferredPath, unit);
  const bonusCost = player.factionId === "adapt" && player.factionResource >= 3 ? 0 : 2;
  if (player.essence < bonusCost) {
    pushLog(`${player.name} nao possui Essencia suficiente para evoluir ${unit.name}.`);
    return;
  }
  player.essence -= bonusCost;
  if (player.factionId === "adapt" && bonusCost === 0) player.factionResource -= 3;
  unit.name = chosen.name;
  unit.attack = chosen.stats.attack;
  unit.maxHealth = chosen.stats.health;
  unit.health = Math.min(unit.maxHealth, unit.health + 1);
  unit.range = chosen.stats.range;
  unit.move = chosen.stats.move;
  unit.evolved = true;
  unit.variantPath = chosen.path;
  unit.passive = chosen.passive;
  if (player.factionId === "adapt") {
    unit.adaptationStage += 1;
    if (unit.adaptationStage >= 3) unit.adaptiveOverload += 1;
  }
  assignUnitIdentity(player, unit);
  syncFactionResource(player);
  pushLog(`${player.name} evoluiu ${base.name} em ${chosen.name} (${chosen.path}).`);
}

function recruitUnit(mageUnit) {
  const player = currentPlayer();
  if (livingFieldUnits(player).length >= player.maxUnits) {
    pushLog(`${player.name} atingiu o limite de tropas em campo.`);
    return;
  }
  if (player.essence < 2) {
    pushLog(`${player.name} precisa de 2 Essencia para invocar tropas.`);
    return;
  }
  const baseIndex = findLowestHealthBaseIndex(player);
  const base = player.faction.bases[baseIndex];
  player.essence -= 2;
  createUnit(player, "soldier", base.name, { ...base.stats }, mageUnit.tileId, false, {
    baseName: base.name,
    baseIndex,
    passive: base.passive,
  });
  if (player.factionId === "necro" && player.special.deathEchoes > 0) {
    player.special.deathEchoes -= 1;
    player.special.voidPresence += 1;
    syncFactionResource(player);
    pushLog(`${player.name} consumiu 1 Eco da Morte para estabilizar a invocacao profana.`);
  }
  state.turnState.recruited = true;
  pushLog(`${player.name} invocou ${base.name} no territorio do Mago.`);
}

function useFactionAction(unit) {
  const player = currentPlayer();
  if (player.factionId === "draco") {
    if (totalDracoGems(player) < 2) {
      pushLog(`${player.name} precisa de 2 Gemas para acionar o legado draconico.`);
      return;
    }
    const spent = spendDracoGem(player, ["ferrifero", "aureo", "igneo", "tempestario", "abissal"]);
    const spentTwo = spendDracoGem(player, ["ferrifero", "aureo", "igneo", "tempestario", "abissal"]);
    unit.health = Math.min(unit.maxHealth, unit.health + (spent === "ferrifero" || spentTwo === "ferrifero" ? 3 : 2));
    if (spent === "tempestario" || spentTwo === "tempestario") unit.move += 1;
    pushLog(`${player.name} canalizou Gemas draconicas para reforcar ${unit.name}.`);
  }
  if (player.factionId === "necro") {
    if (player.special.deathEchoes < 1 && player.special.corruption < 1) {
      pushLog(`${player.name} precisa de Ecos ou Corrupcao para distorcer a invocacao.`);
      return;
    }
    if (livingFieldUnits(player).length >= player.maxUnits) {
      pushLog(`${player.name} nao tem espaco de campo para levantar outro servo.`);
      return;
    }
    if (player.special.deathEchoes > 0) {
      player.special.deathEchoes -= 1;
    } else {
      player.special.corruption -= 1;
    }
    createUnit(player, "soldier", "Servo Oco", { attack: 1, health: 2, range: 1, move: 1 }, unit.tileId, false, {
      baseName: "Servo Oco",
      baseIndex: 0,
      passive: "Invocado pelos Ossos. Some ao fim da rodada se nao lutar.",
    });
    player.special.voidPresence += 1;
    syncFactionResource(player);
    pushLog(`${player.name} ergueu um Servo Oco em ${terrainNames[getTileById(unit.tileId).terrain]}.`);
  }
  if (player.factionId === "adapt") {
    if (!hasCommanderOnline(player)) {
      pushLog(`${player.name} nao pode adaptar sem o comandante em campo.`);
      return;
    }
    if (unit.adaptationStage < 1) {
      pushLog(`${unit.name} ainda nao abriu a primeira etapa da Cadeia Adaptativa.`);
      return;
    }
    if (!unit.actionTraits.includes("surto")) {
      unit.actionTraits.push("surto");
      unit.move += 1;
      unit.attack += 1;
    }
    if (unit.adaptationStage >= 2) unit.range += 1;
    if (unit.adaptationStage >= 3) unit.adaptiveOverload += 1;
    syncFactionResource(player);
    pushLog(`${player.name} adaptou ${unit.name}: cadeia ${unit.adaptationStage} entrou em fluxo de combate.`);
  }
  if (player.factionId === "sylvarion") {
    if (player.special.spirit < 1 && totalGrowth(player) < 2) {
      pushLog(`${player.name} precisa de Espirito ou Crescimento para despertar o territorio.`);
      return;
    }
    if (player.special.spirit > 0) {
      player.special.spirit -= 1;
    } else {
      consumeGrowth(player, 2);
    }
    const tile = getTileById(unit.tileId);
    tile.awakenedBy = player.id;
    unit.health = Math.min(unit.maxHealth, unit.health + 2);
    unit.growth += 1;
    maybeAwakenSylvarionUnit(unit);
    syncFactionResource(player);
    pushLog(`${player.name} despertou ${terrainNames[tile.terrain]} e fortaleceu ${unit.name}.`);
  }
  state.turnState.actedUnits.add(unit.id);
}

function useMageAbility(unit) {
  if (!unit.isMage) {
    pushLog("Apenas o Mago Real pode usar a habilidade de arquétipo.");
    return;
  }
  const player = currentPlayer();
  if (player.factionId === "draco") {
    const dracoUnits = livingFieldUnits(player).filter((other) => other.furyPassive);
    if (!dracoUnits.length) return;
    player.special.furyActive = true;
    player.special.furyTurns = 1;
    dracoUnits.forEach((dracoUnit) => {
      if (dracoUnit.dracoSubgenre === "igneo") dracoUnit.attack += 1;
      if (dracoUnit.dracoSubgenre === "tempestario") dracoUnit.move += 1;
      if (dracoUnit.dracoSubgenre === "ferrifero") dracoUnit.health = Math.min(dracoUnit.maxHealth, dracoUnit.health + 2);
      if (dracoUnit.dracoSubgenre === "aureo") player.essence += 1;
      if (dracoUnit.dracoSubgenre === "abissal") dracoUnit.attack += 1;
    });
    gainDracoGem(player, "aureo", 1, "ativou a Furia de Comando");
    pushLog(`${unit.name} despertou a Furia: toda unidade com passiva Furia recebeu um efeito do seu legado.`);
  }
  if (player.factionId === "necro") {
    const tile = getTileById(unit.tileId);
    tile.markedBy = player.id;
    player.special.corruption += 1;
    syncFactionResource(player);
    pushLog(`${unit.name} marcou ${terrainNames[tile.terrain]}; mortes aqui renderao Ecos e ampliarao a Presenca do Vazio.`);
  }
  if (player.factionId === "adapt") {
    if (!hasCommanderOnline(player)) {
      pushLog(`${unit.name} nao pode comandar a adaptacao fora de campo.`);
      return;
    }
    const visibleEnemy = allEnemyUnits(player).find((enemy) => enemy.evolved || enemy.passive);
    if (!visibleEnemy) {
      pushLog(`${unit.name} nao encontrou traco inimigo para copiar.`);
      return;
    }
    unit.passive = `Copiou: ${visibleEnemy.passive || visibleEnemy.name}`;
    livingFieldUnits(player).forEach((ally) => {
      if (ally.id !== unit.id) ally.adaptationStage = Math.min(3, ally.adaptationStage + 1);
    });
    syncFactionResource(player);
    pushLog(`${unit.name} copiou um traco de ${visibleEnemy.name}.`);
  }
  if (player.factionId === "sylvarion") {
    const tile = getTileById(unit.tileId);
    tile.awakenedBy = player.id;
    livingFieldUnits(player).forEach((ally) => {
      if (ally.tileId === unit.tileId || getTileById(ally.tileId).ownerId === player.id) ally.growth += 1;
      maybeAwakenSylvarionUnit(ally);
    });
    syncFactionResource(player);
    pushLog(`${unit.name} despertou o solo em volta de ${terrainNames[tile.terrain]} e alimentou o Ciclo Natural.`);
  }
  state.turnState.mageUsed = true;
}

function fortifyUnit(unit) {
  const player = currentPlayer();
  const healAmount = Math.max(0, 1 - healingPenaltyFor(player));
  unit.health = Math.min(unit.maxHealth, unit.health + healAmount);
  if (player.factionId === "sylvarion" && player.skills.minor === "raiz-imovel" && !player.skills.roundFlags.rootedCalm) {
    player.skills.roundFlags.rootedCalm = true;
    unit.growth += 1;
  }
  if (state.cycle === "day" && currentPlayer().factionId === "sylvarion") {
    unit.health = Math.min(unit.maxHealth, unit.health + Math.max(0, 1 - healingPenaltyFor(player)));
    unit.growth += 1;
    maybeAwakenSylvarionUnit(unit);
  }
  pushLog(`${unit.name} se fortaleceu e recuperou folego.`);
  state.turnState.actedUnits.add(unit.id);
}

function endTurn() {
  if (isAuthoritativeRoomActive()) return dispatchRoomCommand({ type: "END_TURN" });
  cleanupTemporaryTraits();
  state.players.forEach(tickEffectCooldowns);
  const order = activeTurnOrder();
  state.turnCursor += 1;
  if (state.turnCursor >= order.length) {
    state.turnCursor = 0;
    resolveRoundTransition();
  }
  resetTurnState();
  const player = currentPlayer();
  if (!player) {
    determineWinner();
  } else {
    pushLog(`Turno de ${player.name} (${player.faction.name}) no ${state.cycle === "day" ? "Dia" : "Noite"}.`);
    emitGameEvent(state, { type: "TURN_STARTED", playerId: player.id }, effectHelpers);
    emitFamiliarHint(player);
  }
  render();
}

function resolveRoundTransition() {
  const previousCycle = state.cycle;
  spawnCycleCreatures();
  if (state.mode.id === "royale" && state.round % 3 === 0) {
    applyExclusionZone();
  }
  if (state.cycle === "night") state.round += 1;
  state.cycle = state.cycle === "day" ? "night" : "day";
  applyRoundIncome();
  resolveEvent();
  if (previousCycle === "day" && state.mode.id === "royale") {
    awardPoliticalCard();
  }
  if (state.cycle === "day") {
    recycleTacticalCards();
    state.players.forEach((player) => {
      player.sacrificeDone = false;
      drawCards(player, 1);
      drawSpells(player, player.mageProgress?.perks.includes("tempo-arcano") ? 2 : 1);
    });
    resetSkillRoundFlags();
  }
  refreshPeakMoments();
  state.players.forEach(evaluateClimaxWindow);
  emitFamiliarHint(currentPlayer());
  determineWinner();
}

function recycleTacticalCards() {
  recycleDiscardPile(state.players, pushLog);
}

function spawnCycleCreatures() {
  const availableTiles = state.board.filter((tile) => tile.units.length === 0);
  if (!availableTiles.length) return;
  const spawnCount = state.mode.id === "duel" ? 1 : 2;
  const preferredTerrain = state.cycle === "day" ? ["forest", "sanctuary", "pinnacle"] : ["ossuary", "drake", "center"];
  for (let i = 0; i < spawnCount; i += 1) {
    const preferredIndex = availableTiles.findIndex((candidate) => preferredTerrain.includes(candidate.terrain));
    const fallbackIndex = Math.min(i, availableTiles.length - 1);
    const index = preferredIndex >= 0 ? preferredIndex : fallbackIndex;
    const [tile] = availableTiles.splice(index, 1);
    if (!tile) continue;
    const creature = createNeutralCreature(state.cycle, tile.id);
    pushLog(`${creature.name} emergiu em ${terrainNames[tile.terrain]} sob o ${state.cycle === "day" ? "Dia" : "veu da Noite"}.`);
  }
}

function applyCaptureIncome(initial = false) {
  state.players.forEach((player) => {
    if (!player.alive) return;
    const territories = state.board.filter((tile) => tile.ownerId === player.id);
    let bonus = territories.length;
    if (state.cycle === "day" && territories.some((tile) => tile.terrain === "center")) bonus += 1;
    if (state.cycle === "day") {
      territories.forEach((tile) => {
        if (tile.terrain === "sanctuary") bonus += 1;
        if (tile.awakenedBy === player.id) player.factionResource += 1;
      });
    }
    if (state.cycle === "night") {
      territories.forEach((tile) => {
        if (tile.terrain === "ossuary" && player.factionId === "necro") bonus += 1;
      });
    }
    player.essence += state.mode.resourcesPerTurn + bonus;
    if (player.build.id === "engine" && territories.length >= 3 && !player.build.climaxTriggered && state.round >= 3) {
      player.build.climaxReady = true;
    }
    if (!initial) pushLog(`${player.name} absorveu ${state.mode.resourcesPerTurn + bonus} Essencia do ciclo.`);
  });
}

function awardPoliticalCard() {
  const leader = [...state.players]
    .filter((player) => player.alive)
    .sort((a, b) => controlledTerritories(b) - controlledTerritories(a))[0];
  if (!leader) return;
  drawCards(leader, 1);
  pushLog(`${leader.name} controlou mais territorios no fim do Dia e comprou 1 carta politica.`);
}

function applyRoundIncome(initial = false) {
  applyCaptureIncome(initial);
  state.players.forEach((player) => {
    if (!player.alive) return;
    livingFieldUnits(player).forEach((unit) => {
      const tile = getTileById(unit.tileId);
      if (state.cycle === "day" && tile.ownerId === player.id) {
        unit.health = Math.min(unit.maxHealth, unit.health + Math.max(0, 1 - healingPenaltyFor(player)));
      }
      if (player.factionId === "draco" && tile.terrain === "drake") gainDracoGem(player, "ferrifero", 1, "fortificou o Covil Draconico");
      if (player.factionId === "adapt" && tile.terrain === "mutable") {
        unit.adaptationStage = Math.min(3, unit.adaptationStage + 1);
        syncFactionResource(player);
        pushLog(`${unit.name} sintonizou a Fenda Mutavel e avancou sua Cadeia Adaptativa.`);
      }
      if (player.factionId === "sylvarion" && tile.ownerId === player.id) {
        unit.growth += 1;
        maybeAwakenSylvarionUnit(unit);
        syncFactionResource(player);
        pushLog(`${unit.name} preservou o territorio e ganhou Crescimento.`);
      }
      if (player.factionId === "necro" && player.special.voidPresence >= 3 && (tile.markedBy === player.id || tile.terrain === "ossuary")) {
        allEnemyUnits(player).filter((enemy) => enemy.tileId === tile.id).forEach((enemy) => {
          enemy.health -= 1;
          pushLog(`${enemy.name} sofreu 1 de dano passivo pela Presenca do Vazio.`);
          checkUnitDeath(enemy);
        });
      }
    });
  });
}

function resolveEvent() {
  const deckKey = state.cycle;
  const discardKey = `${state.cycle}Discard`;
  if (!state.eventDecks[deckKey].length) {
    state.eventDecks[deckKey] = shuffle(state.eventDecks[discardKey]);
    state.eventDecks[discardKey] = [];
  }
  const event = state.eventDecks[deckKey].shift();
  if (!event) return;
  state.eventDecks[discardKey].push(event);
  state.lastEvent = event;
  pushLog(`Evento de ${state.cycle === "day" ? "Dia" : "Noite"}: ${event.name}. ${event.text}`);
  if (event.name === "Sol Alto") {
    state.players.forEach((player) => livingFieldUnits(player).forEach((unit) => {
      const heal = Math.max(0, 1 - healingPenaltyFor(player));
      unit.health = Math.min(unit.maxHealth, unit.health + heal);
    }));
  }
  if (event.name === "Sangue Frio") {
    state.players.forEach((player) => {
      if (player.factionId === "necro") gainFactionResource(player, 1, "sentiu o campo se tornar um ossario");
    });
  }
}

function applyExclusionZone() {
  state.board.forEach((tile) => {
    if (!isInExclusionZone(tile)) return;
    tile.units.map(getUnitById).filter(Boolean).forEach((unit) => {
      unit.health -= 2;
      pushLog(`A Tempestade corroeu ${unit.name} em ${terrainNames[tile.terrain]}.`);
      checkUnitDeath(unit);
    });
  });
}

function determineWinner() {
  const survivors = state.players.filter((player) => player.alive && countAliveCores(player) > 0);
  if (survivors.length <= 1) {
    if (survivors[0]) pushLog(`${survivors[0].name} venceu com ${survivors[0].faction.name}.`);
    endTurnButton.disabled = true;
    return;
  }
  if (state.mode.id === "alliance") {
    const liveTeams = [...new Set(survivors.map((player) => player.team))];
    if (liveTeams.length === 1) {
      pushLog(`A Equipe ${liveTeams[0]} triunfou em ${state.mode.label}.`);
      endTurnButton.disabled = true;
    }
  }
}

function evaluateClimaxWindow(player) {
  if (!player.alive) return;
  player.build.climaxReady = false;
  player.build.climaxReason = "";
  const evolvedCount = player.units.filter((unit) => unit.evolved).length;
  const enemyReference = state.players.find((other) => other.id !== player.id && other.alive) || null;
  if (player.factionId === "sylvarion" && state.round <= 3 && awakenedTerritories(player) >= 2) {
    player.build.climaxReady = true;
    player.build.climaxReason = "Sylvarion dominou espaco cedo com territorio vivo e armadilhas.";
    return;
  }
  if (player.factionId === "draco" && state.round >= 3 && state.round <= 5 && (totalDracoGems(player) >= 4 || evolvedCount >= 1)) {
    player.build.climaxReady = true;
    player.build.climaxReason = "Draco Fury atingiu o meio ideal para transformar Gemas em pressao.";
    return;
  }
  if (player.factionId === "necro" && state.round >= 4 && player.special.voidPresence + player.special.deathEchoes >= 7) {
    player.build.climaxReady = true;
    player.build.climaxReason = "Necrovaley ja acumulou mortos e ecos o bastante para acelerar o colapso inimigo.";
    return;
  }
  if (player.factionId === "adapt" && shouldAdaptClimax(player, enemyReference)) {
    player.build.climaxReady = true;
    player.build.climaxReason = "Os Adaptaveis ja leram o oponente e podem escolher o auge com seguranca.";
    return;
  }
  if (player.build.id === "vanguard" && state.round <= 2 && controlledTerritories(player) >= 2) {
    player.build.climaxReady = true;
    player.build.climaxReason = "A build de abertura ja conquistou espaco suficiente para acelerar.";
  }
  if (player.build.id === "engine" && state.round >= 3 && controlledTerritories(player) >= 3) {
    player.build.climaxReady = true;
    player.build.climaxReason = "A build de meio de jogo chegou no ponto em que controle e valor se cruzam.";
  }
  if (player.build.id === "cataclysm" && state.round >= 5) {
    player.build.climaxReady = true;
    player.build.climaxReason = "A build tardia encontrou mapa aberto para explodir no momento certo.";
  }
  if (player.build.id === "mirror" && shouldAdaptClimax(player, enemyReference)) {
    player.build.climaxReady = true;
    player.build.climaxReason = "A build adaptativa terminou a leitura e encontrou a melhor janela.";
  }
}

function shouldAdaptClimax(player, enemyReference) {
  if (!enemyReference) return false;
  if (player.build.climaxWindow === "early") return state.round <= 2 && highestAdaptationStage(player) >= 2;
  if (player.build.climaxWindow === "mid") return state.round >= 3 && state.round <= 5 && highestAdaptationStage(player) >= 2;
  if (player.build.climaxWindow === "late") return state.round >= 5 && highestAdaptationStage(player) >= 3;
  if (player.build.climaxWindow === "adaptive") {
    const rangedEnemyCount = enemyReference.units.filter((unit) => unit.range >= 2).length;
    const frontlineEnemyCount = enemyReference.units.filter((unit) => unit.range <= 1 && unit.type !== "core").length;
    player.build.genericTestEffect = rangedEnemyCount >= frontlineEnemyCount ? "alcance" : "penetracao";
    return highestAdaptationStage(player) >= 2;
  }
  return false;
}

function triggerClimax(player, reason) {
  player.build.climaxTriggered = true;
  player.build.climaxReady = false;
  player.build.climaxReason = reason;
  if (player.build.id === "vanguard") {
    player.essence += 2;
    livingFieldUnits(player).slice(0, 2).forEach((unit) => { unit.move += 1; unit.actionTraits.push("voo-tempestario"); });
  }
  if (player.build.id === "engine") {
    player.essence += 2;
    drawCards(player, 1);
    player.factionResource += 1;
  }
  if (player.build.id === "cataclysm") {
    livingFieldUnits(player).forEach((unit) => { unit.attack += 1; unit.actionTraits.push("brasa-dominante"); });
  }
  if (player.build.id === "mirror") {
    const effect = player.build.genericTestEffect || "resistencia";
    livingFieldUnits(player).forEach((unit) => {
      unit.learnedEffect = effect;
      if (effect === "alcance") unit.range += 1;
      if (effect === "penetracao") unit.attack += 1;
    });
  }
  pushLog(`${player.name} capitalizou o clímax do deck: ${reason}.`);
}

function awakenedTerritories(player) {
  return state.board.filter((tile) => tile.awakenedBy === player.id).length;
}

function cleanupTemporaryTraits() {
  state.players.forEach((player) => {
    if (player.factionId === "draco" && player.special.furyTurns > 0) {
      player.special.furyTurns -= 1;
      if (player.special.furyTurns <= 0) {
        player.special.furyActive = false;
        player.units.forEach((unit) => {
          if (unit.dracoSubgenre === "igneo" || unit.dracoSubgenre === "abissal") unit.attack = Math.max(1, unit.attack - 1);
          if (unit.dracoSubgenre === "tempestario") unit.move = Math.max(1, unit.move - 1);
        });
      }
    }
    player.units.forEach((unit) => {
      if (unit.actionTraits.includes("surto")) {
        unit.attack -= 1;
        unit.move -= 1;
        unit.actionTraits = unit.actionTraits.filter((trait) => trait !== "surto");
        if (unit.range > 1 && player.factionId === "adapt") unit.range -= 1;
      }
      if (unit.actionTraits.includes("voo-tempestario")) {
        unit.move = Math.max(1, unit.move - 1);
        unit.actionTraits = unit.actionTraits.filter((trait) => trait !== "voo-tempestario");
      }
      if (unit.actionTraits.includes("forma-profana")) {
        unit.attack = Math.max(1, unit.attack - 1);
        unit.range = Math.max(1, unit.range - 1);
        unit.actionTraits = unit.actionTraits.filter((trait) => trait !== "forma-profana");
      }
      if (unit.actionTraits.includes("brasa-dominante")) {
        unit.actionTraits = unit.actionTraits.filter((trait) => trait !== "brasa-dominante");
      }
      if (unit.actionTraits.includes("guardado")) {
        unit.actionTraits = unit.actionTraits.filter((trait) => trait !== "guardado");
      }
      if (player.factionId === "adapt" && unit.adaptiveOverload > 0) {
        if (player.skills.minor === "sobrecarga-fria" && !player.skills.roundFlags.coolOverload) {
          player.skills.roundFlags.coolOverload = true;
          pushLog(`${unit.name} ignorou a primeira Sobrecarga da rodada por Sobrecarga Fria.`);
        } else {
          unit.health -= 1;
          pushLog(`${unit.name} sofreu 1 de dano por Sobrecarga Evolutiva.`);
        }
        checkUnitDeath(unit);
      }
    });
    syncFactionResource(player);
  });
}

function resetTurnState() {
  state.turnState = { movedUnits: new Set(), actedUnits: new Set(), recruited: false, mageUsed: false, cardsPlayed: 0, spellsPlayed: 0 };
}

function currentPlayer() {
  return activeTurnOrder()[state.turnCursor] || null;
}

function activeTurnOrder() {
  return state.mode.turnOrder
    .map((index) => state.players[index])
    .filter((player) => player && player.alive && countAliveCores(player) > 0);
}

function dealDamage(attacker, defender, damage, retaliation = false) {
  const actualDamage = computeResolvedDamage(damage, defender, computeDefenseReduction);
  defender.health -= actualDamage;
  pushLog(`${ownerPrefix(attacker)} ${retaliation ? "repelindo" : "atingiu"} ${defender.name} em ${actualDamage} de dano.`);
  if (!retaliation && !attacker.neutral) onOffensiveAction(attacker, defender, actualDamage);
  if (defender.health > 0) {
    onUnitSurviveDamage(defender);
  } else {
    checkUnitDeath(defender, attacker);
  }
}

function onOffensiveAction(attacker, defender, actualDamage) {
  const player = getPlayer(attacker.ownerId);
  if (!player) return;
  if (player.factionId === "draco") {
    gainDracoGem(player, attacker.dracoSubgenre, 1, `${attacker.name} atacou`);
    if (player.special.furyActive && attacker.furyPassive && attacker.dracoSubgenre === "igneo") {
      const splashTargets = enemiesInRange(attacker).filter((unit) => unit.id !== defender.id && unit.tileId === defender.tileId);
      splashTargets.slice(0, 1).forEach((unit) => {
        unit.health -= 1;
        pushLog(`A Furia Ignea espalhou 1 de dano adicional sobre ${unit.name}.`);
        checkUnitDeath(unit, attacker);
      });
    }
    if (player.special.furyActive && attacker.furyPassive && attacker.dracoSubgenre === "abissal") {
      defender.attack = Math.max(0, defender.attack - 1);
      pushLog(`${defender.name} foi enfraquecido pela gema Abissal.`);
    }
  }
  if (player.factionId === "sylvarion") {
    attacker.growth = Math.max(0, attacker.growth - 1);
  }
  if (player.factionId === "adapt" && actualDamage >= 2) {
    attacker.learnedEffect = "pressao";
  }
}

function onUnitSurviveDamage(unit) {
  const player = getPlayer(unit.ownerId);
  if (!player) return;
  if (player.factionId === "draco" && unit.furyPassive) gainDracoGem(player, unit.dracoSubgenre, 1, `${unit.name} converteu dor em legado`);
  if (player.factionId === "draco" && player.skills.minor === "escama-de-guerra" && unit.health === 1 && !player.skills.roundFlags.dracoLastStand) {
    player.skills.roundFlags.dracoLastStand = true;
    gainDracoGem(player, unit.dracoSubgenre || "ferrifero", 1, `${unit.name} ativou Escama de Guerra`);
  }
  if (player.factionId === "adapt") {
    unit.adaptationStage = Math.min(3, unit.adaptationStage + 1);
    if (unit.learnedEffect === null) unit.learnedEffect = "resistencia";
    if (unit.adaptationStage >= 3) unit.adaptiveOverload = 1;
    syncFactionResource(player);
    pushLog(`${unit.name} evoluiu pela sobrevivencia e abriu etapa ${unit.adaptationStage} da cadeia adaptativa.`);
  }
}

function checkUnitDeath(unit, killer = null) {
  if (unit.health > 0) return false;
  const tile = getTileById(unit.tileId);
  tile.units = tile.units.filter((id) => id !== unit.id);
  if (unit.neutral) {
    delete neutralRegistry[unit.id];
    pushLog(`${unit.name} se desfez nas brumas.`);
    if (killer?.ownerId) {
      const killerOwner = getPlayer(killer.ownerId);
      if (killerOwner) gainMageXp(killerOwner, 1, `derrotou ${unit.name}`);
    }
    return true;
  }
  emitGameEvent(state, {
    type: "UNIT_DEFEATED",
    unitId: unit.id,
    unitOwnerId: unit.ownerId,
    killerId: killer?.id || null,
    killerOwnerId: killer?.ownerId || null,
    tileId: unit.tileId,
  }, effectHelpers);
  const owner = getPlayer(unit.ownerId);
  owner.units = owner.units.filter((entry) => entry.id !== unit.id);
  pushLog(`${unit.name} caiu em ${terrainNames[tile.terrain]}.`);
  if (killer?.ownerId) {
    const killerOwner = getPlayer(killer.ownerId);
    if (killerOwner && killerOwner.id !== owner.id) gainMageXp(killerOwner, 1, `abateu ${unit.name}`);
  }
  state.players.forEach((player) => {
    if (player.factionId === "necro") {
      let gain = 1;
      if (tile.terrain === "ossuary") gain += 1;
      if (tile.markedBy === player.id) gain += 1;
      if (player.skills.minor === "eco-ampliado" && !player.skills.roundFlags.ecoAmplified) {
        gain += 1;
        player.skills.roundFlags.ecoAmplified = true;
      }
      player.special.deathEchoes += gain;
      player.special.voidPresence += 1;
      player.special.corruption = Math.min(6, Math.floor(player.special.voidPresence / 2));
      syncFactionResource(player);
      pushLog(`${player.name} recolheu ${gain} Ecos da Morte e ampliou a Presenca do Vazio.`);
    }
    if (player.factionId === "sylvarion" && player.id === owner.id) {
      player.special.spirit += 1;
      syncFactionResource(player);
      pushLog(`${player.name} devolveu parte do poder de ${unit.name} ao Espirito da Floresta.`);
    }
  });
  if (killer) {
    const killerPlayer = getPlayer(killer.ownerId);
    if (killerPlayer) {
      killerPlayer.eliminations += 1;
      if (killerPlayer.factionId === "draco") {
        gainDracoGem(killerPlayer, killer.dracoSubgenre, 1, `${killer.name} concluiu um abate`);
      }
    }
  }
  if (unit.type === "core") {
    if (killer) {
      const killerPlayer = getPlayer(killer.ownerId);
      if (killerPlayer) {
        killerPlayer.special.breachBonus = (killerPlayer.special.breachBonus || 0) + 1;
        pushLog(`${killerPlayer.name} quebrou um cristal inimigo e abriu uma linha de avanco.`);
      }
    }
    owner.cores -= 1;
    owner.maxUnits = Math.max(3, owner.maxUnits - 1);
    owner.essence = Math.max(0, owner.essence - 1);
    if (countAliveCores(owner) <= 0) {
      owner.alive = false;
      pushLog(`${owner.name} perdeu todos os Nucleos do Vazio.`);
    }
  }
  return true;
}

function enemiesInRange(unit) {
  return allUnitsOnBoard()
    .filter((candidate) => candidate.id !== unit.id)
    .filter((candidate) => candidate.ownerId !== unit.ownerId)
    .filter((candidate) => candidate.team !== unit.team || candidate.neutral)
    .filter((candidate) => distanceBetween(candidate.tileId, unit.tileId) <= unit.range);
}

function allEnemyUnits(player) {
  return allUnitsOnBoard().filter((unit) => unit.ownerId !== player.id && !unit.neutral);
}

function computeAttackBonus(unit, target) {
  const tile = getTileById(unit.tileId);
  const targetTile = getTileById(target.tileId);
  const player = getPlayer(unit.ownerId);
  let bonus = 0;
  if (state.cycle === "night") bonus += 1;
  if (state.cycle === "day" && tile.terrain === "center") bonus += 1;
  if (unit.factionId === "draco" && target.health < target.maxHealth) bonus += 1;
  if (unit.actionTraits.includes("brasa-dominante")) bonus += 1;
  if (unit.factionId === "draco" && player?.special.furyActive && unit.furyPassive) {
    if (unit.dracoSubgenre === "igneo") bonus += 1;
    if (unit.dracoSubgenre === "abissal") bonus += Math.min(2, Math.floor(totalDracoGems(player) / 3));
  }
  if (unit.factionId === "necro" && player?.special.voidPresence >= 2) bonus += 1;
    if (unit.factionId === "adapt") bonus += Math.min(2, unit.adaptationStage);
    if (unit.factionId === "sylvarion" && tile.awakenedBy === unit.ownerId) bonus += 1;
    if (unit.factionId === "sylvarion" && unit.awakenedForm) bonus += 1;
    if (player?.special.peakMoments?.some((peak) => peak.id === "fury-turn") && unit.factionId === "draco") bonus += 1;
    if (player?.special.peakMoments?.some((peak) => peak.id === "critical-night") && state.cycle === "night") bonus += 1;
    if (player?.special.peakMoments?.some((peak) => peak.id === "ancestral-awakening") && unit.factionId === "sylvarion") bonus += 1;
    if (player?.special.peakMoments?.some((peak) => peak.id === "map-collapse") && targetTile.terrain === "center") bonus += 1;
    if (targetTile.awakenedBy && targetTile.awakenedBy !== unit.ownerId) bonus -= 1;
  return bonus;
}

function computeDefenseReduction(unit) {
  const tile = getTileById(unit.tileId);
  const player = getPlayer(unit.ownerId);
  let reduction = 0;
  if (unit.actionTraits.includes("guardado")) reduction += 1;
  if (state.cycle === "day" && unit.baseName === "Escudeiro Escamado") reduction += 1;
  if (unit.factionId === "draco" && player?.special.furyActive && unit.dracoSubgenre === "ferrifero") reduction += 1;
  if (unit.factionId === "necro" && player?.special.voidPresence >= 4) reduction += 1;
  if (unit.factionId === "adapt" && unit.learnedEffect === "resistencia") reduction += 1;
  if (tile.terrain === "forest" || tile.terrain === "sanctuary") reduction += 1;
  if (tile.awakenedBy === unit.ownerId) reduction += 1;
  if (unit.factionId === "sylvarion" && unit.growth >= 2) reduction += 1;
  return reduction;
}

function isTileAccessible(unit, tile) {
  if (unit.type === "core") return false;
  const enemies = tile.units.map(getUnitById).filter((other) => other && other.ownerId !== unit.ownerId && other.team !== unit.team);
  return enemies.length === 0;
}

function tilePreference(unit) {
  return (a, b) => scoreTileForUnit(unit, b) - scoreTileForUnit(unit, a);
}

function scoreTileForUnit(unit, tile) {
  let score = 0;
  if (!tile.ownerId) score += 2;
  if (tile.ownerId && tile.ownerId !== unit.ownerId) score += 3;
  if (tile.terrain === "center") score += 4;
  if (unit.factionId === "sylvarion" && tile.terrain === "forest") score += 3;
  if (unit.factionId === "necro" && tile.terrain === "ossuary") score += 3;
  if (unit.factionId === "draco" && tile.terrain === "drake") score += 3;
  if (unit.factionId === "adapt" && tile.terrain === "mutable") score += 3;
  if (tile.ownerId) {
    const owner = getPlayer(tile.ownerId);
    if (owner && owner.cores < 3) score += 2;
  }
  return score;
}

function relocateUnit(unit, tileId) {
  const from = getTileById(unit.tileId);
  const to = getTileById(tileId);
  from.units = from.units.filter((id) => id !== unit.id);
  to.units.push(unit.id);
  unit.tileId = tileId;
  if (to.awakenedBy && to.awakenedBy !== unit.ownerId) {
    unit.health -= 1;
    pushLog(`${unit.name} sofreu 1 de dano ao entrar em territorio desperto.`);
    checkUnitDeath(unit);
  }
}

function neighboringTiles(tile) {
  return state.board.filter((candidate) => Math.abs(candidate.x - tile.x) + Math.abs(candidate.y - tile.y) === 1);
}

function distanceBetween(tileIdA, tileIdB) {
  const a = getTileById(tileIdA);
  const b = getTileById(tileIdB);
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function allUnitsOnBoard() {
  return [
    ...state.players.flatMap((player) => player.units),
    ...Object.values(neutralRegistry),
  ];
}

function getTile(x, y) {
  return state.board.find((tile) => tile.x === x && tile.y === y);
}

function getTileById(tileId) {
  return state.board.find((tile) => tile.id === tileId);
}

function getPlayer(id) {
  return state.players.find((player) => player.id === id);
}

function getUnitById(unitId) {
  for (const player of state.players) {
    const found = player.units.find((unit) => unit.id === unitId);
    if (found) return found;
  }
  return neutralRegistry[unitId] || null;
}

function countAliveCores(player) {
  return player.units.filter((unit) => unit.type === "core").length;
}

function livingFieldUnits(player) {
  return player.units.filter((unit) => unit.type !== "core");
}

function controlledTerritories(player) {
  return state.board.filter((tile) => tile.ownerId === player.id).length;
}

function gainFactionResource(player, amount, reason) {
  if (player.factionId === "necro") {
    player.special.deathEchoes += amount;
  } else if (player.factionId === "adapt") {
    const target = livingFieldUnits(player).sort((a, b) => a.adaptationStage - b.adaptationStage)[0];
    if (target) target.adaptationStage = Math.min(3, target.adaptationStage + amount);
  } else if (player.factionId === "sylvarion") {
    player.special.spirit += amount;
  } else {
    player.factionResource += amount;
  }
  syncFactionResource(player);
  pushLog(`${player.name} ${reason} e recebeu +${amount} ${player.faction.resource}.`);
}

function ownerPrefix(unit) {
  if (unit.neutral) return unit.name;
  const player = getPlayer(unit.ownerId);
  return `${player.name} • ${unit.name}`;
}

function terrainBonusText(tile) {
  if (tile.terrain === "sanctuary") return "Rende Essencia extra no Dia.";
  if (tile.terrain === "forest") return "Cobertura viva e cura leve.";
  if (tile.terrain === "ossuary") return "Fortalece Necrovaley e mortes.";
  if (tile.terrain === "pinnacle") return "Melhora visao e ataques de alcance.";
  if (tile.terrain === "drake") return "Draco Fury converte defesa em Escamas.";
  if (tile.terrain === "mutable") return "Adaptaveis alteram seus tracos ao entrar.";
  return "Concede dominio estrategico e acelera a partida.";
}

function findLowestHealthBaseIndex(player) {
  const counts = player.faction.bases.map((base, index) => ({
    index,
    count: player.units.filter((unit) => unit.baseName === base.name).length,
  }));
  counts.sort((a, b) => a.count - b.count);
  return counts[0].index;
}

function pickVariant(base, preferredPath, unit) {
  const exact = base.variants.find((variant) => variant.path === preferredPath) || base.variants[0];
  if (unit.health <= Math.ceil(unit.maxHealth / 2)) {
    return base.variants.find((variant) => variant.path !== preferredPath) || exact;
  }
  return exact;
}

function isInExclusionZone(tile) {
  if (state.mode.id !== "royale") return false;
  const layer = Math.floor((state.round - 1) / 3);
  if (layer <= 0) return false;
  const size = state.mode.boardSize;
  return tile.x < layer || tile.y < layer || tile.x >= size - layer || tile.y >= size - layer;
}

function selectUnit(unitId) {
  state.selectedUnitId = unitId;
  const unit = getUnitById(unitId);
  state.selectedTileId = unit?.tileId || null;
  renderSelection();
  renderBoard();
}

function pushLog(message) {
  state.log.unshift({ id: `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`, message });
  if (state.log.length > 60) state.log.length = 60;
  renderLog();
}

function renderLog() {
  if (!state.log.length) {
    battleLogEl.innerHTML = "<p>Nenhum evento registrado ainda.</p>";
    return;
  }
  battleLogEl.innerHTML = state.log.map((entry) => `<div class="battle-entry">${entry.message}</div>`).join("");
}

init();
