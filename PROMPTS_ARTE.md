# PROMPTS DE ARTE CONCEITUAL — Torre Vermelha

Prompts de **brainstorm** e **geração de pranchas visuais** calibrados ao motor gráfico real de **Torre Vermelha** (ver [`FICHA.md`](./FICHA.md) e [`NOTAS.md`](./NOTAS.md)).

---

## 1. Ficha Técnica do Motor (colar junto aos prompts)

```text
RESTRIÇÕES TÉCNICAS DO MOTOR (obrigatório respeitar no design):
- Engine: Three.js 0.174 (WebGL2) no navegador, rodando a 60 FPS em celular Android (Galaxy S20 FE, tela horizontal).
- Sem pós-processamento (sem bloom real, SSAO, raytracing, depth-of-field ou contornos de shader). Tom de cor via ACES Filmic e neblina exponencial escura (FogExp2 #110c11).
- Iluminação enxuta: 1 luz hemisférica fria-ardósia + 1 luz direcional com sombra suave (1024/2048px) + no máximo 4 luzes pontuais coloridas por sala. Raios de luz e fumaça rasteira usam planos translúcidos com textura 2D; lasers usam cilindros finos brilhantes.
- Geometria 100% procedural em primitivas simples (caixas, cilindros, esferas, planos, extrusões trapezoidais, tubos e anéis). Zero escultura orgânica, zero tecidos drapeados realistas, zero fios emaranhados complexos ou micro-parafusos 3D.
- Texturas 2D pintadas via Canvas (128px a 512px) com estilo industrial HQ limpo: placas planas, juntas retas, rebites pintados, desgaste sutil, triângulos vermelhos invertidos e faixas diagonais de alerta vermelho/preto. Sem normal maps complexos (apenas bump simples no piso).
- Materiais PBR básicos: MeshStandardMaterial com cor + roughness/metalness fixos e áreas emissivas (luzes, visores, trilhos de Calor) para simular brilho sem bloom. Reflexo metálico leve vindo de RoomEnvironment.
- Rigging rígido sem deformação de malha (sem skinning): personagens (~1,84 m) são divididos em pivôs independentes (pelve/tronco, capacete, 2 braços, 2 pernas, mochila, escudo/drone) que se desmontam em blocos ao morrer (ragdoll).
- Cenário baseado em caixas alinhadas aos eixos (AABB): pilares quadrados, caixas metálicas, barreiras Jersey chanfradas, portas duplas em X e passarelas suspensas.
- Armas em 1ª pessoa: blocos geométricos limpos com ferrolho/telha deslizante, luvas blocadas (sem dedos articulados individuais), flash de boca em cone, trilho emissivo de Calor e visor de pulso no antebraço esquerdo.
- Paleta base: concreto cinza-ardósia (#33363c), aço escuro (#262931–#4c515a), cáqui tático (#625745), emissivo vermelho industrial (#e6120a–#ff3629) e dourado/âmbar (#ffd045) para Calor crítico.
```

---

## 2. Prompt de Brainstorm Conceitual (para IA de texto)

```text
Atue como diretor de arte técnico para o FPS web "Torre Vermelha" (Three.js procedural, WebGL2, foco em 60 FPS no Galaxy S20 FE), ambientado no Edifício Meridiano onde Iara sobe 10 andares para resgatar seu irmão Caio, controlado pelo Sistema Central / Síndico.

[Cole aqui a Ficha Técnica do Motor acima]

Com base nessas restrições reais, me entregue um brainstorm que eu consiga programar diretamente com geometria modular e texturas Canvas 2D:
1. 10 variações de andares (Setor B1 até o núcleo/cobertura): quais primitivas de cenário mudam (barreiras, dutos, racks, passarelas), qual é a cor das 4 luzes pontuais permitidas e o que muda nas texturas 2D das paredes/placas.
2. 4 novos inimigos compatíveis com pivôs rígidos e desmontagem em blocos (ragdoll): formato de cabeça/tronco/arma, altura aproximada e cor do visor para reconhecimento imediato em tela de celular.
3. 3 opções para o Chefe 5 e o Chefe 10 (Caio) usando apenas formas geométricas grandes, anéis, placas móveis e janelas/pontos fracos emissivos dourados (respeitando a mecânica em que atirar na janela sinalizada cura o chefe e congela o Calor).
4. Ideias de sinalização diegética simples (LEDs, faixas pintadas no chão, letreiros de CanvasTexture e trilho de Calor no braço/arma).
5. Evite sugerir qualquer efeito que exija bloom, shaders customizados pesados, tecidos simulados ou modelos esculpidos de alta poligonagem.
```

