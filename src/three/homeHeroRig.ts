import * as THREE from 'three';
import { createLetterExtrudeGeometry } from './glyphShapes';
import {
  getBrushedMetalMaps,
  getCastCharcoalMaps,
  getPbtKeycapMaps,
} from './proceduralTextures';

interface FloatingItemSpec {
  group: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  phase: number;
  bobAmp: number;
  bobSpeed: number;
  tiltSpeed: number;
  spinY?: number;
}

interface FloatingShardSpec {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
  speed: number;
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.42, hh * 0.42);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createHexagonShape(radius: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function createLightningShape(scale = 1): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.14 * scale, 0.72 * scale);
  s.lineTo(-0.38 * scale, 0.04 * scale);
  s.lineTo(-0.02 * scale, 0.04 * scale);
  s.lineTo(-0.18 * scale, -0.72 * scale);
  s.lineTo(0.4 * scale, 0.1 * scale);
  s.lineTo(0.04 * scale, 0.1 * scale);
  s.closePath();
  return s;
}

function createStarShape(outerR = 0.56, innerR = 0.22, points = 4): THREE.Shape {
  const s = new THREE.Shape();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / total) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function createHeroKeycapGeometry(size = 0.74): THREE.BufferGeometry {
  const shape = createRoundedRectShape(size, size, size * 0.16);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.44,
    bevelEnabled: true,
    bevelThickness: size * 0.08,
    bevelSize: size * 0.07,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function createKeycapIconTexture(
  kind: 'play' | 'keyG',
  highlighted: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = highlighted ? '#fff8f0' : '#f4eee8';
  if (kind === 'play') {
    ctx.beginPath();
    ctx.moveTo(46, 32);
    ctx.lineTo(96, 64);
    ctx.lineTo(46, 96);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = '900 76px "Archivo Black", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('G', 64, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSoftShadowDiscTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, 'rgba(20, 14, 12, 0.56)');
  grad.addColorStop(0.55, 'rgba(20, 14, 12, 0.24)');
  grad.addColorStop(1, 'rgba(20, 14, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/**
 * Redesigned standalone 3D Home Hero centerpiece monument with sculpted arcade icons
 * (Lightning Emblem Crown, Combo Bomb Badge, Target Slice Star, Mechanical Switch Caps,
 * and dual counter-rotating orbital gyro rings). Deliberately omits the full gameplay keyboard.
 */
export class HomeHeroRig {
  public readonly root = new THREE.Group();

  private wordGroup = new THREE.Group();
  private outerHaloGroup = new THREE.Group();
  private innerHaloGroup = new THREE.Group();
  private floatingItems: FloatingItemSpec[] = [];
  private floatingShards: FloatingShardSpec[] = [];
  private rimLight: THREE.PointLight;
  private pedestalRimMat: THREE.MeshStandardMaterial;
  private orangeAccentMat: THREE.MeshStandardMaterial;
  private clock = 0;
  private isSubmenu = false;
  private targetOffsetZ = 0;
  private currentOffsetZ = 0;

  constructor(maxAnisotropy = 1) {
    const charcoalMaps = getCastCharcoalMaps(maxAnisotropy);
    const metalMaps = getBrushedMetalMaps(maxAnisotropy);
    const pbtMaps = getPbtKeycapMaps(maxAnisotropy);

    const heroLetterMat = new THREE.MeshStandardMaterial({
      color: 0x222126,
      roughness: 0.34,
      metalness: 0.48,
      bumpMap: charcoalMaps.bumpMap,
      bumpScale: 0.025,
      roughnessMap: charcoalMaps.roughnessMap,
    });

    this.orangeAccentMat = new THREE.MeshStandardMaterial({
      color: 0xff6218,
      emissive: 0xff4500,
      emissiveIntensity: 1.55,
      roughness: 0.22,
      metalness: 0.18,
    });

    const creamTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf7eee5,
      roughness: 0.36,
      metalness: 0.25,
    });

    const pedestalBodyMat = new THREE.MeshStandardMaterial({
      color: 0x1d1d23,
      roughness: 0.42,
      metalness: 0.72,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.012,
    });

    this.pedestalRimMat = new THREE.MeshStandardMaterial({
      color: 0xff6e24,
      emissive: 0xff4800,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });

    const keycapDarkMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a21,
      roughness: 0.44,
      metalness: 0.22,
      bumpMap: pbtMaps.bumpMap,
      bumpScale: 0.012,
    });

    const keycapOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xff5a14,
      emissive: 0xff3b00,
      emissiveIntensity: 0.48,
      roughness: 0.3,
      metalness: 0.16,
      bumpMap: pbtMaps.bumpMap,
      bumpScale: 0.012,
    });

    // 1. Soft grounding shadow under hero stage pedestal
    const shadowTex = createSoftShadowDiscTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(12.2, 5.4).rotateX(-Math.PI / 2),
      shadowMat,
    );
    shadowPlane.position.set(0, 0.016, -0.45);
    this.root.add(shadowPlane);

    // 2. Sculpted stepped octagonal arcade podium + flanking beveled anchor pylons
    const plinthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(4.75, 5.15, 0.28, 8),
      pedestalBodyMat,
    );
    plinthBase.scale.set(1.08, 1, 0.46);
    plinthBase.position.set(0, 0.14, -0.55);
    plinthBase.receiveShadow = true;
    this.root.add(plinthBase);

    const plinthGlowRing = new THREE.Mesh(
      new THREE.CylinderGeometry(4.7, 4.74, 0.06, 8),
      this.pedestalRimMat,
    );
    plinthGlowRing.scale.set(1.07, 1, 0.455);
    plinthGlowRing.position.set(0, 0.29, -0.55);
    this.root.add(plinthGlowRing);

    const plinthTop = new THREE.Mesh(
      new THREE.CylinderGeometry(4.42, 4.62, 0.15, 8),
      pedestalBodyMat,
    );
    plinthTop.scale.set(1.06, 1, 0.44);
    plinthTop.position.set(0, 0.39, -0.55);
    plinthTop.receiveShadow = true;
    this.root.add(plinthTop);

    // Twin industrial beveled side anchor fins
    const finGeo = new THREE.BoxGeometry(0.32, 0.92, 0.85);
    [-4.85, 4.85].forEach((fx) => {
      const fin = new THREE.Mesh(finGeo, pedestalBodyMat);
      fin.position.set(fx, 0.48, -0.55);
      fin.rotation.z = fx < 0 ? 0.22 : -0.22;
      this.root.add(fin);

      const finStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.68, 0.89),
        this.orangeAccentMat,
      );
      finStripe.position.set(fx + (fx < 0 ? 0.12 : -0.12), 0.5, -0.55);
      finStripe.rotation.z = fx < 0 ? 0.22 : -0.22;
      this.root.add(finStripe);
    });

    // 3. Rotating dual-ring orbital gyroscope halo tucked behind GRAVITY monument
    this.outerHaloGroup.position.set(0, 1.95, -1.65);
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.35, 0.085, 10, 64),
      pedestalBodyMat,
    );
    this.outerHaloGroup.add(outerRing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lug = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.32, 0.22),
        i % 2 === 0 ? this.orangeAccentMat : pedestalBodyMat,
      );
      lug.position.set(Math.cos(a) * 3.35, Math.sin(a) * 3.35, 0);
      lug.rotation.z = a;
      this.outerHaloGroup.add(lug);
    }
    this.root.add(this.outerHaloGroup);

    this.innerHaloGroup.position.set(0, 1.95, -1.55);
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.82, 0.052, 10, 56, Math.PI * 1.45),
      this.pedestalRimMat,
    );
    this.innerHaloGroup.add(innerRing);
    const innerCounterArc = new THREE.Mesh(
      new THREE.TorusGeometry(2.58, 0.036, 8, 48, Math.PI * 0.72),
      creamTrimMat,
    );
    innerCounterArc.rotation.z = Math.PI * 0.85;
    this.innerHaloGroup.add(innerCounterArc);
    this.root.add(this.innerHaloGroup);

    // Warm orange ember glow reflecting onto lower beveled faces of the 3D letters
    this.rimLight = new THREE.PointLight(0xff5a18, 9.8, 12, 1.5);
    this.rimLight.position.set(0, 1.1, 0.55);
    this.root.add(this.rimLight);

    // 4. Monumental cast-charcoal 3D extruded "GRAVITY" wordmark resting on plinth
    const word = 'GRAVITY';
    const gap = 0.22;
    const assets = word.split('').map((ch) => createLetterExtrudeGeometry(ch, 3.0));
    const totalW =
      assets.reduce((acc, a) => acc + a.width, 0) + gap * (assets.length - 1);
    const scale = 0.68;
    this.wordGroup.scale.setScalar(scale);
    this.wordGroup.position.set(0, 0.46, -0.45);

    let cursorX = -totalW / 2;
    assets.forEach((asset, idx) => {
      const cx = cursorX + asset.width / 2;
      cursorX += asset.width + gap;

      const mesh = new THREE.Mesh(asset.geometry, heroLetterMat);
      mesh.position.set(cx, 0, 0);
      mesh.rotation.y = (cx / totalW) * -0.12;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.wordGroup.add(mesh);

      const seam = new THREE.Mesh(
        new THREE.BoxGeometry(asset.width * 0.66, 0.055, 0.24),
        idx % 2 === 0 ? this.orangeAccentMat : creamTrimMat,
      );
      seam.position.set(cx, 0.025, 0.36);
      this.wordGroup.add(seam);
    });
    this.root.add(this.wordGroup);

    // 5. ICON 1 — Center Crown: Hexagonal Arcade Lightning Crest rising above "GRAVITY"
    const crownGroup = new THREE.Group();
    const crownPos = new THREE.Vector3(0, 3.72, -0.82);
    crownGroup.position.copy(crownPos);
    const hexOuter = new THREE.Mesh(
      new THREE.ExtrudeGeometry(createHexagonShape(0.82), {
        depth: 0.22,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 2,
      }).center(),
      pedestalBodyMat,
    );
    const hexRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.052, 8, 6),
      this.orangeAccentMat,
    );
    hexRim.rotation.z = Math.PI / 6;
    const boltGeo = new THREE.ExtrudeGeometry(createLightningShape(0.82), {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    boltGeo.center();
    const boltMesh = new THREE.Mesh(boltGeo, this.orangeAccentMat);
    boltMesh.position.z = 0.14;
    crownGroup.add(hexOuter, hexRim, boltMesh);
    this.root.add(crownGroup);
    this.floatingItems.push({
      group: crownGroup,
      basePos: crownPos,
      baseRot: new THREE.Euler(0, 0, 0),
      phase: 0.2,
      bobAmp: 0.14,
      bobSpeed: 1.4,
      tiltSpeed: 0.75,
    });

    // 6. ICON 2 — Left Floating 3D Combo Bomb Badge
    const bombGroup = new THREE.Group();
    const bombPos = new THREE.Vector3(-4.65, 2.72, -0.78);
    bombGroup.position.copy(bombPos);
    const bombBody = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.56, 2),
      heroLetterMat,
    );
    const bombBelt = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.06, 8, 28),
      this.orangeAccentMat,
    );
    bombBelt.rotation.x = Math.PI * 0.36;
    const bombCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.2, 8),
      pedestalBodyMat,
    );
    bombCap.position.set(0.18, 0.56, 0);
    bombCap.rotation.z = -0.32;
    const bombSpark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      this.orangeAccentMat,
    );
    bombSpark.position.set(0.32, 0.82, 0);
    bombGroup.add(bombBody, bombBelt, bombCap, bombSpark);
    this.root.add(bombGroup);
    this.floatingItems.push({
      group: bombGroup,
      basePos: bombPos,
      baseRot: new THREE.Euler(0.15, 0.35, -0.18),
      phase: 1.6,
      bobAmp: 0.2,
      bobSpeed: 1.15,
      tiltSpeed: 0.65,
      spinY: 0.55,
    });

    // 7. ICON 3 — Right Floating 3D Slice Star / Precision Target Emblem
    const starGroup = new THREE.Group();
    const starPos = new THREE.Vector3(4.65, 2.78, -0.78);
    starGroup.position.copy(starPos);
    const targetRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.065, 8, 24),
      pedestalBodyMat,
    );
    const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.58, 0.21, 4), {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    starGeo.center();
    const starMesh = new THREE.Mesh(starGeo, this.orangeAccentMat);
    const sliceBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.075, 0.09),
      creamTrimMat,
    );
    sliceBar.rotation.z = 0.62;
    sliceBar.position.z = 0.14;
    starGroup.add(targetRing, starMesh, sliceBar);
    this.root.add(starGroup);
    this.floatingItems.push({
      group: starGroup,
      basePos: starPos,
      baseRot: new THREE.Euler(0.12, -0.32, 0.16),
      phase: 3.1,
      bobAmp: 0.2,
      bobSpeed: 1.22,
      tiltSpeed: 0.72,
      spinY: -0.5,
    });

    // 8. ICON 4 & 5 — Twin Sculpted Mechanical Switch Icon Caps (G + Play ► — NOT a full keyboard!)
    const capGeo = createHeroKeycapGeometry(0.78);
    const stemGeo = new THREE.BoxGeometry(0.46, 0.14, 0.46);
    const crossGeoH = new THREE.BoxGeometry(0.28, 0.12, 0.07);
    const crossGeoV = new THREE.BoxGeometry(0.07, 0.12, 0.28);
    const decalGeo = new THREE.PlaneGeometry(0.54, 0.54);
    decalGeo.rotateX(-Math.PI / 2);

    const iconCaps: Array<{
      kind: 'play' | 'keyG';
      pos: [number, number, number];
      rot: [number, number, number];
      highlighted: boolean;
      phase: number;
    }> = [
      { kind: 'keyG', pos: [-5.35, 1.38, 0.58], rot: [0.52, 0.55, -0.18], highlighted: true, phase: 2.2 },
      { kind: 'play', pos: [5.35, 1.38, 0.58], rot: [0.52, -0.55, 0.18], highlighted: false, phase: 4.1 },
    ];

    for (const cfg of iconCaps) {
      const capGroup = new THREE.Group();
      capGroup.position.set(...cfg.pos);
      capGroup.rotation.set(...cfg.rot);

      const capMesh = new THREE.Mesh(
        capGeo,
        cfg.highlighted ? keycapOrangeMat : keycapDarkMat,
      );
      capMesh.castShadow = true;
      capGroup.add(capMesh);

      const collar = new THREE.Mesh(
        stemGeo,
        cfg.highlighted ? pedestalBodyMat : this.orangeAccentMat,
      );
      collar.position.y = -0.28;
      capGroup.add(collar);

      const crossH = new THREE.Mesh(crossGeoH, this.orangeAccentMat);
      crossH.position.y = -0.38;
      const crossV = new THREE.Mesh(crossGeoV, this.orangeAccentMat);
      crossV.position.y = -0.38;
      capGroup.add(crossH, crossV);

      const iconTex = createKeycapIconTexture(cfg.kind, cfg.highlighted, maxAnisotropy);
      const iconMat = new THREE.MeshBasicMaterial({
        map: iconTex,
        transparent: true,
        depthWrite: false,
      });
      const iconPlane = new THREE.Mesh(decalGeo, iconMat);
      iconPlane.position.y = 0.24;
      capGroup.add(iconPlane);

      this.root.add(capGroup);
      this.floatingItems.push({
        group: capGroup,
        basePos: new THREE.Vector3(...cfg.pos),
        baseRot: new THREE.Euler(...cfg.rot),
        phase: cfg.phase,
        bobAmp: 0.15,
        bobSpeed: 1.08,
        tiltSpeed: 0.58,
      });
    }

    // 9. Grounded charcoal shatter shards + subtle drifting flakes
    const shardGeo = new THREE.DodecahedronGeometry(0.4, 0);
    const groundShards: Array<[number, number, number, number, number, boolean]> = [
      [-4.95, 0.25, 0.35, 1.35, 0.65, true],
      [5.0, 0.26, 0.3, 1.4, 0.68, true],
      [-3.1, 0.14, 1.25, 0.68, 0.45, false],
      [3.2, 0.14, 1.2, 0.72, 0.44, false],
    ];
    groundShards.forEach(([x, y, z, sx, sy, glowEdge], idx) => {
      const m = new THREE.Mesh(shardGeo, heroLetterMat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sx * 0.82);
      m.rotation.set(idx * 0.6, idx * 1.1, idx * 0.4);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);

      if (glowEdge) {
        const crack = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.045, 0.22),
          this.orangeAccentMat,
        );
        crack.position.set(x * 0.96, y + 0.08, z + 0.22);
        crack.rotation.set(0.2, idx * 0.8, 0.3);
        this.root.add(crack);
      }
    });

    const tinyGeo = new THREE.OctahedronGeometry(0.14, 0);
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * (2.6 + (i % 4) * 0.88);
      const sy = 2.0 + (i % 3) * 0.85;
      const sz = -0.9 - (i % 3) * 0.75;
      const shard = new THREE.Mesh(
        tinyGeo,
        i % 3 === 0 ? this.orangeAccentMat : heroLetterMat,
      );
      shard.position.set(sx, sy, sz);
      shard.scale.set(1.2, 0.8, 0.9);
      this.root.add(shard);
      this.floatingShards.push({
        mesh: shard,
        baseY: sy,
        phase: i * 1.15,
        speed: 0.9 + (i % 3) * 0.25,
      });
    }
  }

  public setSubmenuState(isSubmenu: boolean) {
    this.isSubmenu = isSubmenu;
    this.targetOffsetZ = isSubmenu ? -1.15 : 0;
  }

  public update(dt: number) {
    this.clock += dt;

    const damp = 1 - Math.exp(-6 * dt);
    this.currentOffsetZ += (this.targetOffsetZ - this.currentOffsetZ) * damp;
    this.root.position.z = this.currentOffsetZ;

    this.outerHaloGroup.rotation.z += dt * 0.14;
    this.innerHaloGroup.rotation.z -= dt * 0.28;

    this.pedestalRimMat.emissiveIntensity =
      1.2 + Math.sin(this.clock * 2.2) * 0.25;
    this.rimLight.intensity =
      (this.isSubmenu ? 5.5 : 9.6) + Math.sin(this.clock * 2.4) * 1.1;

    for (const item of this.floatingItems) {
      item.group.position.y =
        item.basePos.y + Math.sin(this.clock * item.bobSpeed + item.phase) * item.bobAmp;
      item.group.rotation.x =
        item.baseRot.x + Math.sin(this.clock * item.tiltSpeed + item.phase) * 0.12;
      item.group.rotation.y = item.spinY
        ? item.baseRot.y + this.clock * item.spinY
        : item.baseRot.y + Math.cos(this.clock * item.tiltSpeed * 0.8 + item.phase) * 0.16;
      item.group.rotation.z =
        item.baseRot.z + Math.sin(this.clock * item.tiltSpeed * 0.65 + item.phase) * 0.08;
    }

    for (const s of this.floatingShards) {
      s.mesh.position.y = s.baseY + Math.sin(this.clock * s.speed + s.phase) * 0.18;
      s.mesh.rotation.x += dt * 0.45 * s.speed;
      s.mesh.rotation.y += dt * 0.6 * s.speed;
    }
  }

  public dispose() {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          });
        } else {
          if ('map' in obj.material && obj.material.map instanceof THREE.Texture) {
            obj.material.map.dispose();
          }
          obj.material.dispose();
        }
      }
    });
  }
}
