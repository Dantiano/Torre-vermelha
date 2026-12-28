import * as THREE from 'three';
import { IdArma } from './regras';

export interface ModeloArma3D {
  id: IdArma;
  grupo: THREE.Group;
  ferrolho: THREE.Object3D;
  bocaCano: THREE.Object3D;
  flashMesh: THREE.Mesh;
  flashLuz: THREE.PointLight;
  trilhoCalorMat: THREE.MeshStandardMaterial;
  hipOffset: THREE.Vector3;
  adsOffset: THREE.Vector3;
  hipRotY: number;
  ferrolhoRestZ: number;
  ferrolhoCursoZ: number;
}

export interface Arsenal3D {
  modelos: Record<IdArma, ModeloArma3D>;
  feixesLaser: THREE.Object3D[];
  descartar: () => void;
}

function criarTexturaListrasArma(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#252930';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#c81f17';
    for (let x = -64; x < 192; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 12, 64);
      ctx.lineTo(x + 40, 0);
      ctx.lineTo(x + 28, 0);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function criarTexturaMangaTatica(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Camuflagem urbana escura (chumbo + carvão) fiel às pranchas de 1ª pessoa
    ctx.fillStyle = '#252930';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 12, 48, 34);
    ctx.fillRect(62, 54, 52, 42);
    ctx.fillRect(14, 86, 44, 30);
    ctx.fillStyle = '#31363f';
    ctx.fillRect(58, 8, 46, 28);
    ctx.fillRect(8, 52, 40, 26);

    // Chevrons vermelhos de alerta da Torre Vermelha no antebraço
    ctx.fillStyle = '#d1291f';
    for (let i = 0; i < 3; i++) {
      const y = 30 + i * 24;
      ctx.beginPath();
      ctx.moveTo(42, y + 12);
      ctx.lineTo(64, y);
      ctx.lineTo(86, y + 12);
      ctx.lineTo(86, y + 20);
      ctx.lineTo(64, y + 8);
      ctx.lineTo(42, y + 20);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Constrói os 6 viewmodels táticos fiéis às pranchas conceituais:
 * P-09 "Protetor", AR-04 "Sentinela", SMG-08 "Víbora",
 * SG-12 "Demolidora", SR-20 "Alvorecer" e MG-45 "Tormenta".
 */
export function construirArsenal3D(): Arsenal3D {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const feixesLaser: THREE.Object3D[] = [];
  const texListras = criarTexturaListrasArma();
  const texManga = criarTexturaMangaTatica();

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const matChassi = regMat(
    new THREE.MeshStandardMaterial({ color: 0x2a2e36, roughness: 0.44, metalness: 0.8 }),
  );
  const matAco = regMat(
    new THREE.MeshStandardMaterial({ color: 0x4c535f, roughness: 0.3, metalness: 0.9 }),
  );
  const matPreto = regMat(
    new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.82, metalness: 0.16 }),
  );
  const matListras = regMat(
    new THREE.MeshStandardMaterial({ map: texListras, roughness: 0.48, metalness: 0.35 }),
  );
  const matLatao = regMat(
    new THREE.MeshStandardMaterial({ color: 0xc29346, roughness: 0.34, metalness: 0.86 }),
  );
  const matCartucho = regMat(
    new THREE.MeshStandardMaterial({ color: 0x9c1e18, roughness: 0.42, metalness: 0.2 }),
  );
  const matLenteScope = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x2a0908,
      emissive: 0xaa1a12,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.9,
    }),
  );
  const matFlash = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd09a,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    }),
  );
  const matManga = regMat(
    new THREE.MeshStandardMaterial({ map: texManga, roughness: 0.78, metalness: 0.14 }),
  );
  const matLuva = regMat(
    new THREE.MeshStandardMaterial({ color: 0x3b3d35, roughness: 0.84, metalness: 0.12 }),
  );
  const matFeixeLaser = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xff1e12,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const geoFlash = regGeo(new THREE.ConeGeometry(0.08, 0.22, 6));

  const criarTrilhoMat = () =>
    regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6e0b07,
        emissive: 0xf2160c,
        emissiveIntensity: 1.0,
        roughness: 0.22,
        metalness: 0.24,
      }),
    );

  const adicionarMiraReflex = (
    grupo: THREE.Group,
    yBase: number,
    zCentro: number,
    trilhoMat: THREE.Material,
    largura = 0.064,
    altura = 0.042,
  ): number => {
    const base = new THREE.Mesh(regGeo(new THREE.BoxGeometry(largura, 0.01, 0.082)), matAco);
    base.position.set(0, yBase, zCentro + 0.008);
    grupo.add(base);

    const yJanela = yBase + 0.005 + altura * 0.5;
    const geoPost = regGeo(new THREE.BoxGeometry(0.005, altura, 0.02));
    const geoTopo = regGeo(new THREE.BoxGeometry(largura, 0.005, 0.02));
    const pE = new THREE.Mesh(geoPost, matAco);
    pE.position.set(-(largura * 0.5 - 0.0025), yJanela, zCentro);
    const pD = new THREE.Mesh(geoPost, matAco);
    pD.position.set(largura * 0.5 - 0.0025, yJanela, zCentro);
    const topo = new THREE.Mesh(geoTopo, matAco);
    topo.position.set(0, yBase + 0.005 + altura, zCentro);
    grupo.add(pE, pD, topo);

    const ponto = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.0022, 0.0022, 0.0022)), trilhoMat);
    ponto.position.set(0, yJanela, zCentro);
    grupo.add(ponto);
    return yJanela;
  };

  const finalizarFlash = (
    grupo: THREE.Group,
    x: number,
    y: number,
    zBoca: number,
    escalaFlash = 1,
  ) => {
    const bocaCano = new THREE.Object3D();
    bocaCano.position.set(x, y, zBoca);
    grupo.add(bocaCano);

    const flashMesh = new THREE.Mesh(geoFlash, matFlash);
    flashMesh.rotation.x = -Math.PI / 2;
    flashMesh.position.set(x, y, zBoca - 0.075 * escalaFlash);
    flashMesh.scale.setScalar(escalaFlash);
    flashMesh.visible = false;
    grupo.add(flashMesh);

    const flashLuz = new THREE.PointLight(0xff6b36, 0, 6.2, 2);
    flashLuz.position.set(x, y + 0.03, zBoca - 0.08);
    grupo.add(flashLuz);
    return { bocaCano, flashMesh, flashLuz };
  };

  const adicionarLaser = (
    grupo: THREE.Group,
    y: number,
    z: number,
    trilhoMat: THREE.Material,
    comFeixe = false,
  ) => {
    const mod = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.036, 0.03, 0.085)), matPreto);
    mod.position.set(0, y, z);
    const lente = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 8)), trilhoMat);
    lente.rotation.x = Math.PI / 2;
    lente.position.set(0, y, z - 0.044);
    grupo.add(mod, lente);

    if (comFeixe) {
      const feixeLen = 3.2;
      const feixe = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.0018, 0.0012, feixeLen, 5)),
        matFeixeLaser,
      );
      feixe.rotation.x = Math.PI / 2;
      feixe.position.set(0, y, z - 0.05 - feixeLen * 0.5);
      feixesLaser.push(feixe);
      grupo.add(feixe);
    }
  };

  /**
   * Adiciona braços táticos em 1ª pessoa (mangas escuras com chevrons vermelhos,
   * luvas reforçadas e visor de pulso que acompanha o brilho do Calor).
   */
  const adicionarBracosTaticos = (
    grupo: THREE.Group,
    maoE: [number, number, number],
    maoD: [number, number, number],
    trilhoMat: THREE.Material,
  ) => {
    // Mão esquerda + placa de nós dos dedos segurando empunhadura frontal/telha
    const luvaE = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.072, 0.068, 0.082)), matLuva);
    luvaE.position.set(maoE[0], maoE[1], maoE[2]);
    luvaE.rotation.set(0.18, 0.25, -0.2);
    const noDedoE = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.074, 0.022, 0.028)), matPreto);
    noDedoE.position.set(-0.004, 0.022, -0.024);
    luvaE.add(noDedoE);
    grupo.add(luvaE);

    // Antebraço esquerdo + visor tático brilhante (lê o Calor ao vivo!)
    const bracoE = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.088, 0.08, 0.32)), matManga);
    bracoE.position.set(maoE[0] - 0.098, maoE[1] - 0.038, maoE[2] + 0.145);
    bracoE.rotation.set(-0.22, -0.58, 0.2);
    const brace = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.056, 0.016, 0.092)), matPreto);
    brace.position.set(-0.014, 0.041, 0.025);
    const visorPulso = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.042, 0.008, 0.072)), trilhoMat);
    visorPulso.position.set(-0.014, 0.048, 0.025);
    bracoE.add(brace, visorPulso);
    grupo.add(bracoE);

    // Mão direita + manga voltando para fora do enquadramento
    const luvaD = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.066, 0.082, 0.078)), matLuva);
    luvaD.position.set(maoD[0], maoD[1], maoD[2]);
    luvaD.rotation.set(0.24, -0.08, 0.08);
    const noDedoD = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.068, 0.024, 0.028)), matPreto);
    noDedoD.position.set(0.004, 0.02, -0.026);
    luvaD.add(noDedoD);
    grupo.add(luvaD);

    const bracoD = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.088, 0.08, 0.24)), matManga);
    bracoD.position.set(maoD[0] + 0.072, maoD[1] - 0.075, maoD[2] + 0.145);
    bracoD.rotation.set(-0.32, 0.44, -0.14);
    grupo.add(bracoD);
  };

  // 1. P-09 "PROTETOR" (Pistola tática compacta)
  const criarP09 = (): ModeloArma3D => {
    const grupo = new THREE.Group();
    const trilhoMat = criarTrilhoMat();

    const frame = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.044, 0.052, 0.28)), matChassi);
    frame.position.set(0, -0.016, -0.06);
    grupo.add(frame);

    const ferrolho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.048, 0.04, 0.265)), matAco);
    ferrolho.position.set(0, 0.026, -0.055);
    grupo.add(ferrolho);

    const faixaSlide = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.05, 0.022, 0.075)), matListras);
    faixaSlide.position.set(0, 0.026, -0.005);
    grupo.add(faixaSlide);

    const faixaCalor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.05, 0.009, 0.16)), trilhoMat);
    faixaCalor.position.set(0, 0.006, -0.09);
    grupo.add(faixaCalor);

    const cano = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8)), matPreto);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.026, -0.2);
    grupo.add(cano);

    const emp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.04, 0.15, 0.068)), matPreto);
    emp.rotation.x = 0.26;
    emp.position.set(0, -0.095, 0.045);
    grupo.add(emp);

    adicionarLaser(grupo, -0.048, -0.145, trilhoMat);
    const yOptic = adicionarMiraReflex(grupo, 0.05, 0.015, trilhoMat, 0.048, 0.032);
    const { bocaCano, flashMesh, flashLuz } = finalizarFlash(grupo, 0, 0.026, -0.25, 0.72);

    return {
      id: 'p09',
      grupo,
      ferrolho,
      bocaCano,
      flashMesh,
      flashLuz,
      trilhoCalorMat: trilhoMat,
      hipOffset: new THREE.Vector3(0.24, -0.21, -0.34),
      adsOffset: new THREE.Vector3(0, -yOptic, -0.24),
      hipRotY: -0.045,
      ferrolhoRestZ: -0.055,
      ferrolhoCursoZ: 0.042,
    };
  };

  // 2. AR-04 "SENTINELA" (Rifle de assalto tático com supressor)
  const criarAR04 = (): ModeloArma3D => {
    const grupo = new THREE.Group();
    const trilhoMat = criarTrilhoMat();

    const chassi = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.068, 0.086, 0.34)), matChassi);
    chassi.position.set(0, -0.01, -0.02);
    grupo.add(chassi);

    const ferrolho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.072, 0.04, 0.28)), matAco);
    ferrolho.position.set(0, 0.042, -0.01);
    grupo.add(ferrolho);

    const handguard = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.064, 0.068, 0.24)), matChassi);
    handguard.position.set(0, -0.002, -0.27);
    grupo.add(handguard);

    const placaListra = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.068, 0.028, 0.14)), matListras);
    placaListra.position.set(0, 0.014, -0.22);
    grupo.add(placaListra);

    const trilho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.072, 0.014, 0.3)), trilhoMat);
    trilho.position.set(0, 0.016, -0.08);
    grupo.add(trilho);

    const cano = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.14, 8)), matAco);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.014, -0.42);
    grupo.add(cano);

    const supressor = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8)), matPreto);
    supressor.rotation.x = Math.PI / 2;
    supressor.position.set(0, 0.014, -0.5);
    grupo.add(supressor);

    const emp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.052, 0.16, 0.075)), matPreto);
    emp.rotation.x = 0.24;
    emp.position.set(0, -0.1, 0.11);
    grupo.add(emp);

    const mag = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.044, 0.15, 0.076)), matPreto);
    mag.rotation.x = -0.22;
    mag.position.set(0, -0.115, -0.085);
    grupo.add(mag);

    const gripAng = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.042, 0.055, 0.095)), matPreto);
    gripAng.rotation.x = -0.55;
    gripAng.position.set(0, -0.056, -0.24);
    grupo.add(gripAng);

    adicionarLaser(grupo, -0.042, -0.35, trilhoMat, true);
    adicionarBracosTaticos(grupo, [-0.018, -0.066, -0.22], [0.006, -0.092, 0.105], trilhoMat);
    const yOptic = adicionarMiraReflex(grupo, 0.068, -0.012, trilhoMat, 0.068, 0.044);
    const { bocaCano, flashMesh, flashLuz } = finalizarFlash(grupo, 0, 0.014, -0.58, 0.92);

    return {
      id: 'ar04',
      grupo,
      ferrolho,
      bocaCano,
      flashMesh,
      flashLuz,
      trilhoCalorMat: trilhoMat,
      hipOffset: new THREE.Vector3(0.25, -0.22, -0.33),
      adsOffset: new THREE.Vector3(0, -yOptic, -0.22),
      hipRotY: -0.05,
      ferrolhoRestZ: -0.01,
      ferrolhoCursoZ: 0.045,
    };
  };

  // 3. SMG-08 "VÍBORA" (Submetralhadora compacta)
  const criarSMG08 = (): ModeloArma3D => {
    const grupo = new THREE.Group();
    const trilhoMat = criarTrilhoMat();

    const corpo = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.07, 0.094, 0.3)), matChassi);
    corpo.position.set(0, -0.004, -0.08);
    grupo.add(corpo);

    const ferrolho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.074, 0.036, 0.24)), matAco);
    ferrolho.position.set(0, 0.046, -0.07);
    grupo.add(ferrolho);

    const placaListra = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.074, 0.028, 0.095)), matListras);
    placaListra.position.set(0, 0.01, -0.05);
    grupo.add(placaListra);

    const trilho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.076, 0.014, 0.16)), trilhoMat);
    trilho.position.set(0, 0.024, -0.14);
    grupo.add(trilho);

    const cano = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 8)), matPreto);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.01, -0.26);
    grupo.add(cano);

    // Pente longo com indicador luminoso de Calor
    const mag = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.038, 0.2, 0.055)), matPreto);
    mag.rotation.x = -0.14;
    mag.position.set(0, -0.14, -0.09);
    grupo.add(mag);
    const ledMag = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.042, 0.07, 0.012)), trilhoMat);
    ledMag.rotation.x = -0.14;
    ledMag.position.set(0, -0.125, -0.09);
    grupo.add(ledMag);

    // Empunhadura vertical frontal
    const foregrip = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.018, 0.016, 0.12, 8)), matPreto);
    foregrip.position.set(0, -0.095, -0.19);
    grupo.add(foregrip);

    const emp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.048, 0.145, 0.068)), matPreto);
    emp.rotation.x = 0.22;
    emp.position.set(0, -0.095, 0.05);
    grupo.add(emp);

    const yOptic = adicionarMiraReflex(grupo, 0.066, -0.045, trilhoMat, 0.058, 0.038);
    const { bocaCano, flashMesh, flashLuz } = finalizarFlash(grupo, 0, 0.01, -0.32, 0.78);

    return {
      id: 'smg08',
      grupo,
      ferrolho,
      bocaCano,
      flashMesh,
      flashLuz,
      trilhoCalorMat: trilhoMat,
      hipOffset: new THREE.Vector3(0.24, -0.21, -0.32),
      adsOffset: new THREE.Vector3(0, -yOptic, -0.21),
      hipRotY: -0.04,
      ferrolhoRestZ: -0.07,
      ferrolhoCursoZ: 0.034,
    };
  };

  // 4. SG-12 "DEMOLIDORA" (Escopeta tática com porta-cartuchos)
  const criarSG12 = (): ModeloArma3D => {
    const grupo = new THREE.Group();
    const trilhoMat = criarTrilhoMat();

    const receptor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.076, 0.092, 0.3)), matChassi);
    receptor.position.set(0, -0.004, -0.02);
    grupo.add(receptor);

    // Protetor térmico perfurado com listras vermelhas
    const shroud = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.072, 0.048, 0.36)), matListras);
    shroud.position.set(0, 0.03, -0.3);
    grupo.add(shroud);

    const cano = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 8)), matAco);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.028, -0.34);
    grupo.add(cano);

    // Tubo de carga inferior duplo
    const tubo = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.38, 8)), matPreto);
    tubo.rotation.x = Math.PI / 2;
    tubo.position.set(0, -0.02, -0.32);
    grupo.add(tubo);

    // Telha / pump deslizante (reage como ferrolho!)
    const ferrolho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.078, 0.056, 0.17)), matPreto);
    ferrolho.position.set(0, -0.022, -0.27);
    grupo.add(ferrolho);

    // Porta-cartuchos lateral esquerdo (4 cartuchos vermelhos + base latão)
    const geoCasco = regGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.048, 6));
    const geoBase = regGeo(new THREE.CylinderGeometry(0.0105, 0.0105, 0.014, 6));
    for (let i = 0; i < 4; i++) {
      const zShell = 0.01 - i * 0.026;
      const casco = new THREE.Mesh(geoCasco, matCartucho);
      casco.position.set(-0.044, -0.004, zShell);
      const culote = new THREE.Mesh(geoBase, matLatao);
      culote.position.set(-0.044, -0.028, zShell);
      grupo.add(casco, culote);
    }

    const trilho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.014, 0.2)), trilhoMat);
    trilho.position.set(0, 0.02, -0.02);
    grupo.add(trilho);

    const emp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.052, 0.16, 0.076)), matPreto);
    emp.rotation.x = 0.28;
    emp.position.set(0, -0.1, 0.12);
    grupo.add(emp);

    adicionarLaser(grupo, -0.048, -0.44, trilhoMat, true);
    adicionarBracosTaticos(grupo, [-0.014, -0.048, -0.265], [0.006, -0.094, 0.115], trilhoMat);
    const yOptic = adicionarMiraReflex(grupo, 0.056, 0.01, trilhoMat, 0.064, 0.04);
    const { bocaCano, flashMesh, flashLuz } = finalizarFlash(grupo, 0, 0.028, -0.58, 1.45);

    return {
      id: 'sg12',
      grupo,
      ferrolho,
      bocaCano,
      flashMesh,
      flashLuz,
      trilhoCalorMat: trilhoMat,
      hipOffset: new THREE.Vector3(0.25, -0.22, -0.32),
      adsOffset: new THREE.Vector3(0, -yOptic, -0.23),
      hipRotY: -0.05,
      ferrolhoRestZ: -0.27,
      ferrolhoCursoZ: 0.075,
    };
  };

  // 5. SR-20 "ALVORECER" (Rifle de precisão / DMR com luneta telescópica)
  const criarSR20 = (): ModeloArma3D => {
    const grupo = new THREE.Group();
    const trilhoMat = criarTrilhoMat();

    const chassi = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.064, 0.082, 0.42)), matChassi);
    chassi.position.set(0, -0.012, -0.06);
    grupo.add(chassi);

    const handguard = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.056, 0.056, 0.34)), matChassi);
    handguard.position.set(0, 0.002, -0.34);
    grupo.add(handguard);

    const faixa = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.068, 0.024, 0.14)), matListras);
    faixa.position.set(0, 0.002, -0.14);
    grupo.add(faixa);

    const trilho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.068, 0.012, 0.24)), trilhoMat);
    trilho.position.set(0, 0.022, -0.28);
    grupo.add(trilho);

    // Alavanca do ferrolho
    const ferrolho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.072, 0.032, 0.22)), matAco);
    ferrolho.position.set(0, 0.03, -0.02);
    grupo.add(ferrolho);

    // Cano longo + freio de boca perfurado
    const cano = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.46, 8)), matAco);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.016, -0.56);
    grupo.add(cano);

    const freio = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.034, 0.034, 0.085)), matPreto);
    freio.position.set(0, 0.016, -0.8);
    grupo.add(freio);

    // Bipé recolhido
    const geoPerna = regGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 6));
    const pE = new THREE.Mesh(geoPerna, matPreto);
    pE.rotation.x = Math.PI / 2;
    pE.position.set(-0.032, -0.036, -0.44);
    const pD = new THREE.Mesh(geoPerna, matPreto);
    pD.rotation.x = Math.PI / 2;
    pD.position.set(0.032, -0.036, -0.44);
    grupo.add(pE, pD);

    // Luneta telescópica elevada com anel vermelho
    const anelSuporte = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.036, 0.034, 0.14)), matPreto);
    anelSuporte.position.set(0, 0.056, -0.05);
    grupo.add(anelSuporte);

    const tuboScope = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10)), matAco);
    tuboScope.rotation.x = Math.PI / 2;
    tuboScope.position.set(0, 0.092, -0.06);
    grupo.add(tuboScope);

    const objScope = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.032, 0.022, 0.1, 12)), matAco);
    objScope.rotation.x = Math.PI / 2;
    objScope.position.set(0, 0.092, -0.2);
    grupo.add(objScope);

    const ocular = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.025, 0.022, 0.06, 10)), matPreto);
    ocular.rotation.x = Math.PI / 2;
    ocular.position.set(0, 0.092, 0.085);
    grupo.add(ocular);

    const lente = new THREE.Mesh(regGeo(new THREE.CircleGeometry(0.021, 12)), matLenteScope);
    lente.position.set(0, 0.092, 0.116);
    grupo.add(lente);

    const anelVerm = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.026, 0.004, 6, 12)), trilhoMat);
    anelVerm.position.set(0, 0.092, -0.235);
    grupo.add(anelVerm);

    const mag = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.046, 0.13, 0.09)), matPreto);
    mag.position.set(0, -0.1, -0.1);
    grupo.add(mag);

    const emp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.05, 0.155, 0.072)), matPreto);
    emp.rotation.x = 0.22;
    emp.position.set(0, -0.1, 0.11);
    grupo.add(emp);

    const { bocaCano, flashMesh, flashLuz } = finalizarFlash(grupo, 0, 0.016, -0.85, 1.15);

    return {
      id: 'sr20',
      grupo,
      ferrolho,
      bocaCano,
      flashMesh,
      flashLuz,
      trilhoCalorMat: trilhoMat,
      hipOffset: new THREE.Vector3(0.25, -0.23, -0.34),
      adsOffset: new THREE.Vector3(0, -0.092, -0.2),
      hipRotY: -0.05,
      ferrolhoRestZ: -0.02,
      ferrolhoCursoZ: 0.068,
    };
  };

  // 6. MG-45 "TORMENTA" (Metralhadora pesada com tambor + fita de munição + alça)
  const criarMG45 = (): ModeloArma3D => {
    const grupo = new THREE.Group();
    const trilhoMat = criarTrilhoMat();

    const corpo = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.098, 0.104, 0.42)), matChassi);
    corpo.position.set(0, -0.006, -0.05);
    grupo.add(corpo);

    const ferrolho = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.102, 0.046, 0.3)), matAco);
    ferrolho.position.set(0, 0.044, -0.04);
    grupo.add(ferrolho);

    // Mortalha perfurada de arrefecimento + luz de Calor
    const mortalha = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.09, 0.078, 0.28)), matListras);
    mortalha.position.set(0, 0.004, -0.32);
    grupo.add(mortalha);

    const gradeCalor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.096, 0.022, 0.22)), trilhoMat);
    gradeCalor.position.set(0, -0.006, -0.32);
    grupo.add(gradeCalor);

    const cano = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 8)), matAco);
    cano.rotation.x = Math.PI / 2;
    cano.position.set(0, 0.016, -0.52);
    grupo.add(cano);

    const quebra = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.026, 0.024, 0.07, 8)), matPreto);
    quebra.rotation.x = Math.PI / 2;
    quebra.position.set(0, 0.016, -0.65);
    grupo.add(quebra);

    // Alça de transporte lateral/superior à direita
    const hasteAlca = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.012, 0.055, 0.016)), matAco);
    hasteAlca.position.set(0.048, 0.088, -0.2);
    const pegaAlca = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8)), matPreto);
    pegaAlca.rotation.x = Math.PI / 2;
    pegaAlca.position.set(0.048, 0.116, -0.17);
    grupo.add(hasteAlca, pegaAlca);

    // Tambor grande sob o receptor
    const tambor = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.12, 14)), matPreto);
    tambor.rotation.x = Math.PI / 2;
    tambor.position.set(-0.024, -0.125, -0.12);
    grupo.add(tambor);

    const anelTambor = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.014, 14)), matAco);
    anelTambor.rotation.x = Math.PI / 2;
    anelTambor.position.set(-0.024, -0.125, -0.12);
    grupo.add(anelTambor);

    // Fita de munição dourada alimentando o receptor pela esquerda
    const geoBala = regGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.044, 6));
    for (let i = 0; i < 6; i++) {
      const bala = new THREE.Mesh(geoBala, matLatao);
      bala.rotation.x = Math.PI / 2;
      bala.position.set(-0.068 - Math.sin(i * 0.45) * 0.018, -0.006 - i * 0.016, -0.09 - i * 0.006);
      grupo.add(bala);
    }

    // Bipé frontal recolhido
    const geoPerna = regGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6));
    const pE = new THREE.Mesh(geoPerna, matPreto);
    pE.rotation.x = Math.PI / 2;
    pE.position.set(-0.046, -0.052, -0.44);
    const pD = new THREE.Mesh(geoPerna, matPreto);
    pD.rotation.x = Math.PI / 2;
    pD.position.set(0.046, -0.052, -0.44);
    grupo.add(pE, pD);

    const emp = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.056, 0.16, 0.082)), matPreto);
    emp.rotation.x = 0.22;
    emp.position.set(0, -0.11, 0.11);
    grupo.add(emp);

    const yOptic = adicionarMiraReflex(grupo, 0.072, -0.015, trilhoMat, 0.072, 0.044);
    const { bocaCano, flashMesh, flashLuz } = finalizarFlash(grupo, 0, 0.016, -0.71, 1.2);

    return {
      id: 'mg45',
      grupo,
      ferrolho,
      bocaCano,
      flashMesh,
      flashLuz,
      trilhoCalorMat: trilhoMat,
      hipOffset: new THREE.Vector3(0.26, -0.24, -0.34),
      adsOffset: new THREE.Vector3(0, -yOptic, -0.23),
      hipRotY: -0.045,
      ferrolhoRestZ: -0.04,
      ferrolhoCursoZ: 0.046,
    };
  };

  const modelos: Record<IdArma, ModeloArma3D> = {
    p09: criarP09(),
    ar04: criarAR04(),
    smg08: criarSMG08(),
    sg12: criarSG12(),
    sr20: criarSR20(),
    mg45: criarMG45(),
  };

  for (const m of Object.values(modelos)) {
    m.grupo.visible = false;
  }

  return {
    modelos,
    feixesLaser,
    descartar: () => {
      texListras.dispose();
      texManga.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
