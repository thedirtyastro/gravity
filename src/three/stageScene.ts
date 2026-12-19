import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createLetterExtrudeGeometry } from './glyphShapes';
import { fractureGeometry, FractureShard } from './meshFracture';
import { KeyboardRig } from './keyboardRig';
import { HomeHeroRig } from './homeHeroRig';
import { ParticleSystem } from './particleSystem';
import { getCastCharcoalMaps, getFloorTextureSet } from './proceduralTextures';
import {
  WORLD_THEMES,
  WorldEnvironment,
  WorldTheme,
} from './worldThemes';
import { getComboStageTier } from '../game/rules';

export type GraphicsQuality = 'high' | 'balanced';

interface CachedLetterAsset {
  geometry: THREE.BufferGeometry;
  width: number;
  shards: FractureShard[];
}

interface ActiveLetterMesh {
  char: string;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  shadowDisc: THREE.Mesh;
  localX: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  alive: boolean;
  entranceT: number;
  startY: number;
  startScale: number;
}

const _projVec = new THREE.Vector3();
const _targetWorldPos = new THREE.Vector3();
const _keyOriginPos = new THREE.Vector3();
const _letterImpactPos = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _bgCurrent = new THREE.Color(0xe2dad0);
const _bgTarget = new THREE.Color(0xe2dad0);
const _floorTintCurrent = new THREE.Color(0xffffff);
const _floorTintTarget = new THREE.Color(0xffffff);
const _skyTop = new THREE.Color(0xcabfb6);
const _skyBottom = new THREE.Color(0xc7b8ac);
const _violetTint = new THREE.Color(0x1f1930);

