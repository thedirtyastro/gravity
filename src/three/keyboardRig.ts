import * as THREE from 'three';
import {
  getBarkMaps,
  getBrushedMetalMaps,
  getPbtKeycapMaps,
  getRustSteelMaps,
} from './proceduralTextures';
import { WorldTheme } from './worldThemes';
import { keyCodeToKeyId } from '../game/rules';

export interface KeySpec {
  id: string;
  label: string;
  typeChar?: string;
  row: number;
  widthU: number;
  xCenter: number;
  zCenter: number;
}

interface ThemeKeyboardPalette {
  bezelHex: number;
  bezelRoughness: number;
  bezelMetalness: number;
  chassisHex: number;
  plateHex: number;
  capHex: number;
  capRoughness: number;
  capMetalness: number;
  legendHex: number;
  accentHex: number;
  accentEmissiveHex: number;
  targetCapHex: number;
  targetEmissiveHex: number;
  stemHex: number;
  mossTrimVisible: boolean;
  mossTrimHex: number;
  sideLedIntensity: number;
}

const KEYBOARD_THEMES: Record<WorldTheme, ThemeKeyboardPalette> = {
  clean: {
    bezelHex: 0x1b1d24,
    bezelRoughness: 0.4,
    bezelMetalness: 0.64,
    chassisHex: 0x0d0e13,
    plateHex: 0x2c303a,
    capHex: 0x181920,
    capRoughness: 0.44,
    capMetalness: 0.14,
    legendHex: 0xf7f7f7,
    accentHex: 0xff6218,
    accentEmissiveHex: 0xff4c0a,
    targetCapHex: 0xff4f18,
    targetEmissiveHex: 0xff3b00,
    stemHex: 0xff5a18,
    mossTrimVisible: false,
    mossTrimHex: 0x3b6333,
    sideLedIntensity: 1.05,
  },
  volcano: {
    bezelHex: 0x1b1414,
    bezelRoughness: 0.56,
    bezelMetalness: 0.35,
    chassisHex: 0x120b0b,
    plateHex: 0x2d1b18,
    capHex: 0x1a1516,
    capRoughness: 0.52,
    capMetalness: 0.16,
    legendHex: 0xffe9d6,
    accentHex: 0xff5010,
    accentEmissiveHex: 0xff3600,
    targetCapHex: 0xff4408,
    targetEmissiveHex: 0xff2800,
    stemHex: 0xff4500,
    mossTrimVisible: false,
    mossTrimHex: 0x3b6333,
    sideLedIntensity: 1.65,
  },
  forest: {
    bezelHex: 0x452d1f,
    bezelRoughness: 0.72,
    bezelMetalness: 0.08,
    chassisHex: 0x1a261c,
    plateHex: 0x2d482f,
    capHex: 0x1d3623,
    capRoughness: 0.52,
    capMetalness: 0.08,
    legendHex: 0xf5efe2,
    accentHex: 0x6dd645,
    accentEmissiveHex: 0x4bb328,
    targetCapHex: 0x5cc93a,
    targetEmissiveHex: 0x45a826,
    stemHex: 0x7ae352,
    mossTrimVisible: true,
    mossTrimHex: 0x48783c,
    sideLedIntensity: 0.95,
  },
  moon: {
    bezelHex: 0x6f788c,
    bezelRoughness: 0.32,
    bezelMetalness: 0.78,
    chassisHex: 0x262c38,
    plateHex: 0x8f99ad,
    capHex: 0xc2cad9,
    capRoughness: 0.36,
    capMetalness: 0.28,
    legendHex: 0x141720,
    accentHex: 0x38bdf8,
    accentEmissiveHex: 0x0ea5e9,
    targetCapHex: 0x0284c7,
    targetEmissiveHex: 0x0369a1,
    stemHex: 0x38bdf8,
    mossTrimVisible: false,
    mossTrimHex: 0x3b6333,
    sideLedIntensity: 1.25,
  },
  factory: {
    bezelHex: 0x2e323c,
    bezelRoughness: 0.54,
    bezelMetalness: 0.68,
    chassisHex: 0x16181e,
    plateHex: 0x434854,
    capHex: 0x1e2128,
    capRoughness: 0.48,
    capMetalness: 0.24,
    legendHex: 0xffe49e,
    accentHex: 0xf59e0b,
    accentEmissiveHex: 0xd97706,
    targetCapHex: 0xf59e0b,
    targetEmissiveHex: 0xea580c,
    stemHex: 0xffa618,
    mossTrimVisible: false,
    mossTrimHex: 0x3b6333,
    sideLedIntensity: 1.35,
  },
};

