# TORRE VERMELHA — Ficha Técnica do Jogo

**Título provisório:** Torre Vermelha  
**Cenário:** Edifício Meridiano, megacidade brasileira vertical  
**Protagonista:** Iara  
**Objetivo narrativo:** Subir os 10 andares do Edifício Meridiano para resgatar seu irmão, Caio, controlado pela IA **Síndico**.  
**Gênero:** FPS de ação rápida (sem níveis nem atributos; inspirado na estrutura de torre/atalhos/chefes do modo EX, mas não é RPG).

---

## 1. Estrutura da Campanha (Visão Completa)

- **10 andares:** arenas modulares prontas em ordem sorteada entre os chefes.
- **Chefes fixos:** Andar **5** e Andar **10**.
- **Ao limpar um andar:** escolha entre **Extrair** (encerra a subida e guarda toda a sucata) ou **Subir** (escolhe 1 de 3 cartas modificadoras).
- **Atalho:** vencer o Andar 5 libera iniciar direto no **Andar 6**, já começando com **2 cartas**.
- **Sucata:** cada andar concede sucata para liberar armas e peças permanentes (mudam estilo, não sobem nível).
  - **Extrair:** guarda 100% da sucata da subida.
  - **Morrer:** perde metade da sucata da subida e todas as cartas ativas.
- **Salvamento:** automático ao final de cada andar.
- **Chefe 10 — Caio:** possui janelas sinalizadas em que atirar **cura o chefe** (com limite) e **congela o Calor**. Respeitar todas as janelas salva Caio.
- **Modo Extra (pós-campanha):** descida aos servidores subterrâneos do Edifício Meridiano.

---

## 2. Regras do Protótipo Atual (Etapas 1 a 5)

| Parâmetro | Valor | Regra |
| :--- | :--- | :--- |
| Vida inicial do jogador | `100` | Sem regeneração automática |
| Dano inimigo corpo a corpo | `20` | Com aviso visual/sonoro de `0,55 s` antes do impacto |
| Inimigos ativos simultâneos | `máx. 3` | Arquétipos distintos: Perseguidor, Flanqueador e Investida |
| Condição de vitória | `10` abates | Tela de vitória com estatísticas e botão Reiniciar |
| Condição de derrota | `0` vida | Tela de derrota com progresso e botão Reiniciar |
| Arma | Pistola tática | Munição infinita, hitscan + recuo procedural |
| Dano base da pistola | `34` | `3` tiros sem calor abatem um inimigo de `100` vida; com Calor `+50%` cai para `2` tiros (`51` dano) |
| Deslize (Slide) | Impulso + abaixa câmera | Recarga curta (`1,0 s`), concede velocidade alta para abates em movimento |
| Mira assistida | Opcional (ligar/desligar) | Puxa levemente o disparo para inimigos dentro de cone estreito na frente da mira |

### Sistema de Calor
- **Abate em movimento** (velocidade horizontal ≥ `1,4 m/s` ou deslizando): **`+10%` de dano**, acumulável até **`+50%`** (`5` níveis).
- **Abate parado:** mantém o Calor atual sem somar bônus.
- **Parado (sem se mover):** perde **`10%`** a cada **`3,0 s`**.
- **Congelamento futuro (Chefe 10):** regra de arquitetura já prevista em `regras.ts` (`calorCongelado`).

---

## 3. Controles (Horizontal Android + Navegador)

- **Android / Toque (horizontal):**
  - Analógico virtual à esquerda (movimento).
  - Área de toque à direita (arrastar para mirar).
  - Botões dedicados: **TIRO** e **DESLIZE**.
- **Teclado e Mouse (navegador):**
  - `W A S D` ou `Setas`: mover.
  - Clique no jogo (Pointer Lock) ou arrastar mouse / `Q` `E`: mirar.
  - `Clique Esquerdo` ou `F`: atirar.
  - `Shift`, `C` ou `Espaço`: deslizar.
  - `M`: som · `P` ou `Esc`: pausa · `R`: reiniciar · `K`: alternar mira assistida.
- **Controle (Gamepad API):**
  - Analógico esquerdo: mover · Analógico direito: mirar.
  - `RT/R2`: atirar · `A/B/LB`: deslizar · `Start`: pausa.

---

## 4. Critérios de Aceite das Etapas

1. **Etapa 1 — FICHA e NOTAS:** regras documentadas e aprovadas.
2. **Etapa 2 — Sala no S20 FE:** sala fechada industrial com luz vermelha, cubos/coberturas e contador de FPS visível.
3. **Etapa 3 — Movimento confortável:** analógico, mira, deslize e gamepad respondendo sem travamento nem zoom acidental.
4. **Etapa 4 — Dá para vencer e perder:** 100 HP, inimigos tiram 20 com aviso, vitória com 10 abates, derrota com 0 HP e reinício limpo.
5. **Etapa 5 — Jogar em movimento compensa:** Calor sobe até +50% em abates móveis (reduzindo tiros por abate de 3 para 2) e cai -10% a cada 3 s parado.
