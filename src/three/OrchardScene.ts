import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SSAOPass } from "three/examples/jsm/postprocessing/SSAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  COLS,
  ROWS,
  SPACING_X,
  SPACING_Z,
  TREES,
  getFarmTrees,
  type TreeSpec,
  type TreeStateFull,
  type SeasonId,
  type LocationId,
  type WeatherId,
  LOCATIONS,
  SEASONS,
} from "../data/farm";
import soilUrl from "../../public/images/soil.jpg";

export type Preset = "dashboard" | "topdown" | "zoneC" | "pad";

export interface SceneHandlers {
  onScanProgress?: (n: number) => void;
  onScanDone?: () => void;
  onSprayTree?: (id: string) => void;
  onSprayDone?: () => void;
  onSelectTree?: (id: string) => void;
  onIntroDone?: () => void;
  onTimeChange?: (t: number) => void;
}

interface Flash {
  mesh: THREE.Mesh;
  t: number;
  color: THREE.Color;
}

const TMP_A = new THREE.Vector3();
const TMP_B = new THREE.Vector3();

interface Mission {
  kind: "scan" | "spray";
  waypoints: THREE.Vector3[];
  idx: number;
  dwell: number;
  timer: number;
  speed: number;
  onArrive: (i: number) => void;
  onDone: () => void;
}

const STATE_COLOR: Record<string, string> = {
  healthy: "#66c47a",
  stress: "#e9b23c",
  disease: "#e2503c",
};

function canopyGeometry(seed: number) {
  const g = new THREE.IcosahedronGeometry(2.75, 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 1.6 + seed) *
      Math.cos(v.y * 1.9 + seed * 0.7) *
      Math.sin(v.z * 1.3 + seed * 1.4);
    v.multiplyScalar(1 + n * 0.14);
    pos.setXYZ(i, v.x, v.y * 0.88, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function citrusLeafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.32, 0.2, -0.42, 0.82, 0, 1.34);
  shape.bezierCurveTo(0.42, 0.82, 0.32, 0.2, 0, 0);
  return new THREE.ShapeGeometry(shape, 8);
}

function barkMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, "#4e3525");
  g.addColorStop(0.24, "#8a6040");
  g.addColorStop(0.48, "#62432d");
  g.addColorStop(0.74, "#9b704d");
  g.addColorStop(1, "#513824");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 128;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(30,18,12,.42)" : "rgba(221,179,123,.20)";
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.random() * 10 - 5, 85, x + Math.random() * 9 - 4, 165, x + Math.random() * 9 - 4, 256);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((m) => m.dispose());
    }
  });
}

function cloudTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 22; i++) {
    const x = 30 + Math.random() * 196;
    const y = 45 + Math.random() * 45;
    const r = 22 + Math.random() * 42;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,252,246,0.85)");
    g.addColorStop(1, "rgba(255,252,246,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

export class OrchardScene {
  private container: HTMLElement;
  private handlers: SceneHandlers;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private raf = 0;
  private disposed = false;

  private trees = new Map<
    string,
    {
      group: THREE.Group;
      canopy: THREE.Group;
      spec: TreeSpec;
      fruits: THREE.Mesh[];
      blossoms: THREE.Mesh[];
      canopyMeshes: THREE.Mesh[];
      leafLod: THREE.InstancedMesh;
      leafHigh: THREE.InstancedMesh;
      roots: THREE.Group;
      pestBadge?: THREE.Group;
    }
  >();

  private flashes: Flash[] = [];

  // Upgraded Hexacopter Drone
  private drone = new THREE.Group();
  private rotors: THREE.Mesh[] = [];
  private tankGaugeMesh!: THREE.Mesh;
  private sprayNozzles: THREE.Mesh[] = [];
  private beam!: THREE.Mesh;
  private groundRing!: THREE.Mesh;
  private sprayRadiusRing!: THREE.Mesh;
  private mist!: THREE.Points;
  private mistLife: number[] = [];
  private mission: Mission | null = null;
  private followDrone = false;

  // Environment & Atmosphere
  private skyMesh!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private moonMesh!: THREE.Mesh;
  private starsParticles!: THREE.Points;
  private groundMesh!: THREE.Mesh;
  private fieldGroup = new THREE.Group();
  private grass!: THREE.InstancedMesh;
  private hills: THREE.Mesh[] = [];
  private clouds: THREE.Mesh[] = [];
  private birds: THREE.Group[] = [];
  private anemometer!: THREE.Group;
  private dripMats: THREE.MeshStandardMaterial[] = [];
  private heatmap!: THREE.Mesh;
  private heatCtx!: CanvasRenderingContext2D;
  private heatTex!: THREE.CanvasTexture;
  private moistureAnim = 1;
  private irrigating = false;

  // Rain & Wetness
  private rainParticles!: THREE.Points;
  private puddles: THREE.Mesh[] = [];

  // Day/Night & Weather state
  private timeOfDay = 0.38; // 0 = dawn 6am, 0.25 = noon, 0.5 = dusk 6pm, 0.75 = midnight
  private dayNightAuto = true;
  private weather: WeatherId = "clear";
  public season: SeasonId = "ambia";
  public location: LocationId = "nagpur";
  private farmTreeSpecs: TreeSpec[] = TREES;
  private farmCols = COLS;
  private farmRows = ROWS;
  private farmSpacingX = SPACING_X;
  private farmSpacingZ = SPACING_Z;
  private farmSlope = 0;
  private barkTexture: THREE.Texture | null = null;
  private timeUiAccumulator = 0;
  private fogDensityBase = 0.0022;
  private topDownActive = false;

  private camTween: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    tFrom: THREE.Vector3;
    tTo: THREE.Vector3;
    t: number;
    dur: number;
  } | null = null;

  private intro = true;
  private introT = 0;
  private reduced = false;
  private elapsed = 0;

  constructor(container: HTMLElement, handlers: SceneHandlers = {}, location: LocationId = "nagpur") {
    this.container = container;
    this.handlers = handlers;
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.configureLocation(location);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xdcbf9c, this.fogDensityBase);

    this.camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || 1280) / (container.clientHeight || 720),
      0.5,
      1200
    );
    const introStart = this.introPreset().from;
    this.camera.position.copy(introStart.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.target.copy(introStart.target);
    this.controls.maxPolarAngle = Math.PI * 0.475;
    this.controls.minDistance = 22;
    this.controls.maxDistance = 260;
    this.controls.enabled = false;

    this.barkTexture = barkMap();

    this.buildSky();
    this.buildLights();
    this.buildGround();
    this.buildField();
    this.setSeason(this.season);
    this.buildStructures();
    this.buildHexacopterDrone();
    this.buildAtmosphere();
    this.buildRainSystem();

    // Screen-space ambient occlusion and restrained highlight bloom complete the cinematic render path.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const ao = new SSAOPass(this.scene, this.camera, container.clientWidth || 1280, container.clientHeight || 720);
    ao.kernelRadius = 5;
    ao.minDistance = 0.004;
    ao.maxDistance = 0.12;
    this.composer.addPass(ao);
    this.composer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(container.clientWidth || 1280, container.clientHeight || 720),
        0.18,
        0.24,
        0.86
      )
    );

    window.addEventListener("resize", this.onResize);
    this.renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.addEventListener("pointerup", this.onPointerUp);
  }

  private configureLocation(location: LocationId) {
    const farm = LOCATIONS[location];
    this.location = location;
    this.farmTreeSpecs = getFarmTrees(location);
    this.farmCols = farm.columns;
    this.farmRows = farm.rows;
    this.farmSpacingX = farm.spacingX;
    this.farmSpacingZ = farm.spacingZ;
    this.farmSlope = farm.slope;
    this.season = farm.seasonDefault;
  }

  private worldPosition(tree: Pick<TreeSpec, "row" | "col">) {
    const x = (tree.col - (this.farmCols - 1) / 2) * this.farmSpacingX;
    const z = (tree.row - (this.farmRows - 1) / 2) * this.farmSpacingZ;
    return { x, z };
  }

  private groundHeight(x: number, _z: number) {
    return x * this.farmSlope;
  }

  /** Diagonal span of the current farm's tree grid — used to frame the camera regardless of layout. */
  private farmDiagonal() {
    const width = this.farmCols * this.farmSpacingX;
    const depth = this.farmRows * this.farmSpacingZ;
    return Math.sqrt(width * width + depth * depth);
  }

  private dashboardPreset() {
    const diag = this.farmDiagonal();
    return {
      pos: new THREE.Vector3(diag * 0.894, diag * 0.447, diag * 0.867),
      target: new THREE.Vector3(0, 5, 0),
    };
  }

  private topdownPreset() {
    const diag = this.farmDiagonal();
    return {
      pos: new THREE.Vector3(0.1, diag * 1.82, 0.6),
      target: new THREE.Vector3(0, 0, 0),
    };
  }

  private zoneCPreset() {
    const diag = this.farmDiagonal();
    return {
      pos: new THREE.Vector3(diag * 0.352, diag * 0.285, diag * 0.434),
      target: new THREE.Vector3(diag * 0.23, 5, diag * 0.027),
    };
  }

  private padPreset() {
    return { pos: new THREE.Vector3(-70, 19, 70), target: new THREE.Vector3(-52, 6, 42) };
  }

  /** Wide establishing shot the intro animation lerps in from, scaled to whichever farm is loaded. */
  private introPreset() {
    const diag = this.farmDiagonal();
    const end = this.dashboardPreset();
    return {
      from: { pos: new THREE.Vector3(diag * 1.79, diag * 1.03, diag * 2.06), target: new THREE.Vector3(-4, 2, -7) },
      to: end,
    };
  }

  /** Dampens atmospheric haze sharply in the top-down map view so the parcel reads clearly. */
  private applyFogDensity() {
    const fog = this.scene.fog as THREE.FogExp2;
    if (!fog) return;
    fog.density = this.fogDensityBase * (this.topDownActive ? 0.1 : 1);
  }

  private buildGrass() {
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.08, 0);
    bladeShape.quadraticCurveTo(-0.02, 0.42, 0.08, 0.78);
    bladeShape.lineTo(0.13, 0.02);
    bladeShape.closePath();
    const bladeGeo = new THREE.ShapeGeometry(bladeShape);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0x718044,
      roughness: 0.9,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    const count = this.location === "wardha" ? 520 : this.location === "yavatmal" ? 1450 : 720;
    this.grass = new THREE.InstancedMesh(bladeGeo, bladeMat, count);
    this.grass.castShadow = false;
    this.grass.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const palette = [0x56693c, 0x788647, 0x465d37, 0x8c9254];
    const fieldX = this.farmCols * this.farmSpacingX;
    const fieldZ = this.farmRows * this.farmSpacingZ;
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * fieldX;
      const z = (Math.random() - 0.5) * fieldZ;
      dummy.position.set(x, this.groundHeight(x, z) + 0.08, z);
      dummy.rotation.y = Math.random() * Math.PI;
      const s = 0.38 + Math.random() * 0.9;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      this.grass.setMatrixAt(i, dummy.matrix);
      this.grass.setColorAt(i, new THREE.Color(palette[Math.floor(Math.random() * palette.length)]));
    }
    this.fieldGroup.add(this.grass);
  }

  /* ---------------- construction ---------------- */

  private buildSky() {
    const geo = new THREE.SphereGeometry(650, 36, 20);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        top: { value: new THREE.Color("#2c6ba6") },
        mid: { value: new THREE.Color("#8dc0e2") },
        bottom: { value: new THREE.Color("#f4cb96") },
        sunPos: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
        nightMix: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vP;
        void main(){
          vP = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 top;
        uniform vec3 mid;
        uniform vec3 bottom;
        uniform float nightMix;
        varying vec3 vP;
        void main(){
          float h = normalize(vP).y;
          vec3 c = mix(bottom, mid, smoothstep(-0.06, 0.30, h));
          c = mix(c, top, smoothstep(0.26, 0.9, h));
          // Night desaturation and deepening
          c = mix(c, vec3(0.015, 0.035, 0.08), nightMix * 0.85);
          gl_FragColor = vec4(c, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(geo, this.skyMat);
    this.scene.add(this.skyMesh);

    // Starfield for night cycle
    const starCount = 650;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 620;
      const sinPhi = Math.sin(phi);
      starPos[i * 3] = r * sinPhi * Math.cos(theta);
      starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 20;
      starPos[i * 3 + 2] = r * sinPhi * Math.sin(theta);
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.starsParticles = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 2.2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.scene.add(this.starsParticles);

    // Moon
    const moonGeo = new THREE.SphereGeometry(14, 16, 16);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xf4f0db,
      transparent: true,
      opacity: 0.8,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.set(-280, 240, -180);
    this.moonMesh.visible = false;
    this.scene.add(this.moonMesh);
  }

  private buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xa9cbe4, 0x9c6a44, 1.15);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd2a1, 2.6);
    this.sunLight.position.set(88, 46, -70);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 96;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 340;
    this.sunLight.shadow.bias = -0.0009;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
  }

  private buildGround() {
    const loader = new THREE.TextureLoader();
    const soil = loader.load(soilUrl);
    soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
    soil.repeat.set(26, 26);
    soil.colorSpace = THREE.SRGBColorSpace;
    soil.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const geo = new THREE.PlaneGeometry(480, 480);
    const mat = new THREE.MeshStandardMaterial({
      map: soil,
      color: new THREE.Color(LOCATIONS[this.location].soilHue),
      roughness: 0.96,
      metalness: 0.02,
    });
    this.groundMesh = new THREE.Mesh(geo, mat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Distant Vidarbha hills, tinted to match the active location on first paint
    const hillBase = new THREE.Color(LOCATIONS[this.location].hillsColor);
    const hillMat = new THREE.MeshStandardMaterial({
      color: hillBase.clone(),
      roughness: 1,
      flatShading: true,
    });
    const hillMat2 = new THREE.MeshStandardMaterial({
      color: hillBase.clone().offsetHSL(0, -0.05, 0.08),
      roughness: 1,
      flatShading: true,
    });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2 + 0.2;
      const rad = 250 + (i % 4) * 26;
      const h = 28 + ((i * 7) % 32);
      const m = new THREE.Mesh(
        new THREE.ConeGeometry(64 + (i % 3) * 18, h, 7),
        i % 2 ? hillMat : hillMat2
      );
      m.position.set(Math.cos(ang) * rad, h / 2 - 4, Math.sin(ang) * rad);
      m.rotation.y = i * 0.9;
      this.scene.add(m);
      this.hills.push(m);
    }

    // Reflective rain puddles (visible during monsoon rain)
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x3d4f42,
      roughness: 0.08,
      metalness: 0.88,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const puddleSpots = [
      [12, 14, 5.2, 3.8],
      [-18, -12, 6.4, 4.2],
      [-32, 28, 4.5, 3.2],
      [28, -24, 7.1, 4.8],
      [4, -36, 5.8, 3.6],
    ];
    for (const [px, pz, rx, rz] of puddleSpots) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(rx, rz), puddleMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(px, 0.04, pz);
      this.scene.add(p);
      this.puddles.push(p);
    }
  }

  private buildField() {
    this.fieldGroup = new THREE.Group();
    this.fieldGroup.name = "FarmParcel";
    this.scene.add(this.fieldGroup);
    this.trees.clear();
    this.dripMats = [];

    const zoneColor: Record<string, THREE.Color> = {
      A: new THREE.Color("#6ec97f"),
      B: new THREE.Color("#e9b23c"),
      C: new THREE.Color("#e2503c"),
      D: new THREE.Color("#6ec97f"),
    };

    const cellGeo = new THREE.PlaneGeometry(this.farmSpacingX - 1.1, this.farmSpacingZ - 1.1);
    const zoneLetterCanvas: Record<string, HTMLCanvasElement> = {};

    for (const t of this.farmTreeSpecs) {
      const { x, z } = this.worldPosition(t);
      const marker = new THREE.Mesh(
        cellGeo,
        new THREE.MeshBasicMaterial({
          color: zoneColor[t.zone],
          transparent: true,
          opacity: 0.085,
          depthWrite: false,
        })
      );
      marker.rotation.x = -Math.PI / 2;
      marker.position.set(x, 0.035, z);
      this.fieldGroup.add(marker);

      this.buildTree(t, x, z);

      if (!zoneLetterCanvas[t.zone]) {
        const c = document.createElement("canvas");
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext("2d")!;
        ctx.clearRect(0, 0, 128, 128);
        ctx.fillStyle = "rgba(255,255,255,0.10)";
        ctx.beginPath();
        ctx.arc(64, 64, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.72)";
        ctx.font = "700 84px 'IBM Plex Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(t.zone, 64, 68);
        zoneLetterCanvas[t.zone] = c;
      }
    }

    // zone letters on ground
    const centers: Record<string, { x: number; z: number }> = {};
    for (const t of this.farmTreeSpecs) {
      const { x, z } = this.worldPosition(t);
      const c = centers[t.zone] ?? (centers[t.zone] = { x: 0, z: 0 });
      c.x += x;
      c.z += z;
    }
    const counts: Record<string, number> = {};
    for (const t of this.farmTreeSpecs) counts[t.zone] = (counts[t.zone] ?? 0) + 1;
    for (const z of Object.keys(centers)) {
      const c = centers[z];
      const canvas = zoneLetterCanvas[z];
      const tex = new THREE.CanvasTexture(canvas);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(this.farmSpacingX * 1.2, this.farmSpacingZ * 1.2),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(c.x / counts[z], 0.06, c.z / counts[z]);
      this.fieldGroup.add(m);
    }

    // drip lines
    const dripGeo = new THREE.CylinderGeometry(0.11, 0.11, this.farmCols * this.farmSpacingX + 6, 7);
    for (let r = 0; r < this.farmRows; r++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x24352b,
        roughness: 0.6,
        emissive: new THREE.Color("#2f7fd0"),
        emissiveIntensity: 0,
      });
      const line = new THREE.Mesh(dripGeo, mat);
      line.rotation.z = Math.PI / 2;
      line.position.set(0, this.groundHeight(0, (r - (this.farmRows - 1) / 2) * this.farmSpacingZ) + 0.12, (r - (this.farmRows - 1) / 2) * this.farmSpacingZ + this.farmSpacingZ / 2);
      this.fieldGroup.add(line);
      this.dripMats.push(mat);
    }

    const feedGeo = new THREE.CylinderGeometry(0.22, 0.22, this.farmRows * this.farmSpacingZ + 8, 8);
    const feed = new THREE.Mesh(
      feedGeo,
      new THREE.MeshStandardMaterial({ color: 0x2b3d33, roughness: 0.55 })
    );
    feed.rotation.x = Math.PI / 2;
    feed.position.set(-((this.farmCols * this.farmSpacingX) / 2) - 4, 0.16, 0);
    this.fieldGroup.add(feed);

    // Heatmap
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 192;
    this.heatCtx = c.getContext("2d")!;
    this.heatTex = new THREE.CanvasTexture(c);
    this.heatTex.colorSpace = THREE.SRGBColorSpace;
    this.drawHeatmap(1);
    this.heatmap = new THREE.Mesh(
      new THREE.PlaneGeometry(this.farmCols * this.farmSpacingX + 6, this.farmRows * this.farmSpacingZ + 6),
      new THREE.MeshBasicMaterial({
        map: this.heatTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.heatmap.rotation.x = -Math.PI / 2;
    this.heatmap.position.y = 0.05;
    this.fieldGroup.add(this.heatmap);

    // IoT soil sensor stakes
    const stakeGeo = new THREE.CylinderGeometry(0.12, 0.12, 1.35, 8);
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0xf2f0e9, roughness: 0.55 });
    const capGeo = new THREE.SphereGeometry(0.2, 10, 8);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.35,
    });
    const sensorTrees = this.farmTreeSpecs.filter((_, i) => i % Math.max(1, Math.floor(this.farmTreeSpecs.length / 8)) === 0).slice(0, 8);
    for (const tree of sensorTrees) {
      const { x, z } = this.worldPosition(tree);
      const s = new THREE.Mesh(stakeGeo, stakeMat);
      s.position.set(x, 0.7, z);
      s.castShadow = true;
      this.fieldGroup.add(s);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.set(x, 1.42, z);
      this.fieldGroup.add(cap);
    }

    // Thousands of individually-instanced grass blades add scale without a large draw-call cost.
    this.buildGrass();
  }

  private buildTree(spec: TreeSpec, x: number, z: number) {
    const group = new THREE.Group();
    group.position.set(x, this.groundHeight(x, z), z);

    const trunkMat = new THREE.MeshStandardMaterial({
      color: spec.state === "stress" ? 0x8a5b36 : 0xffffff,
      map: this.barkTexture ?? undefined,
      roughness: 0.92,
      bumpMap: this.barkTexture ?? undefined,
      bumpScale: 0.055,
    });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.58, 4.3, 8), trunkMat);
    trunk.position.y = 2.15;
    trunk.castShadow = true;
    group.add(trunk);

    // Exposed lateral roots anchor the tree into the soil profile.
    const roots = new THREE.Group();
    const rootMat = new THREE.MeshStandardMaterial({ color: 0x755137, roughness: 1, map: this.barkTexture ?? undefined });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + spec.col * 0.37;
      const length = 1.6 + (i % 3) * 0.35;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.24, length, 6), rootMat);
      root.position.set(Math.cos(a) * length * 0.38, 0.12, Math.sin(a) * length * 0.38);
      root.rotation.z = Math.sin(a) * 0.92;
      root.rotation.x = Math.cos(a) * 0.92;
      root.castShadow = true;
      roots.add(root);
    }
    group.add(roots);

    const canopy = new THREE.Group();
    canopy.position.y = 5.1;

    const color =
      spec.state === "healthy" ? 0x2f6b34 : spec.state === "stress" ? 0x9aa63a : 0x87702c;
    const canopyMat = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: false,
    });

    const positions: [number, number, number][] = [
      [0, 0.3, 0],
      [-1.9, -0.5, 1.1],
      [1.9, -0.35, -1.0],
    ];
    const canopyMeshes: THREE.Mesh[] = [];
    positions.forEach((p, i) => {
      const m = new THREE.Mesh(canopyGeometry(i * 1.7 + (spec.row + spec.col)), canopyMat);
      m.position.set(p[0], p[1], p[2]);
      m.scale.setScalar(0.86 + ((spec.row * 3 + spec.col + i) % 5) * 0.05);
      m.castShadow = true;
      m.receiveShadow = true;
      canopy.add(m);
      canopyMeshes.push(m);
    });

    // Leaf LOD tiers: close-range views resolve individual citrus leaves, distant views stay light.
    const leafGeo = citrusLeafGeometry();
    const leafColor = spec.state === "healthy" ? 0x2e713b : spec.state === "stress" ? 0xc1ad38 : 0x91823b;
    const leafMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.69,
      metalness: 0.015,
      side: THREE.DoubleSide,
      vertexColors: true,
    });
    const leafLod = new THREE.InstancedMesh(leafGeo, leafMaterial, 24);
    const leafHigh = new THREE.InstancedMesh(leafGeo, leafMaterial, 64);
    const dummy = new THREE.Object3D();
    let seed = (spec.row + 1) * 92821 + (spec.col + 11) * 37931;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const setLeaves = (mesh: THREE.InstancedMesh) => {
      for (let i = 0; i < mesh.count; i++) {
        const angle = rnd() * Math.PI * 2;
        const radius = 1.15 + rnd() * 2.4;
        dummy.position.set(Math.cos(angle) * radius, -1.15 + rnd() * 2.9, Math.sin(angle) * radius * 0.78);
        dummy.rotation.set((rnd() - 0.5) * 1.6, angle + (rnd() - 0.5), (rnd() - 0.5) * 2.4);
        const leafScale = 0.43 + rnd() * 0.52;
        dummy.scale.set(leafScale, leafScale, leafScale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        let c = leafColor;
        if (spec.state === "stress" && i % 4 === 0) c = 0xd4bb43;
        if (spec.state === "disease" && i % 5 === 0) c = 0x7f6530;
        mesh.setColorAt(i, new THREE.Color(c));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    };
    setLeaves(leafLod);
    setLeaves(leafHigh);
    leafLod.visible = false;
    leafHigh.visible = false;
    canopy.add(leafLod, leafHigh);

    // Oranges (Fruits)
    const fruitCount = spec.state === "healthy" ? 6 : spec.state === "stress" ? 3 : 2;
    const fruitGeo = new THREE.SphereGeometry(0.36, 10, 8);
    const fruitMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
      metalness: 0.04,
    });
    const fruits: THREE.Mesh[] = [];
    for (let i = 0; i < fruitCount; i++) {
      const a = (i / fruitCount) * Math.PI * 2 + spec.col;
      const r = 2.2 + ((i + spec.row) % 3) * 0.32;
      const f = new THREE.Mesh(fruitGeo, fruitMat);
      f.position.set(Math.cos(a) * r, -0.4 + Math.sin(a * 1.7) * 1.35, Math.sin(a) * r * 0.86);
      f.castShadow = true;
      canopy.add(f);
      fruits.push(f);
    }

    // Blossoms for Ambia Bahar flowering state
    const blossomGeo = new THREE.SphereGeometry(0.18, 6, 6);
    const blossomMat = new THREE.MeshStandardMaterial({
      color: 0xfffaf0,
      roughness: 0.3,
    });
    const blossoms: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.35 + spec.row;
      const bl = new THREE.Mesh(blossomGeo, blossomMat);
      bl.position.set(Math.cos(a) * 2.4, 0.4 + Math.sin(a * 2.2) * 1.1, Math.sin(a) * 2.3);
      canopy.add(bl);
      blossoms.push(bl);
    }

    if (spec.state === "disease") {
      const lesionMat = new THREE.MeshStandardMaterial({ color: 0x4b3312, roughness: 1 });
      for (let i = 0; i < 7; i++) {
        const a = i * 1.9 + spec.col;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), lesionMat);
        l.position.set(Math.cos(a) * 2.3, -0.2 + Math.sin(a * 2.1) * 1.4, Math.sin(a) * 2.1);
        l.scale.setScalar(0.7 + (i % 3) * 0.25);
        canopy.add(l);
      }
    }

    // Pest badge if mapped
    let pestBadge: THREE.Group | undefined;
    if (spec.pest) {
      pestBadge = new THREE.Group();
      pestBadge.position.set(0, 3.2, 0);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.85, 20),
        new THREE.MeshBasicMaterial({
          color: spec.pest === "leaf_miner" ? 0xf97316 : 0xe2503c,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      pestBadge.add(ring);

      const iconCanvas = document.createElement("canvas");
      iconCanvas.width = 64;
      iconCanvas.height = 64;
      const ictx = iconCanvas.getContext("2d")!;
      ictx.font = "42px sans-serif";
      ictx.textAlign = "center";
      ictx.textBaseline = "middle";
      ictx.fillText(spec.pest === "leaf_miner" ? "🐛" : "🦟", 32, 34);

      const iconMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 1.6),
        new THREE.MeshBasicMaterial({
          map: new THREE.CanvasTexture(iconCanvas),
          transparent: true,
          side: THREE.DoubleSide,
        })
      );
      iconMesh.position.y = 0.9;
      pestBadge.add(iconMesh);
      pestBadge.visible = false;
      canopy.add(pestBadge);
    }

    if (spec.state === "stress") canopy.scale.set(1, 0.9, 1);
    if (spec.state === "disease") canopy.scale.set(0.94, 0.84, 0.94);

    group.add(canopy);

    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(3.6, 8, 6),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.y = 5.1;
    hit.userData.treeId = spec.id;
    group.add(hit);

    this.fieldGroup.add(group);
    this.trees.set(spec.id, { group, canopy, spec, fruits, blossoms, canopyMeshes, leafLod, leafHigh, roots, pestBadge });
  }

  private buildStructures() {
    // Farmhouse shed
    const shed = new THREE.Group();
    shed.position.set(-58, 0, -44);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(15, 6.4, 10),
      new THREE.MeshStandardMaterial({ color: 0xe6d9bf, roughness: 0.9 })
    );
    wall.position.y = 3.2;
    wall.castShadow = true;
    wall.receiveShadow = true;
    shed.add(wall);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x9c4a2e, roughness: 0.82 });
    const roofA = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.55, 6.4), roofMat);
    roofA.position.set(0, 7.15, -2.5);
    roofA.rotation.x = 0.42;
    roofA.castShadow = true;
    shed.add(roofA);
    const roofB = roofA.clone();
    roofB.position.z = 2.5;
    roofB.rotation.x = -0.42;
    shed.add(roofB);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(3, 4, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.85 })
    );
    door.position.set(-2.4, 2, 5.1);
    shed.add(door);
    this.scene.add(shed);

    // Weather station
    const ws = new THREE.Group();
    ws.position.set(52, 0, -42);
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0xd9d9d2,
      roughness: 0.5,
      metalness: 0.35,
    });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 13, 10), poleMat);
    pole.position.y = 6.5;
    pole.castShadow = true;
    ws.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(5, 0.22, 0.22), poleMat);
    arm.position.y = 11.4;
    ws.add(arm);
    this.anemometer = new THREE.Group();
    this.anemometer.position.set(0, 12.4, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.2, 8), poleMat);
    this.anemometer.add(hub);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const cup = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 10, 8, 0, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xf2f0e9, roughness: 0.6, side: THREE.DoubleSide })
      );
      cup.position.set(Math.cos(a) * 1.5, 0.45, Math.sin(a) * 1.5);
      cup.rotation.y = -a;
      this.anemometer.add(cup);
    }
    ws.add(this.anemometer);
    this.scene.add(ws);

    // Drone landing pad
    const pad = new THREE.Group();
    pad.position.set(-52, 0, 42);
    const padMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(7, 7, 0.22, 40),
      new THREE.MeshStandardMaterial({ color: 0x2c322c, roughness: 0.85 })
    );
    padMesh.position.y = 0.11;
    padMesh.receiveShadow = true;
    pad.add(padMesh);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(5.4, 0.22, 8, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xf97316,
        emissiveIntensity: 0.45,
        roughness: 0.5,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.25;
    pad.add(ring);
    this.scene.add(pad);
  }

  /* ---------------- Upgraded Hexacopter Drone ---------------- */

  private buildHexacopterDrone() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x222629,
      roughness: 0.42,
      metalness: 0.5,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.4,
      metalness: 0.25,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x181a1b,
      roughness: 0.35,
      metalness: 0.6,
    });

    // Central Hexacopter Core Body
    const core = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.65, 6), bodyMat);
    core.position.y = 1.6;
    core.castShadow = true;
    this.drone.add(core);

    const topLid = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.35, 6), accentMat);
    topLid.position.y = 1.95;
    this.drone.add(topLid);

    // Chemical Tank with Visual Level Gauge
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 1.2, 16),
      new THREE.MeshStandardMaterial({
        color: 0xd4e2dc,
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: 0.7,
      })
    );
    tank.position.y = 0.85;
    this.drone.add(tank);

    // Tank liquid level gauge
    this.tankGaugeMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 1.1, 16),
      new THREE.MeshStandardMaterial({
        color: 0x2e8fd0,
        emissive: 0x2e8fd0,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.85,
      })
    );
    this.tankGaugeMesh.position.y = 0.85;
    this.drone.add(this.tankGaugeMesh);

    // 6 Hexacopter Arms + Motors + Rotors
    const armGeo = new THREE.BoxGeometry(3.6, 0.18, 0.24);
    const rotorGeo = new THREE.CylinderGeometry(1.25, 1.25, 0.045, 24);
    const rotorMat = new THREE.MeshBasicMaterial({
      color: 0x1f2428,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const arm = new THREE.Mesh(armGeo, carbonMat);
      arm.position.set(Math.cos(a) * 1.35, 1.6, Math.sin(a) * 1.35);
      arm.rotation.y = -a;
      this.drone.add(arm);

      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.45, 12), bodyMat);
      motor.position.set(Math.cos(a) * 2.9, 1.75, Math.sin(a) * 2.9);
      this.drone.add(motor);

      const rotor = new THREE.Mesh(rotorGeo, rotorMat);
      rotor.position.set(Math.cos(a) * 2.9, 2.05, Math.sin(a) * 2.9);
      this.drone.add(rotor);
      this.rotors.push(rotor);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.035, 0.18), carbonMat);
      blade.position.copy(rotor.position);
      this.drone.add(blade);
      this.rotors.push(blade);
    }

    // Dual Extended Precision Spray Booms (Left & Right)
    const boomGeo = new THREE.CylinderGeometry(0.08, 0.08, 6.2, 8);
    const boomMat = new THREE.MeshStandardMaterial({
      color: 0xdfe6e2,
      roughness: 0.35,
      metalness: 0.4,
    });

    const leftBoom = new THREE.Mesh(boomGeo, boomMat);
    leftBoom.rotation.z = Math.PI / 2;
    leftBoom.position.set(0, 0.35, 1.2);
    this.drone.add(leftBoom);

    const rightBoom = new THREE.Mesh(boomGeo, boomMat);
    rightBoom.rotation.z = Math.PI / 2;
    rightBoom.position.set(0, 0.35, -1.2);
    this.drone.add(rightBoom);

    // 8 Atomizing Spray Nozzles on Booms
    const nozzleGeo = new THREE.ConeGeometry(0.12, 0.32, 8);
    const nozzleMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const nozzleOffsets = [-2.6, -1.3, 1.3, 2.6];
    for (const offset of nozzleOffsets) {
      const n1 = new THREE.Mesh(nozzleGeo, nozzleMat);
      n1.position.set(offset, 0.22, 1.2);
      this.drone.add(n1);
      this.sprayNozzles.push(n1);

      const n2 = new THREE.Mesh(nozzleGeo, nozzleMat);
      n2.position.set(offset, 0.22, -1.2);
      this.drone.add(n2);
      this.sprayNozzles.push(n2);
    }

    // Landing Struts
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.2, 8), bodyMat);
      leg.position.set(Math.cos(a) * 1.6, 0.65, Math.sin(a) * 1.3);
      leg.rotation.z = Math.cos(a) * 0.32;
      leg.rotation.x = -Math.sin(a) * 0.32;
      this.drone.add(leg);
    }

    // Scanning Cone Beam
    this.beam = new THREE.Mesh(
      new THREE.ConeGeometry(3.6, 9.2, 28, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x9fe6ff,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.beam.position.y = -2.8;
    this.beam.rotation.x = Math.PI;
    this.drone.add(this.beam);

    // Scanning Ground Ring
    this.groundRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, 0.12, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0x9fe6ff,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.groundRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.groundRing);

    // Spray Coverage Radius Ring on Ground
    this.sprayRadiusRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.2, 36),
      new THREE.MeshBasicMaterial({
        color: 0x73c2ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sprayRadiusRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.sprayRadiusRing);

    // Dense Spray Mist Particles (Cone Spread)
    const count = 480;
    const positions = new Float32Array(count * 3);
    this.mistLife = new Array(count).fill(0);
    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.mist = new THREE.Points(
      mistGeo,
      new THREE.PointsMaterial({
        color: 0xf2f8fa,
        size: 0.65,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.mist.visible = false;
    this.scene.add(this.mist);

    this.drone.position.set(-52, 0.4, 42);
    this.drone.visible = false;
    this.scene.add(this.drone);
  }

  private buildAtmosphere() {
    const tex = cloudTexture();
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(120, 56),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
          fog: false,
        })
      );
      m.position.set(-260 + i * 62, 78 + (i % 3) * 22, -200 + (i % 4) * 110);
      m.rotation.x = -Math.PI / 2.35;
      this.scene.add(m);
      this.clouds.push(m);
    }

    const birdMat = new THREE.MeshBasicMaterial({ color: 0x2c3230, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const wingGeo = new THREE.PlaneGeometry(2.6, 0.5);
      const l = new THREE.Mesh(wingGeo, birdMat);
      l.position.x = -1.25;
      l.rotation.z = 0.32;
      g.add(l);
      const r = new THREE.Mesh(wingGeo, birdMat);
      r.position.x = 1.25;
      r.rotation.z = -0.32;
      g.add(r);
      g.position.set(-160 + i * 30, 42 + i * 7, -120 + i * 45);
      g.userData.speed = 5 + i * 1.3;
      g.userData.phase = i * 1.3;
      this.scene.add(g);
      this.birds.push(g);
    }
  }

  private buildRainSystem() {
    const rainCount = 1400;
    const rainGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      positions[i * 3] = -90 + Math.random() * 180;
      positions[i * 3 + 1] = Math.random() * 95;
      positions[i * 3 + 2] = -90 + Math.random() * 180;
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.rainParticles = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        color: 0xbdd7ee,
        size: 0.45,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.scene.add(this.rainParticles);
  }

  private drawHeatmap(anim: number) {
    const ctx = this.heatCtx;
    const w = 256;
    const h = 192;
    ctx.clearRect(0, 0, w, h);
    ctx.filter = "blur(10px)";
    for (const t of this.farmTreeSpecs) {
      const cx = ((t.col + 0.5) / this.farmCols) * w;
      const cy = ((t.row + 0.5) / this.farmRows) * h;
      const dry = t.zone === "B";
      const from = dry ? [226, 80, 60] : [58, 138, 214];
      const to = dry ? [66, 150, 220] : [58, 138, 214];
      const mix = dry ? anim : 1;
      const col = from.map((v, i) => Math.round(v + (to[i] - v) * mix));
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
      g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},0.92)`);
      g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.filter = "none";
    this.heatTex.needsUpdate = true;
  }

  /* ---------------- interaction ---------------- */

  private downAt = { x: 0, y: 0 };
  private onPointerDown = (e: PointerEvent) => {
    this.downAt = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent) => {
    if (Math.abs(e.clientX - this.downAt.x) > 5 || Math.abs(e.clientY - this.downAt.y) > 5) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(mouse, this.camera);
    const hits = ray.intersectObjects(this.scene.children, true);
    for (const h of hits) {
      const id = h.object.userData?.treeId as string | undefined;
      if (id) {
        this.pulseTree(id);
        this.handlers.onSelectTree?.(id);
        return;
      }
    }
  };

  private onResize = () => {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  };

  /* ---------------- Dynamic Sky & Weather Updates ---------------- */

  public setDayNightMode(auto: boolean) {
    this.dayNightAuto = auto;
  }

  public setTimeOfDay(t: number) {
    this.timeOfDay = t % 1.0;
    this.updateSkyAndLights();
  }

  public setWeather(w: WeatherId) {
    this.weather = w;
    const rainMat = this.rainParticles.material as THREE.PointsMaterial;
    rainMat.opacity = w === "monsoon_rain" ? 0.75 : 0;

    for (const p of this.puddles) {
      const pm = p.material as THREE.MeshStandardMaterial;
      pm.opacity = w === "monsoon_rain" ? 0.85 : 0;
    }

    const soilTint = new THREE.Color(LOCATIONS[this.location].soilHue);
    if (w === "monsoon_rain") soilTint.multiplyScalar(0.62);
    if (w === "heat_wave" && LOCATIONS[this.location].soilKind !== "black") soilTint.multiplyScalar(1.12);
    (this.groundMesh.material as THREE.MeshStandardMaterial).color.copy(soilTint);

    const fog = this.scene.fog as THREE.FogExp2;
    if (w === "heat_wave") {
      fog.color.set(0xe8aa72);
      this.fogDensityBase = 0.0038;
    } else if (w === "morning_fog") {
      fog.color.set(0xcfd9dc);
      this.fogDensityBase = 0.0062;
    } else {
      fog.color.set(0xdcbf9c);
      this.fogDensityBase = 0.0022;
    }
    this.applyFogDensity();

    this.updateSkyAndLights();
  }

  public setSeason(s: SeasonId) {
    this.season = s;
    const info = SEASONS[s];
    for (const t of this.trees.values()) {
      // Scale fruit based on season
      for (const f of t.fruits) {
        f.scale.setScalar(info.fruitScale);
        if (s === "ambia") {
          (f.material as THREE.MeshStandardMaterial).color.set(0xf59e0b); // young yellowish-orange
        } else if (s === "mrig") {
          (f.material as THREE.MeshStandardMaterial).color.set(0xf97316); // vibrant deep orange
        } else {
          (f.material as THREE.MeshStandardMaterial).color.set(0xea580c); // rich mature orange
        }
      }
      // Show blossoms in Ambia Bahar
      for (const bl of t.blossoms) {
        bl.visible = s === "ambia";
      }
      // Canopy tone shift
      for (const cm of t.canopyMeshes) {
        const mat = cm.material as THREE.MeshStandardMaterial;
        mat.color.set(t.spec.state === "healthy" ? info.canopyGreen : mat.color.getHex());
      }
    }
  }

  public setLocation(loc: LocationId) {
    if (this.location === loc) return;
    disposeObject(this.fieldGroup);
    this.scene.remove(this.fieldGroup);
    this.configureLocation(loc);
    const linfo = LOCATIONS[loc];
    (this.groundMesh.material as THREE.MeshStandardMaterial).color.set(linfo.soilHue);
    for (const h of this.hills) {
      (h.material as THREE.MeshStandardMaterial).color.setHex(linfo.hillsColor);
    }
    this.buildField();
    this.setWeather(linfo.defaultWeather);
    this.setSeason(linfo.seasonDefault);
    this.flyTo("dashboard", 1.3);
  }

  /**
   * Push live per-tree state (from the database / latest detections) into the
   * 3D twin. Any tree whose id is present in `states` is recolored to reflect
   * its health, season tint and pest badge; trees not listed keep their current
   * appearance. Call this after detections, sprays or irrigation writes.
   */
  public setTreeStates(states: Record<string, TreeStateFull>) {
    if (!this.trees) return;
    for (const [id, rec] of this.trees) {
      const st = states[id];
      if (!st) continue;
      // Update the spec which drives visual state
      rec.spec.state = st.state;
      rec.spec.confidence = st.diseaseConfidence ?? rec.spec.confidence;
      rec.spec.moisture = st.moisture ?? rec.spec.moisture;
      rec.spec.pest = st.pest ?? rec.spec.pest;
      // TODO: recolor canopy based on new state
    }
  }

  private updateSkyAndLights() {
    const t = this.timeOfDay;
    // 0 = 6am dawn, 0.25 = 12pm noon, 0.5 = 6pm dusk, 0.75 = 12am night
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const sunHeight = Math.cos(sunAngle);
    const sunX = Math.sin(sunAngle) * 110;
    const sunY = Math.max(-10, sunHeight * 95);
    const sunZ = Math.cos(sunAngle) * 90;

    this.sunLight.position.set(sunX, sunY, sunZ);

    const isNight = sunHeight < -0.05;
    const nightFactor = THREE.MathUtils.clamp((-sunHeight + 0.1) * 1.5, 0, 1);

    (this.starsParticles.material as THREE.PointsMaterial).opacity = nightFactor;
    this.moonMesh.visible = isNight;

    if (this.weather === "heat_wave") {
      this.skyMat.uniforms.top.value.set("#d96826");
      this.skyMat.uniforms.mid.value.set("#fca35d");
      this.skyMat.uniforms.bottom.value.set("#ffd59e");
      this.sunLight.color.set(0xff9f55);
      this.sunLight.intensity = 3.4;
      this.hemiLight.color.set(0xf4b182);
    } else if (this.weather === "monsoon_rain") {
      this.skyMat.uniforms.top.value.set("#3e5163");
      this.skyMat.uniforms.mid.value.set("#6b7d8d");
      this.skyMat.uniforms.bottom.value.set("#9aa8b5");
      this.sunLight.color.set(0xa8bccd);
      this.sunLight.intensity = 1.1;
      this.hemiLight.color.set(0x7c8e9f);
    } else if (this.weather === "morning_fog") {
      this.skyMat.uniforms.top.value.set("#5f788a");
      this.skyMat.uniforms.mid.value.set("#a1b5c4");
      this.skyMat.uniforms.bottom.value.set("#dce5eb");
      this.sunLight.color.set(0xf5e6cc);
      this.sunLight.intensity = 1.6;
      this.hemiLight.color.set(0xaec2cf);
    } else {
      // Natural cycle
      if (t < 0.2) {
        // Dawn
        this.skyMat.uniforms.top.value.set("#30537a");
        this.skyMat.uniforms.mid.value.set("#f29567");
        this.skyMat.uniforms.bottom.value.set("#fed09f");
        this.sunLight.color.set(0xffba7b);
        this.sunLight.intensity = 2.1;
        this.hemiLight.color.set(0xfdb58c);
      } else if (t < 0.45) {
        // Daytime
        this.skyMat.uniforms.top.value.set("#2c6ba6");
        this.skyMat.uniforms.mid.value.set("#8dc0e2");
        this.skyMat.uniforms.bottom.value.set("#f4cb96");
        this.sunLight.color.set(0xffd2a1);
        this.sunLight.intensity = 2.6;
        this.hemiLight.color.set(0xa9cbe4);
      } else if (t < 0.6) {
        // Dusk
        this.skyMat.uniforms.top.value.set("#3a3163");
        this.skyMat.uniforms.mid.value.set("#d95d43");
        this.skyMat.uniforms.bottom.value.set("#f7af68");
        this.sunLight.color.set(0xff7744);
        this.sunLight.intensity = 1.9;
        this.hemiLight.color.set(0xe87a5a);
      } else {
        // Night
        this.skyMat.uniforms.top.value.set("#0a1324");
        this.skyMat.uniforms.mid.value.set("#15243f");
        this.skyMat.uniforms.bottom.value.set("#1f3152");
        this.sunLight.color.set(0x3e5e8c);
        this.sunLight.intensity = 0.35;
        this.hemiLight.color.set(0x192a47);
      }
    }

    this.skyMat.uniforms.nightMix.value = nightFactor;
  }

  /* ---------------- public API ---------------- */

  start() {
    this.clock.start();
    this.loop();
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    this.renderer.domElement.removeEventListener("pointerdown", this.onPointerDown);
    this.renderer.domElement.removeEventListener("pointerup", this.onPointerUp);
    this.composer.dispose();
    this.barkTexture?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  skipIntro() {
    if (!this.intro) return;
    this.intro = false;
    const preset = this.dashboardPreset();
    this.camera.position.copy(preset.pos);
    this.controls.target.copy(preset.target);
    this.controls.enabled = true;
    this.handlers.onIntroDone?.();
  }

  flyTo(preset: Preset, dur = 1.6) {
    const map: Record<Preset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
      dashboard: this.dashboardPreset(),
      topdown: this.topdownPreset(),
      zoneC: this.zoneCPreset(),
      pad: this.padPreset(),
    };
    const p = map[preset];
    this.topDownActive = preset === "topdown";
    this.applyFogDensity();
    this.camTween = {
      from: this.camera.position.clone(),
      to: p.pos,
      tFrom: this.controls.target.clone(),
      tTo: p.target,
      t: 0,
      dur,
    };
    this.controls.enabled = false;
    setTimeout(() => {
      if (!this.disposed && !this.intro) this.controls.enabled = true;
    }, dur * 1000);
  }

  pulseTree(id: string, color?: string) {
    const rec = this.trees.get(id);
    if (!rec) return;
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color ?? STATE_COLOR[rec.spec.state]),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(new THREE.SphereGeometry(3.5, 18, 14), mat);
    m.position.copy(rec.group.position);
    m.position.y = 5.1;
    this.scene.add(m);
    this.flashes.push({ mesh: m, t: 0, color: mat.color.clone() });
  }

  setMoistureOverlay(on: boolean) {
    const mat = this.heatmap.material as THREE.MeshBasicMaterial;
    mat.opacity = on ? 0.62 : 0;
    mat.needsUpdate = true;
    for (const m of this.dripMats) m.emissiveIntensity = on ? 0.35 : 0;
    if (!on) {
      this.irrigating = false;
      this.moistureAnim = 1;
      this.drawHeatmap(1);
    }
  }

  irrigate() {
    this.irrigating = true;
    this.moistureAnim = 0;
    this.setMoistureOverlay(true);
    this.mist.visible = true;
    const pos = this.mist.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.mistLife.length; i++) {
      const row = i % this.farmRows;
      pos.setXYZ(
        i,
        -22 + Math.random() * 44,
        0.6 + Math.random() * 1.2,
        (row - (this.farmRows - 1) / 2) * this.farmSpacingZ + this.farmSpacingZ / 2
      );
      this.mistLife[i] = Math.random();
    }
    pos.needsUpdate = true;
  }

  startScan() {
    const ordered: TreeSpec[] = [];
    for (let r = 0; r < this.farmRows; r++) {
      const row = this.farmTreeSpecs.filter((t) => t.row === r).sort((a, b) =>
        r % 2 ? b.col - a.col : a.col - b.col
      );
      ordered.push(...row);
    }
    const waypoints = [new THREE.Vector3(-52, 12, 42), new THREE.Vector3(-30, 10, 26)];
    for (const t of ordered) {
      const { x, z } = this.worldPosition(t);
      waypoints.push(new THREE.Vector3(x, this.groundHeight(x, z) + 9.2, z));
    }
    waypoints.push(new THREE.Vector3(-52, 12, 42));
    waypoints.push(new THREE.Vector3(-52, 1.2, 42));

    this.mission = {
      kind: "scan",
      waypoints,
      idx: 0,
      dwell: 0.16,
      timer: 0,
      speed: 16,
      onArrive: (i) => {
        const spec = ordered[i - 2];
        if (spec) {
          this.pulseTree(spec.id);
          // Show pest badge if present
          const treeData = this.trees.get(spec.id);
          if (treeData?.pestBadge) {
            treeData.pestBadge.visible = true;
          }
          this.handlers.onScanProgress?.(i - 1);
        }
      },
      onDone: () => {
        this.drone.visible = false;
        this.groundRing.visible = false;
        this.followDrone = false;
        this.controls.enabled = true;
        this.handlers.onScanDone?.();
      },
    };
    this.drone.visible = true;
    this.drone.position.copy(this.mission.waypoints[0]);
    this.groundRing.visible = true;
    this.beam.visible = true;
    this.chaseCam(1.2, 26, 17, 32);
  }

  startSpray(targets: string[]) {
    const specs = targets
      .map((id) => this.farmTreeSpecs.find((t) => t.id === id))
      .filter((tree): tree is TreeSpec => Boolean(tree));
    if (!specs.length) {
      specs.push(...this.farmTreeSpecs.filter((t) => t.state === "disease").slice(0, 3));
    }
    const waypoints = [new THREE.Vector3(-52, 12, 42), new THREE.Vector3(-20, 12, 18)];
    for (const s of specs) {
      const { x, z } = this.worldPosition(s);
      waypoints.push(new THREE.Vector3(x, 7.6, z));
    }
    waypoints.push(new THREE.Vector3(-52, 12, 42));
    waypoints.push(new THREE.Vector3(-52, 1.2, 42));

    this.tankGaugeMesh.scale.set(1, 1, 1);

    this.mission = {
      kind: "spray",
      waypoints,
      idx: 0,
      dwell: 1.8, // 1.8s dwell hover over infected tree with spray
      timer: 0,
      speed: 13,
      onArrive: (i) => {
        if (i >= 2 && i < 2 + specs.length) {
          const spec = specs[i - 2];
          this.pulseTree(spec.id, "#dff3ff");
          this.handlers.onSprayTree?.(spec.id);
          this.emitMist(240);

          // Drain tank visually
          const progress = (i - 1) / specs.length;
          const remain = Math.max(0.2, 1 - progress * 0.8);
          this.tankGaugeMesh.scale.set(1, remain, 1);
          this.tankGaugeMesh.position.y = 0.85 - (1 - remain) * 0.55;

          // Post-spray glistening sheen on leaves
          const treeData = this.trees.get(spec.id);
          if (treeData) {
            for (const cm of treeData.canopyMeshes) {
              const mat = cm.material as THREE.MeshStandardMaterial;
              mat.roughness = 0.22;
              mat.metalness = 0.35;
            }
          }
        }
      },
      onDone: () => {
        this.drone.visible = false;
        this.groundRing.visible = false;
        this.sprayRadiusRing.visible = false;
        this.mist.visible = false;
        this.followDrone = false;
        this.controls.enabled = true;
        this.handlers.onSprayDone?.();
      },
    };
    this.drone.visible = true;
    this.drone.position.copy(this.mission.waypoints[0]);
    this.groundRing.visible = true;
    this.sprayRadiusRing.visible = true;
    (this.sprayRadiusRing.material as THREE.MeshBasicMaterial).opacity = 0.65;
    this.chaseCam(1.1, -24, 15, 30);
  }

  private chaseCam(dur: number, ox: number, oy: number, oz: number) {
    this.followDrone = true;
    this.controls.enabled = false;
    const s = this.drone.position;
    this.camTween = {
      from: this.camera.position.clone(),
      to: new THREE.Vector3(s.x + ox, s.y + oy, s.z + oz),
      tFrom: this.controls.target.clone(),
      tTo: new THREE.Vector3(s.x, s.y, s.z),
      t: 0,
      dur,
    };
  }

  private emitMist(n: number) {
    this.mist.visible = true;
    const pos = this.mist.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < n && i < this.mistLife.length; i++) {
      pos.setXYZ(
        i,
        this.drone.position.x + (Math.random() - 0.5) * 4.2,
        this.drone.position.y - 1.2 - Math.random() * 2.5,
        this.drone.position.z + (Math.random() - 0.5) * 4.2
      );
      this.mistLife[i] = 1.0;
    }
    pos.needsUpdate = true;
  }

  /* ---------------- loop ---------------- */

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Day/Night progression (60s loop)
    if (this.dayNightAuto) {
      this.timeOfDay = (this.timeOfDay + dt / 240) % 1.0;
      this.updateSkyAndLights();
      this.timeUiAccumulator += dt;
      if (this.timeUiAccumulator >= 1) {
        this.timeUiAccumulator = 0;
        this.handlers.onTimeChange?.(this.timeOfDay);
      }
    }

    // Wind sway
    for (const rec of this.trees.values()) {
      const phase = rec.spec.row * 0.6 + rec.spec.col * 0.35;
      rec.canopy.rotation.z = Math.sin(this.elapsed * 0.85 + phase) * 0.028;
      rec.canopy.rotation.x = Math.cos(this.elapsed * 0.62 + phase * 1.3) * 0.019;
      if (rec.pestBadge && rec.pestBadge.visible) {
        rec.pestBadge.rotation.y += dt * 1.8;
      }
    }

    for (const c of this.clouds) {
      c.position.x += dt * 1.35;
      if (c.position.x > 320) c.position.x = -320;
    }

    for (const b of this.birds) {
      b.position.x += dt * (b.userData.speed as number);
      b.position.y += Math.sin(this.elapsed * 1.6 + (b.userData.phase as number)) * dt * 1.6;
      if (b.position.x > 190) {
        b.position.x = -190;
        b.position.z = -140 + Math.random() * 260;
      }
      const flap = Math.sin(this.elapsed * 6 + (b.userData.phase as number)) * 0.42;
      (b.children[0] as THREE.Mesh).rotation.z = 0.32 + flap;
      (b.children[1] as THREE.Mesh).rotation.z = -0.32 - flap;
    }

    this.anemometer.rotation.y += dt * 1.35;

    // Rotors spin
    for (let i = 0; i < this.rotors.length; i++) {
      this.rotors[i].rotation.y += dt * (this.drone.visible ? 48 : 0);
    }

    // Rain particles fall
    if (this.weather === "monsoon_rain") {
      const pos = this.rainParticles.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - dt * 65;
        if (y < 0.2) y = 90 + Math.random() * 10;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    // Tree Flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const k = f.t / 0.75;
      const mat = f.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.55 * (1 - k));
      f.mesh.scale.setScalar(1 + k * 0.55);
      if (k >= 1) {
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        mat.dispose();
        this.flashes.splice(i, 1);
      }
    }

    // Drone Missions
    if (this.mission) {
      const m = this.mission;
      const target = m.waypoints[m.idx];
      const dir = target.clone().sub(this.drone.position);
      const dist = dir.length();
      if (dist > 0.6) {
        const step = Math.min(dist, m.speed * dt);
        this.drone.position.addScaledVector(dir.normalize(), step);
        const bank = THREE.MathUtils.clamp(dir.x * 0.35, -0.28, 0.28);
        this.drone.rotation.z += (bank - this.drone.rotation.z) * Math.min(1, dt * 4);
        this.drone.rotation.y +=
          (Math.atan2(dir.x, dir.z) - this.drone.rotation.y) * Math.min(1, dt * 2.6);
        this.drone.position.y += Math.sin(this.elapsed * 2.4) * dt * 0.35;
      } else {
        m.timer += dt;
        if (m.kind === "spray" && m.idx >= 2 && m.idx < m.waypoints.length - 2) {
          this.emitMist(35);
        }
        if (m.timer >= m.dwell) {
          m.timer = 0;
          m.onArrive(m.idx);
          m.idx++;
          if (m.idx >= m.waypoints.length) {
            const done = m.onDone;
            this.mission = null;
            done();
          }
        }
      }
      this.drone.position.y += Math.sin(this.elapsed * 3.1) * dt * 0.18;

      if (this.followDrone && !this.camTween) {
        TMP_A.copy(this.drone.position).add(TMP_B.set(0, 2.6, 0));
        TMP_B.copy(TMP_A).sub(this.controls.target);
        this.camera.position.add(TMP_B);
        this.controls.target.copy(TMP_A);
      }

      this.groundRing.position.set(this.drone.position.x, 0.16, this.drone.position.z);
      this.groundRing.rotation.z += dt * 1.4;
      (this.groundRing.material as THREE.MeshBasicMaterial).opacity =
        0.32 + Math.sin(this.elapsed * 4) * 0.16;

      if (this.sprayRadiusRing.visible) {
        this.sprayRadiusRing.position.set(this.drone.position.x, 0.18, this.drone.position.z);
      }
    }

    // Mist drift
    if (this.mist.visible) {
      const pos = this.mist.geometry.attributes.position as THREE.BufferAttribute;
      let alive = 0;
      for (let i = 0; i < this.mistLife.length; i++) {
        if (this.mistLife[i] <= 0) continue;
        this.mistLife[i] -= dt * (this.irrigating ? 0.32 : 0.65);
        alive++;
        const y = pos.getY(i) - dt * (this.irrigating ? 0.35 : 2.4);
        pos.setY(i, Math.max(0.25, y));
        pos.setX(i, pos.getX(i) + (Math.random() - 0.45) * dt * 2.2);
        pos.setZ(i, pos.getZ(i) + (Math.random() - 0.5) * dt * 2.2);
      }
      pos.needsUpdate = true;
      if (alive === 0 && !this.irrigating) this.mist.visible = false;
    }

    // Irrigation moisture heatmap animation
    if (this.irrigating && this.moistureAnim < 1) {
      this.moistureAnim = Math.min(1, this.moistureAnim + dt / 3);
      this.drawHeatmap(this.moistureAnim);
      for (const dm of this.dripMats)
        dm.emissiveIntensity = 0.42 + Math.sin(this.elapsed * 5) * 0.22;
    }

    // Camera intro
    if (this.intro) {
      this.introT += dt / (this.reduced ? 0.6 : 9.5);
      const k = Math.min(1, this.introT);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const introAnim = this.introPreset();
      this.camera.position.lerpVectors(introAnim.from.pos, introAnim.to.pos, e);
      this.controls.target.lerpVectors(introAnim.from.target, introAnim.to.target, e);
      this.camera.lookAt(this.controls.target);
      if (k >= 1) {
        this.intro = false;
        this.controls.enabled = true;
        this.handlers.onIntroDone?.();
      }
    } else if (this.camTween) {
      const tw = this.camTween;
      tw.t = Math.min(tw.dur, tw.t + dt);
      const k = tw.t / tw.dur;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.camera.position.lerpVectors(tw.from, tw.to, e);
      this.controls.target.lerpVectors(tw.tFrom, tw.tTo, e);
      this.camera.lookAt(this.controls.target);
      if (k >= 1) this.camTween = null;
    }

    this.controls.update();
    const camPos = this.camera.position;
    const midLodDistance = 92;
    const highLodDistance = 34;
    for (const rec of this.trees.values()) {
      const distance = camPos.distanceTo(rec.group.position);
      rec.leafLod.visible = distance < midLodDistance && distance >= highLodDistance;
      rec.leafHigh.visible = distance < highLodDistance;
      rec.roots.visible = distance < 82;
    }
    this.composer.render();
  };
}
