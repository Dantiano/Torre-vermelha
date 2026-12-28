# NOTAS — Decisões Técnicas, Licenças e Testes

## 1. Arquitetura Escolhida

- **Motor 3D:** `three@0.174.0` (versão fixa em `package.json`).
- **Base única:** Vite + TypeScript + React apenas como casca fina de HUD/menus.
- **Núcleo do jogo isolado em `src/torre/`:**
  - `regras.ts` — matemática pura, colisões AABB, Calor, estados, testes unitários.
  - `sala.ts` — arena fechada industrial, coberturas compostas e iluminação vermelha.
  - `jogador.ts` — física em primeira pessoa, deslize, câmera e tremor de impacto.
  - `arma.ts` — pistola 3D composta, hitscan, mira assistida opcional e pool de partículas.
  - `inimigo.ts` — até 3 inimigos corpo a corpo (Perseguidor, Flanqueador, Investida) com aviso de ataque.
  - `calor.ts` — controlador visual e de estado do multiplicador de Calor.
  - `controles.ts` — entrada unificada (Toque horizontal, Teclado/Mouse, Gamepad API).
  - `audio.ts` — síntese procedural via Web Audio API (sem arquivos `.mp3` externos).
  - `main.ts` — loop Three.js (`isSoftwareGl`, `afterDraw`, `hitstop`, descarte limpo de GPU).

---

## 2. Verificação de Recursos e Licenças

| Recurso | Licença / Status | Decisão neste projeto |
| :--- | :--- | :--- |
| `luckeyfaraday/threefps` | Repositório exato não encontrado (o encontrado foi `pastel-nuketown`, código MIT com assets de terceiros) | Não utilizado como base |
| `yoannmoinet/nipplejs` | MIT | Referência de comportamento; implementamos analógico virtual nativo leve via Pointer Events para zero dependência extra e controle total no multi-touch |
| `gkjohnson/three-mesh-bvh` | MIT | Reserva: não necessário na sala com caixas AABB |
| Quaternius Sci-Fi Essentials Kit | CC0 1.0 (`.glTF`) | Candidato para pós-protótipo (substituir modelos procedurais) |
| Kenney Modular Space Kit | CC0 1.0 (`.glTF`) | Candidato para pós-protótipo (arenas dos 10 andares) |
| Kenney Blaster Kit | CC0 1.0 (URL exata no OpenGameArt não encontrada; oficial via Kenney/itch.io) | Candidato para pós-protótipo (armas desbloqueáveis) |

> **Nota de transparência:** nenhum asset externo foi baixado ou testado neste protótipo. Todas as texturas e efeitos sonoros atuais são 100% gerados proceduralmente em código para evitar erros 404 e reduzir tempo de carregamento no Android.

---

## 3. Como Testar no Galaxy S20 FE

### Opção A — Link publicado / GitHub Pages
1. Gere o build estático: `npm run build`.
2. Publique o conteúdo de `dist/` no GitHub Pages (ou abra o link compartilhado do app no Chrome do Android).
3. Gire o celular para **horizontal (paisagem)** e adicione à tela inicial pelo menu do Chrome para tela cheia.

### Opção B — Termux (local no Android)
1. Instale Node.js no Termux: `pkg install nodejs git`.
2. Entre na pasta do projeto e instale dependências: `npm install`.
3. Rode o servidor acessível na rede local: `npx vite --host 0.0.0.0 --port 3000`.
4. Abra `http://localhost:3000` no Chrome do mesmo aparelho.

---

## 4. Metas de Desempenho e Limites de Verificação

- **Alvo:** 60 FPS estáveis no Galaxy S20 FE (Snapdragon 865 / Adreno 650).
- **Otimizações aplicadas:**
  - Geometrias e materiais compartilhados com baixo número de draw calls.
  - Pool fixo de partículas e traçadores (zero alocação de lixo dentro do loop).
  - `pixelRatio` limitado a `Math.min(devicePixelRatio, 2)` em GPU e `1` em WebGL por software.
  - HUD sem `backdrop-filter` / `backdrop-blur` sobre o canvas WebGL.
  - Apenas 1 luz direcional com sombra (desativada em WebGL por software).
- **Aviso honesto sobre FPS:** testes automatizados no navegador do container usam renderização por software (SwiftShader, sem GPU). A confirmação real de **60 FPS** precisa ser verificada diretamente no Galaxy S20 FE.

---

## 5. Próximos Passos (Pós-Protótipo)

- [ ] Sorteio de arenas modulares entre os 10 andares.
- [ ] Sistema de **Cartas** (escolher 1 de 3 ao subir).
- [ ] **Extração** vs. **Subida** e economia de **Sucata**.
- [ ] Salvamento automático por andar (`localStorage`).
- [ ] Chefe do Andar 5 + atalho para começar no Andar 6 com 2 cartas.
- [ ] Chefe do Andar 10 (**Caio**) com janelas sinalizadas de cura e congelamento do Calor.
- [ ] Modo Extra (descida aos servidores).