---

## 3. Pranchas de Arte Conceitual (para gerador de imagem)

### A. Cenários / Novos Andares (modular AABB)
```text
Technical game environment concept art for a procedural Three.js WebGL2 tactical FPS, flat-shaded and simple chamfered box/cylinder modular architecture, clean grid-based rectangular room layout with orthogonal pillars, Jersey concrete barriers, steel catwalks, overhead pipes, and double X-braced blast doors. Crisp painted 2D panel seams, painted rivets, diagonal red-and-black hazard stripes, glowing red rectangular ceiling strips with soft flat additive light-cone planes and subtle low-opacity floor mist planes. Dark slate concrete (#33363c), gunmetal steel (#262931), deep exponential dark fog background (#110c11), no hyper-detailed clutter, no complex cables, no photorealistic debris, no heavy cinematic bloom, high readability for mobile landscape screen, 16:9 wide shot.
```

### B. Novos Inimigos (articulados em blocos rígidos)
```text
Modular game character turnaround sheet (front, side, back) designed specifically to be built from Three.js primitive shapes (boxes, cylinders, simple sphere caps, flat bevels) with rigid pivot joints (separate head, torso, backpack, upper/lower arms, legs) for break-apart ragdoll physics. Clean painted 2D comic-industrial textures showing armor plates, rivets, inverted red triangle shoulder insignia, khaki utility pouches, diagonal hazard stripes, and single glowing red visor slit. Matte gunmetal armor (#4c515a), dark undersuit (#262930), tactical blocky rifle with thin additive red laser line. Simple blueprint background, no organic sculpting, no cloth physics, no small intricate wires, ultra-readable silhouettes for mobile FPS.
```

### C. Chefe Final — Sistema Central / Caio (núcleo geométrico)
```text
Boss concept art for a procedural Three.js WebGL2 FPS, giant mechanical AI core constructed cleanly from large interlocking geometric boxes, heavy cylinders, rotating flat armor shutter rings, and articulated boxy turret arms. Central dark metallic shell with stark crimson emissive eye slits (#ff1a10) and exposed glowing amber-gold radiator blocks (#ffd045) acting as weak points and clear blue-white shielded windows signifying "do not shoot". Arena built from symmetrical rectangular concrete pillars, low Jersey cover barriers, floor grates, and glowing guide rails. Painted 2D industrial hazard decals, minimal fog (#110c11), no organic wires, no photorealistic grime, no heavy bloom glare, strong blocky silhouettes, 16:9 composition.
```

### D. Abertura — Portaria & Armário VIGIA-01
```text
Modular brutalist lobby concept art for a procedural Three.js WebGL2 FPS opening scene called "PORTARIA". Simple orthogonal room with rectangular concrete walls, security turnstile built from clean steel boxes and transparent flat panel, glowing painted 2D sign reading "PORTARIA" and locker stencil "VIGIA-01". Open rectangular steel locker holding a blocky assault rifle with red emissive rail and diagonal hazard stripes. Floor concrete tiles with painted seams, glowing red guide strips, flat additive warning light cone plane. Dark slate palette (#33363c), red emissive accents (#e6120a), crisp clean low-poly industrial aesthetic, no cluttered props, no photorealism, 16:9 view.
```

### E. Viewmodel / Armas & Estado de Calor (blocos + visor no pulso)
```text
First-person FPS weapon concept art sheet designed for procedural Three.js box-and-cylinder assembly: blocky receiver, cylindrical barrel/suppressor, box magazine, simple rectangular red-dot frame, diagonal red-black painted warning strip, and glowing emissive heat rail progressing from crimson (#e6120a) to overdrive gold (#ffd045). Blocky gloved hands (mitten-style geometric knuckles, no individual articulated fingers) wearing dark camo sleeves with red chevrons and a flat rectangular wrist heat display matching the weapon rail color. Clean orthogonal blueprint layout, no micro-engraving, no hyper-detailed metal wear, clear readable low-poly tactical proportions.
```

---

## 4. Cláusula Curta "Anti-Exagero" (para colar em qualquer gerador)

```text
Avoid: photorealism, organic sculpting, cloth wrinkles, complex tangled cables, micro-screws, heavy volumetric bloom, raytraced reflections, cluttered debris, irregular cave rocks.
```
