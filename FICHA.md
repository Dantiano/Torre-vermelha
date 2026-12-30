# TORRE VERMELHA — Ficha Técnica do Jogo

**Título provisório:** Torre Vermelha  
**Cenário:** Edifício Meridiano (Setor B1 até a cobertura/núcleo), megacidade brasileira vertical  
**Protagonista:** Iara (`VIGIA-01` na abertura da Portaria)  
**Objetivo narrativo:** Subir os 10 andares do Edifício Meridiano para resgatar seu irmão, Caio, controlado pelo **Sistema Central / Síndico**.  
**Gênero:** FPS industrial de ação rápida (sem níveis nem atributos; estrutura de torre com atalhos e chefes).

> Documentação complementar: decisões técnicas e pipeline em [`NOTAS.md`](./NOTAS.md) · prompts calibrados ao motor em [`PROMPTS_ARTE.md`](./PROMPTS_ARTE.md).

---

## 1. Estrutura da Campanha (Visão Completa)

- **10 andares:** arenas modulares prontas em ordem sorteada entre os chefes.
- **Chefes fixos:** Andar **5** e Andar **10**.
- **Ao limpar um andar:** escolha entre **Extrair** (encerra a subida e guarda 100% da sucata) ou **Subir** (escolhe 1 de 3 cartas modificadoras).
- **Atalho:** vencer o Andar 5 libera iniciar direto no **Andar 6**, já começando com **2 cartas**.
- **Sucata:** libera armas e peças permanentes (mudam estilo de jogo, não sobem nível).
  - **Extrair:** guarda 100% da sucata da subida.
  - **Morrer:** perde metade da sucata da subida e todas as cartas ativas.
- **Salvamento:** automático ao final de cada andar.
- **Chefe 10 — Caio:** janelas sinalizadas em que atirar **cura o chefe** (com limite) e **congela o Calor** (`estado.congelado` já previsto em `regras.ts`). Respeitar todas salva Caio.
- **Modo Extra (pós-campanha):** descida aos servidores subterrâneos do Edifício Meridiano.

---

## 2. Roadmap Atual (1 Etapa por Vez)

1. **Etapa 1 — Um andar polido (concluída e revisada):** sala Setor B1, inimigos **Sentinela** e **Pesado**, armas **AR-04 "Sentinela"** e **SG-12 "Demolidora"**, sistema de **Calor** e painel completo de **Configurações** com prévia 3D ao vivo.
2. **Etapa 2 — Mira assistida e controle físico (próxima):** refino de mira assistida, resposta de Gamepad API, colisão física jogador ↔ inimigo e melhoria no toque (`TIRO` + arrastar mira).
3. **Etapa 3 — 10 andares:** salas modulares variadas, sistema de cartas/melhorias, extração/sucata e chefes.
4. **Etapa 4 — Demais armas e inimigos:** liberar **P-09**, **SMG-08**, **SR-20**, **MG-45** e o arquétipo **Patrulheiro** (`flanqueador`) + novas unidades.
5. **Etapa 5 — Novas mecânicas:** recursos extras listados na arte conceitual e (quando decidido) abertura interativa 3D da **Portaria + armário VIGIA-01**.

---

## 3. Regras Reais da Etapa 1 (`src/torre/regras.ts`)

| Parâmetro | Valor | Regra |
| :--- | :--- | :--- |
| Dimensões da arena | `27 × 33 × 6,4 m` | Pilares, caixas, barreiras Jersey e elevador `TORRE VERMELHA · SETOR B1` (AABB) |
| Vida inicial do jogador | `100` | Sem regeneração automática; invencibilidade pós-dano `0,55 s` |
| Dano inimigo corpo a corpo | `20` | Aviso visual/sonoro de `0,55 s` antes do impacto |
| Inimigos ativos simultâneos | `máx. 3` | Ciclo Etapa 1: `Sentinela` (`100` HP) e `Pesado` (`140` HP, escudo + investida + drone) |
| Condição de vitória / derrota | `10` abates / `0` vida | Telas finais com estatísticas e reinício limpo direto na `AR-04` |
| Deslize (Slide) | `14,8 m/s` por `0,38 s` | Recarga de `0,95 s`; abaixa a câmera para `0,96 m` e mantém movimento para o Calor |
| Mira assistida | Opcional (`0%` a `150%`) | Cone base `~9,2°` (escalado por arma); fricção, rastreio suave e magnetismo (em `0%` desliga tudo) |

