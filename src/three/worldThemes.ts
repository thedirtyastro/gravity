import * as THREE from 'three';
import {
  getBarkMaps,
  getBrushedMetalMaps,
  getRustSteelMaps,
  getVolcanoRockMaps,
} from './proceduralTextures';

export type WorldTheme = 'clean' | 'volcano' | 'forest' | 'moon' | 'factory';

export interface WorldThemeMeta {
  id: WorldTheme;
  label: string;
  tagline: string;
  letterColor: number;
  letterEmissiveHint: number;
  skyColors: [number, number, number, number];
  floorColors: [number, number, number, number];
}

export const WORLD_THEMES: Record<WorldTheme, WorldThemeMeta> = {
  clean: {
    id: 'clean',
    label: 'STUDIO',
    tagline: 'No Theme',
    letterColor: 0x242429,
    letterEmissiveHint: 0xff5214,
    skyColors: [0xede5dc, 0xd8bfb0, 0x997478, 0x4b3854],
    floorColors: [0xcdc2b3, 0xbd9f90, 0x7b565a, 0x36263e],
  },
  volcano: {
    id: 'volcano',
    label: 'VOLCANO',
    tagline: 'Molten Ridge',
    letterColor: 0x221f24,
    letterEmissiveHint: 0xff5a1f,
    skyColors: [0xd99b72, 0xc4734d, 0x7a342c, 0x3c1722],
    floorColors: [0x3d2a26, 0x33201e, 0x291819, 0x1e1116],
  },
  forest: {
    id: 'forest',
    label: 'FOREST',
    tagline: 'Misty Pines',
    letterColor: 0x212722,
    letterEmissiveHint: 0xff7b29,
    skyColors: [0xc7d7c2, 0xadc8ad, 0x5c7c66, 0x283e36],
    floorColors: [0x58704c, 0x4c6642, 0x374c34, 0x203024],
  },
  moon: {
    id: 'moon',
    label: 'MOON',
    tagline: 'Lunar Crater',
    letterColor: 0xdce2ef,
    letterEmissiveHint: 0xff7b29,
    skyColors: [0x151824, 0x1d1a30, 0x281838, 0x100a1c],
    floorColors: [0x454954, 0x3c3f4a, 0x31303c, 0x221e2b],
  },
  factory: {
    id: 'factory',
    label: 'FACTORY',
    tagline: 'Iron Foundry',
    letterColor: 0x23242a,
    letterEmissiveHint: 0xff621a,
    skyColors: [0xd9b391, 0xc78d69, 0x7a4b43, 0x392434],
    floorColors: [0x464244, 0x3d3638, 0x2d2428, 0x1d151c],
  },
};

export const WORLD_THEME_LIST: WorldTheme[] = [
  'clean',
  'volcano',
  'forest',
  'moon',
  'factory',
];

interface AmbientMote {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

interface MagmaBomb {
  mesh: THREE.Mesh;
  origin: THREE.Vector3;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
}

interface FallingLeaf {
  mesh: THREE.Mesh;
  baseX: number;
  y: number;
  z: number;
  speedY: number;
  phase: number;
}

interface GrassBladeSpec {
  x: number;
  z: number;
  scaleY: number;
  rotY: number;
  phase: number;
}

interface GearSpec {
  mesh: THREE.Mesh;
  speed: number;
}

interface PistonSpec {
  rod: THREE.Mesh;
  baseY: number;
  phase: number;
  amp: number;
}

interface FactorySmoke {
  mesh: THREE.Mesh;
  originX: number;
  originY: number;
  originZ: number;
  age: number;
  maxAge: number;
}

function createFlowingLavaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 flowUv = vUv * vec2(3.5, 9.0) + vec2(0.0, -uTime * (0.28 + uBoost * 0.45));
        float n1 = fbm(flowUv);
        float n2 = fbm(flowUv * 1.6 + vec2(n1 * 1.2, uTime * 0.15));
        float heat = clamp(n2 * 1.25 + uBoost * 0.35, 0.0, 1.0);

        vec3 crust = vec3(0.11, 0.03, 0.02);
        vec3 magma = vec3(0.95, 0.22, 0.02);
        vec3 whiteHot = vec3(1.0, 0.78, 0.18);

        vec3 col = mix(crust, magma, smoothstep(0.28, 0.62, heat));
        col = mix(col, whiteHot, smoothstep(0.66, 0.96, heat));