const FLOOR_COMBO_TINTS = [0xffffff, 0xffece0, 0xf2d2e8, 0xd8c6ff];

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 10, 10, 0.58)');
  grad.addColorStop(0.55, 'rgba(12, 10, 10, 0.25)');
  grad.addColorStop(1, 'rgba(12, 10, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class StageScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private keyLight: THREE.DirectionalLight;
  private keyboard: KeyboardRig;
  private homeHero: HomeHeroRig;
  private kbShadowMesh: THREE.Mesh;
  private particles: ParticleSystem;
  private worldEnv: WorldEnvironment;
  private letterCache = new Map<string, CachedLetterAsset>();

  private wordGroup = new THREE.Group();
  private activeLetters: ActiveLetterMesh[] = [];
  private activeWord = '';
  private activeWordLocalTotalW = 0;
  private activeWordZPos = -0.95;
  private activeLetterIndex = -1;
  private wordScale = 1;

  private floorMaterial: THREE.MeshStandardMaterial;
  private skyGeo: THREE.SphereGeometry;
  private skyMat: THREE.ShaderMaterial;
  private shadowDiscMat: THREE.MeshBasicMaterial;
  private shadowDiscGeo: THREE.PlaneGeometry;
  private impactLight: THREE.PointLight;
  private impactLightIntensity = 0;

  private baseCamPos = new THREE.Vector3(0, 4.45, 10.6);
  private targetCamPos = new THREE.Vector3(0, 4.45, 10.6);
  private baseCamLook = new THREE.Vector3(0, 1.25, 0.75);
  private targetCamLook = new THREE.Vector3(0, 1.25, 0.75);

  private worldTheme: WorldTheme = 'clean';
  private graphicsQuality: GraphicsQuality = 'high';
  private showKeyboard = true;
  private showcaseMode = true;
  private keyboardReveal = 0;
  private kbRestPos = new THREE.Vector3(0, 0.34, 3.38);
  private kbRestRotX = 0;
  private baseFov = 38;
  private launchTimer = 1;
  private heroExitT = 1;
  private kbLockImpulseFired = false;
  private introWordLaunch = false;
  private particlesEnabled = true;
  private screenShakeEnabled = true;
  private trauma = 0;
  private errorRecoil = 0;
  private comboTier: 0 | 1 | 2 | 3 = 0;
  private flashActive = false;
  private hoverClock = 0;
  private disposed = false;
  private loopStarted = false;
  private frameId = 0;
  private lastTime = performance.now();

  constructor(container: HTMLElement) {
    this.container = container;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const initialMeta = WORLD_THEMES.clean;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialMeta.skyColors[0]);
    this.scene.fog = new THREE.FogExp2(0xede5dc, 0.021);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);

    const hemi = new THREE.HemisphereLight(0xfff6ec, 0x736966, 0.98);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff5e8, 2.25);
    this.keyLight.position.set(6.5, 11.5, 7.5);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 28;
    this.keyLight.shadow.camera.left = -8;
    this.keyLight.shadow.camera.right = 8;
    this.keyLight.shadow.camera.top = 7;
    this.keyLight.shadow.camera.bottom = -7;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0xdce6ff, 0.9);
    rimLight.position.set(-6, 5.5, -7);
    this.scene.add(rimLight);

    this.impactLight = new THREE.PointLight(0xff5218, 0, 15, 1.5);
    this.impactLight.position.set(0, 2.4, 0.5);
    this.scene.add(this.impactLight);

    const initialFloorSet = getFloorTextureSet('clean', this.maxAnisotropy);
    this.floorMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: initialFloorSet.map,
      bumpMap: initialFloorSet.bumpMap,
      bumpScale: 0.028,
      roughnessMap: initialFloorSet.roughnessMap,
      roughness: 0.88,
      metalness: 0.05,
    });
    const floorGeo = new THREE.PlaneGeometry(80, 60);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMaterial);
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    this.worldEnv = new WorldEnvironment(this.maxAnisotropy);
    this.scene.add(this.worldEnv.root);

    // Subtle atmospheric horizon sky dome for rich studio depth
    this.skyGeo = new THREE.SphereGeometry(48, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0xcfc4ba) },
        uMid: { value: new THREE.Color(0xf0e8df) },
        uBottom: { value: new THREE.Color(0xe6dcd2) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop;
        uniform vec3 uMid;
        uniform vec3 uBottom;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, -0.25, 0.75);
          vec3 col = h >= 0.0
            ? mix(uMid, uTop, smoothstep(0.0, 0.55, h))
            : mix(uMid, uBottom, smoothstep(0.0, -0.2, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.scene.add(skyDome);

    const shadowTex = createSoftShadowTexture();
    this.shadowDiscMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.shadowDiscGeo = new THREE.PlaneGeometry(2.4, 1.55);
    this.shadowDiscGeo.rotateX(-Math.PI / 2);

    const kbShadowGeo = new THREE.PlaneGeometry(10.2, 3.8);
    kbShadowGeo.rotateX(-Math.PI / 2);
    this.kbShadowMesh = new THREE.Mesh(kbShadowGeo, this.shadowDiscMat);
    this.kbShadowMesh.position.set(0, 0.015, 3.35);
    this.scene.add(this.kbShadowMesh);

    this.keyboard = new KeyboardRig(this.maxAnisotropy);
    this.kbRestPos.copy(this.keyboard.root.position);
    this.kbRestRotX = this.keyboard.root.rotation.x;
    this.scene.add(this.keyboard.root);

    this.homeHero = new HomeHeroRig(this.maxAnisotropy);
    this.homeHero.root.visible = this.showcaseMode;
    this.scene.add(this.homeHero.root);

    this.particles = new ParticleSystem(this.maxAnisotropy);
    this.scene.add(this.particles.root);

    this.scene.add(this.wordGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.updateCameraTargets();
    this.baseCamPos.copy(this.targetCamPos);
    this.baseCamLook.copy(this.targetCamLook);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
  }

  public startLoop() {
    if (this.loopStarted || this.disposed) return;
    this.loopStarted = true;
    this.lastTime = performance.now();
    this.tick();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.updateCameraTargets();
    this.baseCamPos.copy(this.targetCamPos);
    this.baseCamLook.copy(this.targetCamLook);
    this.refitActiveWord();
  };

  private updateCameraTargets() {
    const narrowPad = this.camera.aspect < 1.15 ? (1.15 - this.camera.aspect) * 4.2 : 0;
    const narrowRaise = this.camera.aspect < 1.15 ? (1.15 - this.camera.aspect) * 1.1 : 0;
    const narrowLookUp = this.camera.aspect < 1.05 ? (1.05 - this.camera.aspect) * 2.15 : 0;

    if (this.showcaseMode) {
      // Dedicated Home Hero framing: monumental 3D wordmark & pedestal centered upper-mid,
      // leaving clean warm-ivory studio floor below for PLAY / MODES / HOW TO PLAY / SETTINGS.
      const camZ = 11.4 + narrowPad * 1.15;
      const camY = 2.75 + narrowRaise * 0.7;
      this.targetCamPos.set(0, camY, camZ);
      this.targetCamLook.set(0, 1.05 - narrowLookUp * 0.48, -0.65);

      const distToHero = Math.hypot(camY - 1.2, camZ + 0.55);
      const visibleW =
        2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * distToHero * this.camera.aspect;
      const heroFit = Math.max(0.36, Math.min(1.0, (visibleW * 0.82) / 12.2));
      this.homeHero.root.scale.setScalar(heroFit);
    } else if (!this.showKeyboard) {
      this.targetCamPos.set(0, 3.85 + narrowRaise * 0.6, 12.2 + narrowPad);
      this.targetCamLook.set(0, 1.45, -0.6);
    } else {
      this.targetCamPos.set(0, 4.45 + narrowRaise, 10.6 + narrowPad);
      this.targetCamLook.set(0, 1.25 + narrowLookUp, 0.75);
    }
  }

  private computeFittedWordScale(localTotalW: number, charCount: number, zPos: number): number {
    const distToWord = Math.hypot(
      this.targetCamPos.y - 1.35,
      this.targetCamPos.z - zPos,
    );
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const visibleW = 2 * Math.tan(vFovRad / 2) * distToWord * this.camera.aspect;
    const maxWordWorldW = visibleW * 0.76;
    const naturalScale =
      charCount >= 10
        ? 0.78
        : charCount >= 7
          ? 0.88
          : charCount >= 5
            ? 0.96
            : 1.0;
    const base = this.showcaseMode ? Math.min(naturalScale, 0.92) : naturalScale;
    return Math.max(0.28, Math.min(base, maxWordWorldW / Math.max(0.5, localTotalW)));
  }

  private refitActiveWord() {
    if (!this.activeWord || this.activeLetters.length === 0 || this.activeWordLocalTotalW <= 0) {
      return;
    }
    this.wordScale = this.computeFittedWordScale(
      this.activeWordLocalTotalW,
      this.activeWord.length,
      this.activeWordZPos,
    );
    this.wordGroup.scale.setScalar(this.wordScale);
    for (const item of this.activeLetters) {
      item.worldX = item.localX * this.wordScale;
      item.worldZ = this.activeWordZPos * this.wordScale;
    }
  }

  public setWorldTheme(theme: WorldTheme) {
    this.worldTheme = theme;
    this.worldEnv.setTheme(theme);
    this.keyboard.setTheme(theme);
    this.particles.setTheme(theme);

    const floorSet = getFloorTextureSet(theme, this.maxAnisotropy);
    this.floorMaterial.map = floorSet.map ?? null;
    this.floorMaterial.bumpMap = floorSet.bumpMap;
    this.floorMaterial.roughnessMap = floorSet.roughnessMap;
    this.floorMaterial.emissiveMap = floorSet.emissiveMap ?? null;
    this.floorMaterial.emissive.setHex(theme === 'volcano' ? 0xff4500 : 0x000000);
    this.floorMaterial.emissiveIntensity = theme === 'volcano' ? 1.1 : 0;
    this.floorMaterial.bumpScale = theme === 'clean' ? 0.025 : 0.042;
    this.floorMaterial.metalness = theme === 'factory' ? 0.24 : 0.05;
    this.floorMaterial.needsUpdate = true;
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    const isHigh = quality === 'high';
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        isHigh
          ? Math.min(window.devicePixelRatio, 2)
          : Math.min(window.devicePixelRatio, 1.25),
      );
      this.renderer.shadowMap.enabled = isHigh;
      this.keyLight.castShadow = isHigh;
    }
    this.particles.setQualityScale(isHigh ? 1.0 : 0.6);
  }

  public setShowKeyboard(show: boolean) {
    this.showKeyboard = show;
    const kbVisible = show && !this.showcaseMode;
    this.keyboard.root.visible = kbVisible;
    this.kbShadowMesh.visible = kbVisible;
    if (kbVisible && this.keyboardReveal < 0.05 && this.launchTimer >= 1) {
      this.keyboardReveal = 1;
      this.keyboard.root.rotation.x = this.kbRestRotX;
      this.keyboard.root.position.copy(this.kbRestPos);
      this.kbShadowMesh.position.set(0, 0.015, 3.35);
    }
    if (!kbVisible) {
      this.particles.setTargetReticlePosition(null);
    } else if (
      this.activeLetterIndex >= 0 &&
      this.activeWord[this.activeLetterIndex]
    ) {
      this.highlightTarget(
        this.activeWord[this.activeLetterIndex],
        this.activeLetterIndex,
      );
    }
    this.updateCameraTargets();
  }

  public setShowcaseMode(active: boolean) {
    const wasShowcase = this.showcaseMode;
    this.showcaseMode = active;
    this.homeHero.root.position.set(0, 0, 0);
    const kbVisible = this.showKeyboard && !active;
    this.keyboard.root.visible = kbVisible;
    this.kbShadowMesh.visible = kbVisible;
    if (active) {
      this.homeHero.root.visible = true;
      this.keyboardReveal = 0;
      this.launchTimer = 1;
      this.heroExitT = 1;
      this.kbLockImpulseFired = false;
      this.introWordLaunch = false;
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
      this.keyboard.root.rotation.x = this.kbRestRotX;
      this.keyboard.root.position.set(
        this.kbRestPos.x,
        this.kbRestPos.y,
        this.kbRestPos.z + 6.2,
      );
      this.kbShadowMesh.position.set(0, 0.015, 3.35 + 6.2);
      this.keyboard.resetHighlights();
      this.particles.setTargetReticlePosition(null);
      this.activeLetterIndex = -1;
      this.wordGroup.visible = false;
    } else if (wasShowcase) {
      // Cinematic launch: whisk 3D hero cleanly away before gameplay word drops, pull camera back to surge forward,
      // and prime weighted mechanical keyboard slide-up with overshoot jerk settle.
      this.homeHero.root.visible = true;
      this.launchTimer = 0;
      this.heroExitT = 0;
      this.kbLockImpulseFired = false;
      this.introWordLaunch = true;
      this.keyboardReveal = 0;
      this.baseCamPos.z += 4.2;
      this.baseCamPos.y += 0.7;
      this.camera.fov = this.baseFov + 5.5;
      this.camera.updateProjectionMatrix();
      this.keyboard.root.rotation.x = this.kbRestRotX + 0.16;
      this.keyboard.root.position.set(
        this.kbRestPos.x,
        this.kbRestPos.y,
        this.kbRestPos.z + 6.2,
      );
      this.kbShadowMesh.position.set(0, 0.015, 3.35 + 6.2);
    } else {
      this.homeHero.root.visible = false;
      this.keyboardReveal = 1;
      this.launchTimer = 1;
      this.heroExitT = 1;
      this.keyboard.root.rotation.x = this.kbRestRotX;
      this.keyboard.root.position.copy(this.kbRestPos);
      this.kbShadowMesh.position.set(0, 0.015, 3.35);
    }
    this.updateCameraTargets();
  }

  public setHomeHeroSubmenu(isSubmenu: boolean) {
    this.homeHero.setSubmenuState(isSubmenu);
  }

  public setWordVisible(visible: boolean) {
    this.wordGroup.visible = visible;
  }

  public setParticlesEnabled(enabled: boolean) {
    this.particlesEnabled = enabled;
    this.particles.root.visible = enabled;
  }

  public setScreenShakeEnabled(enabled: boolean) {
    this.screenShakeEnabled = enabled;
    if (!enabled) this.trauma = 0;
  }

  private getLetterAsset(char: string): CachedLetterAsset {
    const upper = char.toUpperCase();
    const cached = this.letterCache.get(upper);
    if (cached) return cached;

    const { geometry, width } = createLetterExtrudeGeometry(upper, 3.15);
    const shards = fractureGeometry(geometry);
    const asset: CachedLetterAsset = { geometry, width, shards };
    this.letterCache.set(upper, asset);
    return asset;
  }

  public setComboTier(combo: number) {
    this.comboTier = getComboStageTier(combo);
  }

  public setFlashActive(active: boolean) {
    this.flashActive = active;
    this.keyboard.setFlashMode(active);
  }

  public clearWord() {
    for (const item of this.activeLetters) {
      this.wordGroup.remove(item.mesh);
      this.wordGroup.remove(item.shadowDisc);
      item.material.dispose();
    }
    this.activeLetters = [];
    this.activeWord = '';
    this.activeWordLocalTotalW = 0;
    this.activeLetterIndex = -1;
    this.keyboard.setTargetKey('');
    this.particles.setTargetReticlePosition(null);
  }

  public loadWord(word: string, instant = false) {
    this.clearWord();
    const clean = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;

    this.activeWord = clean;
    this.activeLetterIndex = this.showcaseMode ? -1 : 0;

    const gap = 0.24;
    const assets = clean.split('').map((c) => this.getLetterAsset(c));
    const totalW =
      assets.reduce((acc, a) => acc + a.width, 0) + gap * (assets.length - 1);

    const zPos = this.showcaseMode ? -2.2 : -0.95;
    this.activeWordLocalTotalW = totalW;
    this.activeWordZPos = zPos;
    this.wordScale = this.computeFittedWordScale(totalW, clean.length, zPos);
    this.wordGroup.scale.setScalar(this.wordScale);

    let cursorX = -totalW / 2;
    const themeMeta = WORLD_THEMES[this.worldTheme];
    const charcoalMaps = getCastCharcoalMaps(this.maxAnisotropy);

    const isIntroWord = this.introWordLaunch && !instant;
    this.introWordLaunch = false;

    for (let i = 0; i < clean.length; i++) {
      const asset = assets[i];
      const cx = cursorX + asset.width / 2;
      cursorX += asset.width + gap;

      const mat = new THREE.MeshStandardMaterial({
        color: themeMeta.letterColor,
        roughness: 0.34,
        metalness: 0.42,
        bumpMap: charcoalMaps.bumpMap,
        bumpScale: 0.022,
        roughnessMap: charcoalMaps.roughnessMap,
        emissive: 0x000000,
        emissiveIntensity: 0,
      });

      const mesh = new THREE.Mesh(asset.geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const startY = instant ? 0 : isIntroWord ? 1.15 : 0.52;
      const startScale = instant ? 1 : isIntroWord ? 0.38 : 0.62;
      mesh.position.set(cx, startY, zPos);
      mesh.scale.setScalar(startScale);
      if (isIntroWord) {
        mesh.visible = false;
      }

      const shadowDisc = new THREE.Mesh(this.shadowDiscGeo, this.shadowDiscMat);
      shadowDisc.position.set(cx, 0.015, zPos + 0.14);
      shadowDisc.scale.set(asset.width * 0.55, 1, 1);
      if (isIntroWord) {
        shadowDisc.visible = false;
      }

      this.wordGroup.add(mesh);
      this.wordGroup.add(shadowDisc);

      this.activeLetters.push({
        char: clean[i],
        mesh,
        material: mat,
        shadowDisc,
        localX: cx,
        worldX: cx * this.wordScale,
        worldY: 0,
        worldZ: zPos * this.wordScale,
        alive: true,
        entranceT: instant ? 1 : isIntroWord ? -0.22 - i * 0.045 : -i * 0.025,
        startY,
        startScale,
      });
    }

    if (!instant) {
      this.particles.spawnRing(
        0,
        0.03,
        zPos * this.wordScale,
        isIntroWord ? 0.4 : 0.6,
        isIntroWord ? 5.4 : 3.6,
        isIntroWord ? 0.58 : 0.42,
      );
    }

    if (!this.showcaseMode) {
      this.highlightTarget(clean[0], 0);
    }
  }

  public highlightTarget(keyChar: string, letterIndex: number) {
    this.activeLetterIndex = letterIndex;
    if (!keyChar || this.showcaseMode) {
      this.keyboard.setTargetKey('');
      this.particles.setTargetReticlePosition(null);
      return;
    }
    this.keyboard.setTargetKey(keyChar);
    if (this.showKeyboard && this.keyboard.getKeyWorldPosition(keyChar, _targetWorldPos)) {
      this.particles.setTargetReticlePosition(_targetWorldPos);
    } else {
      this.particles.setTargetReticlePosition(null);
    }
  }

  public setKeyCodePressed(code: string, pressed: boolean) {
    this.keyboard.setKeyCodePressed(code, pressed);
  }

  public releaseAllKeys() {
    this.keyboard.releaseAllKeys();
  }

  public spaceAdvance(combo: number) {
    this.setComboTier(combo);
    this.keyboard.triggerKeyPress('SPACE', true);
    if (this.showKeyboard && this.keyboard.getKeyWorldPosition('SPACE', _keyOriginPos)) {
      _letterImpactPos.set(0, 1.3, -0.95);
      this.particles.spawnStrikeBeam(_keyOriginPos, _letterImpactPos, 0xff6e24);
    }
    this.particles.spawnRing(0, 0.03, -0.95, 0.5, 3.2, 0.36);
    this.worldEnv.triggerReaction('hit', 0.75);
    this.impactLight.color.setHex(0xff5218);
    this.impactLight.position.set(0, 1.8, 0.2);
    this.impactLightIntensity = 6;
    this.trauma = Math.min(1, this.trauma + 0.16);
  }

  public hitLetter(
    letterIndex: number,
    keyChar: string,
    combo: number,
    isWordComplete: boolean,
  ): { screenX: number; screenY: number } | null {
    this.setComboTier(combo);
    this.keyboard.triggerKeyPress(keyChar, true);

    const item = this.activeLetters[letterIndex];
    let proj: { screenX: number; screenY: number } | null = null;

    if (item && item.alive) {
      item.alive = false;
      item.mesh.visible = false;
      item.shadowDisc.visible = false;

      if (this.showKeyboard && this.keyboard.getKeyWorldPosition(keyChar, _keyOriginPos)) {
        _letterImpactPos.set(item.worldX, 1.45 * this.wordScale, item.worldZ);
        this.particles.spawnStrikeBeam(
          _keyOriginPos,
          _letterImpactPos,
          combo >= 15 ? 0xffaa22 : 0xff5418,
        );
      }

      const asset = this.getLetterAsset(item.char);
      _projVec.set(item.worldX, 0, item.worldZ);
      this.particles.spawnLetterFracture(
        asset.shards,
        _projVec,
        combo,
        this.worldTheme,
      );

      this.impactLight.color.setHex(
        this.worldTheme === 'moon' ? 0x8cc2ff : 0xff5218,
      );
      this.impactLight.position.set(item.worldX, 2.0, item.worldZ + 0.6);
      this.impactLightIntensity = isWordComplete ? 12 : 7;

      _projVec.set(item.worldX, 1.85 * this.wordScale, item.worldZ);
      _projVec.project(this.camera);
      if (_projVec.z >= -1 && _projVec.z <= 1) {
        proj = {
          screenX: (_projVec.x + 1) * 0.5,
          screenY: (1 - _projVec.y) * 0.5,
        };
      }
    }

    this.worldEnv.triggerReaction(
      isWordComplete ? 'word_clear' : 'hit',
      Math.min(1.4, 0.8 + combo * 0.03),
    );

    if (isWordComplete) {
      this.trauma = Math.min(1, this.trauma + 0.54);
      this.keyboard.triggerExplosionRipple();
      this.particles.spawnWordClearEffects(
        0,
        this.activeWordZPos * this.wordScale,
        combo,
        false,
        this.worldTheme,
      );
    } else {
      this.trauma = Math.min(1, this.trauma + 0.24);
      const nextIdx = letterIndex + 1;
      const nextChar = this.activeWord[nextIdx] ?? '';
      this.highlightTarget(nextChar, nextIdx);
    }

    return proj;
  }

  public wrongKey(keyChar: string) {
    this.setComboTier(0);
    this.keyboard.triggerKeyPress(keyChar, false);
    this.worldEnv.triggerReaction('error', 1);
    this.impactLight.color.setHex(0xff141e);
    this.impactLight.position.set(0, 2.2, 0.2);
    this.impactLightIntensity = 12;
    this.errorRecoil = 1.0;
    this.trauma = Math.min(1, this.trauma + 0.3);
    this.particles.spawnDangerBurst(0, this.activeWordZPos * this.wordScale);
  }

  public triggerBombBurst(combo: number) {
    this.trauma = Math.min(1, this.trauma + 0.58);
    this.impactLight.color.setHex(0xff8e2b);
    this.impactLight.position.set(0, 2.2, -0.4);
    this.impactLightIntensity = 18;
    this.worldEnv.triggerReaction('combo_burst', 1.35);
    this.particles.spawnBombExplosion(0, this.activeWordZPos * this.wordScale, combo);
  }

  public triggerCleanSlice() {
    this.trauma = Math.min(1, this.trauma + 0.28);
    this.impactLight.color.setHex(0xffffff);
    this.impactLight.position.set(0, 2.0, -0.2);
    this.impactLightIntensity = 14;
    this.worldEnv.triggerReaction('word_clear', 1.05);
    this.particles.spawnCleanSlice(0, this.activeWordZPos * this.wordScale);
  }

  public triggerSentenceClear() {
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.impactLight.color.setHex(0xffa430);
    this.impactLight.position.set(0, 2.6, -0.4);
    this.impactLightIntensity = 22;
    this.worldEnv.triggerReaction('word_clear', 1.6);
    this.keyboard.triggerExplosionRipple();
    this.particles.spawnSentenceClearBurst(0, this.activeWordZPos * this.wordScale);
  }

  public celebrateLevelComplete(failed = false) {
    this.clearWord();
    this.keyboard.resetHighlights();
    this.setComboTier(0);
    this.setFlashActive(false);
    this.particles.clearCombatDebris();
    if (failed) {
      this.particles.spawnDangerBurst(0, 0.2);
      this.impactLight.color.setHex(0xff141e);
      this.impactLightIntensity = 14;
      this.trauma = 0.55;
    } else {
      this.worldEnv.triggerReaction('word_clear', 1.4);
      this.particles.spawnWordClearEffects(0, 0.4, 12, true, this.worldTheme);
      this.trauma = 0.25;
    }
  }

  public pickKeyAtClientPos(clientX: number, clientY: number): string | null {
    if (!this.showKeyboard) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.keyboard.getPickableObjects(),
      false,
    );
    if (hits.length === 0) return null;
    const typeChar = hits[0].object.userData?.typeChar;
    return typeof typeChar === 'string' ? typeChar : null;
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.update(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync
        ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
        : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    this.hoverClock += dt;

    if (this.errorRecoil > 0) {
      this.errorRecoil = Math.max(0, this.errorRecoil - dt * 3.8);
    }

    const themeMeta = WORLD_THEMES[this.worldTheme];

    // 1. Stage sky/fog color & bright floor tint multiplier (prevents double-darkening PBR floor textures)
    if (this.flashActive) {
      _bgCurrent.setHex(0xff540a);
      _floorTintCurrent.setHex(0xff540a);
    } else {
      _bgTarget.setHex(themeMeta.skyColors[this.comboTier]);
      _floorTintTarget.setHex(FLOOR_COMBO_TINTS[this.comboTier]);
      const colorDamp = 1 - Math.exp(-5.5 * dt);
      _bgCurrent.lerp(_bgTarget, colorDamp);
      _floorTintCurrent.lerp(_floorTintTarget, colorDamp);
    }

    (this.scene.background as THREE.Color).copy(_bgCurrent);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_bgCurrent);
    }
    this.skyMat.uniforms.uMid.value.copy(_bgCurrent);
    if (this.flashActive) {
      _skyTop.copy(_bgCurrent).multiplyScalar(0.84);
      _skyBottom.copy(_bgCurrent).multiplyScalar(0.82);
    } else {
      _skyTop.copy(_bgCurrent).multiplyScalar(this.comboTier >= 2 ? 0.76 : 0.89);
      if (this.comboTier >= 1) {
        _skyTop.lerp(_violetTint, this.comboTier * 0.09);
      }
      _skyBottom.copy(_bgCurrent).multiplyScalar(0.95);
    }
    this.skyMat.uniforms.uTop.value.copy(_skyTop);
    this.skyMat.uniforms.uBottom.value.copy(_skyBottom);
    this.floorMaterial.color.copy(_floorTintCurrent);
    if (this.worldTheme === 'volcano') {
      this.floorMaterial.emissiveIntensity =
        0.95 + Math.sin(this.hoverClock * 2.8) * 0.25;
    }

    // 2. Deliberate 2.5-2.8s cinematic launch camera zoom/push + graceful hero clear + heavy keyboard jerk slide-in
    const camDamp = 1 - Math.exp((this.launchTimer < 1 ? -2.05 : -8.5) * dt);
    this.baseCamPos.lerp(this.targetCamPos, camDamp);
    this.baseCamLook.lerp(this.targetCamLook, camDamp);

    if (!this.showcaseMode && this.heroExitT < 1) {
      this.heroExitT = Math.min(1, this.heroExitT + dt * 0.92);
      const et = this.heroExitT;
      const easeIn = et * et;
      // Gracefully lift and shrink hero cleanly out of frame before gameplay word spawns (~1.1s)
      this.homeHero.root.position.set(0, easeIn * 7.8, easeIn * 3.8);
      const targetScale = Math.max(0.001, 1 - easeIn * 0.75);
      this.homeHero.root.scale.setScalar(
        Math.min(this.homeHero.root.scale.x, targetScale),
      );
      if (this.heroExitT >= 1) {
        this.homeHero.root.visible = false;
        this.homeHero.root.position.set(0, 0, 0);
        this.homeHero.root.scale.setScalar(1);
      }
    }

    if (!this.showcaseMode && this.launchTimer < 1) {
      this.launchTimer = Math.min(1, this.launchTimer + dt * 0.36);
      const p = this.launchTimer;
      // Slow cinematic zoom forward from wider pullback (+5.5) into crisp framing with gentle settle pulse
      const pullIn = Math.pow(1 - p, 2.0) * 5.5;
      const microPunch = p > 0.35 ? -Math.sin(((p - 0.35) / 0.65) * Math.PI) * 1.6 : 0;
      const targetFov = this.baseFov + pullIn + microPunch;
      if (Math.abs(this.camera.fov - targetFov) > 0.01) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
    } else if (Math.abs(this.camera.fov - this.baseFov) > 0.01) {
      this.camera.fov = this.baseFov;
      this.camera.updateProjectionMatrix();
    }

    if (!this.showcaseMode && this.keyboardReveal < 1 && this.launchTimer >= 0.22) {
      this.keyboardReveal = Math.min(1, this.keyboardReveal + dt * 0.56);
      const t = this.keyboardReveal;

      // Fast upward slide from bottom edge followed by weighted mechanical overshoot & damped jerk settle
      let zOffset = 0;
      let yHop = 0;
      let tiltKick = 0;
      if (t < 0.56) {
        const u = t / 0.56;
        const easeOut = 1 - Math.pow(1 - u, 3.2);
        zOffset = (1 - easeOut) * 6.2 - easeOut * 0.42;
        tiltKick = (1 - easeOut) * 0.14;
        yHop = Math.sin(u * Math.PI) * 0.08;
      } else {
        const s = (t - 0.56) / 0.44;
        const decay = Math.exp(-s * 5.2);
        // Overshoots forward (-0.42), kicks back, tiny second snap, then locks dead-flush at 0
        zOffset = -0.42 * decay * Math.cos(s * Math.PI * 3.1);
        tiltKick = -0.055 * decay * Math.sin(s * Math.PI * 2.8);
        yHop = Math.abs(Math.sin(s * Math.PI * 2.0)) * 0.06 * decay;

        if (!this.kbLockImpulseFired) {
          this.kbLockImpulseFired = true;
          this.trauma = Math.max(this.trauma, 0.24);
          if (this.particlesEnabled) {
            this.particles.spawnRing(0, 0.03, 2.2, 0.8, 5.2, 0.36);
          }
        }
      }

      if (t >= 1) {
        zOffset = 0;
        yHop = 0;
        tiltKick = 0;
      }

      this.keyboard.root.position.set(
        this.kbRestPos.x,
        this.kbRestPos.y + yHop,
        this.kbRestPos.z + zOffset,
      );
      this.keyboard.root.rotation.x = this.kbRestRotX + tiltKick;
      this.kbShadowMesh.position.set(0, 0.015, 3.35 + zOffset);

      if (
        this.activeLetterIndex >= 0 &&
        this.activeWord[this.activeLetterIndex] &&
        this.showKeyboard
      ) {
        if (
          this.keyboard.getKeyWorldPosition(
            this.activeWord[this.activeLetterIndex],
            _targetWorldPos,
          )
        ) {
          this.particles.setTargetReticlePosition(_targetWorldPos);
        }
      }
    }

    const swayX = this.showcaseMode ? Math.sin(this.hoverClock * 0.55) * 0.55 : 0;

    // 3. Word letter entrance spring + active target hover + error recoil shudder
    const recoilOffset =
      this.errorRecoil > 0
        ? Math.sin(this.errorRecoil * Math.PI * 8) * 0.22 * this.errorRecoil
        : 0;

    for (let i = 0; i < this.activeLetters.length; i++) {
      const item = this.activeLetters[i];
      if (!item.alive) continue;

      if (item.entranceT < 1) {
        // Never reveal gameplay word until the HomeHero centerpiece has cleared frame (prevents interpenetration)
        if (!this.showcaseMode && this.heroExitT < 0.92 && !item.mesh.visible) {
          continue;
        }
        const entrySpeed = this.launchTimer < 1 ? 1.85 : 5.2;
        item.entranceT = Math.min(1, item.entranceT + dt * entrySpeed);
        if (item.entranceT > 0) {
          item.mesh.visible = true;
          item.shadowDisc.visible = true;
          const t = item.entranceT;
          const ease = 1 - Math.pow(1 - t, 3);
          const overshoot =
            t < 0.7 ? ease : 1 + Math.sin((t - 0.7) * Math.PI * 4) * 0.065 * (1 - t);
          item.mesh.position.y = THREE.MathUtils.lerp(item.startY, 0, ease);
          item.mesh.scale.setScalar(THREE.MathUtils.lerp(item.startScale, 1, overshoot));
          item.shadowDisc.scale.y = THREE.MathUtils.lerp(0.55, 1, ease);
        }
      } else {
        const isCurrent = !this.showcaseMode && i === this.activeLetterIndex;
        const hoverY = isCurrent
          ? 0.1 + Math.sin(this.hoverClock * 7) * 0.045
          : this.showcaseMode
            ? Math.sin(this.hoverClock * 1.8 + i * 0.4) * 0.06
            : 0;
        item.mesh.position.y = hoverY;
        item.mesh.position.x = item.localX + recoilOffset;
        item.mesh.scale.setScalar(isCurrent ? 1.04 : 1.0);
      }

      if (this.flashActive) {
        item.material.color.setHex(0xffffff);
        item.material.emissive.setHex(0xffffff);
        item.material.emissiveIntensity = 0.9;
      } else if (this.errorRecoil > 0.25) {
        item.material.color.setHex(0x3a1416);
        item.material.emissive.setHex(0xff141e);
        item.material.emissiveIntensity = 0.45 * this.errorRecoil;
      } else if (!this.showcaseMode && i === this.activeLetterIndex) {
        item.material.color.setHex(themeMeta.letterColor);
        item.material.emissive.setHex(themeMeta.letterEmissiveHint);
        item.material.emissiveIntensity = 0.14 + Math.sin(this.hoverClock * 7) * 0.05;
      } else {
        item.material.color.setHex(themeMeta.letterColor);
        item.material.emissive.setHex(0x000000);
        item.material.emissiveIntensity = 0;
      }
    }

    // 4. Impact light decay
    if (this.impactLightIntensity > 0.01) {
      this.impactLightIntensity *= Math.exp(-14 * dt);
      this.impactLight.intensity = this.impactLightIntensity;
    } else {
      this.impactLight.intensity = 0;
    }

    // 5. Camera trauma shake
    if (this.screenShakeEnabled && this.trauma > 0.001) {
      this.trauma = Math.max(0, this.trauma - dt * 2.6);
      const shake = this.trauma * this.trauma;
      this.camera.position.set(
        this.baseCamPos.x + swayX + (Math.random() - 0.5) * 0.42 * shake,
        this.baseCamPos.y + (Math.random() - 0.5) * 0.36 * shake,
        this.baseCamPos.z + (Math.random() - 0.5) * 0.25 * shake,
      );
      this.camera.lookAt(
        this.baseCamLook.x + (Math.random() - 0.5) * 0.14 * shake,
        this.baseCamLook.y + (Math.random() - 0.5) * 0.14 * shake,
        this.baseCamLook.z,
      );
    } else {
      this.trauma = 0;
      this.camera.position.set(
        this.baseCamPos.x + swayX,
        this.baseCamPos.y,
        this.baseCamPos.z,
      );
      this.camera.lookAt(this.baseCamLook);
    }

    this.worldEnv.update(dt);
    if (this.homeHero.root.visible) {
      this.homeHero.update(dt);
    }
    if (this.keyboard.root.visible) {
      this.keyboard.update(dt);
    }
    if (this.particlesEnabled) {
      this.particles.update(dt);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    this.worldEnv.dispose();
    this.homeHero.dispose();
    this.keyboard.dispose();
    this.particles.dispose();

    for (const cached of this.letterCache.values()) {
      cached.geometry.dispose();
      for (const s of cached.shards) s.geometry.dispose();
    }
    this.letterCache.clear();

    for (const item of this.activeLetters) {
      item.material.dispose();
    }
    this.floorMaterial.dispose();
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.shadowDiscMat.map?.dispose();
    this.shadowDiscMat.dispose();
    this.shadowDiscGeo.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