### Arsenal Ativo na Etapa 1 e Reserva para Etapa 4

| Arma | Categoria | Status | Dano base | Projéteis | Cadência | Alcance | FOV ADS |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **AR-04 "Sentinela"** | Rifle | **Ativa (Tecla 1)** | `26` | `1` | `0,125 s` | `52 m` | `50°` |
| **SG-12 "Demolidora"** | Escopeta | **Ativa (Tecla 2)** | `16` | `6` | `0,62 s` | `24 m` | `58°` |
| P-09 "Protetor" | Pistola | Reserva (Etapa 4) | `34` | `1` | `0,19 s` | `45 m` | `56°` |
| SMG-08 "Víbora" | SMG | Reserva (Etapa 4) | `17` | `1` | `0,078 s` | `34 m` | `58°` |
| SR-20 "Alvorecer" | Precisão | Reserva (Etapa 4) | `92` | `1` | `0,72 s` | `72 m` | `34°` |
| MG-45 "Tormenta" | Pesada | Reserva (Etapa 4) | `22` | `1` | `0,092 s` | `46 m` | `52°` |

### Sistema de Calor
- **Abate em movimento** (velocidade horizontal ≥ `1,4 m/s` ou deslizando): **`+10%`** de dano por nível, até **`+50%`** (`5` níveis).
- **Abate parado:** mantém o Calor atual sem somar bônus.
- **Parado sem se mover:** perde **`10%`** a cada **`3,0 s`**.
- **Congelamento futuro (Chefe 10):** `estado.congelado` já implementado em `regras.ts`.
- **Feedback diegético:** trilho luminoso da arma e visor no antebraço esquerdo mudam do vermelho ao dourado; faíscas críticas douradas preservam cor por instância.

---

## 4. Controles (Horizontal Android + Navegador)

- **Android / Toque (horizontal):** analógico virtual à esquerda (mover), área de toque à direita (mirar com aceleração configurável), botões **TIRO**, **ADS** e **DESLIZE**.
- **Teclado e Mouse:**
  - `W A S D` ou `Setas`: mover.
  - Clique no jogo (Pointer Lock), arrastar mouse ou `Q` / `E`: mirar.
  - `Clique Esquerdo` ou `F`: atirar · `Clique Direito`: mirar (ADS).
  - `Shift`, `C` ou `Espaço`: deslizar.
  - `1` / `2` ou roda do mouse: alternar `AR-04` / `SG-12`.
  - `M`: som · `P` ou `Esc`: pausa · `R`: reiniciar · `K`: alternar mira assistida.
  - Com o painel **Configurações** aberto, atalhos do jogo (`R`, `P`, `1`, `2`, `Tab`) ficam bloqueados.
- **Controle (Gamepad API):** analógico esquerdo (mover), direito (mirar com curva exponencial e deadzone configurável), `RT/R2` (atirar), `LT/L2` (ADS), `A/B/LB` (deslizar), `Start` (pausa).

---

## 5. Configurações Persistidas (`torre_vermelha_config_v1`)

Painel em 5 abas sem blur sobre o WebGL (muda de lado automaticamente quando a mão dominante é `esquerda`, mantendo prévia 3D livre):
- **Câmera:** FOV (`60°–105°`), FOV dinâmico, zoom de ADS, posição `X/Y/Z`, escala, mão dominante e oscilação do viewmodel.
- **Controles:** sensibilidade geral/ADS/H/V, inverter Y, deadzone do gamepad, aceleração de toque e modo dos controles de toque.
- **Gráficos:** presets (`baixo`, `médio`, `alto`, `ultra`, `personalizado`), escala de resolução, brilho/exposição, sombras, neblina, reflexos, luzes dinâmicas, partículas, fumaça/cones, feixes laser e ragdoll físico.
- **Desempenho:** limite de FPS (`Ilimitado`, `30`, `60`, `90`, `120`), mostrar FPS e modo economia.
- **Jogabilidade:** mira assistida + força (`0%–150%`), balanço/tremor de câmera, estilo/cor/tamanho do retículo, volume mestre, mudo, dano flutuante e indicador direcional de dano.
