# NOTAS — Decisões Técnicas, Pipeline Gráfico, Licenças e Testes

> Documentação complementar: regras e roadmap em [`FICHA.md`](./FICHA.md) · prompts calibrados ao motor em [`PROMPTS_ARTE.md`](./PROMPTS_ARTE.md).

## 1. Arquitetura Escolhida

- **Motor 3D:** `three@0.174.0` (WebGL2, versão fixa em `package.json`).
- **Base única:** Vite + React 19 + TypeScript + Tailwind 4 (React atua como casca fina de HUD, menus e painel de Configurações).
- **Núcleo do jogo isolado em `src/torre/`:**
  - `regras.ts` — matemática pura, arsenal (`ARSENAL` e `ARMAS_ETAPA_1`), colisões AABB, Calor, IA por arquétipo, ragdoll, curvas de controle/mira e testes (`regras.test.ts`).
  - `configuracoes.ts` — esquema, presets gráficos, sanitização, cálculo de FOV ADS/pixel ratio e persistência em `localStorage` (`configuracoes.test.ts`).
  - `sala.ts` — arena Setor B1 industrial, texturas `CanvasTexture`, obstáculos compostos AABB, fumaça/cones e iluminação vermelha.
  - `modelosArmas.ts` — 6 viewmodels táticos modulares (`p09`, `ar04`, `smg08`, `sg12`, `sr20`, `mg45`) + braços/luvas com visor de pulso ligado ao Calor.
  - `arma.ts` — hitscan, dispersão quadril/ADS, magnetismo de tiro, ferrolho deslizante, pool de partículas com cor por instância (`InstancedMesh`) e filtro `ignorarRaycast`.
  - `inimigo.ts` — modelos humanos articulados por pivôs rígidos (`Sentinela`, `Patrulheiro`, `Pesado` com escudo e drone), aviso de ataque e desmontagem física em ragdoll.
  - `jogador.ts` — física em 1ª pessoa, deslize, recuo, bobbing e trauma de câmera.
  - `calor.ts` — controlador visual e de estado do multiplicador de Calor.
  - `controles.ts` — entrada unificada (Toque horizontal, Teclado/Mouse, Gamepad API) com bloqueio de atalhos enquanto a UI de Configurações está aberta.
  - `audio.ts` — síntese procedural via Web Audio API (sem arquivos `.mp3` externos).
  - `main.ts` — loop Three.js (`isSoftwareGl`, `afterDraw`, `hitstop`, limite de FPS, descarte limpo de GPU).
- **Componentes UI em `src/components/`:** `ControlesToque.tsx` e `PainelConfiguracoes.tsx`.

---

## 2. Pipeline Visual Procedural (Referência para Arte Conceitual)

- **Geometria 100% em código:** primitivas modulares (`Box`, `Cylinder`, `Sphere`, `Plane`, `Extrude`, `Tube`, `Torus`, `Circle`) em `THREE.Group`. Sem `.glb`/`.fbx` nesta fase.
- **Texturas 2D em Canvas (128–512 px):** painéis, rebites, faixas diagonais vermelho/preto, insígnia triangular vermelha invertida, bolsos cáqui e letreiro `TORRE VERMELHA · SETOR B1`. Apenas o piso usa `bumpMap` simples.
- **Renderização enxuta:** `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` (1024/2048 px), reflexos via `RoomEnvironment` + `PMREMGenerator` e `FogExp2` (`#110c11`, densidade `0.025`).
- **Sem pós-processamento:** sem bloom real, SSAO, raytracing ou shader de contorno em tela cheia. Cones de luz e fumaça usam `PlaneGeometry` translúcido (`AdditiveBlending` nos cones); lasers usam cilindros `MeshBasicMaterial`.
- **Orçamento de luz por sala:** `1 HemisphereLight` + `1 DirectionalLight` (com sombra) + até `4 PointLight` vermelhas.
- **Rigging rígido:** personagens (~`1,84 m`) sem skinning — pivôs independentes que se soltam em blocos físicos ao morrer.

---

## 3. Verificação de Recursos e Licenças