interface KeyInstance {
  spec: KeySpec;
  group: THREE.Group;
  movingGroup: THREE.Group;
  capMesh: THREE.Mesh;
  stemGroup: THREE.Group;
  ledLensMat: THREE.MeshStandardMaterial;
  material: THREE.MeshStandardMaterial;
  decalMat: THREE.MeshBasicMaterial | null;
  pressDepth: number;
  pressVelocity: number;
  targetPress: number;
  flashTimer: number;
  errorTimer: number;
  isTarget: boolean;
}

const KEY_UNIT = 0.56;
const KEY_GAP = 0.055;
const KEY_PITCH_Z = 0.575;
const ROW_UNITS = 15;
const ROW_TOTAL_W = ROW_UNITS * KEY_UNIT + (ROW_UNITS - 1) * KEY_GAP;

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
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

function createSculptedCapGeometry(
  keyW: number,
  keyD: number,
  isSpacebar: boolean,
): THREE.BufferGeometry {
  const baseW = keyW * 0.94;
  const baseD = keyD * 0.92;
  const height = isSpacebar ? 0.145 : 0.155;

  const shape = createRoundedRectShape(baseW, baseD, 0.055);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.024,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const minY = -0.022;
  const maxY = height + 0.022;
  const spanY = Math.max(0.001, maxY - minY);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (y - minY) / spanY));

    const taperX = THREE.MathUtils.lerp(1.0, isSpacebar ? 0.93 : 0.82, t);
    const taperZ = THREE.MathUtils.lerp(1.0, 0.82, t);
    const nx = x * taperX;
    const nz = z * taperZ;

    let ny = y;
    if (t > 0.72) {
      const dishFactor = (t - 0.72) / 0.28;
      const radialX = Math.min(1, Math.abs(nx) / (baseW * 0.45));
      if (isSpacebar) {
        ny += (1 - radialX * radialX) * 0.012 * dishFactor;
      } else {
        ny -= (1 - radialX * radialX) * 0.014 * dishFactor;
      }
    }

    pos.setXYZ(i, nx, ny, nz);
  }

  geo.computeVertexNormals();
  return geo;
}

