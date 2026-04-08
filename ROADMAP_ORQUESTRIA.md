# Roadmap Orquestria

Estado atual:
- Versao de trabalho: `0.1.0-beta`
- Fase atual: `beta`

## Politica de Versionamento

Objetivo:
- manter o projeto crescendo de forma previsivel
- diferenciar mudancas regulares de mudancas radicais

Regras combinadas:
- mudanca regular:
  - manter a fase atual
  - aumentar o numero da versao
  - exemplos: `0.1.0-beta -> 0.2.0-beta`, `0.2.0-beta -> 0.2.1-beta`
- mudanca relevante:
  - avancar a linha principal da versao
  - exemplo dado: `0.1 -> 1.0`
- mudanca radical no jogo:
  - marcar a versao como `alpha`
  - exemplos: `1.0.0-beta -> 1.0.0-alpha`, `1.2.0-beta -> 2.0.0-alpha`
- quando fizer sentido:
  - usar subversoes como `0.2`, `0.2.1`, `1.3.4`

Convencao pratica sugerida:
- `major`: reestruturacao forte, mudanca radical, sistema novo de grande impacto
- `minor`: feature grande ou mudanca relevante
- `patch`: ajuste regular, balanceamento, correcoes e refinamentos
- `suffix`: `alpha` para virada radical, `beta` para estabilizacao

Observacao:
- a cada entrega importante devemos revisar este arquivo e atualizar tambem a versao em `package.json` e nas constantes do frontend.

## Backlog Priorizado

### 1. Regras e diversao
- Fechar o sistema de grimorio completo
  - hoje existe deck tatico, mas ainda falta o grimorio como camada principal de magia
- Melhorar alvo manual para cartas e skills
  - isso aumenta a profundidade e a leitura de jogo
- Definir progressao do Mago
  - skills, reliquias e boosters precisam virar um sistema coeso
- Criar momentos de pico
  - turno de Furia
  - noite critica
  - despertar ancestral
  - colapso do mapa

### 2. Seguranca e backend
- Sair de JSON local para banco real
  - prioridade inicial: SQLite
- Adicionar trilha de auditoria
  - quem criou sala
  - quem publicou estado
  - quem enviou comando
  - quem abriu booster
  - quem equipou reliquia
- Preparar camadas de servico
  - `authService`
  - `roomService`
  - `boosterService`
  - `profileService`

### 3. Qualidade
- Adicionar testes nas regras centrais
  - economia
  - turno
  - sacrificio
  - carta
  - skill
  - vitoria
- Criar seed de partida reproduzivel
  - importante para debug, replay e reproducao de bugs
- Adicionar logs mais legiveis para acoes online

## Ordem Recomendada

1. Estabilizar regras e estado
2. Separar frontend e logica
3. Trocar snapshot por acoes online
4. Banco real
5. Testes
6. UX e aparencia

## Estado do Plano

Ja avancado:
- separar frontend e logica
- trocar snapshot por acoes online
- banco real base em SQLite
- trilha de auditoria inicial
- servicos de backend
- base de testes de regras centrais

Proximo bloco recomendado:
- estabilizar regras e estado
  - grimorio completo
  - alvo manual
  - progressao do Mago
  - momentos de pico