| Recurso | Licença / Status | Decisão neste projeto |
| :--- | :--- | :--- |
| `luckeyfaraday/threefps` | Repositório exato não encontrado (o encontrado foi `pastel-nuketown`, código MIT com assets de terceiros) | Não utilizado como base |
| `yoannmoinet/nipplejs` | MIT | Referência de comportamento; analógico virtual nativo leve via Pointer Events |
| `gkjohnson/three-mesh-bvh` | MIT | Reserva: desnecessário na arena com caixas AABB |
| Quaternius Sci-Fi Essentials Kit | CC0 1.0 (`.glTF`) | Candidato pós-protótipo (substituir modelos procedurais) |
| Kenney Modular Space Kit | CC0 1.0 (`.glTF`) | Candidato pós-protótipo (arenas dos 10 andares) |
| Kenney Blaster Kit | CC0 1.0 (`.glTF`) | Candidato pós-protótipo (armas desbloqueáveis) |

> **Nota de transparência:** nenhum asset externo de 3D/áudio foi baixado neste protótipo. As 7 imagens conceituais em `/public/assets/aistudio/` servem como referência visual. O vídeo de abertura analisado no chat não está salvo no repositório.

---

## 4. Revisão Técnica Concluída Antes da Etapa 2

- **Raycast limpo:** feixes de laser, sombras no chão e barras de vida marcados com `ignorarRaycast`.
- **Faíscas independentes:** `InstancedMesh` com `setColorAt` para que faíscas douradas de Calor não mudem para laranja em disparos subsequentes.
- **UI & atalhos:** `R`, `P`, `1`, `2`, `Tab` bloqueados enquanto `Configurações` está aberto; painel sem cortes nas 5 abas e adaptativo ao lado da arma.
- **Desempenho de ajustes:** `renderer.setPixelRatio`/`setSize` só executam quando escala de resolução ou sombras realmente mudam.
- **Coerência de combate:** força de mira assistida em `0%` desativa também o magnetismo do tiro; vinheta de dano restrita a `playing`; dano inicial da `AR-04` alinhado em `26 DANO`; reinício vai direto à `AR-04` sem animação de troca.
- **Verificação:** `29/29` testes unitários (`regras.test.ts` + `configuracoes.test.ts`), build (`vite build`), checagem de tipos (`tsc --noEmit`) e smoke test em Chromium headless com `0` erros e `0` avisos.

---

## 5. Pontos Conhecidos para a Etapa 2+

- [ ] **Colisão física jogador ↔ inimigo** (impedir sobreposição, especialmente na investida do `Pesado`).
- [ ] **Toque mobile (atirar + mirar):** permitir arrastar câmera com o mesmo polegar que segura `TIRO` (ou botão flutuante).
- [ ] **Centro de mira do `Pesado`:** ajustar `centro.y` um pouco acima (`escalaBase = 1.1`).
- [ ] **Recuo vertical mínimo:** avaliar se `tremorCamera = 0%` deve zerar também o piso de `20%` no kick vertical de `jogador.ts`.
- [ ] **Abertura 3D (Portaria + armário `VIGIA-01`):** decidir ordem em relação à Etapa 2.

---

## 6. Como Testar no Galaxy S20 FE

- **Link publicado / GitHub Pages:** rode `npm run build`, publique `dist/` (ou abra o link compartilhado no Chrome do Android), gire para **horizontal (paisagem)** e adicione à tela inicial.
- **Termux local:** `pkg install nodejs git` → `npm install` → `npx vite --host 0.0.0.0 --port 3000` → abrir `http://localhost:3000`.
- **Metas de performance:** 60 FPS estáveis no Snapdragon 865 / Adreno 650; `pixelRatio` limitado a `2` (GPU) e `1` (software); **zero `backdrop-filter`/`backdrop-blur`** sobre o WebGL.
- **Aviso honesto sobre FPS:** os testes automatizados no container rodam em SwiftShader (sem GPU dedicada). A validação real de **60 FPS** e sensação de gamepad físico precisa ser feita no Galaxy S20 FE.

---

## 7. Checklist de Evolução (Etapas 2 a 5)

- [ ] **Etapa 2:** refino de mira assistida, controle físico, colisão jogador ↔ inimigo e melhoria de toque.
- [ ] **Etapa 3:** 10 andares com salas modulares variadas, cartas (1 de 3), extração/sucata, salvamento automático, chefe do Andar 5 (atalho para o Andar 6 com 2 cartas) e chefe final do Andar 10 (**Caio**).
- [ ] **Etapa 4:** liberar **P-09**, **SMG-08**, **SR-20**, **MG-45**, **Patrulheiro** e novos inimigos.
- [ ] **Etapa 5:** novas mecânicas da arte conceitual + modo extra (descida aos servidores) e eventual abertura 3D interativa da Portaria.