function createLegendDecalTexture(
  label: string,
  maxAnisotropy: number,
  isSpacebar = false,
  keyW = KEY_UNIT,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  const aspect = isSpacebar ? 8 : Math.max(1, Math.round(keyW / KEY_UNIT));
  canvas.width = isSpacebar ? 1024 : 128 * aspect;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (isSpacebar) {
    // Crisp white bar-line homing glyph so legend tint works cleanly across dark/silver caps
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    const barW = 240;
    const barH = 12;
    ctx.beginPath();
    ctx.roundRect((canvas.width - barW) / 2, (canvas.height - barH) / 2, barW, barH, 6);
    ctx.fill();
  } else if (label) {
    ctx.fillStyle = '#ffffff';
    const isWordLabel = label.length > 1;
    ctx.font = isWordLabel
      ? '800 30px "Plus Jakarta Sans", Arial, sans-serif'
      : '800 66px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class KeyboardRig {
  public readonly root = new THREE.Group();
  private keys = new Map<string, KeyInstance>();
  private allKeyInstances: KeyInstance[] = [];
  private pickableObjects: THREE.Object3D[] = [];
  private spacebarInstance: KeyInstance | null = null;
  private maxAnisotropy = 1;
  private currentTheme: WorldTheme = 'clean';

  private chassisMaterial: THREE.MeshStandardMaterial;
  private bezelMaterial: THREE.MeshStandardMaterial;
  private plateMaterial: THREE.MeshStandardMaterial;
  private sideLedMat: THREE.MeshStandardMaterial;
  private switchHousingMat: THREE.MeshStandardMaterial;
  private switchStemMat: THREE.MeshStandardMaterial;
  private mossTrimMat: THREE.MeshStandardMaterial;
  private mossTrimGroup = new THREE.Group();

  private brushedMaps: ReturnType<typeof getBrushedMetalMaps>;
  private barkMaps: ReturnType<typeof getBarkMaps>;
  private rustMaps: ReturnType<typeof getRustSteelMaps>;

  // Shared switch geometries
  private switchBaseGeo = new THREE.BoxGeometry(0.32, 0.08, 0.32);
  private switchCollarGeo = new THREE.BoxGeometry(0.24, 0.055, 0.24);
  private stemBarHGeo = new THREE.BoxGeometry(0.14, 0.075, 0.042);
  private stemBarVGeo = new THREE.BoxGeometry(0.042, 0.075, 0.14);
  private ledLensGeo = new THREE.BoxGeometry(0.18, 0.022, 0.08);

  private flashMode = false;
  private clock = 0;
  private impactGlow = 0;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;

    this.brushedMaps = getBrushedMetalMaps(maxAnisotropy);
    this.barkMaps = getBarkMaps(maxAnisotropy);
    this.rustMaps = getRustSteelMaps(maxAnisotropy);

    this.chassisMaterial = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.clean.chassisHex,
      roughness: 0.76,
      metalness: 0.2,
      bumpMap: this.brushedMaps.bumpMap,
      bumpScale: 0.004,
    });

    this.bezelMaterial = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.clean.bezelHex,
      roughness: KEYBOARD_THEMES.clean.bezelRoughness,
      metalness: KEYBOARD_THEMES.clean.bezelMetalness,
      bumpMap: this.brushedMaps.bumpMap,
      bumpScale: 0.008,
      roughnessMap: this.brushedMaps.roughnessMap,
    });

    this.plateMaterial = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.clean.plateHex,
      roughness: 0.36,
      metalness: 0.72,
      bumpMap: this.brushedMaps.bumpMap,
      bumpScale: 0.006,
      roughnessMap: this.brushedMaps.roughnessMap,
    });

    this.sideLedMat = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.clean.accentHex,
      emissive: KEYBOARD_THEMES.clean.accentEmissiveHex,
      emissiveIntensity: KEYBOARD_THEMES.clean.sideLedIntensity,
      roughness: 0.2,
    });

    this.switchHousingMat = new THREE.MeshStandardMaterial({
      color: 0x1e212a,
      roughness: 0.26,
      metalness: 0.14,
      transparent: true,
      opacity: 0.86,
    });

    this.switchStemMat = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.clean.stemHex,
      emissive: KEYBOARD_THEMES.clean.accentEmissiveHex,
      emissiveIntensity: 0.32,
      roughness: 0.3,
      metalness: 0.1,
    });

    this.mossTrimMat = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.forest.mossTrimHex,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true,
    });

    this.buildKeyboard();
    this.setTheme('clean');
  }

  private buildKeyboard() {
    // Desk-POV positioning flush to bottom edge of viewport
    this.root.position.set(0, 0.34, 3.38);
    this.root.rotation.x = 0.16;

    const chassisW = ROW_TOTAL_W + 0.56;
    const chassisD = 5 * KEY_PITCH_Z + 0.46;

    // 1. Clean CNC outer bezel housing (deeper skirt so no undercut gap shows)
    const bezelShape = createRoundedRectShape(chassisW, chassisD, 0.16);
    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.036,
      bevelSize: 0.036,
      bevelSegments: 3,
    });
    bezelGeo.rotateX(Math.PI / 2);
    const bezelMesh = new THREE.Mesh(bezelGeo, this.bezelMaterial);
    bezelMesh.position.y = -0.008;
    bezelMesh.castShadow = true;
    bezelMesh.receiveShadow = true;
    this.root.add(bezelMesh);

    // 2. Clean theme-tinted side diffuser accent bars & subtle front trim
    const sideBarGeo = new THREE.BoxGeometry(0.1, 0.12, chassisD * 0.84);
    const leftBar = new THREE.Mesh(sideBarGeo, this.sideLedMat);
    leftBar.position.set(-chassisW / 2 - 0.014, -0.02, 0);
    leftBar.rotation.z = 0.2;
    this.root.add(leftBar);

    const rightBar = new THREE.Mesh(sideBarGeo, this.sideLedMat);
    rightBar.position.set(chassisW / 2 + 0.014, -0.02, 0);
    rightBar.rotation.z = -0.2;
    this.root.add(rightBar);

    const frontTrimGeo = new THREE.BoxGeometry(chassisW * 0.42, 0.028, 0.045);
    const frontTrim = new THREE.Mesh(frontTrimGeo, this.sideLedMat);
    frontTrim.position.set(0, -0.15, chassisD / 2 + 0.03);
    this.root.add(frontTrim);

    // Subtle mossy corner accents for Forest theme (hidden in other themes)
    const mossGeo = new THREE.DodecahedronGeometry(0.12, 0);
    const mossSpots: Array<[number, number, number, number]> = [
      [-chassisW / 2 + 0.18, 0.035, -chassisD / 2 + 0.15, 0.9],
      [-chassisW / 2 + 0.34, 0.03, -chassisD / 2 + 0.1, 0.65],
      [chassisW / 2 - 0.18, 0.035, -chassisD / 2 + 0.16, 0.85],
      [chassisW / 2 - 0.32, 0.03, chassisD / 2 - 0.14, 0.7],
    ];
    for (const [mx, my, mz, ms] of mossSpots) {
      const m = new THREE.Mesh(mossGeo, this.mossTrimMat);
      m.position.set(mx, my, mz);
      m.scale.set(ms * 1.4, ms * 0.4, ms * 1.1);
      m.rotation.y = mx;
      this.mossTrimGroup.add(m);
    }
    this.mossTrimGroup.visible = false;
    this.root.add(this.mossTrimGroup);

    // 3. Dark PCB substrate + brushed switch mounting plate
    const pcbGeo = new THREE.BoxGeometry(
      ROW_TOTAL_W + 0.2,
      0.06,
      5 * KEY_PITCH_Z + 0.12,
    );
    const pcbMesh = new THREE.Mesh(pcbGeo, this.chassisMaterial);
    pcbMesh.position.set(0, -0.055, 0);
    pcbMesh.receiveShadow = true;
    this.root.add(pcbMesh);

    const plateGeo = new THREE.BoxGeometry(
      ROW_TOTAL_W + 0.18,
      0.024,
      5 * KEY_PITCH_Z + 0.1,
    );
    const plateMesh = new THREE.Mesh(plateGeo, this.plateMaterial);
    plateMesh.position.set(0, -0.012, 0);
    plateMesh.receiveShadow = true;
    this.root.add(plateMesh);

    // 4. Full clean QWERTY key layout (no missing caps, no debris)
    const rows: Array<{
      z: number;
      items: Array<{ id: string; label: string; w: number; flex?: boolean; typeChar?: string }>;
    }> = [
      {
        z: -2 * KEY_PITCH_Z,
        items: [
          { id: 'GRAVE', label: '`', w: 1 },
          ...'1234567890'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
          { id: 'MINUS', label: '-', w: 1 },
          { id: 'EQUAL', label: '=', w: 1 },
          { id: 'BACKSPACE', label: '⌫', w: 2, flex: true },
        ],
      },
      {
        z: -1 * KEY_PITCH_Z,
        items: [
          { id: 'TAB', label: 'TAB', w: 1.5 },
          ...'QWERTYUIOP'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
          { id: 'LBRACKET', label: '[', w: 1 },
          { id: 'RBRACKET', label: ']', w: 1 },
          { id: 'BACKSLASH', label: '\\', w: 1.5, flex: true },
        ],
      },
      {
        z: 0,
        items: [
          { id: 'CAPS', label: 'CAPS', w: 1.75 },
          ...'ASDFGHJKL'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
          { id: 'SEMICOLON', label: ';', w: 1 },
          { id: 'QUOTE', label: "'", w: 1 },
          { id: 'ENTER', label: 'ENTER', w: 2.25, flex: true },
        ],
      },
      {
        z: 1 * KEY_PITCH_Z,
        items: [
          { id: 'SHIFT', label: 'SHIFT', w: 2.25 },
          ...'ZXCVBNM'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
          { id: 'COMMA', label: ',', w: 1 },
          { id: 'PERIOD', label: '.', w: 1 },
          { id: 'SLASH', label: '/', w: 1 },
          { id: 'RSHIFT', label: 'SHIFT', w: 2.75, flex: true },
        ],
      },
      {
        z: 2 * KEY_PITCH_Z,
        items: [
          { id: 'CTRL_L', label: 'CTRL', w: 1.25 },
          { id: 'ALT_L', label: 'ALT', w: 1.25 },
          { id: 'CMD_L', label: 'CMD', w: 1.25 },
          { id: 'SPACE', label: '', w: 6.25, flex: true, typeChar: ' ' },
          { id: 'CMD_R', label: 'CMD', w: 1.25 },
          { id: 'ALT_R', label: 'ALT', w: 1.25 },
          { id: 'FN', label: 'FN', w: 1.25 },
          { id: 'CTRL_R', label: 'CTRL', w: 1.25 },
        ],
      },
    ];

    rows.forEach((rowDef, rowIdx) => {
      const count = rowDef.items.length;
      const nonFlexSumW = rowDef.items.reduce(
        (acc, item) => acc + (item.flex ? 0 : item.w * KEY_UNIT),
        0,
      );
      const totalGapsW = (count - 1) * KEY_GAP;
      const flexTargetW = Math.max(KEY_UNIT, ROW_TOTAL_W - nonFlexSumW - totalGapsW);

      let cursorX = -ROW_TOTAL_W / 2;

      for (const item of rowDef.items) {
        const keyW = item.flex ? flexTargetW : item.w * KEY_UNIT;
        const xCenter = cursorX + keyW / 2;
        cursorX += keyW + KEY_GAP;

        const keyD = KEY_UNIT * 0.92;
        this.createKeyMesh(
          {
            id: item.id,
            label: item.label,
            typeChar: item.typeChar,
            row: rowIdx,
            widthU: keyW / KEY_UNIT,
            xCenter,
            zCenter: rowDef.z,
          },
          keyW,
          keyD,
        );
      }
    });
  }

  private createKeyMesh(spec: KeySpec, keyW: number, keyD: number) {
    const group = new THREE.Group();
    group.position.set(spec.xCenter, 0.02, spec.zCenter);

    // A. Mechanical Switch Housing + Under-Key LED Lens
    const switchBase = new THREE.Mesh(this.switchBaseGeo, this.switchHousingMat);
    switchBase.position.y = 0.025;
    group.add(switchBase);

    const switchCollar = new THREE.Mesh(this.switchCollarGeo, this.switchHousingMat);
    switchCollar.position.y = 0.072;
    group.add(switchCollar);

    const ledLensMat = new THREE.MeshStandardMaterial({
      color: 0xff5a18,
      emissive: 0xff3b00,
      emissiveIntensity: 0.22,
      roughness: 0.25,
    });
    const ledLens = new THREE.Mesh(this.ledLensGeo, ledLensMat);
    ledLens.position.set(0, 0.068, -0.115);
    group.add(ledLens);

    // B. Moving Plunger Group (+ Stem + Intact Sculpted PBT Keycap + Crisp Legend)
    const movingGroup = new THREE.Group();
    group.add(movingGroup);

    const stemGroup = new THREE.Group();
    stemGroup.position.y = 0.115;
    const stemH = new THREE.Mesh(this.stemBarHGeo, this.switchStemMat);
    const stemV = new THREE.Mesh(this.stemBarVGeo, this.switchStemMat);
    stemGroup.add(stemH, stemV);
    movingGroup.add(stemGroup);

    const pbtMaps = getPbtKeycapMaps(this.maxAnisotropy);
    const mat = new THREE.MeshStandardMaterial({
      color: KEYBOARD_THEMES.clean.capHex,
      roughness: KEYBOARD_THEMES.clean.capRoughness,
      metalness: KEYBOARD_THEMES.clean.capMetalness,
      bumpMap: pbtMaps.bumpMap,
      bumpScale: 0.01,
      roughnessMap: pbtMaps.roughnessMap,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });

    const isSpacebar = spec.id === 'SPACE';
    const capGeo = createSculptedCapGeometry(keyW, keyD, isSpacebar);

    const capMesh = new THREE.Mesh(capGeo, mat);
    capMesh.position.y = 0.055;
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    capMesh.userData.keyId = spec.id;
    capMesh.userData.typeChar = spec.typeChar;
    movingGroup.add(capMesh);

    this.pickableObjects.push(capMesh);

    let decalMat: THREE.MeshBasicMaterial | null = null;
    if (spec.label || isSpacebar) {
      const decalTex = createLegendDecalTexture(
        spec.label,
        this.maxAnisotropy,
        isSpacebar,
        keyW,
      );
      decalMat = new THREE.MeshBasicMaterial({
        map: decalTex,
        color: KEYBOARD_THEMES.clean.legendHex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });
      const topW = keyW * (isSpacebar ? 0.86 : 0.72);
      const topD = keyD * 0.72;
      const decalGeo = new THREE.PlaneGeometry(topW, topD);
      decalGeo.rotateX(-Math.PI / 2);
      const decalMesh = new THREE.Mesh(decalGeo, decalMat);
      decalMesh.position.y = isSpacebar ? 0.225 : 0.222;
      movingGroup.add(decalMesh);
    }

    const instance: KeyInstance = {
      spec,
      group,
      movingGroup,
      capMesh,
      stemGroup,
      ledLensMat,
      material: mat,
      decalMat,
      pressDepth: 0,
      pressVelocity: 0,
      targetPress: 0,
      flashTimer: 0,
      errorTimer: 0,
      isTarget: false,
    };

    if (isSpacebar) {
      this.spacebarInstance = instance;
    }

    this.keys.set(spec.id, instance);
    this.allKeyInstances.push(instance);
    this.root.add(group);
  }

  public setTheme(theme: WorldTheme) {
    this.currentTheme = theme;
    const pal = KEYBOARD_THEMES[theme];

    // Switch bezel surface textures authentically per biome
    if (theme === 'forest') {
      this.bezelMaterial.bumpMap = this.barkMaps.bumpMap;
      this.bezelMaterial.bumpScale = 0.016;
      this.bezelMaterial.roughnessMap = this.barkMaps.roughnessMap;
    } else if (theme === 'factory') {
      this.bezelMaterial.bumpMap = this.rustMaps.bumpMap;
      this.bezelMaterial.bumpScale = 0.018;
      this.bezelMaterial.roughnessMap = this.rustMaps.roughnessMap;
    } else {
      this.bezelMaterial.bumpMap = this.brushedMaps.bumpMap;
      this.bezelMaterial.bumpScale = 0.008;
      this.bezelMaterial.roughnessMap = this.brushedMaps.roughnessMap;
    }

    this.bezelMaterial.color.setHex(pal.bezelHex);
    this.bezelMaterial.roughness = pal.bezelRoughness;
    this.bezelMaterial.metalness = pal.bezelMetalness;
    this.bezelMaterial.needsUpdate = true;

    this.chassisMaterial.color.setHex(pal.chassisHex);
    this.plateMaterial.color.setHex(pal.plateHex);
    this.sideLedMat.color.setHex(pal.accentHex);
    this.sideLedMat.emissive.setHex(pal.accentEmissiveHex);
    this.switchStemMat.color.setHex(pal.stemHex);
    this.switchStemMat.emissive.setHex(pal.accentEmissiveHex);
    this.mossTrimGroup.visible = pal.mossTrimVisible;
    this.mossTrimMat.color.setHex(pal.mossTrimHex);

    for (const inst of this.allKeyInstances) {
      inst.material.color.setHex(pal.capHex);
      inst.material.roughness = pal.capRoughness;
      inst.material.metalness = pal.capMetalness;
      if (inst.decalMat) {
        inst.decalMat.color.setHex(pal.legendHex);
      }
      inst.ledLensMat.color.setHex(pal.accentHex);
    }
  }

  public getPickableObjects(): THREE.Object3D[] {
    return this.pickableObjects;
  }

  public setTargetKey(char: string) {
    const normalized = char === ' ' ? 'SPACE' : char.toUpperCase();
    for (const inst of this.allKeyInstances) {
      inst.isTarget = inst.spec.id === normalized;
    }
  }

  public setKeyCodePressed(code: string, pressed: boolean) {
    const id = keyCodeToKeyId(code);
    if (!id) return;
    const inst = this.keys.get(id);
    if (!inst) return;

    if (pressed) {
      inst.targetPress = 0.088;
      inst.pressDepth = Math.max(inst.pressDepth, 0.045);
      inst.pressVelocity = -0.25;
    } else {
      inst.targetPress = 0;
    }
  }

  public releaseAllKeys() {
    for (const inst of this.allKeyInstances) {
      inst.targetPress = 0;
    }
  }

  public triggerKeyPress(char: string, isCorrect: boolean) {
    const upper = char === ' ' ? 'SPACE' : char.toUpperCase();
    const inst = this.keys.get(upper);
    if (inst) {
      inst.pressDepth = Math.max(inst.pressDepth, 0.088);
      inst.pressVelocity = -0.35;
      if (isCorrect) {
        inst.flashTimer = 0.24;
        this.impactGlow = Math.min(1, this.impactGlow + 0.55);
      } else {
        inst.errorTimer = 0.36;
      }
    }
    if (this.spacebarInstance && upper !== 'SPACE') {
      this.spacebarInstance.pressDepth = Math.max(
        this.spacebarInstance.pressDepth,
        0.014,
      );
    }
  }

  public triggerExplosionRipple() {
    this.impactGlow = 1;
    const letterKeys = this.allKeyInstances.filter((k) =>
      /^[A-Z0-9]$/.test(k.spec.id),
    );
    for (let i = 0; i < 8; i++) {
      const pick = letterKeys[Math.floor(Math.random() * letterKeys.length)];
      if (pick) {
        pick.flashTimer = Math.max(pick.flashTimer, 0.18 + Math.random() * 0.14);
        pick.pressDepth = Math.max(pick.pressDepth, 0.04);
        pick.pressVelocity = -0.15;
      }
    }
  }

  public resetHighlights() {
    for (const inst of this.allKeyInstances) {
      inst.isTarget = false;
      inst.flashTimer = 0;
      inst.errorTimer = 0;
      inst.targetPress = 0;
    }
  }

  public getKeyWorldPosition(char: string, out: THREE.Vector3): boolean {
    const normalized = char === ' ' ? 'SPACE' : char.toUpperCase();
    const inst = this.keys.get(normalized);
    if (!inst) return false;
    inst.group.getWorldPosition(out);
    out.y += 0.14;
    return true;
  }

  public setFlashMode(active: boolean) {
    this.flashMode = active;
  }

  public update(dt: number) {
    this.clock += dt;
    this.impactGlow = Math.max(0, this.impactGlow - dt * 3.2);
    const pal = KEYBOARD_THEMES[this.currentTheme];

    const stiffness = 520;
    const damping = 28;

    for (const inst of this.allKeyInstances) {
      const displacement = inst.pressDepth - inst.targetPress;
      const accel = -stiffness * displacement - damping * inst.pressVelocity;
      inst.pressVelocity += accel * dt;
      inst.pressDepth = Math.max(
        -0.012,
        Math.min(0.11, inst.pressDepth + inst.pressVelocity * dt),
      );

      inst.movingGroup.position.y = -inst.pressDepth;

      if (inst.flashTimer > 0) inst.flashTimer = Math.max(0, inst.flashTimer - dt);
      if (inst.errorTimer > 0) inst.errorTimer = Math.max(0, inst.errorTimer - dt);

      if (inst.errorTimer > 0) {
        inst.movingGroup.position.x =
          Math.sin(this.clock * 78) * 0.024 * (inst.errorTimer / 0.36);
      } else {
        inst.movingGroup.position.x = 0;
      }

      if (this.flashMode) {
        inst.material.color.setHex(0x09090b);
        inst.material.emissive.setHex(0x000000);
        inst.material.emissiveIntensity = 0;
        inst.ledLensMat.emissiveIntensity = 0;
        continue;
      }

      if (inst.errorTimer > 0) {
        const ratio = inst.errorTimer / 0.36;
        inst.material.color.setHex(0xd9191f);
        inst.material.emissive.setHex(0xff141e);
        inst.material.emissiveIntensity = 0.92 * ratio;
        inst.ledLensMat.emissive.setHex(0xff141e);
        inst.ledLensMat.emissiveIntensity = 2.0 * ratio;
        if (inst.decalMat) inst.decalMat.color.setHex(0xffffff);
      } else if (inst.isTarget || inst.flashTimer > 0) {
        const glowAmt = inst.isTarget
          ? 0.8 + Math.sin(this.clock * 6.5) * 0.14
          : 0.56 * (inst.flashTimer / 0.24);
        inst.material.color.setHex(pal.targetCapHex);
        inst.material.emissive.setHex(pal.targetEmissiveHex);
        inst.material.emissiveIntensity = glowAmt;
        inst.ledLensMat.emissive.setHex(pal.accentHex);
        inst.ledLensMat.emissiveIntensity = 1.9;
        if (inst.decalMat) inst.decalMat.color.setHex(0xffffff);
      } else {
        inst.material.color.setHex(pal.capHex);
        inst.material.emissive.setHex(0x000000);
        inst.material.emissiveIntensity = 0;
        inst.ledLensMat.emissive.setHex(pal.accentEmissiveHex);
        inst.ledLensMat.emissiveIntensity = 0.16;
        if (inst.decalMat) inst.decalMat.color.setHex(pal.legendHex);
      }
    }

    if (this.flashMode) {
      this.bezelMaterial.color.setHex(0x070709);
      this.chassisMaterial.color.setHex(0x040406);
      this.sideLedMat.emissiveIntensity = 0.1;
    } else {
      this.bezelMaterial.color.setHex(pal.bezelHex);
      this.chassisMaterial.color.setHex(pal.chassisHex);
      this.sideLedMat.emissiveIntensity =
        pal.sideLedIntensity + Math.sin(this.clock * 2.2) * 0.2 + this.impactGlow * 1.1;
    }
  }

  public dispose() {
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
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