        gl_FragColor = vec4(col * (1.25 + uBoost * 0.55), 1.0);
      }
    `,
  });
}

function createDisplacedVolcanoCone(
  rTop: number,
  rBot: number,
  h: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, 20, 6, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const heightT = (y + h * 0.5) / h;
    const ridge =
      Math.sin(angle * 5 + seed) * 0.34 +
      Math.cos(angle * 9 - seed * 1.7) * 0.18;
    const radialScale = 1 + ridge * (1 - heightT * 0.45) * 0.22;
    const craterJag = heightT > 0.9 ? Math.sin(angle * 7 + seed) * 0.18 : 0;
    pos.setXYZ(i, x * radialScale, y + craterJag, z * radialScale);
  }
  geo.computeVertexNormals();
  return geo;
}

function createGearGeometry(
  teeth: number,
  outerR: number,
  innerR: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const toothBase = outerR * 0.82;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.18;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.68;
    const a4 = a0 + step * 0.82;

    if (i === 0) {
      shape.moveTo(Math.cos(a0) * toothBase, Math.sin(a0) * toothBase);
    } else {
      shape.lineTo(Math.cos(a0) * toothBase, Math.sin(a0) * toothBase);
    }
    shape.lineTo(Math.cos(a1) * toothBase, Math.sin(a1) * toothBase);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * toothBase, Math.sin(a4) * toothBase);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createLunarSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cfd5e2';
  ctx.fillRect(0, 0, 256, 128);

  // Maria dark lunar seas + crater rings
  for (let i = 0; i < 24; i++) {
    const x = ((i * 73) % 240) + 8;
    const y = ((i * 47) % 110) + 9;
    const r = 6 + (i % 5) * 4;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92,98,118,0.45)' : 'rgba(145,152,172,0.5)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,248,255,0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export class WorldEnvironment {
  public readonly root = new THREE.Group();
  private cleanGroup = new THREE.Group();
  private volcanoGroup = new THREE.Group();
  private forestGroup = new THREE.Group();
  private moonGroup = new THREE.Group();
  private factoryGroup = new THREE.Group();

  private maxAnisotropy = 1;
  private currentTheme: WorldTheme = 'clean';
  private clock = 0;

  // Theme animation handles
  private cleanArchMat!: THREE.MeshStandardMaterial;
  private cleanInnerRingMat!: THREE.MeshStandardMaterial;
  private cleanPylonStripMat!: THREE.MeshStandardMaterial;
  private cleanDeckRingMat!: THREE.MeshBasicMaterial;
  private cleanOrbitalGroup!: THREE.Group;
  private cleanAccentLights: THREE.MeshBasicMaterial[] = [];
  private floatingRocks: THREE.Mesh[] = [];

  private lavaShaderMat!: THREE.ShaderMaterial;
  private volcanoRockMat!: THREE.MeshStandardMaterial;
  private magmaBombs: MagmaBomb[] = [];
  private volcanoCenters = [
    new THREE.Vector3(-8.6, 4.3, -13.5),
    new THREE.Vector3(8.8, 4.0, -14.0),
    new THREE.Vector3(0.2, 5.2, -18.5),
  ];

  private treeCrowns: THREE.Group[] = [];
  private grassMesh: THREE.InstancedMesh | null = null;
  private grassSpecs: GrassBladeSpec[] = [];
  private fallingLeaves: FallingLeaf[] = [];
  private sunbeamMats: THREE.MeshBasicMaterial[] = [];

  private moonBeaconMat!: THREE.MeshStandardMaterial;
  private planetGroup!: THREE.Group;
  private meteorMesh!: THREE.Mesh;
  private meteorTimer = 3.2;

  private factoryGlowMats: THREE.MeshStandardMaterial[] = [];
  private factoryBeaconMat!: THREE.MeshStandardMaterial;
  private gears: GearSpec[] = [];
  private pistons: PistonSpec[] = [];
  private fans: THREE.Group[] = [];
  private smokePuffs: FactorySmoke[] = [];

  private motes: AmbientMote[] = [];
  private moteMat: THREE.MeshBasicMaterial;

  // Reactive impulses from gameplay events
  private reactionBoost = 0;
  private windGust = 0;
  private gearOverdrive = 0;

  constructor(maxAnisotropy = 1) {
    this.maxAnisotropy = maxAnisotropy;
    this.moteMat = new THREE.MeshBasicMaterial({
      color: 0xff9a3c,
      transparent: true,
      opacity: 0.78,
    });

    this.buildCleanStudioAccent();
    this.buildVolcano();
    this.buildForest();
    this.buildMoon();
    this.buildFactory();
    this.buildAmbientMotes();

    this.root.add(this.cleanGroup);
    this.root.add(this.volcanoGroup);
    this.root.add(this.forestGroup);
    this.root.add(this.moonGroup);
    this.root.add(this.factoryGroup);

    this.setTheme('clean');
  }

  private buildCleanStudioAccent() {
    const metalMaps = getBrushedMetalMaps(this.maxAnisotropy);

    const darkTitaniumMat = new THREE.MeshStandardMaterial({
      color: 0x1d1f27,
      roughness: 0.36,
      metalness: 0.82,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.012,
    });
    const brushedSlateMat = new THREE.MeshStandardMaterial({
      color: 0x2c2f3a,
      roughness: 0.48,
      metalness: 0.58,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.008,
    });

    // 1. Primary Glowing Reactor Arch framing the 3D word
    const archGeo = new THREE.TorusGeometry(4.35, 0.085, 16, 80, Math.PI);
    this.cleanArchMat = new THREE.MeshStandardMaterial({
      color: 0xff7020,
      emissive: 0xff4c08,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    });
    const arch = new THREE.Mesh(archGeo, this.cleanArchMat);
    arch.position.set(0, -0.05, -4.6);
    this.cleanGroup.add(arch);

    // Outer segmented bolted truss ring
    const outerArchGeo = new THREE.TorusGeometry(4.68, 0.16, 12, 64, Math.PI);
    const outerArch = new THREE.Mesh(outerArchGeo, darkTitaniumMat);
    outerArch.position.set(0, -0.05, -4.78);
    this.cleanGroup.add(outerArch);

    // Truss rib brackets around outer arch
    const ribGeo = new THREE.BoxGeometry(0.19, 0.54, 0.36);
    for (let i = 0; i <= 10; i++) {
      const theta = (i / 10) * Math.PI;
      const rx = Math.cos(theta) * 4.68;
      const ry = Math.sin(theta) * 4.68 - 0.05;
      const rib = new THREE.Mesh(ribGeo, brushedSlateMat);
      rib.position.set(rx, ry, -4.76);
      rib.rotation.z = theta - Math.PI / 2;
      this.cleanGroup.add(rib);
    }

    // Subtle secondary rotating orbital ring nested cleanly behind the reactor arch
    this.cleanOrbitalGroup = new THREE.Group();
    this.cleanOrbitalGroup.position.set(0, 1.85, -6.4);
    this.cleanInnerRingMat = new THREE.MeshStandardMaterial({
      color: 0x7b63bd,
      emissive: 0x52369c,
      emissiveIntensity: 0.72,
      roughness: 0.36,
    });
    const orbGeo = new THREE.TorusGeometry(3.4, 0.04, 10, 64);
    const orbRing = new THREE.Mesh(orbGeo, this.cleanInnerRingMat);
    orbRing.rotation.x = 0.24;
    orbRing.rotation.y = 0.14;
    this.cleanOrbitalGroup.add(orbRing);

    const orbNodeGeo = new THREE.BoxGeometry(0.24, 0.11, 0.11);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const node = new THREE.Mesh(orbNodeGeo, this.cleanArchMat);
      node.position.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4, 0);
      node.rotation.z = a;
      this.cleanOrbitalGroup.add(node);
    }
    this.cleanGroup.add(this.cleanOrbitalGroup);

    // 2. Grounded Recessed Arena Deck Markings & Guide Rails
    this.cleanDeckRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5a14,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const innerRingGeo = new THREE.RingGeometry(2.6, 2.72, 64);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerDeckRing = new THREE.Mesh(innerRingGeo, this.cleanDeckRingMat);
    innerDeckRing.position.set(0, 0.012, -0.95);
    this.cleanGroup.add(innerDeckRing);

    const outerRingGeo = new THREE.RingGeometry(4.0, 4.1, 64);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerDeckRing = new THREE.Mesh(outerRingGeo, this.cleanDeckRingMat);
    outerDeckRing.position.set(0, 0.012, -0.95);
    this.cleanGroup.add(outerDeckRing);

    // Angled gunmetal stage platform curb framing the typing lane
    const railGeo = new THREE.BoxGeometry(0.32, 0.28, 13.5);
    const railStripGeo = new THREE.BoxGeometry(0.06, 0.07, 11.8);
    for (const side of [-1, 1]) {
      const railGroup = new THREE.Group();
      railGroup.position.set(side * 6.9, 0.14, -4.4);
      railGroup.rotation.y = side * 0.18;

      const rail = new THREE.Mesh(railGeo, darkTitaniumMat);
      railGroup.add(rail);

      const stripMat = new THREE.MeshBasicMaterial({
        color: 0xff6a1f,
        transparent: true,
        opacity: 0.72,
      });
      this.cleanAccentLights.push(stripMat);
      const strip = new THREE.Mesh(railStripGeo, stripMat);
      strip.position.set(-side * 0.17, 0.04, 0);
      railGroup.add(strip);

      this.cleanGroup.add(railGroup);
    }

    // Back horizon plinth wall segments framing distance cleanly edge-to-edge
    const plinthGeo = new THREE.BoxGeometry(40, 0.68, 1.6);
    const plinth = new THREE.Mesh(plinthGeo, brushedSlateMat);
    plinth.position.set(0, 0.28, -11.4);
    this.cleanGroup.add(plinth);

    const backTrimGeo = new THREE.BoxGeometry(28, 0.07, 0.14);
    const backTrim = new THREE.Mesh(backTrimGeo, this.cleanArchMat);
    backTrim.position.set(0, 0.64, -10.6);
    this.cleanGroup.add(backTrim);

    // 3. Stepped Industrial Flank Towers with Louver Vents & Core Energy Strips
    this.cleanPylonStripMat = new THREE.MeshStandardMaterial({
      color: 0xff6418,
      emissive: 0xff4800,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    });
    const towerBaseGeo = new THREE.BoxGeometry(2.1, 1.1, 2.1);
    const towerMidGeo = new THREE.BoxGeometry(1.55, 3.6, 1.65);
    const towerCapGeo = new THREE.BoxGeometry(1.25, 0.45, 1.35);
    const stripGeo = new THREE.BoxGeometry(0.11, 2.9, 0.12);
    const louverGeo = new THREE.BoxGeometry(0.85, 0.1, 0.25);

    for (const side of [-1, 1]) {
      const tower = new THREE.Group();
      tower.position.set(side * 9.0, 0, -5.8);
      tower.rotation.y = side * -0.36;

      const base = new THREE.Mesh(towerBaseGeo, brushedSlateMat);
      base.position.y = 0.55;
      tower.add(base);

      const mid = new THREE.Mesh(towerMidGeo, darkTitaniumMat);
      mid.position.y = 2.6;
      mid.rotation.z = side * -0.09;
      tower.add(mid);

      const cap = new THREE.Mesh(towerCapGeo, brushedSlateMat);
      cap.position.set(-side * 0.16, 4.55, 0);
      tower.add(cap);

      const strip = new THREE.Mesh(stripGeo, this.cleanPylonStripMat);
      strip.position.set(-side * 0.72, 2.6, 0.78);
      strip.rotation.z = side * -0.09;
      tower.add(strip);

      // Industrial cooling louvers
      for (let lv = 0; lv < 4; lv++) {
        const louver = new THREE.Mesh(louverGeo, brushedSlateMat);
        louver.position.set(-side * 0.05, 1.7 + lv * 0.58, 0.85);
        louver.rotation.x = 0.24;
        tower.add(louver);
      }

      // Secondary distant monolith silhouette for layered depth
      const farPillar = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 6.2, 1.8),
        new THREE.MeshStandardMaterial({
          color: 0x352e3a,
          roughness: 0.72,
          metalness: 0.25,
        }),
      );
      farPillar.position.set(side * 3.8, 2.9, -6.8);
      farPillar.rotation.y = side * 0.22;
      tower.add(farPillar);

      this.cleanGroup.add(tower);
    }
  }

  private buildVolcano() {
    const rockMaps = getVolcanoRockMaps(this.maxAnisotropy);

    this.volcanoRockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockMaps.map,
      bumpMap: rockMaps.bumpMap,
      bumpScale: 0.06,
      roughnessMap: rockMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.08,
      emissive: 0xff4500,
      emissiveMap: rockMaps.emissiveMap,
      emissiveIntensity: 0.55,
      flatShading: true,
    });

    this.lavaShaderMat = createFlowingLavaMaterial();

    const addPeak = (
      x: number,
      z: number,
      rTop: number,
      rBot: number,
      h: number,
      seed: number,
    ) => {
      const geo = createDisplacedVolcanoCone(rTop, rBot, h, seed);
      const mesh = new THREE.Mesh(geo, this.volcanoRockMat);
      mesh.position.set(x, h / 2 - 0.15, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.volcanoGroup.add(mesh);

      // Glowing magma lake inside crater rim
      const capGeo = new THREE.CircleGeometry(rTop * 0.95, 16);
      capGeo.rotateX(-Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, this.lavaShaderMat);
      cap.position.set(x, h - 0.18, z);
      this.volcanoGroup.add(cap);
    };

    addPeak(-8.6, -13.5, 1.45, 5.4, 4.5, 1.2);
    addPeak(8.8, -14.0, 1.38, 5.2, 4.2, 2.8);
    addPeak(0.2, -18.5, 2.1, 7.6, 5.4, 4.3);

    // Custom GLSL flowing lava rivers flanking the stage
    const riverGeo = new THREE.PlaneGeometry(2.35, 22, 6, 18);
    riverGeo.rotateX(-Math.PI / 2);

    const leftRiver = new THREE.Mesh(riverGeo, this.lavaShaderMat);
    leftRiver.position.set(-7.8, 0.025, -4);
    leftRiver.rotation.y = 0.14;
    this.volcanoGroup.add(leftRiver);

    const rightRiver = new THREE.Mesh(riverGeo, this.lavaShaderMat);
    rightRiver.position.set(7.8, 0.025, -4);
    rightRiver.rotation.y = -0.14;
    this.volcanoGroup.add(rightRiver);

    // Faceted basalt boulders along canyon floor
    const boulderGeo = new THREE.DodecahedronGeometry(0.88, 0);
    for (const [rx, rz, rs] of [
      [-6.2, -3.5, 0.92],
      [-7.4, -6.5, 1.25],
      [-5.1, -8.8, 0.72],
      [6.4, -3.2, 0.88],
      [7.5, -6.8, 1.3],
      [5.3, -9.2, 0.74],
    ]) {
      const b = new THREE.Mesh(boulderGeo, this.volcanoRockMat);
      b.position.set(rx, rs * 0.4, rz);
      b.scale.set(rs * 1.25, rs * 0.82, rs);
      b.rotation.set(rx, rz, rx * 0.5);
      b.castShadow = true;
      this.volcanoGroup.add(b);
    }

    // Erupting magma bombs pool
    const bombGeo = new THREE.IcosahedronGeometry(0.22, 0);
    const bombMat = new THREE.MeshStandardMaterial({
      color: 0xff6218,
      emissive: 0xff3b00,
      emissiveIntensity: 1.9,
      roughness: 0.3,
    });
    for (let i = 0; i < 12; i++) {
      const origin = this.volcanoCenters[i % this.volcanoCenters.length];
      const mesh = new THREE.Mesh(bombGeo, bombMat);
      mesh.position.copy(origin);
      this.volcanoGroup.add(mesh);
      this.magmaBombs.push({
        mesh,
        origin,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 3.5 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 3.8,
        age: Math.random() * 1.8,
        maxAge: 1.4 + Math.random() * 1.1,
      });
    }
  }

  private buildForest() {
    const barkMaps = getBarkMaps(this.maxAnisotropy);
    const rockMaps = getVolcanoRockMaps(this.maxAnisotropy);

    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkMaps.map,
      bumpMap: barkMaps.bumpMap,
      bumpScale: 0.04,
      roughnessMap: barkMaps.roughnessMap,
      roughness: 0.92,
    });
    const pineMatA = new THREE.MeshStandardMaterial({
      color: 0x26482b,
      roughness: 0.84,
      flatShading: true,
    });
    const pineMatB = new THREE.MeshStandardMaterial({
      color: 0x355c38,
      roughness: 0.8,
      flatShading: true,
    });
    const pineMatC = new THREE.MeshStandardMaterial({
      color: 0x456e40,
      roughness: 0.78,
      flatShading: true,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x626b5c,
      roughness: 0.92,
      bumpMap: rockMaps.bumpMap,
      bumpScale: 0.03,
      flatShading: true,
    });

    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.25, 1.55, 8);
    const rootGeo = new THREE.ConeGeometry(0.28, 0.55, 5);
    const cone1Geo = new THREE.ConeGeometry(1.22, 1.85, 8);
    const cone2Geo = new THREE.ConeGeometry(1.0, 1.65, 8);
    const cone3Geo = new THREE.ConeGeometry(0.76, 1.45, 8);
    const cone4Geo = new THREE.ConeGeometry(0.5, 1.15, 7);

    const treeSpecs: Array<[number, number, number]> = [
      [-6.8, -3.8, 1.02],
      [-8.5, -6.2, 1.28],
      [-5.6, -7.8, 0.95],
      [-10.4, -9.5, 1.42],
      [-7.2, -11.6, 1.35],
      [-3.5, -13.6, 1.15],
      [6.8, -3.8, 1.05],
      [8.6, -6.4, 1.24],
      [5.7, -8.2, 0.92],
      [10.5, -9.6, 1.4],
      [7.4, -11.8, 1.32],
      [3.4, -13.8, 1.2],
      [0.0, -15.8, 1.5],
    ];

    treeSpecs.forEach(([tx, tz, ts], idx) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(ts);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.76;
      trunk.castShadow = true;
      tree.add(trunk);

      // Flared root buttresses (multi-part tree base)
      for (let r = 0; r < 3; r++) {
        const ang = (r / 3) * Math.PI * 2 + idx;
        const root = new THREE.Mesh(rootGeo, trunkMat);
        root.position.set(Math.cos(ang) * 0.16, 0.2, Math.sin(ang) * 0.16);
        root.rotation.z = Math.cos(ang) * -0.45;
        root.rotation.x = Math.sin(ang) * 0.45;
        tree.add(root);
      }

      const crown = new THREE.Group();
      const matA = idx % 2 === 0 ? pineMatA : pineMatB;
      const matB = idx % 2 === 0 ? pineMatB : pineMatC;

      const c1 = new THREE.Mesh(cone1Geo, matA);
      c1.position.y = 1.78;
      c1.castShadow = true;
      const c2 = new THREE.Mesh(cone2Geo, matB);
      c2.position.y = 2.65;
      c2.rotation.y = 0.4;
      const c3 = new THREE.Mesh(cone3Geo, matA);
      c3.position.y = 3.48;
      c3.rotation.y = 0.85;
      const c4 = new THREE.Mesh(cone4Geo, matB);
      c4.position.y = 4.22;
      crown.add(c1, c2, c3, c4);
      tree.add(crown);

      this.treeCrowns.push(crown);
      this.forestGroup.add(tree);
    });

    // Mossy boulders & fallen log
    const rockGeo = new THREE.DodecahedronGeometry(0.62, 1);
    for (const [rx, rz] of [
      [-5.6, -2.6],
      [5.8, -2.8],
      [-8.8, -4.2],
      [9.0, -4.4],
    ]) {
      const r = new THREE.Mesh(rockGeo, stoneMat);
      r.position.set(rx, 0.24, rz);
      r.scale.set(1.35, 0.72, 1.0);
      r.rotation.y = rx;
      this.forestGroup.add(r);
    }

    const logGeo = new THREE.CylinderGeometry(0.22, 0.25, 2.2, 8);
    logGeo.rotateZ(Math.PI / 2);
    const fallenLog = new THREE.Mesh(logGeo, trunkMat);
    fallenLog.position.set(-5.8, 0.19, -5.0);
    fallenLog.rotation.y = 0.45;
    this.forestGroup.add(fallenLog);

    // Instanced wind-swept grass tufts along forest flanks
    const grassCount = 140;
    const bladeGeo = new THREE.ConeGeometry(0.06, 0.42, 4);
    bladeGeo.translate(0, 0.21, 0);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x4b7740,
      roughness: 0.78,
    });
    this.grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < grassCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const gx = side * (4.8 + Math.random() * 6.8);
      const gz = -1.5 - Math.random() * 12;
      const sy = 0.7 + Math.random() * 0.85;
      const rotY = Math.random() * Math.PI * 2;
      this.grassSpecs.push({ x: gx, z: gz, scaleY: sy, rotY, phase: Math.random() * 6.28 });
      dummy.position.set(gx, 0, gz);
      dummy.scale.set(1, sy, 1);
      dummy.rotation.y = rotY;
      dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, dummy.matrix);
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;
    this.forestGroup.add(this.grassMesh);

    // Volumetric sunbeam light shafts angling down through forest mist
    const beamGeo = new THREE.ConeGeometry(1.85, 11, 14, 1, true);
    for (const [bx, bz, rotZ] of [
      [-5.2, -7.5, -0.26],
      [5.4, -8.5, 0.24],
      [0.2, -12.0, -0.14],
    ]) {
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xfff0c4,
        transparent: true,
        opacity: 0.085,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.sunbeamMats.push(beamMat);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(bx, 4.4, bz);
      beam.rotation.z = rotZ;
      this.forestGroup.add(beam);
    }

    // Falling forest leaves
    const leafGeo = new THREE.PlaneGeometry(0.16, 0.1);
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x7ab84c,
      side: THREE.DoubleSide,
      roughness: 0.7,
    });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(leafGeo, leafMat);
      const bx = (Math.random() - 0.5) * 18;
      const y = 1 + Math.random() * 5.5;
      const z = -2 - Math.random() * 11;
      m.position.set(bx, y, z);
      this.forestGroup.add(m);
      this.fallingLeaves.push({
        mesh: m,
        baseX: bx,
        y,
        z,
        speedY: 0.42 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private buildMoon() {
    const lunarTex = createLunarSurfaceTexture(this.maxAnisotropy);
    const metalMaps = getBrushedMetalMaps(this.maxAnisotropy);

    // 1. 3D Starfield dome
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 34 + Math.random() * 12;
      starPos[i * 3] = Math.cos(theta) * Math.sin(phi) * r * 1.4;
      starPos[i * 3 + 1] = Math.max(1.5, Math.cos(phi) * r * 0.65);
      starPos[i * 3 + 2] = -10 - Math.abs(Math.sin(theta) * Math.sin(phi) * r);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe6eeff,
      size: 0.22,
      transparent: true,
      opacity: 0.88,
    });
    this.moonGroup.add(new THREE.Points(starGeo, starMat));

    // 2. Cratered Full Moon sphere + Distant Ringed Gas Giant
    const moonSphereGeo = new THREE.SphereGeometry(2.9, 28, 22);
    const moonSphereMat = new THREE.MeshStandardMaterial({
      color: 0xf0f3fa,
      map: lunarTex,
      emissive: 0x7e8aa8,
      emissiveIntensity: 0.35,
      roughness: 0.88,
    });
    const moonSphere = new THREE.Mesh(moonSphereGeo, moonSphereMat);
    moonSphere.position.set(4.8, 6.2, -24);
    this.moonGroup.add(moonSphere);

    this.planetGroup = new THREE.Group();
    this.planetGroup.position.set(-7.5, 6.8, -28);
    const planetGeo = new THREE.SphereGeometry(1.65, 22, 18);
    const planetMat = new THREE.MeshStandardMaterial({
      color: 0x6f7ca6,
      emissive: 0x262f52,
      emissiveIntensity: 0.4,
      roughness: 0.72,
    });
    this.planetGroup.add(new THREE.Mesh(planetGeo, planetMat));

    const ringGeo = new THREE.RingGeometry(2.15, 3.1, 36);
    ringGeo.rotateX(Math.PI * 0.42);
    ringGeo.rotateY(0.25);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xaab8db,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    this.planetGroup.add(new THREE.Mesh(ringGeo, ringMat));
    this.moonGroup.add(this.planetGroup);

    // 3. Lunar Regolith Ridges & 3D Raised Impact Craters
    const regolithMat = new THREE.MeshStandardMaterial({
      color: 0x5c616e,
      roughness: 0.94,
      bumpMap: lunarTex,
      bumpScale: 0.04,
      flatShading: true,
    });
    const ridgeGeo = new THREE.ConeGeometry(4.2, 4.4, 7);
    for (const [rx, rz, rs] of [
      [-10.5, -14, 1.12],
      [-5.5, -16, 0.88],
      [10.2, -14.5, 1.16],
      [6.4, -17, 0.92],
    ]) {
      const m = new THREE.Mesh(ridgeGeo, regolithMat);
      m.position.set(rx, 1.8 * rs, rz);
      m.scale.setScalar(rs);
      this.moonGroup.add(m);
    }

    const craterRimGeo = new THREE.TorusGeometry(1.15, 0.22, 8, 20);
    craterRimGeo.rotateX(Math.PI / 2);
    for (const [cx, cz, cs] of [
      [-6.5, -3.6, 1.05],
      [6.8, -4.2, 1.25],
      [-8.8, -8.2, 1.45],
      [8.5, -8.8, 1.2],
    ]) {
      const rim = new THREE.Mesh(craterRimGeo, regolithMat);
      rim.position.set(cx, 0.04, cz);
      rim.scale.set(cs, cs * 0.65, cs);
      this.moonGroup.add(rim);
    }

    // Scattered meteorite fragments
    const meteorFragGeo = new THREE.DodecahedronGeometry(0.38, 0);
    for (const [mx, mz, ms] of [
      [-5.2, -2.5, 0.85],
      [5.4, -2.9, 0.95],
      [-7.8, -5.6, 1.2],
    ]) {
      const frag = new THREE.Mesh(meteorFragGeo, regolithMat);
      frag.position.set(mx, ms * 0.24, mz);
      frag.scale.setScalar(ms);
      frag.rotation.set(mx, mz, 0.4);
      this.moonGroup.add(frag);
    }

    // 4. Lunar Comms Relay Tower + Solar Array Wing with blinking beacon
    const towerGroup = new THREE.Group();
    towerGroup.position.set(-7.2, 0, -10.5);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xb6becf,
      metalness: 0.72,
      roughness: 0.34,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.008,
    });
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.22, 3.6, 8),
      steelMat,
    );
    mast.position.y = 1.8;
    towerGroup.add(mast);

    const dish = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 0.35, 12, 1, true),
      steelMat,
    );
    dish.position.set(0.25, 3.15, 0.25);
    dish.rotation.set(Math.PI * 0.35, 0, -0.4);
    towerGroup.add(dish);

    const panelMat = new THREE.MeshStandardMaterial({
      color: 0x244a88,
      metalness: 0.65,
      roughness: 0.22,
    });
    const solarWing = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.06, 0.75),
      panelMat,
    );
    solarWing.position.set(-0.9, 2.2, 0);
    solarWing.rotation.x = 0.42;
    towerGroup.add(solarWing);

    this.moonBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff5a18,
      emissive: 0xff3c00,
      emissiveIntensity: 1.8,
    });
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      this.moonBeaconMat,
    );
    beacon.position.y = 3.7;
    towerGroup.add(beacon);
    this.moonGroup.add(towerGroup);

    // Shooting meteor streak across lunar sky
    this.meteorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.09, 2.4, 6),
      new THREE.MeshBasicMaterial({
        color: 0xdbe8ff,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.meteorMesh.rotation.z = Math.PI * 0.36;
    this.meteorMesh.visible = false;
    this.moonGroup.add(this.meteorMesh);
  }

  private buildFactory() {
    const rustMaps = getRustSteelMaps(this.maxAnisotropy);
    const metalMaps = getBrushedMetalMaps(this.maxAnisotropy);

    const rustMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rustMaps.map,
      bumpMap: rustMaps.bumpMap,
      bumpScale: 0.04,
      roughnessMap: rustMaps.roughnessMap,
      roughness: 0.72,
      metalness: 0.58,
    });

    const brushedSteelMat = new THREE.MeshStandardMaterial({
      color: 0x626773,
      roughness: 0.34,
      metalness: 0.82,
      bumpMap: metalMaps.bumpMap,
      bumpScale: 0.01,
    });

    const orangeGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff6218,
      emissive: 0xff4800,
      emissiveIntensity: 1.55,
      roughness: 0.2,
    });
    this.factoryGlowMats.push(orangeGlowMat);

    this.factoryBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff8c1a,
      emissive: 0xff6600,
      emissiveIntensity: 1.8,
    });

    // Left & Right riveted steel foundry halls
    const hallGeo = new THREE.BoxGeometry(4.8, 4.1, 3.4);
    const roofGeo = new THREE.BoxGeometry(5.1, 0.4, 3.7);

    for (const side of [-1, 1]) {
      const hx = side * 8.6;
      const hall = new THREE.Mesh(hallGeo, rustMat);
      hall.position.set(hx, 2.05, -11);
      hall.castShadow = true;
      this.factoryGroup.add(hall);

      const roof = new THREE.Mesh(roofGeo, brushedSteelMat);
      roof.position.set(hx, 4.2, -11);
      this.factoryGroup.add(roof);

      // Glowing furnace window strips + mullion bars
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(3.5, 0.46),
        orangeGlowMat,
      );
      win.position.set(hx, 2.35, -9.27);
      this.factoryGroup.add(win);

      // Spinning exhaust fan housing on hall front
      const fanGroup = new THREE.Group();
      fanGroup.position.set(hx - side * 1.4, 1.35, -9.25);
      const housing = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.09, 8, 20),
        brushedSteelMat,
      );
      fanGroup.add(housing);

      const bladesGroup = new THREE.Group();
      const bladeGeo = new THREE.BoxGeometry(0.92, 0.16, 0.04);
      const b1 = new THREE.Mesh(bladeGeo, brushedSteelMat);
      const b2 = new THREE.Mesh(bladeGeo, brushedSteelMat);
      b2.rotation.z = Math.PI / 2;
      bladesGroup.add(b1, b2);
      fanGroup.add(bladesGroup);
      this.fans.push(bladesGroup);
      this.factoryGroup.add(fanGroup);

      // Blinking amber hazard beacon on hall roof corner
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 10, 10),
        this.factoryBeaconMat,
      );
      beacon.position.set(hx - side * 2.1, 4.55, -9.4);
      this.factoryGroup.add(beacon);
    }

    // Interlocking 3D extruded toothed gears mounted on foundry walls
    const bigGearGeo = createGearGeometry(12, 1.35, 0.42, 0.24);
    const smallGearGeo = createGearGeometry(8, 0.85, 0.28, 0.24);
    const gearPositions: Array<[number, number, number, boolean, number]> = [
      [-6.35, 3.05, -9.15, true, 0.65],
      [-7.95, 1.45, -9.15, false, -0.98],
      [6.35, 3.05, -9.15, true, -0.65],
      [7.95, 1.45, -9.15, false, 0.98],
    ];
    for (const [gx, gy, gz, isBig, speed] of gearPositions) {
      const g = new THREE.Mesh(isBig ? bigGearGeo : smallGearGeo, brushedSteelMat);
      g.position.set(gx, gy, gz);
      this.gears.push({ mesh: g, speed });
      this.factoryGroup.add(g);
    }

    // Reciprocating hydraulic pistons flanking outer pillars
    const cylinderHousingGeo = new THREE.CylinderGeometry(0.32, 0.36, 1.6, 12);
    const pistonRodGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.5, 10);
    for (const [px, pz, phase] of [
      [-6.4, -5.2, 0],
      [6.4, -5.2, Math.PI],
    ]) {
      const housing = new THREE.Mesh(cylinderHousingGeo, rustMat);
      housing.position.set(px, 0.8, pz);
      this.factoryGroup.add(housing);

      const rod = new THREE.Mesh(pistonRodGeo, brushedSteelMat);
      rod.position.set(px, 1.85, pz);
      this.factoryGroup.add(rod);
      this.pistons.push({ rod, baseY: 1.85, phase, amp: 0.55 });
    }

    // Overhead flanged steel pipeline bridging across background
    const pipeGeo = new THREE.CylinderGeometry(0.24, 0.24, 17.5, 12);
    pipeGeo.rotateZ(Math.PI / 2);
    const overheadPipe = new THREE.Mesh(pipeGeo, rustMat);
    overheadPipe.position.set(0, 5.2, -12.6);
    this.factoryGroup.add(overheadPipe);

    const flangeGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.14, 12);
    flangeGeo.rotateZ(Math.PI / 2);
    for (const fx of [-6, -2, 2, 6]) {
      const fl = new THREE.Mesh(flangeGeo, brushedSteelMat);
      fl.position.set(fx, 5.2, -12.6);
      this.factoryGroup.add(fl);
    }

    // Smokestacks + rising steam/smoke puffs
    const stackGeo = new THREE.CylinderGeometry(0.46, 0.64, 7.2, 12);
    const collarGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.24, 12);
    const smokeGeo = new THREE.SphereGeometry(0.34, 8, 6);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0x9e958e,
      roughness: 0.96,
      transparent: true,
      opacity: 0.45,
    });

    const stacks: Array<[number, number]> = [
      [-9.8, -12],
      [-7.4, -12.5],
      [7.4, -12.5],
      [9.8, -12],
    ];
    stacks.forEach(([sx, sz], idx) => {
      const stack = new THREE.Mesh(stackGeo, rustMat);
      stack.position.set(sx, 3.6, sz);
      this.factoryGroup.add(stack);

      const collar = new THREE.Mesh(collarGeo, orangeGlowMat);
      collar.position.set(sx, 6.7, sz);
      this.factoryGroup.add(collar);

      for (let p = 0; p < 2; p++) {
        const sm = new THREE.Mesh(smokeGeo, smokeMat);
        sm.position.set(sx, 7.3, sz);
        this.factoryGroup.add(sm);
        this.smokePuffs.push({
          mesh: sm,
          originX: sx,
          originY: 7.3,
          originZ: sz,
          age: (idx * 0.4 + p * 1.1) % 2.2,
          maxAge: 2.2,
        });
      }
    });
  }

  private buildAmbientMotes() {
    const geo = new THREE.OctahedronGeometry(0.042, 0);
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(geo, this.moteMat);
      const side = i % 2 === 0 ? -1 : 1;
      const bx = side * (4.2 + Math.random() * 6.0);
      const by = 0.5 + Math.random() * 4.0;
      const bz = -3.0 - Math.random() * 10.0;
      mesh.position.set(bx, by, bz);
      mesh.visible = false;
      this.root.add(mesh);
      this.motes.push({
        mesh,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        phase: Math.random() * Math.PI * 2,
        speed: 0.65 + Math.random() * 0.9,
      });
    }
  }

  public setTheme(theme: WorldTheme) {
    this.currentTheme = theme;
    this.cleanGroup.visible = theme === 'clean';
    this.volcanoGroup.visible = theme === 'volcano';
    this.forestGroup.visible = theme === 'forest';
    this.moonGroup.visible = theme === 'moon';
    this.factoryGroup.visible = theme === 'factory';

    const showMotes = true;
    for (const m of this.motes) {
      m.mesh.visible = showMotes;
    }

    if (theme === 'clean') {
      this.moteMat.color.setHex(0xff8e3c);
      this.moteMat.opacity = 0.42;
    } else if (theme === 'volcano') {
      this.moteMat.color.setHex(0xff5e18);
      this.moteMat.opacity = 0.65;
    } else if (theme === 'forest') {
      this.moteMat.color.setHex(0xffe67a);
      this.moteMat.opacity = 0.6;
    } else if (theme === 'moon') {
      this.moteMat.color.setHex(0xc8d8f8);
      this.moteMat.opacity = 0.55;
    } else if (theme === 'factory') {
      this.moteMat.color.setHex(0xff7828);
      this.moteMat.opacity = 0.6;
    }
  }

  public triggerReaction(
    kind: 'hit' | 'word_clear' | 'combo_burst' | 'error',
    intensity = 1,
  ) {
    if (kind === 'error') {
      this.reactionBoost = Math.max(this.reactionBoost, 0.4);
      return;
    }

    const boost = kind === 'word_clear' || kind === 'combo_burst' ? 1.0 : 0.48;
    this.reactionBoost = Math.min(1.3, this.reactionBoost + boost * intensity);

    if (this.currentTheme === 'volcano') {
      // Launch 2 fresh magma bombs immediately on word clear or strong combo
      const launchCount = kind === 'word_clear' ? 3 : 1;
      let launched = 0;
      for (const b of this.magmaBombs) {
        if (launched >= launchCount) break;
        if (b.age > b.maxAge * 0.65 || kind === 'word_clear') {
          b.age = 0;
          b.maxAge = 1.4 + Math.random() * 0.9;
          b.mesh.position.copy(b.origin);
          b.vx = (Math.random() - 0.5) * 4.5;
          b.vy = 4.6 + Math.random() * 4.2;
          b.vz = (Math.random() - 0.5) * 4.2;
          launched++;
        }
      }
    } else if (this.currentTheme === 'forest') {
      this.windGust = Math.min(1.4, this.windGust + boost * 0.9);
    } else if (this.currentTheme === 'moon' && kind === 'word_clear') {
      this.meteorTimer = 0.05; // trigger immediate shooting star!
    } else if (this.currentTheme === 'factory') {
      this.gearOverdrive = Math.min(2.2, this.gearOverdrive + boost * 1.2);
    }
  }

  public update(dt: number) {
    this.clock += dt;
    this.reactionBoost = Math.max(0, this.reactionBoost - dt * 1.8);
    this.windGust = Math.max(0, this.windGust - dt * 1.4);
    this.gearOverdrive = Math.max(0, this.gearOverdrive - dt * 1.6);

    if (this.currentTheme === 'clean') {
      this.cleanArchMat.emissiveIntensity =
        1.45 + Math.sin(this.clock * 2.4) * 0.25 + this.reactionBoost * 1.4;
      this.cleanPylonStripMat.emissiveIntensity =
        1.5 + Math.sin(this.clock * 3.1) * 0.22 + this.reactionBoost * 1.45;
      this.cleanInnerRingMat.emissiveIntensity =
        0.75 + Math.sin(this.clock * 1.8) * 0.18 + this.reactionBoost * 1.1;
      this.cleanDeckRingMat.opacity =
        0.3 + Math.sin(this.clock * 2.6) * 0.08 + this.reactionBoost * 0.38;
      for (const m of this.cleanAccentLights) {
        m.opacity = 0.62 + this.reactionBoost * 0.3;
      }
      this.cleanOrbitalGroup.rotation.z += dt * (0.09 + this.reactionBoost * 0.35);
    } else if (this.currentTheme === 'volcano') {
      this.lavaShaderMat.uniforms.uTime.value = this.clock;
      this.lavaShaderMat.uniforms.uBoost.value = this.reactionBoost;
      this.volcanoRockMat.emissiveIntensity =
        0.5 + Math.sin(this.clock * 3.0) * 0.16 + this.reactionBoost * 0.55;

      for (const b of this.magmaBombs) {
        b.age += dt;
        if (b.age >= b.maxAge) {
          b.age = 0;
          b.maxAge = 1.5 + Math.random() * 1.0;
          b.mesh.position.copy(b.origin);
          b.vx = (Math.random() - 0.5) * 3.5;
          b.vy = 3.8 + Math.random() * 3.8;
          b.vz = (Math.random() - 0.5) * 3.5;
        }
        const t = b.age;
        b.mesh.position.set(
          b.origin.x + b.vx * t,
          b.origin.y + b.vy * t - 4.9 * t * t,
          b.origin.z + b.vz * t,
        );
        const s = Math.max(0.01, 1 - t / b.maxAge);
        b.mesh.scale.setScalar(s);
      }
    } else if (this.currentTheme === 'forest') {
      const gustAmp = 1 + this.windGust * 1.6;
      this.treeCrowns.forEach((crown, idx) => {
        crown.rotation.z = Math.sin(this.clock * 1.5 + idx) * 0.036 * gustAmp;
        crown.rotation.x = Math.cos(this.clock * 1.1 + idx) * 0.018 * gustAmp;
      });

      if (this.grassMesh) {
        const dummy = new THREE.Object3D();
        for (let i = 0; i < this.grassSpecs.length; i++) {
          const g = this.grassSpecs[i];
          const bend =
            Math.sin(this.clock * 2.4 + g.x * 0.4 + g.phase) * 0.24 * gustAmp;
          dummy.position.set(g.x, 0, g.z);
          dummy.rotation.set(bend * 0.5, g.rotY, bend);
          dummy.scale.set(1, g.scaleY, 1);
          dummy.updateMatrix();
          this.grassMesh.setMatrixAt(i, dummy.matrix);
        }
        this.grassMesh.instanceMatrix.needsUpdate = true;
      }

      for (const bMat of this.sunbeamMats) {
        bMat.opacity = 0.075 + Math.sin(this.clock * 0.9) * 0.02 + this.reactionBoost * 0.04;
      }

      for (const leaf of this.fallingLeaves) {
        leaf.y -= leaf.speedY * dt;
        if (leaf.y < 0.05) leaf.y = 5.6;
        leaf.mesh.position.set(
          leaf.baseX + Math.sin(this.clock * 1.6 + leaf.phase) * (0.55 + this.windGust * 0.6),
          leaf.y,
          leaf.z,
        );
        leaf.mesh.rotation.x += dt * 1.8;
        leaf.mesh.rotation.z += dt * 2.4;
      }
    } else if (this.currentTheme === 'moon') {
      this.planetGroup.rotation.y += dt * 0.06;
      const blink = Math.sin(this.clock * 4.5) > 0.2 ? 2.1 : 0.3;
      this.moonBeaconMat.emissiveIntensity = blink + this.reactionBoost;

      this.meteorTimer -= dt;
      if (this.meteorTimer <= 0) {
        if (!this.meteorMesh.visible) {
          this.meteorMesh.visible = true;
          this.meteorMesh.position.set(-14, 11.5, -26);
        }
        this.meteorMesh.position.x += dt * 28;
        this.meteorMesh.position.y -= dt * 11;
        if (this.meteorMesh.position.x > 16) {
          this.meteorMesh.visible = false;
          this.meteorTimer = 4.5 + Math.random() * 4;
        }
      }
    } else if (this.currentTheme === 'factory') {
      const speedMult = 1 + this.gearOverdrive * 2.2;
      const glowPulse =
        1.25 + Math.sin(this.clock * 2.6) * 0.3 + this.reactionBoost * 1.2;
      for (const mat of this.factoryGlowMats) {
        mat.emissiveIntensity = glowPulse;
      }
      this.factoryBeaconMat.emissiveIntensity =
        Math.sin(this.clock * 5.2) > 0 ? 2.4 : 0.25;

      for (const g of this.gears) {
        g.mesh.rotation.z += g.speed * speedMult * dt;
      }
      for (const f of this.fans) {
        f.rotation.z += 4.2 * speedMult * dt;
      }
      for (const p of this.pistons) {
        p.rod.position.y =
          p.baseY + Math.sin(this.clock * 3.1 * speedMult + p.phase) * p.amp;
      }
      for (const sm of this.smokePuffs) {
        sm.age += dt;
        if (sm.age >= sm.maxAge) sm.age = 0;
        const t = sm.age / sm.maxAge;
        sm.mesh.position.set(
          sm.originX + Math.sin(t * 4 + sm.originX) * 0.45 + t * 0.9,
          sm.originY + t * 3.4,
          sm.originZ,
        );
        const sc = 0.55 + t * 1.85;
        sm.mesh.scale.setScalar(sc);
      }
    }

    // Shared ambient motes tuned per biome
    for (const m of this.motes) {
      if (this.currentTheme === 'volcano' || this.currentTheme === 'factory') {
        m.mesh.position.y = ((m.baseY + this.clock * m.speed) % 5.2) + 0.2;
        m.mesh.position.x = m.baseX + Math.sin(this.clock * 1.5 + m.phase) * 0.45;
      } else if (this.currentTheme === 'moon') {
        m.mesh.position.y = m.baseY + Math.sin(this.clock * 0.45 + m.phase) * 0.55;
        m.mesh.position.x = m.baseX + Math.cos(this.clock * 0.35 + m.phase) * 0.45;
      } else {
        m.mesh.position.y = m.baseY + Math.sin(this.clock * m.speed + m.phase) * 0.35;
        m.mesh.position.x = m.baseX + Math.cos(this.clock * 0.8 + m.phase) * 0.35;
      }
    }
  }

  public dispose() {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
