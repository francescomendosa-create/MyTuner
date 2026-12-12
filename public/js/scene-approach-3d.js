import * as THREE from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/three/examples/jsm/libs/meshopt_decoder.module.js';

/* Legno Classic: caricato una volta, così la radio non nasce metal e poi cambia. */
const classicWoodImage = new Image();
classicWoodImage.decoding = 'async';
classicWoodImage.src = '/img/skins/classic-wood.jpg';
let sharedWoodTex = null;
function classicWoodReady() {
  return Boolean(classicWoodImage.complete && classicWoodImage.naturalWidth > 0);
}
function getClassicWoodTexture() {
  if (!sharedWoodTex) {
    sharedWoodTex = new THREE.Texture(classicWoodImage);
    sharedWoodTex.colorSpace = THREE.SRGBColorSpace;
    sharedWoodTex.wrapS = THREE.RepeatWrapping;
    sharedWoodTex.wrapT = THREE.RepeatWrapping;
    sharedWoodTex.anisotropy = 4;
    if (classicWoodReady()) sharedWoodTex.needsUpdate = true;
    else classicWoodImage.addEventListener('load', () => { sharedWoodTex.needsUpdate = true; }, { once: true });
  }
  return sharedWoodTex;
}
function whenClassicWoodReady() {
  if (classicWoodReady()) {
    if (sharedWoodTex) sharedWoodTex.needsUpdate = true;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      if (sharedWoodTex) sharedWoodTex.needsUpdate = true;
      resolve();
    };
    classicWoodImage.addEventListener('load', done, { once: true });
    classicWoodImage.addEventListener('error', done, { once: true });
  });
}

function easeInOutQuart(t) {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeDolly(t) {
  /* Resta in movimento fino alla faccia: non deve fermarsi prima e poi saltare. */
  const s = t * t * (3 - 2 * t);
  return 0.72 * t + 0.28 * s;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const decodedImgCache = new Map();

function loadDecodedImage(url) {
  if (decodedImgCache.has(url)) return decodedImgCache.get(url);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => resolve(img), () => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => {
      decodedImgCache.delete(url);
      resolve(null);
    };
    img.src = url;
  });
  decodedImgCache.set(url, p);
  return p;
}

function loadTexture(url) {
  if (!url) return Promise.resolve(null);
  return loadDecodedImage(url).then((img) => {
    if (!img) return null;
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  });
}

function nextAnimFrame() {
  return new Promise((resolve) => {
    let done = false;
    const go = () => { if (done) return; done = true; resolve(); };
    window.requestAnimationFrame(go);
    window.setTimeout(go, 60);
  });
}

/**
 * Pre-upload texture (1 per frame se >6ms) + compileAsync shader
 * prima del primo renderer.render(): evita il freeze dello spettro prima della carrellata.
 */
async function warmupSceneGpu(renderer, scene, camera, isDisposed) {
  const textures = [];
  const seenTex = new Set();
  const texKeys = [
    'map', 'normalMap', 'roughnessMap', 'metalnessMap',
    'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'specularMap'
  ];
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m) return;
      texKeys.forEach((k) => {
        const t = m[k];
        if (t && t.isTexture && !seenTex.has(t)) {
          seenTex.add(t);
          textures.push(t);
        }
      });
    });
  });

  await nextAnimFrame();
  if (isDisposed()) return;

  /* 1. Upload texture progressivo (1 texture per frame se >= 4ms: lo spettro resta vivo). */
  let frameStart = performance.now();
  for (let i = 0; i < textures.length; i++) {
    if (isDisposed()) return;
    const t = textures[i];
    try {
      if (t.image && typeof t.image.decode === 'function' && !t.image.complete) {
        await t.image.decode().catch(() => {});
        if (isDisposed()) return;
        frameStart = performance.now();
      }
      renderer.initTexture(t);
    } catch (e) { /* ignore */ }
    if (performance.now() - frameStart >= 4) {
      await nextAnimFrame();
      frameStart = performance.now();
    }
  }
  if (isDisposed()) return;
  await nextAnimFrame();
  if (isDisposed()) return;

  /* 2. Compilazione shader asincrona con safety-timeout (evita hang di compileAsync su alcune GPU/WebView). */
  try {
    if (typeof renderer.compileAsync === 'function') {
      await Promise.race([
        renderer.compileAsync(scene, camera),
        new Promise((res) => window.setTimeout(res, 500))
      ]);
    } else {
      renderer.compile(scene, camera);
    }
  } catch (e) { /* ignore */ }
  if (isDisposed()) return;
  await nextAnimFrame();
}

const glbCache = new Map();

function loadGlb(url) {
  if (glbCache.has(url)) {
    return glbCache.get(url);
  }
  const p = new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.load(url, resolve, undefined, (err) => {
      glbCache.delete(url);
      reject(err);
    });
  });
  glbCache.set(url, p);
  return p;
}

export function preloadModel3D(url) {
  if (!url) return;
  loadGlb(url).catch(() => {});
}

/**
 * Environment map calda da soggiorno per riflessi realistici su legno lucido,
 * vetro del dial, manopola in ottone spazzolato e griglia metallica.
 */
function buildWarmRoomEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x282018);

  const l1 = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff6e5 })
  );
  l1.position.set(-5, 2.5, 3);
  l1.lookAt(0, 0.5, 0);
  envScene.add(l1);

  const l2 = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({ color: 0xffebd2 })
  );
  l2.position.set(4, 2, 4);
  l2.lookAt(0, 0.5, 0);
  envScene.add(l2);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt;
}

/**
 * Ombra di contatto morbida sotto la radio sul piano del tavolo.
 */
function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  const g = ctx.createRadialGradient(128, 64, 18, 128, 64, 118);
  g.addColorStop(0.0, 'rgba(8, 4, 1, 0.84)');
  g.addColorStop(0.42, 'rgba(12, 6, 2, 0.55)');
  g.addColorStop(0.75, 'rgba(14, 7, 3, 0.20)');
  g.addColorStop(1.0, 'rgba(14, 7, 3, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Proiezione prospettica (Camera Projection): assegna alle geometrie 3D (tavolo e fondale)
 * le UV esatte della foto del soggiorno vista dalla camera di riferimento `projCam`.
 * Così a t=0 l'ambiente combacia al pixel con la foto originale, e muovendo la camera
 * in avanti si ottiene vera prospettiva e parallasse 3D senza texture stirate.
 */
function projectGeometryUVsFromCamera(mesh, projCam, photoAspect, vBias = 0) {
  mesh.updateMatrixWorld(true);
  const geom = mesh.geometry;
  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  /* Cover mapping: adatta la foto (1024x636) a qualsiasi viewport senza tagli o disallineamenti */
  const viewAspect = projCam.aspect || photoAspect;
  let scaleU = 1.0;
  let scaleV = 1.0;
  if (viewAspect > photoAspect) {
    scaleV = photoAspect / viewAspect;
  } else {
    scaleU = viewAspect / photoAspect;
  }
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    v.project(projCam);
    const u = THREE.MathUtils.clamp(v.x * 0.5 * scaleU + 0.5, 0.002, 0.998);
    const w = THREE.MathUtils.clamp(v.y * 0.5 * scaleV + 0.5 + vBias, 0.002, 0.998);
    uv.setXY(i, u, w);
  }
  uv.needsUpdate = true;
}

function collectMeshes(root, test) {
  const out = [];
  root.traverse((obj) => {
    if (obj.isMesh && test(String(obj.name || '').replace(/_/g, ' '))) out.push(obj);
  });
  return out;
}

function spinPivot(parent, meshes) {
  const list = meshes.filter(Boolean);
  if (!list.length) return null;
  parent.updateMatrixWorld(true);
  const box = new THREE.Box3();
  list.forEach((m) => box.expandByObject(m));
  if (box.isEmpty()) return null;
  const center = box.getCenter(new THREE.Vector3());
  const pivot = new THREE.Group();
  parent.add(pivot);
  pivot.position.copy(parent.worldToLocal(center));
  list.forEach((m) => pivot.attach(m));
  return pivot;
}

function rememberMaterials(root) {
  const bag = [];
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m) => {
      if (!m || !m.color) return;
      const cloned = m.clone();
      if (Array.isArray(obj.material)) {
        const i = obj.material.indexOf(m);
        if (i >= 0) obj.material[i] = cloned;
      } else obj.material = cloned;
      bag.push({
        mat: cloned,
        color: cloned.color.clone(),
        emissive: cloned.emissive ? cloned.emissive.clone() : null,
        map: cloned.map || null,
        metalness: cloned.metalness,
        roughness: cloned.roughness,
        name: String(obj.name || '').replace(/_/g, ' ')
      });
    });
  });
  return bag;
}

/**
 * Ambiente soggiorno 3D completo (Camera Projection dalla foto originale)
 * + radio a pezzi (Bang). La telecamera è la stessa di prima.
 * Manopole e tasti seguono lo stato del gameplay.
 */
/* falegname: una foto CSS + radio 3D (come 16c2c97), niente stanza proiettata a 2 texture */
export function playApproach3D(opts = {}) {
  const {
    modelUrl,
    worldUrl = '',
    roomEmptyUrl = '',
    roomHqUrl = '',
    roomDetailUrl = '',
    roomWallUrl = '',
    targetEl = null,
    durationMs = 4700,
    freezeAt = null,
    finish = 'black',
    /* Posa salvata: offset rispetto al piazzamento default {x,y,z,rotY,scale} */
    pose = null,
    /* Editor gesture: frezza la scena e permette di spostare la radio */
    editPose = false,
    onPoseChange = null,
    /* 'soggiorno' | 'falegname' */
    preset = 'soggiorno',
    photoAspect: photoAspectOpt = 0,
    onReady = null,
    onArrive = null,
    onDone = null,
    onFail = null,
    getFace = null,
    liveDomFace = false,
    onFaceQuad = null,
    /* Avvio app: salta la carrellata e parcheggia subito la camera all’arrivo. */
    startParked = false,
    /* Ballo salotto: solo la radio 3D, trasparente, sopra il video. Camera esterna. */
    videoPlate = false,
    plateTilt = 0.11,
    plateYaw = 0,
    /* Natale: l’angolo resta fisso. Si muove solo la distanza della camera. */
    plateFixed = false,
    /* Natale: tiene l’angolo da lontano e si raddrizza solo verso la fine. */
    plateHoldFar = false,
    getFarRect = null,
    getNearRect = null,
    initialT = 0
  } = opts;

  const isWorkshop = preset === 'falegname';
  const useWorld = Boolean(worldUrl);
  /* Soggiorno: niente pausa iniziale — il dolly parte subito. */
  const worldHoldMs = 0;
  const dollyMs = isWorkshop ? 2300 : (useWorld ? Math.max(durationMs, 5000) : durationMs);
  const photoAspect = photoAspectOpt > 0
    ? photoAspectOpt
    : (isWorkshop ? 3072 / 1290 : 1024 / 636);

  const root = document.createElement('div');
  root.className = videoPlate
    ? 'scene-approach scene-approach-3d is-video-plate'
    : 'scene-approach scene-approach-3d';
  root.setAttribute('aria-hidden', 'true');
  const canvasHost = document.createElement('div');
  canvasHost.className = 'scene-approach-3d-host';
  root.appendChild(canvasHost);
  document.body.appendChild(root);

  /* iPhone e schermi stretti: un canvas pieno con antialias e ombre blocca volume, sintonia e spettro. */
  const phoneGpu = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || Math.min(window.innerWidth || 1024, window.innerHeight || 800) <= 520;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !phoneGpu,
      alpha: Boolean(videoPlate),
      powerPreference: phoneGpu ? 'default' : 'high-performance',
      failIfMajorPerformanceCaveat: false,
      /* Solo il falegname legge i pixel per lo snapshot. Il salotto si vede dal canvas. */
      preserveDrawingBuffer: Boolean(isWorkshop)
    });
  } catch (e) {
    if (root.parentNode) root.parentNode.removeChild(root);
    try { onFail?.(); } catch (err) { /* ignore */ }
    return { stop() {}, setT() {}, setFace() {}, el: root };
  }
  /* Falegname senza ombre: fino a 2.5x. Soggiorno 3D: 2.25x per sfruttare le texture stanza 4K. */
  renderer.setPixelRatio(Math.min(
    window.devicePixelRatio || 1,
    phoneGpu ? 1 : (isWorkshop ? 2.5 : (useWorld ? 2.25 : 2))
  ));
  renderer.setSize(window.innerWidth, window.innerHeight);
  /* Disattiva getProgramInfoLog sincrono su onFirstUse (evita stall ~500ms sullo spettro). */
  renderer.debug.checkShaderErrors = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  /* Reinhard tiene i colori della texture, senza lo schiacciamento scuro di ACES. */
  renderer.toneMapping = THREE.ReinhardToneMapping;
  renderer.toneMappingExposure = useWorld ? 1.28 : (isWorkshop ? 1.12 : 1.5);
  renderer.shadowMap.enabled = !isWorkshop && !videoPlate && !phoneGpu;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  /* Opaco: letterbox nero, così non si vede lo screenshot CSS sotto durante lo zoom. */
  if (videoPlate) renderer.setClearColor(0x000000, 0);
  else if (isWorkshop) renderer.setClearColor(0x000000, 1);
  canvasHost.appendChild(renderer.domElement);

  const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy?.() || 8);

  const scene = new THREE.Scene();
  scene.background = (isWorkshop || videoPlate) ? null : new THREE.Color(0x1f1710);

  /* Costruito in boot() al frame successivo per non sommare PMREM + creazione WebGL. */
  let envRT = null;

  const fovStart = useWorld ? 40 : (isWorkshop ? 36 : 34);
  const fovEnd = 32;
  const camera = new THREE.PerspectiveCamera(
    fovStart,
    Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
    0.05,
    isWorkshop ? 800 : 40
  );

  /* Illuminazione: soggiorno = finestra sx; falegname = lampada articolare dall'alto-sinistra */
  const hemi = new THREE.HemisphereLight(
    isWorkshop ? 0xfff2dc : 0xfff8ee,
    isWorkshop ? 0x3a2a1c : 0x4a3424,
    isWorkshop ? 0.72 : 0.85
  );
  if (useWorld) hemi.intensity = 1.2;
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(
    isWorkshop ? 0xffe2b8 : 0xfff6e4,
    isWorkshop ? 2.15 : 1.85
  );
  sunKey.position.set(
    isWorkshop ? -1.8 : -3.2,
    isWorkshop ? 4.2 : 2.8,
    isWorkshop ? 1.6 : 3.0
  );
  sunKey.castShadow = !useWorld;
  sunKey.shadow.mapSize.set(1024, 1024);
  sunKey.shadow.radius = 6;
  sunKey.shadow.camera.near = 0.8;
  sunKey.shadow.camera.far = 12;
  sunKey.shadow.camera.left = -2.4;
  sunKey.shadow.camera.right = 2.4;
  sunKey.shadow.camera.top = 2.0;
  sunKey.shadow.camera.bottom = -1.2;
  sunKey.shadow.bias = -0.0006;
  scene.add(sunKey);

  const fill = new THREE.DirectionalLight(
    isWorkshop ? 0xe4eef8 : 0xfff0d8,
    isWorkshop ? 0.7 : 0.82
  );
  fill.position.set(isWorkshop ? 2.8 : 2.5, isWorkshop ? 1.6 : 1.2, isWorkshop ? 2.4 : 3.2);
  scene.add(fill);

  /* Luce frontale: la faccia resta chiara come nel viewer dove è stato creato il modello. */
  const faceLight = new THREE.DirectionalLight(0xfffaf2, isWorkshop ? 0.85 : 0.95);
  faceLight.position.set(0.2, 0.8, 4.2);
  scene.add(faceLight);

  if (isWorkshop) {
    /* Rimbalzo caldo della lampada sul banco */
    const lampBounce = new THREE.PointLight(0xffc878, 0.55, 6.5, 2.0);
    lampBounce.position.set(-0.6, 2.4, 0.9);
    scene.add(lampBounce);
  }

  let disposed = false;
  let raf = 0;
  let holdRaf = 0;
  let startTime = 0;
  let endTimer = 0;
  let arriveFired = false;
  let lastT = 0;
  let videoPlateT = Math.max(0, Math.min(1, Number(initialT) || 0));
  let videoPlateReady = false;
  let pausedAt = 0;
  let fastZoom = null; /* { fromT, startAt, durMs, gentle } */
  let pendingFastZoom = null;
  let modelRootRef = null;
  /* Posa assoluta mondo (abs:1): la radio resta inchiodata lì, muove solo la camera. */
  const livePose = {
    abs: 1,
    x: 0,
    y: 0,
    z: 0,
    rotY: 0,
    sx: 1,
    sy: 1,
    sz: 1,
    camX: null,
    camY: null,
    camZ: null,
    lookX: null,
    lookY: null,
    lookZ: null
  };
  const savedPoseIn = pose && typeof pose === 'object' ? pose : null;
  /* Falegname in playback: posa fissata sul banco. Una posa salvata sul tablet la spostava. */
  const poseIn = (isWorkshop && !editPose) ? null : savedPoseIn;
  const hasCustomPose = Boolean(poseIn?.abs && Number.isFinite(Number(poseIn.x)));
  let workshopFrame = null;
  let basePos = null;
  let baseScale = null;
  let baseRotY = 0;
  let baseUprightQuat = null; /* quaternion “in piedi”: non usare euler.y o si inclina */
  let tableSurfaceY = 0; /* y mondo del piano sotto la radio */
  const worldUp = new THREE.Vector3(0, 1, 0);
  const yawQ = new THREE.Quaternion();
  const editPointers = new Map();
  let unbindPoseEditor = null;
  let camDistStart = 4;
  let editCamFrozen = null;
  let editLookFrozen = null;

  const camStart = new THREE.Vector3(-1.12, 0.69, 2.95);
  const camEnd = new THREE.Vector3(0, 0.53, 2.15);
  const lookStart = new THREE.Vector3(0.06, 0.50, 0.02);
  const lookEnd = new THREE.Vector3(0, 0.53, 0.27);
  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const _worldArcA = new THREE.Vector3();
  const _worldArcB = new THREE.Vector3();
  const _worldArcQ = new THREE.Quaternion();
  const _worldArcQe = new THREE.Quaternion();
  const _worldArcIdent = new THREE.Quaternion();
  let worldCamArc = false;

  let radioW = 1.888;
  let radioH = 1.015;
  let radioD = 0.41;
  let radioZFace = 0.205;
  let radioYCenter = 0.545;
  let radioFrontZ = 0.2;
  const radioAnchor = new THREE.Vector3();
  const radioFaceCenter = new THREE.Vector3();
  const _frontVec = new THREE.Vector3();
  const _rightVec = new THREE.Vector3();
  let worldRootRef = null;
  let worldCamPos = null;
  let worldCamLook = null;
  let tunePivot = null;
  let volPivot = null;
  let powerPivot = null;
  let pausePivot = null;
  let signalPivot = null;
  let cursorPivot = null;
  let cursorX0 = 0;
  let cursorCenterX = 0;
  let cursorTravel = 0.09;
  let isClassic7080Model = false;
  let isVintage50Model = false;
  let vintage50FaceLocal = null;
  let isMini50Model = false;
  let mini50FaceLocal = null;
  let isSonoraModel = false;
  let sonoraFaceLocal = null;
  let mini50Rig = null;
  let slideParts = [];
  let matBag = [];
  function applyClassicFinish(mode) {
    if (!isClassic7080Model || !matBag.length) return;
    const wood = mode === 'wood';
    const skip = /needle|clock|light|glass|dial|knob|lamp|led|pointer|scale|ink|pipe|flywheel|grip|medallion|pilot|segment|digit|speaker|grille|cloth|screen|bezel glass/i;
    matBag.forEach((rec) => {
      const mat = rec.mat;
      if (!mat) return;
      const name = rec.name || '';
      const c = rec.color;
      const lum = c ? (c.r + c.g + c.b) / 3 : 1;
      const bright = lum > 0.38 || (c && c.r > 0.45 && c.g > 0.28);
      const keep = skip.test(name) || bright || (rec.emissive && (rec.emissive.r + rec.emissive.g + rec.emissive.b) > 0.2);
      if (!wood || keep) {
        if (c) mat.color.copy(c);
        if (rec.emissive && mat.emissive) mat.emissive.copy(rec.emissive);
        mat.map = rec.map || null;
        if (mat.metalness !== undefined && rec.metalness !== undefined) mat.metalness = rec.metalness;
        if (mat.roughness !== undefined && rec.roughness !== undefined) mat.roughness = rec.roughness;
      } else {
        mat.color.set('#c9a07a');
        if (mat.emissive) mat.emissive.set('#000000');
        mat.map = getClassicWoodTexture();
        if (mat.metalness !== undefined) mat.metalness = 0.22;
        if (mat.roughness !== undefined) mat.roughness = 0.28;
      }
      mat.needsUpdate = true;
    });
    try { renderer.render(scene, camera); } catch (e) { /* ignore */ }
  }
  let faceKey = '';
  /* Classic 70/80 live gameplay: orologio 3D a 28 segmenti + schermi Spettro/TV, Dial FM/AM, Orologio Digital/Corona */
  let clockDigits3d = []; /* 4 cifre × { a, b, c, d, e, f, g } */
  let clockSegMeshes3d = [];
  let clockSeps3d = [];
  let clockSepMeshes3d = [];
  let sigMeshes3d = [];
  let dialStaticMeshes3d = [];
  let pilotTopMats = [];
  let pilotBotMats = [];
  let classicSpec = null; /* { mesh, canvas, ctx, tex, mat, geom, lastPaint } */
  let classicDial = null; /* { mesh, canvas, ctx, tex, mat, geom, lastPaint, anim } */
  let classicClock = null; /* { mesh, canvas, ctx, tex, mat, geom, lastKey } */
  let tunerPointerMesh = null;
  let classicClockKey = '';
  let wxSvgCachedSrc = '';
  let wxSvgCachedImg = null;
  let wxSvgLoaded = false;

  const FONT_VFD = '"Share Tech Mono", ui-monospace, monospace';
  const FONT_CASIO = '"DSEG7 Classic", "Share Tech Mono", ui-monospace, monospace';
  const FONT_LABEL = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const corsImgCache = new Map();

  function getCorsSafeImage(rawSrc) {
    const s = String(rawSrc || '').trim();
    if (!s) return null;
    let url = s;
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        if (u.origin !== window.location.origin) {
          url = `/logo?u=${encodeURIComponent(s)}`;
        }
      } catch (e) { return null; }
    }
    const cached = corsImgCache.get(url);
    if (cached) return cached.ok ? cached.img : null;
    if (corsImgCache.size > 28) {
      const firstKey = corsImgCache.keys().next().value;
      corsImgCache.delete(firstKey);
    }
    const entry = { img: new Image(), ok: false, fail: false };
    entry.img.crossOrigin = 'anonymous';
    entry.img.onload = () => {
      entry.ok = Boolean(entry.img.naturalWidth > 0);
      if (classicDial) classicDial.lastPaint = 0;
    };
    entry.img.onerror = () => { entry.fail = true; };
    entry.img.src = url;
    corsImgCache.set(url, entry);
    return null;
  }

  function getWxIconImage(svgHtml) {
    const raw = String(svgHtml || '').trim();
    if (!raw) return null;
    if (raw === wxSvgCachedSrc) return wxSvgLoaded ? wxSvgCachedImg : null;
    wxSvgCachedSrc = raw;
    wxSvgLoaded = false;
    let markup = raw.replace(/currentColor/gi, '#e8c878');
    if (!/xmlns=/i.test(markup)) {
      markup = markup.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const img = new Image();
    img.onload = () => {
      wxSvgLoaded = true;
      if (classicDial) classicDial.lastPaint = 0;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    wxSvgCachedImg = img;
    return null;
  }

  const SEG7_DIGITS = {
    '0': { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 0 },
    '1': { a: 0, b: 1, c: 1, d: 0, e: 0, f: 0, g: 0 },
    '2': { a: 1, b: 1, c: 0, d: 1, e: 1, f: 0, g: 1 },
    '3': { a: 1, b: 1, c: 1, d: 1, e: 0, f: 0, g: 1 },
    '4': { a: 0, b: 1, c: 1, d: 0, e: 0, f: 1, g: 1 },
    '5': { a: 1, b: 0, c: 1, d: 1, e: 0, f: 1, g: 1 },
    '6': { a: 1, b: 0, c: 1, d: 1, e: 1, f: 1, g: 1 },
    '7': { a: 1, b: 1, c: 1, d: 0, e: 0, f: 0, g: 0 },
    '8': { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1, g: 1 },
    '9': { a: 1, b: 1, c: 1, d: 1, e: 0, f: 1, g: 1 }
  };
  const SPEC_BAND_LABELS = ['63', '100', '160', '250', '500', '1k', '2k', '4k', '8k', '16k'];

  function meshLocalBox(parent, mesh) {
    parent.updateMatrixWorld(true);
    mesh.updateMatrixWorld(true);
    const invParent = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const toLocal = new THREE.Matrix4().multiplyMatrices(invParent, mesh.matrixWorld);
    const pos = mesh.geometry?.attributes?.position;
    const b = new THREE.Box3();
    if (!pos) return b;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(toLocal);
      b.expandByPoint(v);
    }
    return b;
  }

  function setupClassicLiveScreens(modelRoot) {
    /* 1) Schermo destro live: Spettrometro 10 bande / PAUSA / TV Video */
    const sCanvas = document.createElement('canvas');
    sCanvas.width = 512;
    sCanvas.height = 304;
    const sCtx = sCanvas.getContext('2d');
    const sTex = new THREE.CanvasTexture(sCanvas);
    sTex.colorSpace = THREE.SRGBColorSpace;
    sTex.minFilter = THREE.LinearFilter;
    sTex.magFilter = THREE.LinearFilter;
    const sGeom = new THREE.PlaneGeometry(0.168, 0.1005);
    const sMat = new THREE.MeshBasicMaterial({
      map: sTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const sMesh = new THREE.Mesh(sGeom, sMat);
    sMesh.name = '__classicSpecScreen';
    sMesh.position.set(0.1115, -0.0007, 0.1588);
    sMesh.rotation.x = Math.PI / 2;
    sMesh.visible = false;
    modelRoot.add(sMesh);
    classicSpec = { mesh: sMesh, canvas: sCanvas, ctx: sCtx, tex: sTex, mat: sMat, geom: sGeom, lastPaint: 0 };

    /* 2) Schermo sinistro live: Dial FM/AM completo illuminato (fedele 1:1 al gameplay) */
    const dCanvas = document.createElement('canvas');
    dCanvas.width = 1024;
    dCanvas.height = 468;
    const dCtx = dCanvas.getContext('2d');
    const dTex = new THREE.CanvasTexture(dCanvas);
    dTex.colorSpace = THREE.SRGBColorSpace;
    dTex.minFilter = THREE.LinearFilter;
    dTex.magFilter = THREE.LinearFilter;
    const dGeom = new THREE.PlaneGeometry(0.228, 0.1045);
    const dMat = new THREE.MeshBasicMaterial({
      map: dTex,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const dMesh = new THREE.Mesh(dGeom, dMat);
    dMesh.name = '__classicDialScreen';
    dMesh.position.set(-0.096, -0.0007, 0.1588);
    dMesh.rotation.x = Math.PI / 2;
    dMesh.visible = false;
    modelRoot.add(dMesh);
    classicDial = {
      mesh: dMesh,
      canvas: dCanvas,
      ctx: dCtx,
      tex: dTex,
      mat: dMat,
      geom: dGeom,
      lastPaint: 0,
      lastOffKey: '',
      anim: {
        station: '',
        stationEnterAt: -99999,
        metaKey: '',
        metaEnterAt: -99999
      }
    };

    /* 3) Schermo orologio live (Digital clock / Corona spettro con secondi continui) */
    const cCanvas = document.createElement('canvas');
    cCanvas.width = 420;
    cCanvas.height = 128;
    const cCtx = cCanvas.getContext('2d');
    const cTex = new THREE.CanvasTexture(cCanvas);
    cTex.colorSpace = THREE.SRGBColorSpace;
    cTex.minFilter = THREE.LinearFilter;
    cTex.magFilter = THREE.LinearFilter;
    const cGeom = new THREE.PlaneGeometry(0.0638, 0.0190);
    const cMat = new THREE.MeshBasicMaterial({
      map: cTex,
      transparent: false,
      depthWrite: true,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    const cMesh = new THREE.Mesh(cGeom, cMat);
    cMesh.name = '__classicClockScreen';
    cMesh.position.set(-0.0363, -0.00175, 0.04075);
    cMesh.rotation.x = Math.PI / 2;
    cMesh.visible = false;
    modelRoot.add(cMesh);
    classicClock = { mesh: cMesh, canvas: cCanvas, ctx: cCtx, tex: cTex, mat: cMat, geom: cGeom, lastKey: '' };
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (classicDial) classicDial.lastPaint = 0;
        if (classicClock) classicClock.lastKey = '';
      }).catch(() => {});
    }
  }

  function paintClassicSpecScreen(face, nowMs) {
    if (!classicSpec) return;
    if (!face.power) {
      classicSpec.mesh.visible = false;
      return;
    }
    classicSpec.mesh.visible = true;
    /* Cap a ~30fps per fluidità senza appesantire GPU mobile */
    if (nowMs - classicSpec.lastPaint < 30) return;
    classicSpec.lastPaint = nowMs;
    const { ctx, canvas, tex } = classicSpec;
    const W = canvas.width;
    const H = canvas.height;

    /* Fondo vetro scuro-petrolio identico al gameplay */
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071214');
    bg.addColorStop(0.55, '#050c0e');
    bg.addColorStop(1, '#081518');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* Helper titolo verticale a sinistra identico a .spec-title / .video-title del gameplay */
    const drawSideTitle = (label) => {
      ctx.save();
      ctx.translate(14, H * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#d4c090';
      ctx.shadowColor = 'rgba(210, 180, 100, 0.25)';
      ctx.shadowBlur = 6;
      ctx.font = `600 13px ${FONT_LABEL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.split('').join(' '), 0, 0);
      ctx.restore();
    };

    /* Modalità TV video live — cornice CRT anni '70/'80 a tutta larghezza identica al gameplay */
    if (face.isVideo) {
      /* Scritta verticale TV piccola e vicina al bordo sinistro come .video-title nel gameplay */
      ctx.save();
      ctx.translate(8.5, H * 0.5);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#d4c090';
      ctx.shadowColor = 'rgba(210, 180, 100, 0.22)';
      ctx.shadowBlur = 5;
      ctx.font = `500 10px ${FONT_LABEL}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('T V', 0, 0);
      ctx.restore();

      /* Pozzetto scuro (.video-well) da subito dopo TV fino al bordo destro e alto/basso */
      const wellX = 17;
      const wellY = 2;
      const wellW = W - wellX - 2;
      const wellH = H - wellY - 2;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wellX, wellY, wellW, wellH, 3);
      ctx.clip();
      ctx.fillStyle = '#050606';
      ctx.fillRect(wellX, wellY, wellW, wellH);

      /* CRT a tutta larghezza e altezza fino ai bordi (.crt) */
      const crtX = wellX;
      const crtY = wellY;
      const crtW = wellW;
      const crtH = wellH;

      /* Cornice plastica grigia TV anni '70/'80 (.crt-bezel) */
      ctx.save();
      const bezelGrad = ctx.createLinearGradient(crtX, crtY, crtX + crtW * 0.45, crtY + crtH);
      bezelGrad.addColorStop(0.0, '#6a6d70');
      bezelGrad.addColorStop(0.16, '#4e5256');
      bezelGrad.addColorStop(0.40, '#35383c');
      bezelGrad.addColorStop(0.58, '#2a2d30');
      bezelGrad.addColorStop(0.82, '#3e4246');
      bezelGrad.addColorStop(1.0, '#585c60');
      ctx.fillStyle = bezelGrad;
      ctx.beginPath();
      ctx.roundRect(crtX, crtY, crtW, crtH, 11);
      ctx.fill();
      ctx.restore();

      /* Ombreggio laterale + profilo scuro esterno + highlight bordo alto */
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(crtX, crtY, crtW, crtH, 11);
      ctx.clip();
      const sideShade = ctx.createLinearGradient(crtX, 0, crtX + crtW, 0);
      sideShade.addColorStop(0, 'rgba(0,0,0,0.22)');
      sideShade.addColorStop(0.14, 'rgba(0,0,0,0)');
      sideShade.addColorStop(0.86, 'rgba(0,0,0,0)');
      sideShade.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = sideShade;
      ctx.fillRect(crtX, crtY, crtW, crtH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(crtX + 1, crtY + 1, crtW - 2, crtH - 2, 10);
      ctx.stroke();
      ctx.restore();

      /* Filetto argento interno (.crt-bezel::after) */
      const trimX = crtX + 6;
      const trimY = crtY + 5;
      const trimW = crtW - 12;
      const trimH = crtH - 10;
      ctx.strokeStyle = 'rgba(195, 200, 206, 0.44)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(trimX, trimY, trimW, trimH, 7);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(18, 18, 20, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(trimX + 1.5, trimY + 1.5, trimW - 3, trimH - 3, 6);
      ctx.stroke();

      /* Tubo CRT (.crt-tube + .crt-screen) con cornice sottile come nel gameplay */
      const scrX = crtX + 10;
      const scrY = crtY + 8;
      const scrW = crtW - 20;
      const scrH = crtH - 16;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(scrX, scrY, scrW, scrH, 6);
      ctx.clip();
      ctx.fillStyle = '#020303';
      ctx.fillRect(scrX, scrY, scrW, scrH);

      let drewVideo = false;
      if (!face.videoPaused && !face.videoNoSignal && face.videoEl) {
        try {
          const sw = face.videoEl.videoWidth || 16;
          const sh = face.videoEl.videoHeight || 9;
          const sar = sw / Math.max(1, sh);
          const dar = scrW / Math.max(1, scrH);
          let sx = 0, sy = 0, cw = sw, ch = sh;
          if (sar > dar) { cw = sh * dar; sx = (sw - cw) * 0.5; }
          else { ch = sw / dar; sy = (sh - ch) * 0.5; }
          ctx.drawImage(face.videoEl, sx, sy, cw, ch, scrX, scrY, scrW, scrH);
          drewVideo = true;
        } catch (e) { /* CORS / video non pronto */ }
      }

      if (!drewVideo && !face.videoPaused) {
        /* Neve CRT realistica fine (identica a .crt-static durante sintonia o NO SIGNAL) */
        const cellW = 5;
        const cellH = 4;
        const dim = face.videoNoSignal ? 0.62 : 0.78;
        for (let y = scrY; y < scrY + scrH; y += cellH) {
          for (let x = scrX; x < scrX + scrW; x += cellW) {
            const g = Math.floor((18 + Math.random() * 145) * dim);
            ctx.fillStyle = `rgb(${g},${g + 3},${g + 5})`;
            ctx.fillRect(x, y, cellW, cellH);
          }
        }
      }

      /* Scanlines CRT sottili (.crt-scan) */
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = scrY; y < scrY + scrH; y += 3) {
        ctx.fillRect(scrX, y, scrW, 1);
      }

      /* Vignettatura + riflesso vetro curvo (.crt-glow) */
      const vig = ctx.createRadialGradient(
        scrX + scrW * 0.5, scrY + scrH * 0.46, Math.min(scrW, scrH) * 0.28,
        scrX + scrW * 0.5, scrY + scrH * 0.5, Math.max(scrW, scrH) * 0.68
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(scrX, scrY, scrW, scrH);

      const sheen = ctx.createLinearGradient(scrX, scrY, scrX + scrW * 0.6, scrY + scrH * 0.75);
      sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.09)');
      sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1.0, 'rgba(0, 0, 0, 0.10)');
      ctx.fillStyle = sheen;
      ctx.fillRect(scrX, scrY, scrW, scrH);

      /* HUD CRT centrale: PAUSE / NO SIGNAL identico a .crt-hud */
      const hudLabel = face.videoPaused
        ? 'PAUSE'
        : (face.videoNoSignal ? 'NO SIGNAL' : (face.crtHudText || ''));
      if (hudLabel && !drewVideo) {
        ctx.save();
        ctx.font = `600 22px ${FONT_VFD}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = face.videoPaused ? '#d4c090' : '#7ecf9a';
        ctx.shadowColor = face.videoPaused ? 'rgba(212, 192, 144, 0.55)' : 'rgba(80, 220, 140, 0.6)';
        ctx.shadowBlur = 10;
        ctx.fillText(hudLabel, scrX + scrW * 0.5, scrY + scrH * 0.5);
        ctx.restore();
      }
      ctx.restore();

      /* Bordo vetro interno tubo */
      ctx.strokeStyle = 'rgba(70, 100, 90, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(scrX, scrY, scrW, scrH, 6);
      ctx.stroke();

      ctx.restore(); /* fine clip well */
      tex.needsUpdate = true;
      return;
    }

    /* Modalità Spettrometro 10 bande: titolo SPECTRUM in verticale a sinistra identico al gameplay */
    drawSideTitle('SPECTRUM');

    const left = 30;
    const right = W - 14;
    const top = 14;
    const bot = H - 26;
    const plotW = right - left;
    const plotH = bot - top;

    /* Griglia orizzontale soffusa del pozzetto spettro */
    ctx.strokeStyle = 'rgba(80, 190, 185, 0.10)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const gy = top + (plotH * g) / 4;
      ctx.beginPath();
      ctx.moveTo(left, gy);
      ctx.lineTo(right, gy);
      ctx.stroke();
    }

    const bars = Array.isArray(face.specBars) ? face.specBars : [];
    const peaks = Array.isArray(face.specPeaks) ? face.specPeaks : [];
    const n = 10;
    const slotW = plotW / n;
    const barW = slotW * 0.66;
    const segStep = 7;
    const segH = 4.5;
    const segCount = Math.floor(plotH / segStep);

    const barGrad = ctx.createLinearGradient(0, top, 0, bot);
    barGrad.addColorStop(0.0, '#c8fff6');
    barGrad.addColorStop(0.30, '#4ae8dc');
    barGrad.addColorStop(0.65, '#18b0a8');
    barGrad.addColorStop(1.0, '#085458');

    for (let i = 0; i < n; i++) {
      const lv = Math.max(0.03, Math.min(1, Number(bars[i]) || 0.04));
      const pk = Math.max(lv, Math.min(1, Number(peaks[i]) || lv));
      const bx = left + i * slotW + (slotW - barW) * 0.5;
      const litSegs = Math.max(1, Math.round(lv * segCount));

      /* Segmenti spenti di fondo (tracce VFD) */
      ctx.fillStyle = 'rgba(24, 96, 94, 0.16)';
      for (let s = 0; s < segCount; s++) {
        const sy = bot - (s + 1) * segStep + 1;
        ctx.fillRect(bx, sy, barW, segH);
      }

      /* Segmenti accesi col gradiente gameplay */
      ctx.fillStyle = barGrad;
      for (let s = 0; s < litSegs; s++) {
        const sy = bot - (s + 1) * segStep + 1;
        ctx.fillRect(bx, sy, barW, segH);
      }

      /* Peak cap oro-ambra */
      const capY = Math.max(top, bot - pk * plotH - 5);
      const capGrad = ctx.createLinearGradient(0, capY, 0, capY + 5);
      capGrad.addColorStop(0, '#ffe9a8');
      capGrad.addColorStop(0.55, '#ffb428');
      capGrad.addColorStop(1, '#c07010');
      ctx.fillStyle = capGrad;
      ctx.fillRect(bx, capY, barW, 5);

      /* Etichetta frequenza */
      ctx.fillStyle = 'rgba(143, 220, 212, 0.9)';
      ctx.font = `400 12px ${FONT_VFD}`;
      ctx.textAlign = 'center';
      ctx.fillText(SPEC_BAND_LABELS[i] || '', bx + barW * 0.5, H - 10);
    }

    /* Overlay PAUSA se la radio è in pausa */
    if (face.stopped) {
      ctx.fillStyle = 'rgba(4, 12, 14, 0.56)';
      ctx.fillRect(left, top, plotW, plotH);
      ctx.fillStyle = '#ffe29a';
      ctx.shadowColor = 'rgba(255, 180, 50, 0.85)';
      ctx.shadowBlur = 14;
      ctx.font = `700 42px ${FONT_VFD}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P A U S A', W * 0.5, top + plotH * 0.5);
      ctx.shadowBlur = 0;
      ctx.textBaseline = 'alphabetic';
    }
    tex.needsUpdate = true;
  }

  function paintClassicDialScreen(face, nowMs) {
    if (!classicDial) return;
    const { ctx, canvas, tex, mesh, anim } = classicDial;
    const W = canvas.width;
    const H = canvas.height;

    const setStaticDialVisible = (vis) => {
      dialStaticMeshes3d.forEach((m) => { m.visible = vis; });
      sigMeshes3d.forEach((m) => { m.visible = vis; });
      if (cursorPivot) cursorPivot.visible = vis;
    };

    /* Helper: icona WhatsApp SVG-style e icona Sveglia campanella (stesso stile LCD del gameplay) */
    const drawWaIcon = (cx, cy, r, lit, countStr) => {
      ctx.save();
      const col = lit ? '#25d366' : 'rgba(48, 72, 68, 0.45)';
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      if (lit) {
        ctx.shadowColor = 'rgba(37, 211, 102, 0.65)';
        ctx.shadowBlur = 8;
      }
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.52);
      ctx.lineTo(cx - r * 0.95, cy + r * 0.95);
      ctx.closePath();
      ctx.stroke();
      /* Cornetta stilizzata dentro */
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx + 1, cy - 1, r * 0.46, Math.PI * 0.15, Math.PI * 0.88);
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (lit && countStr) {
        const bx = cx + r * 0.72;
        const by = cy - r * 0.72;
        ctx.fillStyle = '#dfffe8';
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#06140c';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(countStr).slice(0, 2), bx, by + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
      ctx.restore();
    };

    const drawAlarmIcon = (cx, cy, r, armed) => {
      ctx.save();
      const col = armed ? '#5fe8de' : 'rgba(48, 72, 68, 0.45)';
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      if (armed) {
        ctx.shadowColor = 'rgba(95, 232, 220, 0.65)';
        ctx.shadowBlur = 8;
      }
      ctx.lineWidth = 2.4;
      /* Campana sveglia */
      ctx.beginPath();
      ctx.arc(cx, cy - r * 0.15, r * 0.62, Math.PI, 0);
      ctx.lineTo(cx + r * 0.82, cy + r * 0.56);
      ctx.lineTo(cx - r * 0.82, cy + r * 0.56);
      ctx.closePath();
      ctx.stroke();
      /* Batacchio */
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.76, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      /* Orecchiette se armata */
      if (armed) {
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.2, r * 1.0, Math.PI * 1.15, Math.PI * 1.38);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy - r * 0.2, r * 1.0, Math.PI * 1.62, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.restore();
    };

    /* RADIO SPENTA: ripristina il bellissimo quadrante 3D inciso spento originale! */
    if (!face.power) {
      setStaticDialVisible(true);
      const offKey = `${face.alarmArmed ? 1 : 0}|${face.waLit ? `1:${face.waCount || ''}` : '0'}`;
      if (!face.alarmArmed && !face.waLit) {
        classicDial.lastOffKey = offKey;
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      if (offKey === classicDial.lastOffKey) return;
      classicDial.lastOffKey = offKey;
      ctx.clearRect(0, 0, W, H);
      if (face.waLit) drawWaIcon(W - 88, H - 36, 14, true, face.waCount);
      if (face.alarmArmed) drawAlarmIcon(W - 42, H - 36, 14, true);
      tex.needsUpdate = true;
      return;
    }

    /* RADIO ACCESA: nascondi le scritte statiche spente e disegna il quadrante illuminato 1:1 gameplay */
    classicDial.lastOffKey = '';
    setStaticDialVisible(false);
    mesh.visible = true;

    /* Aggiorna trigger animazioni al cambio stazione / brano */
    const stText = String(face.stationName || '').trim();
    if (stText !== anim.station) {
      anim.station = stText;
      anim.stationEnterAt = nowMs;
    }
    const mKey = `${face.artist || ''}|${face.track || ''}|${face.albumSrc || ''}`;
    if (mKey !== anim.metaKey) {
      anim.metaKey = mKey;
      anim.metaEnterAt = nowMs;
    }

    /* Cap fluido a ~25 fps per animazioni scorrevoli (marquee, ago, lampade, meteo bob, cover flip) */
    if (nowMs - classicDial.lastPaint < 38) return;
    classicDial.lastPaint = nowMs;

    const easeOutCubic = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);

    /* 1) Fondo vetro scuro illuminato del Dial identico al gameplay */
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0.0, '#0c1618');
    bg.addColorStop(0.45, '#070f11');
    bg.addColorStop(1.0, '#04090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    /* Doppia lampada dial calda ambrata (.dial-lamp-strip) con leggero respiro caldo */
    const lampPulse = 0.92 + 0.08 * Math.sin(nowMs * 0.0024);
    const drawLampStrip = (cy, hStrip, boost) => {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const gx = ctx.createLinearGradient(80, 0, W - 20, 0);
      const a1 = (0.13 * boost * lampPulse).toFixed(3);
      const a2 = (0.30 * boost * lampPulse).toFixed(3);
      const a3 = (0.26 * boost * lampPulse).toFixed(3);
      gx.addColorStop(0.00, 'rgba(255, 170, 51, 0)');
      gx.addColorStop(0.08, `rgba(255, 170, 51, ${a1})`);
      gx.addColorStop(0.22, `rgba(255, 204, 102, ${a2})`);
      gx.addColorStop(0.50, `rgba(255, 186, 90, ${a3})`);
      gx.addColorStop(0.78, `rgba(255, 204, 102, ${a2})`);
      gx.addColorStop(0.92, `rgba(255, 170, 51, ${a1})`);
      gx.addColorStop(1.00, 'rgba(255, 170, 51, 0)');
      const gy = ctx.createLinearGradient(0, cy - hStrip, 0, cy + hStrip);
      gy.addColorStop(0.0, 'rgba(255, 190, 90, 0)');
      gy.addColorStop(0.5, 'rgba(255, 205, 115, 1)');
      gy.addColorStop(1.0, 'rgba(255, 190, 90, 0)');
      /* Striscia morbida */
      ctx.fillStyle = gx;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.roundRect(78, cy - hStrip * 0.42, W - 98, hStrip * 0.84, 99);
      ctx.fill();
      /* Alone caldo verticale */
      ctx.fillStyle = gy;
      ctx.globalAlpha = 0.16 * boost * lampPulse;
      ctx.fillRect(78, cy - hStrip, W - 98, hStrip * 2);
      ctx.restore();
    };
    drawLampStrip(166, 46, face.am ? 0.68 : 1.12);
    drawLampStrip(292, 46, face.am ? 1.12 : 0.68);

    /* Ombra profonda lungo il perimetro interno del pozzetto vetro */
    const vigTop = ctx.createLinearGradient(0, 0, 0, 26);
    vigTop.addColorStop(0, 'rgba(0,0,0,0.68)');
    vigTop.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vigTop;
    ctx.fillRect(0, 0, W, 26);

    /* 2) Helper pozzetto Casio 7-segmenti (.readout) identico al gameplay */
    const drawCasioReadout = (cx, yTop, wBox, hBox, ghost, val, unit, active) => {
      const x0 = cx - wBox * 0.5;
      ctx.save();
      /* Pozzetto nero scavato */
      ctx.fillStyle = '#030405';
      ctx.beginPath();
      ctx.roundRect(x0, yTop, wBox, hBox, 6);
      ctx.fill();
      /* Ombra interna + bordo luminoso sottile */
      ctx.strokeStyle = active ? 'rgba(255, 240, 200, 0.22)' : 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      const innerShadow = ctx.createLinearGradient(0, yTop, 0, yTop + 18);
      innerShadow.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
      innerShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = innerShadow;
      ctx.fillRect(x0 + 2, yTop + 2, wBox - 4, 18);

      const numRight = x0 + wBox - 56;
      const baseLine = yTop + hBox * 0.74;
      /* Ghost 888.8 / 8888 */
      ctx.font = `700 40px ${FONT_CASIO}`;
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(48, 72, 68, 0.55)';
      ctx.fillText(ghost, numRight, baseLine);

      /* Cifre accese (oro caldo sulla banda attiva, spente sull'inattiva) */
      if (val) {
        if (active) {
          ctx.fillStyle = '#e8d7a8';
          ctx.shadowColor = 'rgba(232, 215, 168, 0.68)';
          ctx.shadowBlur = 11;
        } else {
          ctx.fillStyle = 'rgba(28, 48, 46, 0.42)';
          ctx.shadowBlur = 0;
        }
        ctx.fillText(val, numRight, baseLine);
        ctx.shadowBlur = 0;
      }

      /* Unità MHz / kHz */
      ctx.textAlign = 'left';
      ctx.font = `400 15px ${FONT_VFD}`;
      if (active) {
        ctx.fillStyle = '#e8d7a8';
        ctx.shadowColor = 'rgba(232, 215, 168, 0.55)';
        ctx.shadowBlur = 7;
      } else {
        ctx.fillStyle = '#1c302e';
        ctx.shadowBlur = 0;
      }
      ctx.fillText(unit, numRight + 8, baseLine - 2);
      ctx.shadowBlur = 0;

      /* Riflesso vetrino diagonale (.readout::before) */
      const sheen = ctx.createLinearGradient(x0, yTop, x0 + wBox * 0.45, yTop + hBox);
      sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.16)');
      sheen.addColorStop(0.32, 'rgba(255, 255, 255, 0.04)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.roundRect(x0 + 1, yTop + 1, wBox - 2, hBox - 2, 5);
      ctx.fill();
      ctx.restore();
    };

    /* 3) Testata in alto a sinistra: Logo Radio + Nome Stazione con animazioni gameplay */
    const headLeft = 22;
    const headRight = 368;
    const headCenterY = 50;
    const logoImg = getCorsSafeImage(face.stationLogoSrc);
    let nameLeft = headLeft;
    if (logoImg) {
      const lSize = 36;
      const lx = headLeft;
      const ly = headCenterY - lSize * 0.5;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.roundRect(lx, ly, lSize, lSize, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160, 210, 205, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(lx + 2, ly + 2, lSize - 4, lSize - 4, 3);
      ctx.clip();
      const ar = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
      let dw = lSize - 4;
      let dh = lSize - 4;
      if (ar > 1) dh = dw / ar;
      else dw = dh * ar;
      ctx.drawImage(logoImg, lx + (lSize - dw) * 0.5, ly + (lSize - dh) * 0.5, dw, dh);
      ctx.restore();
      nameLeft = headLeft + lSize + 12;
    }

    if (stText) {
      const slotW = Math.max(40, headRight - nameLeft);
      const upperName = stText.toUpperCase();
      ctx.save();
      ctx.beginPath();
      ctx.rect(nameLeft, 14, slotW, 74);
      ctx.clip();

      ctx.font = `400 28px ${FONT_VFD}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (face.stationGold) {
        ctx.fillStyle = '#e8d7a8';
        ctx.shadowColor = 'rgba(232, 215, 168, 0.65)';
        ctx.shadowBlur = 10;
      } else {
        ctx.fillStyle = '#9fe8e0';
        ctx.shadowColor = 'rgba(120, 255, 240, 0.5)';
        ctx.shadowBlur = 9;
      }

      const textW = ctx.measureText(upperName).width;
      const enterElapsed = nowMs - anim.stationEnterAt;
      let ox = 0;
      let alpha = 1;

      if (enterElapsed >= 0 && enterElapsed < 720) {
        /* Animazione ingresso da destra (.is-name-enter) */
        const p = easeOutCubic(enterElapsed / 720);
        ox = (1 - p) * slotW * 0.85;
        alpha = Math.min(1, enterElapsed / 130);
      } else if (textW > slotW - 4) {
        /* Marquee scorrevole fluido continuo per nomi lunghi */
        const gap = 58;
        const cycle = textW + gap;
        const shift = ((nowMs * 0.042) % cycle);
        ctx.globalAlpha = 1;
        ctx.fillText(upperName, nameLeft - shift, headCenterY + 1);
        ctx.fillText(upperName, nameLeft - shift + cycle, headCenterY + 1);
        ctx.restore();
        /* già disegnato in loop */
        ox = null;
      } else if (!face.stationGold) {
        /* Sweep periodico (name-sweep-left ogni ~9.5s come nel gameplay) */
        const period = 9500;
        const sweepDur = 2600;
        const ph = (nowMs - anim.stationEnterAt) % period;
        if (ph > period - sweepDur) {
          const u = (ph - (period - sweepDur)) / sweepDur;
          if (u < 0.42) {
            const k = u / 0.42;
            ox = -k * (textW + 34);
            alpha = 1 - k * 0.8;
          } else {
            const k = easeOutCubic((u - 0.42) / 0.58);
            ox = (1 - k) * (slotW * 0.6 + 24);
            alpha = Math.min(1, (u - 0.42) / 0.14);
          }
        }
      }

      if (ox !== null) {
        ctx.globalAlpha = alpha;
        ctx.fillText(upperName, nameLeft + ox, headCenterY + 1);
        ctx.restore();
      }
    }

    /* 4) Pozzetto Casio FM centrato in alto */
    drawCasioReadout(W * 0.5, 16, 250, 74, '888.8', face.freqFm, 'MHz', !face.am);

    /* 5) Meteo in alto a destra (.locale-wx trasparente sul vetro, con bob icona + drift città) oppure OFFLINE */
    const showWx = !face.wxHidden && Boolean(face.wxCity || face.wxCond || face.wxDate);
    if (showWx) {
      const wxImg = getWxIconImage(face.wxSvg);
      ctx.save();
      ctx.globalAlpha = face.offline ? 0.22 : 0.96;
      const boxW = 318;
      const boxX = W - boxW - 14;
      const boxY = 14;
      const icoSize = 56;
      const icoX = boxX + 2;
      /* Animazione wx-orb-bob ogni 6.8s */
      const bobPeriod = 6800;
      const bobDur = 1050;
      const bPh = nowMs % bobPeriod;
      let bobY = 0;
      if (bPh < bobDur) {
        const u = bPh / bobDur;
        bobY = u < 0.32
          ? -11 * easeOutCubic(u / 0.32)
          : -11 * (1 - easeOutCubic((u - 0.32) / 0.68));
      }
      const icoY = boxY + 10 + bobY;
      if (wxImg) {
        ctx.save();
        ctx.shadowColor = 'rgba(230, 190, 100, 0.55)';
        ctx.shadowBlur = 9;
        ctx.drawImage(wxImg, icoX, icoY, icoSize, icoSize);
        ctx.restore();
      }

      const tx = icoX + icoSize + 12;
      ctx.textAlign = 'left';
      if (face.wxCity) {
        /* Animazione wx-city-drift ogni 13.5s */
        const dPeriod = 13500;
        const dDur = 1350;
        const dPh = (nowMs + 4200) % dPeriod;
        let dxCity = 0;
        let aCity = 1;
        if (dPh < dDur) {
          const u = dPh / dDur;
          if (u < 0.40) {
            const k = u / 0.40;
            dxCity = k * 42;
            aCity = 1 - k;
          } else if (u < 0.58) {
            dxCity = 42;
            aCity = 0;
          } else {
            const k = easeOutCubic((u - 0.58) / 0.42);
            dxCity = (1 - k) * 42;
            aCity = k;
          }
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(tx - 2, boxY, W - tx - 8, 32);
        ctx.clip();
        ctx.globalAlpha *= aCity;
        ctx.fillStyle = '#9fe8e0';
        ctx.shadowColor = 'rgba(120, 255, 240, 0.45)';
        ctx.shadowBlur = 7;
        ctx.font = `400 20px ${FONT_VFD}`;
        ctx.fillText(String(face.wxCity).toUpperCase().slice(0, 18), tx + dxCity, boxY + 26);
        ctx.restore();
      }
      if (face.wxCond) {
        ctx.fillStyle = 'rgba(160, 210, 205, 0.74)';
        ctx.font = `400 15px ${FONT_VFD}`;
        ctx.fillText(String(face.wxCond).toUpperCase().slice(0, 22), tx, boxY + 48);
      }
      if (face.wxDate) {
        ctx.save();
        ctx.fillStyle = 'rgba(232, 215, 168, 0.86)';
        ctx.shadowColor = 'rgba(230, 190, 100, 0.32)';
        ctx.shadowBlur = 5;
        ctx.font = `400 15px ${FONT_VFD}`;
        ctx.fillText(String(face.wxDate).toUpperCase().slice(0, 22), tx, boxY + 69);
        ctx.restore();
      }
      ctx.restore();
    }
    if (face.offline) {
      ctx.save();
      const ox = W - 210;
      const oy = 24;
      ctx.fillStyle = 'rgba(12, 14, 16, 0.78)';
      ctx.beginPath();
      ctx.roundRect(ox, oy, 192, 40, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 90, 70, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ff8a7a';
      ctx.shadowColor = 'rgba(255, 80, 60, 0.55)';
      ctx.shadowBlur = 8;
      ctx.font = `700 18px ${FONT_LABEL}`;
      ctx.textAlign = 'center';
      ctx.fillText('CONNESSIONE ASSENTE', ox + 96, oy + 26);
      ctx.restore();
    }

    /* 6) Mappatura completa Scale FM + AM (colori 1:1 gameplay: banda attiva = ORO, inattiva = CIANO) */
    const scaleL = 104;
    const scaleR = W - 66;
    const scaleW = scaleR - scaleL;

    const paletteActive = {
      base: 'rgba(232, 215, 168, 0.58)',
      minor: '#a88448',
      major: '#e8d7a8',
      label: '#e8d7a8',
      glow: 'rgba(232, 215, 168, 0.58)'
    };
    const paletteInactive = {
      base: 'rgba(90, 230, 220, 0.40)',
      minor: '#4abbb3',
      major: '#7ee8e0',
      label: '#6edfd6',
      glow: 'rgba(90, 230, 220, 0.25)'
    };

    /* 6a) Scala FM: 88..108 MHz (tacche verso l'alto, numeri sopra, pallino FM e unità MHz a destra) */
    const fmPal = !face.am ? paletteActive : paletteInactive;
    const fmBaseY = 192;
    ctx.save();
    /* Tag FM + pallino spia banda */
    ctx.fillStyle = fmPal.label;
    ctx.shadowColor = fmPal.glow;
    ctx.shadowBlur = !face.am ? 10 : 4;
    ctx.font = `700 32px ${FONT_LABEL}`;
    ctx.textAlign = 'left';
    ctx.fillText('FM', 24, fmBaseY - 8);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(72, fmBaseY - 18, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = !face.am ? '#58e88a' : 'rgba(90, 230, 220, 0.28)';
    if (!face.am) {
      ctx.shadowColor = 'rgba(60, 230, 120, 0.85)';
      ctx.shadowBlur = 8;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    /* Linea base FM */
    ctx.strokeStyle = fmPal.base;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(scaleL, fmBaseY);
    ctx.lineTo(scaleR, fmBaseY);
    ctx.stroke();

    /* Tacche FM ogni 0.5 MHz + numeri 88..108 */
    const fmMin = 88;
    const fmMax = 108;
    ctx.font = `400 18px ${FONT_VFD}`;
    ctx.textAlign = 'center';
    for (let i = 0; i <= 40; i++) {
      const f = fmMin + i * 0.5;
      const x = scaleL + ((f - fmMin) / (fmMax - fmMin)) * scaleW;
      const isMajor = (i % 4 === 0); /* 88, 90, ..., 108 */
      const isMid = !isMajor && (i % 2 === 0); /* 89, 91, ... */
      const hTick = isMajor ? 22 : (isMid ? 14 : 9);
      ctx.strokeStyle = isMajor ? fmPal.major : fmPal.minor;
      ctx.lineWidth = isMajor ? 2.2 : (isMid ? 1.5 : 1.1);
      ctx.beginPath();
      ctx.moveTo(x, fmBaseY);
      ctx.lineTo(x, fmBaseY - hTick);
      ctx.stroke();
      if (isMajor) {
        ctx.fillStyle = fmPal.label;
        ctx.shadowColor = fmPal.glow;
        ctx.shadowBlur = !face.am ? 8 : 3;
        ctx.fillText(String(Math.round(f)), x, fmBaseY - 30);
        ctx.shadowBlur = 0;
      }
    }
    /* Unità MHz a destra della scala FM (come nel gameplay) */
    ctx.textAlign = 'left';
    ctx.fillStyle = fmPal.label;
    ctx.font = `400 15px ${FONT_VFD}`;
    ctx.fillText('MHz', scaleR + 12, fmBaseY - 28);
    ctx.restore();

    /* 6b) Spia STEREO tra FM e AM a sinistra (posizione esatta del gameplay) */
    const stY = 236;
    const blinkOn = (Math.floor(nowMs / 425) % 2) === 0;
    const dotCol = face.locked
      ? '#3ddc78'
      : (face.noise ? '#ff5a45' : (blinkOn ? '#ffb040' : 'rgba(255, 176, 64, 0.16)'));
    ctx.save();
    /* Pallino luminoso 3D */
    ctx.beginPath();
    ctx.arc(32, stY - 5, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = dotCol;
    if (face.locked || face.noise || blinkOn) {
      ctx.shadowColor = dotCol;
      ctx.shadowBlur = 12;
    }
    ctx.fill();
    /* Punto luce interno */
    if (face.locked || face.noise || blinkOn) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(29.8, stY - 7.0, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    /* Scritta STEREO */
    ctx.fillStyle = face.stereo ? '#ffcc66' : 'rgba(255, 204, 102, 0.36)';
    ctx.shadowColor = 'rgba(255, 170, 50, 0.72)';
    ctx.shadowBlur = face.stereo ? 8 : 0;
    ctx.font = `700 17px ${FONT_LABEL}`;
    ctx.textAlign = 'left';
    ctx.fillText('STEREO', 45, stY + 1);
    ctx.restore();

    /* 6c) Scala AM: 530..1600 kHz (tacche verso il basso, numeri sotto, pallino AM e unità kHz a destra) */
    const amPal = face.am ? paletteActive : paletteInactive;
    const amBaseY = 276;
    ctx.save();
    /* Tag AM + pallino spia banda */
    ctx.fillStyle = amPal.label;
    ctx.shadowColor = amPal.glow;
    ctx.shadowBlur = face.am ? 10 : 4;
    ctx.font = `700 32px ${FONT_LABEL}`;
    ctx.textAlign = 'left';
    ctx.fillText('AM', 24, amBaseY + 32);
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(72, amBaseY + 22, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = face.am ? '#ffb238' : 'rgba(255, 178, 56, 0.36)';
    if (face.am) {
      ctx.shadowColor = 'rgba(255, 178, 56, 0.85)';
      ctx.shadowBlur = 8;
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    /* Linea base AM */
    ctx.strokeStyle = amPal.base;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(scaleL, amBaseY);
    ctx.lineTo(scaleR, amBaseY);
    ctx.stroke();

    const amMin = 530;
    const amMax = 1600;
    const amLabels = [530, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600];
    const amLabelSet = new Set(amLabels);
    ctx.font = `400 16px ${FONT_VFD}`;
    ctx.textAlign = 'center';
    for (let f = amMin; f <= amMax; f += 10) {
      const x = scaleL + ((f - amMin) / (amMax - amMin)) * scaleW;
      const isMajor = amLabelSet.has(f);
      const isMid = !isMajor && (f % 50 === 0);
      const hTick = isMajor ? 22 : (isMid ? 14 : 8);
      ctx.strokeStyle = isMajor ? amPal.major : amPal.minor;
      ctx.lineWidth = isMajor ? 2.1 : (isMid ? 1.4 : 0.9);
      ctx.beginPath();
      ctx.moveTo(x, amBaseY);
      ctx.lineTo(x, amBaseY + hTick);
      ctx.stroke();
      if (isMajor) {
        ctx.fillStyle = amPal.label;
        ctx.shadowColor = amPal.glow;
        ctx.shadowBlur = face.am ? 8 : 3;
        ctx.fillText(String(f), x, amBaseY + 42);
        ctx.shadowBlur = 0;
      }
    }
    /* Unità kHz a destra della scala AM (come nel gameplay) */
    ctx.textAlign = 'left';
    ctx.fillStyle = amPal.label;
    ctx.font = `400 15px ${FONT_VFD}`;
    ctx.fillText('kHz', scaleR + 12, amBaseY + 41);
    ctx.restore();

    /* 6d) Ago / Cursore luminoso verticale (.needle) */
    const tune01 = Math.max(0, Math.min(1, Number(face.tune01) || 0));
    const needleX = scaleL + tune01 * scaleW;
    ctx.save();
    const nGrad = ctx.createLinearGradient(0, 124, 0, 336);
    nGrad.addColorStop(0.0, '#ffe08a');
    nGrad.addColorStop(0.42, '#ffb040');
    nGrad.addColorStop(1.0, '#ff8a18');
    ctx.shadowColor = 'rgba(255, 160, 40, 0.95)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = nGrad;
    ctx.beginPath();
    ctx.roundRect(needleX - 2.2, 124, 4.4, 212, 2);
    ctx.fill();
    /* Filo centrale brillante */
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 245, 200, 0.72)';
    ctx.fillRect(needleX - 0.8, 126, 1.6, 208);
    ctx.restore();

    /* 7) Fascia inferiore sinistra (.dial-foot): Copertina + Artista + Titolo con animazioni gameplay */
    const footLeft = 22;
    const footRight = 368;
    const metaElapsed = nowMs - anim.metaEnterAt;
    const artEnter = (metaElapsed >= 0 && metaElapsed < 580) ? easeOutCubic(metaElapsed / 580) : 1;
    const artTextEnter = (metaElapsed >= 40 && metaElapsed < 620) ? easeOutCubic((metaElapsed - 40) / 580) : (metaElapsed < 40 ? 0 : 1);
    const titleEnter = (metaElapsed >= 100 && metaElapsed < 680) ? easeOutCubic((metaElapsed - 100) / 580) : (metaElapsed < 100 ? 0 : 1);

    const albumImg = getCorsSafeImage(face.albumSrc) || null;
    let textLeft = footLeft;
    if (albumImg) {
      const aSize = 68;
      const ax = footLeft;
      const ay = H - 86;
      /* Animazione flip periodica (album-art-flip ogni 11s, durata 1.35s) */
      const fPeriod = 11000;
      const fDur = 1350;
      const fPh = (nowMs - anim.metaEnterAt + 3500) % fPeriod;
      let scaleX = 1;
      if (fPh < fDur && artEnter >= 1) {
        scaleX = Math.cos((fPh / fDur) * Math.PI * 2);
      }
      const enterDx = (1 - artEnter) * -90;
      ctx.save();
      ctx.globalAlpha = Math.max(0, artEnter);
      ctx.translate(ax + enterDx + aSize * 0.5, ay + aSize * 0.5);
      ctx.scale(Math.abs(scaleX) < 0.06 ? 0.06 : Math.abs(scaleX), 1);
      ctx.beginPath();
      ctx.roundRect(-aSize * 0.5, -aSize * 0.5, aSize, aSize, 6);
      ctx.clip();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(-aSize * 0.5, -aSize * 0.5, aSize, aSize);
      if (scaleX >= 0) {
        ctx.drawImage(albumImg, -aSize * 0.5, -aSize * 0.5, aSize, aSize);
      } else {
        /* Retro vinile durante la rotazione */
        ctx.fillStyle = '#0e1718';
        ctx.fillRect(-aSize * 0.5, -aSize * 0.5, aSize, aSize);
        ctx.strokeStyle = 'rgba(232, 215, 168, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, aSize * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#e8d7a8';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = Math.max(0, artEnter);
      ctx.strokeStyle = 'rgba(150, 230, 220, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(ax + enterDx, ay, aSize, aSize, 6);
      ctx.stroke();
      ctx.restore();
      textLeft = footLeft + aSize + 14;
    }

    const drawMarqueeRow = (rawText, yBase, fontSpec, color, glowCol, enterProg, speedPxPerSec) => {
      const txt = String(rawText || '').trim().toUpperCase();
      if (!txt) return;
      const slotW = Math.max(40, footRight - textLeft);
      ctx.save();
      ctx.beginPath();
      ctx.rect(textLeft, yBase - 24, slotW, 32);
      ctx.clip();
      ctx.font = fontSpec;
      ctx.textAlign = 'left';
      ctx.fillStyle = color;
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 7;
      ctx.globalAlpha = Math.max(0, enterProg);
      const tw = ctx.measureText(txt).width;
      const enterDx = (1 - enterProg) * slotW * 0.95;
      if (tw > slotW - 4 && enterProg >= 0.99) {
        const gap = 52;
        const cycle = tw + gap;
        const shift = ((nowMs * (speedPxPerSec / 1000)) % cycle);
        ctx.fillText(txt, textLeft - shift, yBase);
        ctx.fillText(txt, textLeft - shift + cycle, yBase);
      } else {
        ctx.fillText(txt, textLeft + enterDx, yBase);
      }
      ctx.restore();
    };

    if (face.artist || face.track) {
      drawMarqueeRow(face.artist, H - 56, `400 20px ${FONT_VFD}`, '#ffd98a', 'rgba(232, 215, 168, 0.45)', artTextEnter, 36);
      drawMarqueeRow(face.track, H - 26, `400 19px ${FONT_VFD}`, '#9fe8e0', 'rgba(120, 255, 240, 0.45)', titleEnter, 42);
    }

    /* 8) Pozzetto Casio AM centrato in basso */
    drawCasioReadout(W * 0.5, H - 88, 250, 74, '8888', face.freqAm, 'kHz', face.am);

    /* 9) Icone stato in basso a destra: WhatsApp + Sveglia (allineate identiche al gameplay) */
    drawWaIcon(W - 92, H - 36, 15, Boolean(face.waLit), face.waCount);
    drawAlarmIcon(W - 44, H - 36, 15, Boolean(face.alarmArmed));

    if (face.isVideo) {
      ctx.save();
      ctx.fillStyle = '#a8ddff';
      ctx.shadowColor = 'rgba(100, 190, 255, 0.55)';
      ctx.shadowBlur = 7;
      ctx.font = `700 18px ${FONT_LABEL}`;
      ctx.textAlign = 'right';
      ctx.fillText('TV', W - 134, H - 29);
      ctx.restore();
    }

    /* Sottile riflesso vetro diagonale complessivo del quadrante */
    ctx.save();
    const glassSheen = ctx.createLinearGradient(0, 0, W * 0.35, H * 0.75);
    glassSheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.055)');
    glassSheen.addColorStop(0.35, 'rgba(255, 255, 255, 0.015)');
    glassSheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glassSheen;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    tex.needsUpdate = true;
  }

  function rigGameplayParts(modelRoot) {
    if (isSonoraModel) {
      isMini50Model = false;
      isClassic7080Model = false;
      isVintage50Model = false;
      return;
    }
    const by = (re) => collectMeshes(modelRoot, (name) => re.test(name));
    isMini50Model = Boolean(modelRoot.getObjectByName('Mini50_VolKnob') || modelRoot.getObjectByName('Mini50_Btn_Power'));
    mini50Rig = null;
    if (isMini50Model) {
      isClassic7080Model = false;
      isVintage50Model = false;
      const grab = (name) => {
        const obj = modelRoot.getObjectByName(name) || null;
        if (!obj) return null;
        let frontMat = null;
        obj.traverse((c) => {
          if (!c.isMesh || frontMat) return;
          const mats = Array.isArray(c.material) ? c.material : [c.material];
          const hit = mats.find((m) => m && /FrontMat|_Mat$/i.test(m.name || '')) || mats[0];
          if (hit) frontMat = hit;
        });
        return {
          obj,
          mat: frontMat,
          x0: obj.position.x,
          y0: obj.position.y,
          z0: obj.position.z
        };
      };
      mini50Rig = {
        vol: grab('Mini50_VolKnob'),
        tune: grab('Mini50_TuneKnob'),
        tone: grab('Mini50_ToneKnob'),
        toneSlider: grab('Mini50_ToneSlider'),
        mono: grab('Mini50_MonoLever'),
        needle: grab('Mini50_DialNeedle'),
        glow: grab('Mini50_DialGlow'),
        signalLed: grab('Mini50_SignalLed'),
        btnPower: grab('Mini50_Btn_Power'),
        btnPause: grab('Mini50_Btn_Pause'),
        btnFm: grab('Mini50_Btn_Fm'),
        btnAm: grab('Mini50_Btn_Am'),
        btnChDown: grab('Mini50_Btn_ChDown'),
        btnChUp: grab('Mini50_Btn_ChUp'),
        btnCast: grab('Mini50_Btn_Cast')
      };
      if (mini50Rig.glow?.mat) {
        mini50Rig.glow.mat.transparent = true;
        mini50Rig.glow.mat.depthWrite = false;
        mini50Rig.glow.mat.blending = THREE.AdditiveBlending;
        mini50Rig.glow.mat.opacity = 0;
      }
      if (mini50Rig.signalLed?.obj) {
        mini50Rig.signalLed.obj.visible = false;
        if (mini50Rig.signalLed.mat) {
          mini50Rig.signalLed.mat.transparent = true;
          mini50Rig.signalLed.mat.depthWrite = false;
          mini50Rig.signalLed.mat.opacity = 0;
        }
      }
      return;
    }
    isClassic7080Model = by(/Tuner.*fluted flywheel|Station indicator blade|Clock.*faceted light pipe/i).length > 0;
    if (isClassic7080Model) isVintage50Model = false;
    tunePivot = spinPivot(modelRoot, by(/Tuning fluted grip|Molded concentric tuning|Tuning index|Tuner.*fluted flywheel|Tuner dished dial|Domed tuner hub|Tuner edging/i));
    volPivot = spinPivot(modelRoot, by(/Volume fluted grip|Spun volume cap|Volume index|Volume.*splined grip|Volume medallion|Volume edging/i));
    powerPivot = spinPivot(modelRoot, by(/Power pivoted rocker/i));
    pausePivot = spinPivot(modelRoot, by(/Pause pivoted rocker|Transport pivoted rocker|Pause inlay/i));
    if (isClassic7080Model) {
      /* Ago Signal Meter: perno esatto alla base inferiore-destra di Needle */
      const needleMeshes = by(/^Needle$/i);
      if (needleMeshes.length) {
        const nb = meshLocalBox(modelRoot, needleMeshes[0]);
        const pivot = new THREE.Group();
        modelRoot.add(pivot);
        pivot.position.set(nb.max.x, (nb.min.y + nb.max.y) * 0.5, nb.min.z);
        needleMeshes.forEach((m) => pivot.attach(m));
        signalPivot = pivot;
      } else {
        signalPivot = null;
      }
    } else {
      signalPivot = spinPivot(modelRoot, by(/Tapered signal pointer/i));
    }
    cursorPivot = spinPivot(modelRoot, by(/Sliding dial cursor|Station indicator blade/i));
    cursorX0 = cursorPivot ? cursorPivot.position.x : 0;
    cursorCenterX = cursorX0;
    cursorTravel = 0.09;
    const scaleMarks = by(/Frequency chart|Cream dial ink printed scale|Station scale enamel|FM dial hairlines/i);
    if (cursorPivot && scaleMarks.length) {
      modelRoot.updateMatrixWorld(true);
      const box = new THREE.Box3();
      scaleMarks.forEach((m) => box.expandByObject(m));
      const span = box.getSize(new THREE.Vector3()).x / (modelRoot.scale.x || 1);
      if (isClassic7080Model) {
        const localCenter = modelRoot.worldToLocal(box.getCenter(new THREE.Vector3()));
        cursorCenterX = localCenter.x;
        if (span > 0.02) cursorTravel = span * 0.80;
      } else if (span > 0.02) {
        cursorTravel = span * 0.42;
      }
    }
    const slides = [
      [/FM\/?AM selector|FM\/?AM toggle/i, 0.014],
      [/MONO\/?STEREO selector/i, 0.013],
      [/AUTO\/?MANUAL selector/i, 0.011],
      [/PRESET selector|PRESET toggle/i, 0]
    ];
    slideParts = slides.map(([re, travel]) => {
      const meshes = by(re);
      const pivot = spinPivot(modelRoot, meshes);
      return pivot ? { pivot, x0: pivot.position.x, y0: pivot.position.y, z0: pivot.position.z, travel } : null;
    }).filter(Boolean);
    matBag = rememberMaterials(modelRoot);
    applyClassicFinish(finish);

    /* Classic 70/80: mappa i 28 segmenti 3D reali dell'orologio + spie Pilot + lancetta Tuning + schermi live */
    clockDigits3d = [];
    clockSegMeshes3d = [];
    clockSeps3d = [];
    clockSepMeshes3d = [];
    sigMeshes3d = [];
    dialStaticMeshes3d = [];
    pilotTopMats = [];
    pilotBotMats = [];
    tunerPointerMesh = null;
    if (isClassic7080Model) {
      /* Lancetta dorata sul pomello Tuning (a ore 12 = 0° in locale di tunePivot) */
      if (tunePivot) {
        const ptrGeom = new THREE.BoxGeometry(0.0021, 0.0018, 0.0086);
        const ptrMat = new THREE.MeshStandardMaterial({
          color: 0xf4d57c,
          emissive: 0xc99628,
          emissiveIntensity: 0.45,
          metalness: 0.65,
          roughness: 0.24
        });
        tunerPointerMesh = new THREE.Mesh(ptrGeom, ptrMat);
        tunerPointerMesh.name = '__classicTunerPointer';
        tunerPointerMesh.position.set(0, -0.0032, 0.0124);
        tunePivot.add(tunerPointerMesh);
      }
      const segEntries = by(/Clock.*light.*pipe/i).map((mesh) => {
        const b = meshLocalBox(modelRoot, mesh);
        const c = b.getCenter(new THREE.Vector3());
        const sz = b.getSize(new THREE.Vector3());
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        clockSegMeshes3d.push(mesh);
        return { mesh, mat, cx: c.x, cz: c.z, horiz: sz.x > sz.z };
      });
      if (segEntries.length === 28) {
        segEntries.sort((p, q) => p.cx - q.cx);
        for (let d = 0; d < 4; d++) {
          const grp = segEntries.slice(d * 7, d * 7 + 7);
          const hs = grp.filter((g) => g.horiz).sort((p, q) => q.cz - p.cz);
          const vs = grp.filter((g) => !g.horiz);
          const midX = grp.reduce((s, g) => s + g.cx, 0) / grp.length;
          const vL = vs.filter((g) => g.cx < midX).sort((p, q) => q.cz - p.cz);
          const vR = vs.filter((g) => g.cx >= midX).sort((p, q) => q.cz - p.cz);
          clockDigits3d.push({
            a: hs[0]?.mat, g: hs[1]?.mat, d: hs[2]?.mat,
            f: vL[0]?.mat, e: vL[1]?.mat,
            b: vR[0]?.mat, c: vR[1]?.mat
          });
        }
      }
      by(/Clock.*separator/i).forEach((mesh) => {
        clockSepMeshes3d.push(mesh);
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat) clockSeps3d.push(mat);
      });
      sigMeshes3d = by(/^(Signature|Band description)$/i);
      dialStaticMeshes3d = by(/^(Band(\.?0*\d+)?|FM dial hairlines|AM dial hairlines|FM frequency(\.?0*\d+)?|AM frequency(\.?0*\d+)?|Station indicator blade)$/i);
      by(/Pilot.*lens/i).forEach((mesh) => {
        const b = meshLocalBox(modelRoot, mesh);
        const c = b.getCenter(new THREE.Vector3());
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (!mat) return;
        if (c.z > 0.16) pilotTopMats.push(mat);
        else pilotBotMats.push(mat);
      });
      setupClassicLiveScreens(modelRoot);
    }
  }

  function paintClassicClockOverlay(face, theme, on, tint) {
    if (!classicClock) return;
    const digits = String(face.clockDigits || '0000').padStart(4, '0').slice(0, 4);
    const hh = digits.slice(0, 2);
    const mm = digits.slice(2, 4);
    const ss = String(face.clockSecs || '00').padStart(2, '0').slice(0, 2);
    const colon = Boolean(face.clockColon);
    const crownStep = theme === 'corona' ? Math.floor(((Number(ss) || 0) * 1000 + (Number(face.clockMs) || 0)) / 120) : 0;
    const key = [
      theme, on ? 1 : 0, tint, hh, mm, ss, colon ? 1 : 0, crownStep,
      face.alarmArmed ? 1 : 0, face.clockDate || '', face.clockCity || '', face.clockTemp || '', face.coronaDate || ''
    ].join('|');
    if (key === classicClock.lastKey) return;
    classicClock.lastKey = key;

    const { ctx, canvas, tex } = classicClock;
    const W = canvas.width;
    const H = canvas.height;
    const litCol = tint === 'red' ? '#ff5252' : (tint === 'white' ? '#f2faff' : '#62f4ff');
    const glowCol = tint === 'red' ? 'rgba(255,70,70,0.75)' : (tint === 'white' ? 'rgba(220,245,255,0.65)' : 'rgba(80,235,255,0.75)');
    const dimCol = tint === 'red' ? 'rgba(255,80,80,0.14)' : (tint === 'white' ? 'rgba(220,240,255,0.14)' : 'rgba(80,220,230,0.14)');

    /* Fondo pannello LCD scuro */
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#071113');
    bg.addColorStop(1, '#040a0c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (theme === 'corona') {
      /* Corona di 60 tacche luminose sull'arco + HH:MM:SS con secondi fluidi */
      const secTotal = (Number(ss) || 0) + (Number(face.clockMs) || 0) / 1000;
      const cx = W * 0.5;
      const cy = H * 0.92;
      const rx = W * 0.45;
      const ry = H * 0.78;
      for (let i = 0; i < 60; i++) {
        const a = Math.PI + (i / 59) * Math.PI;
        const litSeg = on && i <= Math.floor(secTotal);
        const x1 = cx + Math.cos(a) * (rx - 12);
        const y1 = cy + Math.sin(a) * (ry - 10);
        const x2 = cx + Math.cos(a) * rx;
        const y2 = cy + Math.sin(a) * ry;
        ctx.strokeStyle = litSeg ? litCol : dimCol;
        ctx.lineWidth = i % 5 === 0 ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = on ? litCol : dimCol;
      if (on) { ctx.shadowColor = glowCol; ctx.shadowBlur = 12; }
      ctx.font = `700 40px ${FONT_CASIO}`;
      ctx.fillText(`${hh}:${mm}:${ss}`, cx, H * 0.66);
      ctx.shadowBlur = 0;
      if (face.coronaDate) {
        ctx.fillStyle = on ? 'rgba(210, 238, 240, 0.78)' : dimCol;
        ctx.font = `400 14px ${FONT_VFD}`;
        ctx.fillText(String(face.coronaDate).toUpperCase().slice(0, 28), cx, H - 12);
      }
      ctx.restore();
      tex.needsUpdate = true;
      return;
    }

    /* Digital clock: HH:MM + SS secondi che continuano normalmente + riga meta (ALARM / DATA / CITTÀ / TEMP) */
    ctx.save();
    /* Ghost 88:88 + 88 in DSEG7 Classic */
    ctx.textAlign = 'left';
    ctx.font = `700 60px ${FONT_CASIO}`;
    const wPair = ctx.measureText('88').width;
    const wColon = ctx.measureText(':').width;
    const xHH = 20;
    const xColon = xHH + wPair;
    const xMM = xColon + wColon;
    const xSS = Math.max(318, xMM + wPair + 14);
    ctx.fillStyle = dimCol;
    ctx.fillText('88', xHH, 74);
    ctx.fillText(':', xColon, 74);
    ctx.fillText('88', xMM, 74);
    ctx.font = `700 32px ${FONT_CASIO}`;
    ctx.fillText('88', xSS, 68);

    if (on) {
      ctx.fillStyle = litCol;
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 14;
      ctx.font = `700 60px ${FONT_CASIO}`;
      ctx.fillText(hh, xHH, 74);
      if (colon) ctx.fillText(':', xColon, 74);
      ctx.fillText(mm, xMM, 74);
      /* Secondi vivi */
      ctx.font = `700 32px ${FONT_CASIO}`;
      ctx.fillText(ss, xSS, 68);
      ctx.shadowBlur = 0;
    }

    /* Riga meta inferiore: ALARM · DATA · CITTÀ · TEMP °C */
    const metaY = H - 14;
    ctx.font = `400 15px ${FONT_VFD}`;
    ctx.fillStyle = (on && face.alarmArmed) ? '#ffbe48' : dimCol;
    ctx.fillText('ALARM', 18, metaY);

    ctx.fillStyle = on ? litCol : dimCol;
    if (face.clockDate) ctx.fillText(String(face.clockDate).toUpperCase().slice(0, 10), 92, metaY);
    if (face.clockCity) ctx.fillText(String(face.clockCity).toUpperCase().slice(0, 4), 212, metaY);

    ctx.textAlign = 'right';
    const tempVal = String(face.clockTemp || '--').trim();
    ctx.fillStyle = on ? litCol : dimCol;
    ctx.fillText(`TEMP ${tempVal}°C`, W - 16, metaY);
    ctx.restore();
    tex.needsUpdate = true;
  }

  function applyClassicClock3d(face) {
    const theme = String(face.clockTheme || 'casio');
    const on = Boolean(face.power);
    const tint = String(face.clockTint || 'cyan');
    const useOverlay = Boolean(classicClock) && (theme === 'digital' || theme === 'corona');

    if (classicClock) classicClock.mesh.visible = useOverlay;
    clockSegMeshes3d.forEach((m) => { m.visible = !useOverlay; });
    clockSepMeshes3d.forEach((m) => { m.visible = !useOverlay; });

    if (useOverlay) {
      paintClassicClockOverlay(face, theme, on, tint);
      return;
    }

    if (!clockDigits3d.length) return;
    const digits = String(face.clockDigits || '0000').padStart(4, '0').slice(0, 4);
    const colon = Boolean(face.clockColon);
    const cKey = `casio|${on ? 1 : 0}|${digits}|${colon ? 1 : 0}|${tint}`;
    if (cKey === classicClockKey) return;
    classicClockKey = cKey;

    const litHex = tint === 'red' ? 0xff4a4a : (tint === 'white' ? 0xf2faff : 0x5ef2ff);
    const ghostHex = 0x0b1618;
    for (let d = 0; d < 4; d++) {
      const map = SEG7_DIGITS[digits[d]] || SEG7_DIGITS['0'];
      const slot = clockDigits3d[d];
      ['a', 'b', 'c', 'd', 'e', 'f', 'g'].forEach((k) => {
        const mat = slot[k];
        if (!mat) return;
        const lit = on && Boolean(map[k]);
        mat.color.setHex(lit ? litHex : ghostHex);
        if (mat.emissive) {
          mat.emissive.setHex(lit ? litHex : 0x000000);
          mat.emissiveIntensity = lit ? 1.15 : 0;
        }
      });
    }
    clockSeps3d.forEach((mat) => {
      const lit = on && colon;
      mat.color.setHex(lit ? litHex : ghostHex);
      if (mat.emissive) {
        mat.emissive.setHex(lit ? litHex : 0x000000);
        mat.emissiveIntensity = lit ? 1.15 : 0;
      }
    });
  }

  function applyGameplayFace(face) {
    if (!face) return;
    const nowMs = performance.now();
    if (isMini50Model && mini50Rig) {
      const r = mini50Rig;
      const on = Boolean(face.power);
      const stopped = Boolean(face.stopped);
      const am = Boolean(face.am);
      const stereo = Boolean(face.stereo);
      const cast = Boolean(face.castActive);
      const vol01 = Math.max(0, Math.min(1, Number(face.volume01 ?? 0.5)));
      const tune01 = Math.max(0, Math.min(1, Number(face.tune01 ?? 0.5)));
      const tone01 = Math.max(0, Math.min(1, Number(face.tone01 ?? 0.65)));
      const chD = Boolean(face.chDownPressed);
      const chU = Boolean(face.chUpPressed);
      const locked = Boolean(face.locked);
      const key = [
        on ? 1 : 0, stopped ? 1 : 0, am ? 1 : 0, stereo ? 1 : 0, cast ? 1 : 0,
        locked ? 1 : 0, chD ? 1 : 0, chU ? 1 : 0,
        Math.round(vol01 * 200), Math.round(tune01 * 200), Math.round(tone01 * 200)
      ].join('|');
      if (key === faceKey) return;
      faceKey = key;

      /* Spazio locale Mini50 GLB: +X destra, +Z alto, -Y fronte -> +rotation.y ruota CW guardando da fronte */
      const volDeg = (-140 + vol01 * 280) - 38.3;
      const tuneDeg = (-145 + tune01 * 290) - 34.4;
      const toneDeg = (-135 + tone01 * 270) - 43.4;
      if (r.vol?.obj) r.vol.obj.rotation.y = THREE.MathUtils.degToRad(volDeg);
      if (r.tune?.obj) r.tune.obj.rotation.y = THREE.MathUtils.degToRad(tuneDeg);
      if (r.tone?.obj) r.tone.obj.rotation.y = THREE.MathUtils.degToRad(toneDeg);
      if (r.toneSlider?.obj) r.toneSlider.obj.position.z = r.toneSlider.z0 + (tone01 - 0.5) * 0.0151;
      if (r.mono?.obj) r.mono.obj.rotation.y = THREE.MathUtils.degToRad(stereo ? 180 : 0);

      /* Lancetta rossa verticale TUNING SCALE (0 = alto, 1 = basso) + bagliore caldo quando accesa */
      if (r.needle?.obj) {
        r.needle.obj.position.z = r.needle.z0 + (0.5 - tune01) * 0.0510;
        if (r.needle.mat?.emissive) {
          r.needle.mat.emissive.setHex(on ? 0xff4c22 : 0x000000);
          r.needle.mat.emissiveIntensity = on ? 1.15 : 0;
        }
      }
      if (r.glow?.mat) {
        r.glow.mat.opacity = on ? 0.24 : 0.0;
        r.glow.obj.visible = on;
      }

      /* Lucina segnale nel riquadro sotto TUNING SCALE: spenta = invisibile, accesa = verde con musica / rosso senza */
      if (r.signalLed?.obj) {
        r.signalLed.obj.visible = on;
        if (r.signalLed.mat) {
          if (!on) {
            r.signalLed.mat.opacity = 0;
            if (r.signalLed.mat.emissive) {
              r.signalLed.mat.emissive.setHex(0x000000);
              r.signalLed.mat.emissiveIntensity = 0;
            }
          } else if (locked) {
            r.signalLed.mat.opacity = 0.82;
            r.signalLed.mat.color.setHex(0x4be884);
            if (r.signalLed.mat.emissive) {
              r.signalLed.mat.emissive.setHex(0x3be878);
              r.signalLed.mat.emissiveIntensity = 0.8;
            }
          } else {
            r.signalLed.mat.opacity = 0.8;
            r.signalLed.mat.color.setHex(0xe84c3d);
            if (r.signalLed.mat.emissive) {
              r.signalLed.mat.emissive.setHex(0xff4a3a);
              r.signalLed.mat.emissiveIntensity = 0.7;
            }
          }
        }
      }

      /* 7 Pulsanti FUNCTIONS: rientro fisico ben visibile in profondità (+Y locale) + lucine (CH-/CH+ SENZA luce!) */
      const setBtn = (slot, down, emitHex = 0x000000, emitInt = 0, darken = false) => {
        if (!slot?.obj) return;
        slot.obj.position.y = slot.y0 + (down ? 0.0052 : 0);
        slot.obj.scale.setScalar(down ? 0.96 : 1.0);
        if (slot.mat) {
          if (slot.mat.color) slot.mat.color.setHex(darken && down ? 0xb0b0b0 : 0xffffff);
          if (slot.mat.emissive) {
            slot.mat.emissive.setHex(emitInt > 0 ? emitHex : 0x000000);
            slot.mat.emissiveIntensity = emitInt;
          }
        }
      };
      setBtn(r.btnPower, on, 0x3be878, on ? 0.65 : 0);
      setBtn(r.btnPause, stopped, 0xffad38, stopped ? 0.55 : 0);
      setBtn(r.btnFm, !am, 0xffc668, (on && !am) ? 0.38 : 0);
      setBtn(r.btnAm, am, 0xffc668, (on && am) ? 0.38 : 0);
      setBtn(r.btnChDown, chD, 0x000000, 0, true);
      setBtn(r.btnChUp, chU, 0x000000, 0, true);
      setBtn(r.btnCast, cast, 0x3b9eff, cast ? 0.75 : 0);
      return;
    }
    if ((isVintage50Model || isMini50Model) && liveDomFace && !editPose) return;
    if (isClassic7080Model) {
      if (liveDomFace && !editPose) return;
      /* Schermi live (spettrometro/TV + dial FM/AM) e orologio 3D aggiornati in tempo reale */
      paintClassicSpecScreen(face, nowMs);
      paintClassicDialScreen(face, nowMs);
      applyClassicClock3d(face);

      /* Ago Signal Meter continuo a 60fps */
      if (signalPivot) {
        const sig01 = face.power
          ? Math.max(0, Math.min(1, Number(face.signal01 ?? ((Number(face.signalDeg || -45.8) + 45.8) / 91.6))))
          : 0;
        /* A riposo Needle è già tutto a sinistra (-50.9°); ruota su +Y verso destra fino a ~+96° */
        signalPivot.rotation.y = THREE.MathUtils.degToRad(sig01 * 96);
      }

      const key = [
        face.power ? 1 : 0,
        face.stopped ? 1 : 0,
        Math.round((face.tuneDeg || 0) * 10),
        Math.round((face.volDeg || 0) * 10),
        face.am ? 1 : 0,
        face.stereo ? 1 : 0,
        face.manual ? 1 : 0,
        face.preset ? 1 : 0,
        face.castActive ? 1 : 0,
        face.isVideo ? 1 : 0,
        face.hasVideo ? 1 : 0,
        Math.round((face.tune01 || 0) * 200),
      ].join('|');
      if (key === faceKey) return;
      faceKey = key;

      /* Classic 70/80 in spazio locale modelRoot: -Y è verso la camera, +X destra, +Z alto.
       * - Volume index nel modello 3D a riposo sta a +147.8° (sul 10): sottraiamo 147.8°
       *   così volDeg (-150°=0, 0°=5, +150°=10) punta esattamente allo stesso numero del gameplay.
       * - Tuning nel modello 3D ha scala 88..108 da -124° a +125° (98 a 0°): mappiamo tune01. */
      const pTune = Math.max(0, Math.min(1, face.tune01 ?? 0.5));
      if (tunePivot) tunePivot.rotation.y = THREE.MathUtils.degToRad(-124 + pTune * 249);
      if (volPivot) volPivot.rotation.y = THREE.MathUtils.degToRad((face.volDeg || 0) - 147.8);
      if (cursorPivot) {
        cursorPivot.position.x = cursorCenterX + (pTune - 0.5) * cursorTravel;
      }
      if (powerPivot) powerPivot.rotation.x = face.power ? 0.16 : -0.14;
      if (pausePivot) pausePivot.rotation.x = face.stopped ? 0.16 : -0.12;
      /* Posizioni di riposo nel modello: FM=sx, STEREO=dx, MANUAL=dx, PRESET=centro */
      const dxClassic = [
        face.am ? 0.014 : 0,
        face.stereo ? 0 : -0.013,
        face.manual ? 0 : -0.011,
        0
      ];
      slideParts.forEach((part, i) => {
        part.pivot.position.x = part.x0 + dxClassic[i];
        part.pivot.position.y = part.y0 + (i === 3 && face.preset ? 0.0022 : 0);
      });
      const on = Boolean(face.power);
      /* Spie Pilot top-right (TV) e bottom-right (Power/Settings) */
      pilotTopMats.forEach((mat) => {
        const tvOn = on && Boolean(face.isVideo);
        const tvAvail = on && Boolean(face.hasVideo);
        mat.color.setHex(tvOn ? 0x62d8ff : (tvAvail ? 0x266c8a : 0x162228));
        if (mat.emissive) {
          mat.emissive.setHex(tvOn ? 0x48ccff : (tvAvail ? 0x1c5670 : 0x000000));
          mat.emissiveIntensity = tvOn ? 1.1 : (tvAvail ? 0.45 : 0);
        }
      });
      pilotBotMats.forEach((mat) => {
        mat.color.setHex(on ? 0xffcf6a : 0x2b2416);
        if (mat.emissive) {
          mat.emissive.setHex(on ? 0xffb236 : 0x000000);
          mat.emissiveIntensity = on ? 0.95 : 0;
        }
      });
      matBag.forEach((rec) => {
        const ch = /CH [−\-+] key/i.test(rec.name);
        const cast = /CAST key/i.test(rec.name);
        const blade = /Station indicator blade/i.test(rec.name);
        const pauseInlay = /Pause inlay/i.test(rec.name);
        const sigFace = /Signal meter recessed face/i.test(rec.name);
        if (ch || cast || blade || pauseInlay || sigFace) {
          if (on) rec.mat.color.copy(rec.color);
          else rec.mat.color.copy(rec.color).multiplyScalar(sigFace ? 1.0 : 0.4);
          if (rec.mat.emissive) {
            if (on && ch) {
              rec.mat.emissive.set(0x2ce060);
              rec.mat.emissiveIntensity = 0.55;
            } else if (on && cast) {
              rec.mat.emissive.set(face.castActive ? 0x55a8ff : 0x3674ff);
              rec.mat.emissiveIntensity = face.castActive ? 1.1 : 0.45;
            } else if (on && blade) {
              rec.mat.emissive.set(0xff6230);
              rec.mat.emissiveIntensity = 0.95;
            } else if (on && pauseInlay && face.stopped) {
              rec.mat.emissive.set(0xffbe42);
              rec.mat.emissiveIntensity = 0.9;
            } else if (on && sigFace) {
              rec.mat.emissive.set(0x1f3c38);
              rec.mat.emissiveIntensity = 0.55;
            } else if (rec.emissive) {
              rec.mat.emissive.copy(rec.emissive);
              rec.mat.emissiveIntensity = 0;
            } else {
              rec.mat.emissive.set(0x000000);
              rec.mat.emissiveIntensity = 0;
            }
          }
        }
      });
      return;
    }
    const key = [
      face.power ? 1 : 0,
      face.stopped ? 1 : 0,
      Math.round((face.tuneDeg || 0) * 10),
      Math.round((face.volDeg || 0) * 10),
      face.am ? 1 : 0,
      face.stereo ? 1 : 0,
      face.manual ? 1 : 0,
      face.preset ? 1 : 0,
      Math.round((face.signalDeg || 0) * 2),
      Math.round((face.tune01 || 0) * 200),
    ].join('|');
    if (key === faceKey) return;
    faceKey = key;
    const zOf = (deg) => -THREE.MathUtils.degToRad(deg || 0);
    if (tunePivot) tunePivot.rotation.z = zOf(face.tuneDeg);
    if (volPivot) volPivot.rotation.z = zOf(face.volDeg);
    if (signalPivot) signalPivot.rotation.z = zOf(face.signalDeg);
    if (cursorPivot) {
      const p = Math.max(0, Math.min(1, face.tune01 ?? 0.5));
      cursorPivot.position.x = cursorX0 + (p - 0.5) * cursorTravel;
    }
    if (powerPivot) powerPivot.rotation.x = face.power ? 0.32 : -0.22;
    if (pausePivot) pausePivot.rotation.x = face.stopped ? 0.28 : -0.16;
    const dx = [
      face.am ? 0.006 : -0.012,
      face.stereo ? 0.006 : -0.012,
      face.manual ? 0.006 : -0.012,
      0
    ];
    slideParts.forEach((part, i) => {
      part.pivot.position.x = part.x0 + dx[i];
      part.pivot.position.z = part.z0 + (i === 3 && face.preset ? -0.004 : 0);
    });
    const on = Boolean(face.power);
    matBag.forEach((rec) => {
      const lamp = /pilot lens|Lamp ferrule/i.test(rec.name);
      const ch = /Channel (Down|Up) key/i.test(rec.name);
      const cast = /Cast key/i.test(rec.name);
      if (on) rec.mat.color.copy(rec.color);
      else rec.mat.color.copy(rec.color).multiplyScalar(lamp ? 0.22 : 0.48);
      if (rec.mat.emissive) {
        if (on && lamp) rec.mat.emissive.set(0xc8f6ff);
        else if (on && ch) rec.mat.emissive.set(0x39e86a);
        else if (on && cast) rec.mat.emissive.set(0x3c78ff);
        else if (rec.emissive) rec.mat.emissive.copy(rec.emissive);
        else rec.mat.emissive.set(0x000000);
        rec.mat.emissiveIntensity = on && (lamp || ch || cast) ? (lamp ? 0.85 : 0.55) : 0;
      }
    });
  }

  function getRadioFrontNormal(out = new THREE.Vector3()) {
    /* In spazio locale di modelRoot (prima di baseUprightQuat), la faccia frontale punta lungo -Y.
     * Applichiamo il quaternion mondo reale (yawQ * baseUprightQuat) così funziona per qualsiasi rotY! */
    if (modelRootRef) {
      modelRootRef.updateMatrixWorld(true);
      out.set(0, -1, 0).applyQuaternion(modelRootRef.quaternion);
      out.y = 0;
      if (out.lengthSq() >= 1e-6) return out.normalize();
    }
    return out.set(0, 0, 1);
  }

  function refreshAnchorFromModel() {
    if (!modelRootRef) return;
    modelRootRef.updateMatrixWorld(true);
    const worldBox = new THREE.Box3().setFromObject(modelRootRef);
    const placed = worldBox.getCenter(new THREE.Vector3());

    /* Misura larghezza/altezza/profondità REALI della faccia frontale (indipendenti da livePose.rotY) */
    let faceW = worldBox.getSize(new THREE.Vector3()).x || radioW;
    let faceH = worldBox.getSize(new THREE.Vector3()).y || radioH;
    let faceD = worldBox.getSize(new THREE.Vector3()).z || radioD;
    if (baseUprightQuat && Math.abs(livePose.rotY) > 1e-4) {
      const savedQ = modelRootRef.quaternion.clone();
      modelRootRef.quaternion.copy(baseUprightQuat);
      modelRootRef.updateMatrixWorld(true);
      const unrotSize = new THREE.Box3().setFromObject(modelRootRef).getSize(new THREE.Vector3());
      modelRootRef.quaternion.copy(savedQ);
      modelRootRef.updateMatrixWorld(true);
      if (unrotSize.x > 1e-4) faceW = unrotSize.x;
      if (unrotSize.y > 1e-4) faceH = unrotSize.y;
      if (unrotSize.z > 1e-4) faceD = unrotSize.z;
    }

    radioW = faceW;
    radioH = faceH;
    radioD = faceD;
    radioZFace = worldBox.max.z;
    radioFrontZ = worldBox.max.z;
    radioYCenter = placed.y;
    radioAnchor.set(placed.x, placed.y, worldBox.max.z);

    /* Centro ESATTO della faccia frontale della radio 3D (anche quando ruotata di rotY sul mobile!) */
    const front = getRadioFrontNormal(_frontVec);
    radioFaceCenter.copy(placed).addScaledVector(front, faceD * 0.5);
  }

  function fullPhotoDist(planeW, planeH) {
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(fovEnd * 0.5));
    const aspect = Math.max(0.35, window.innerWidth / Math.max(1, window.innerHeight));
    const distH = (planeH * 0.5) / tanHalf;
    const distW = (planeW * 0.5) / (tanHalf * aspect);
    return Math.max(distH, distW) * 1.01;
  }

  function computeWorkshopFrame() {
    const planeH = 10;
    const planeW = planeH * photoAspect;
    const benchV = 1 - 0.763;
    const benchU = 0.5;
    const targetH = planeH * 0.22;
    const distStart = fullPhotoDist(planeW, planeH);
    return {
      distEnd: distStart * 0.42,
      distStart,
      planeW,
      planeH,
      targetH,
      seatX: (benchU - 0.5) * planeW,
      seatY: (benchV - 0.5) * planeH
    };
  }

  let cleanFaceRect = null;
  function getCleanTargetRect() {
    if (!targetEl?.getBoundingClientRect) return cleanFaceRect;
    if (targetEl.closest?.('.is-portrait-stereo')) return cleanFaceRect;
    const transformed = Boolean(targetEl.closest?.('.is-live-3d-face'));
    if (!transformed) {
      const r = targetEl.getBoundingClientRect();
      if (r && r.width > 60 && r.height > 40) {
        cleanFaceRect = { left: r.left, top: r.top, width: r.width, height: r.height };
      }
      return cleanFaceRect || r;
    }
    return cleanFaceRect;
  }

  function calibrateCameraEndpoints() {
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const aspect = vw / vh;
    const rect = getCleanTargetRect();
    const fracH = rect && rect.height > 40 ? rect.height / vh : 0.88;
    const fracW = rect && rect.width > 60 ? rect.width / vw : 0.86;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(fovEnd * 0.5));

    const ax = radioAnchor.x;
    const ay = radioAnchor.y;
    const az = radioFrontZ;

    /* Ballo: radio ferma e dritta. Lontano la camera è un filo più alta (si vede il tetto). Vicino è frontale. */
    if (videoPlate && !editPose) {
      applyLivePoseToModel();
      const face = radioFaceCenter.lengthSq() > 1e-8
        ? radioFaceCenter.clone()
        : new THREE.Vector3(ax, ay, az);
      const front = getRadioFrontNormal(_frontVec).clone();
      const faceCorners = (liveDomFace && isLiveDomFaceModel() && modelRootRef) ? getLiveFaceLocalCorners() : null;
      let effH = radioH;
      let effW = radioW;
      let exactFaceCenter = null;
      if (faceCorners) {
        modelRootRef.updateMatrixWorld(true);
        const pTL = faceCorners[0].clone().applyMatrix4(modelRootRef.matrixWorld);
        const pTR = faceCorners[1].clone().applyMatrix4(modelRootRef.matrixWorld);
        const pBL = faceCorners[2].clone().applyMatrix4(modelRootRef.matrixWorld);
        const pBR = faceCorners[3].clone().applyMatrix4(modelRootRef.matrixWorld);
        effW = Math.max(1e-4, pTL.distanceTo(pTR));
        effH = Math.max(1e-4, pTL.distanceTo(pBL));
        exactFaceCenter = pTL.add(pTR).add(pBL).add(pBR).multiplyScalar(0.25);
      }
      const readRect = (fn, fallback) => {
        try {
          const r = typeof fn === 'function' ? fn() : null;
          if (r && r.width > 40 && r.height > 30) {
            return { left: r.left, top: r.top, width: r.width, height: r.height };
          }
        } catch (e) { /* ignore */ }
        return fallback;
      };
      const nearFallback = (rect && rect.width > 60 && rect.height > 40)
        ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height }
        : { left: vw * 0.08, top: vh * 0.08, width: vw * 0.84, height: vh * 0.78 };
      const nearRect = readRect(getNearRect, nearFallback);
      const farR = readRect(getFarRect, {
        left: vw * 0.28,
        top: vh * 0.42,
        width: vw * 0.44,
        height: vh * 0.36
      });
      const place = (screen, fitW, fitH, elev, target, pull = 1) => {
        const fH = THREE.MathUtils.clamp(screen.height / vh, 0.08, 0.96);
        const fW = THREE.MathUtils.clamp(screen.width / vw, 0.08, 0.96);
        const dH = fitH / (2 * tanHalf * fH);
        const dW = fitW / (2 * tanHalf * aspect * fW);
        let dist = Math.max(0.35, (dH + dW) * 0.5);
        dist /= Math.max(0.78, Math.cos(elev));
        dist *= pull;
        const dir = front.clone();
        const c = Math.cos(elev);
        dir.x *= c;
        dir.y = Math.sin(elev);
        dir.z *= c;
        if (dir.lengthSq() < 1e-6) dir.set(0, Math.sin(elev), Math.cos(elev));
        dir.normalize();
        const look = target.clone();
        const cam = look.clone().addScaledVector(dir, dist);
        const offYpx = (screen.top + screen.height * 0.5) - vh * 0.5;
        const offXpx = (screen.left + screen.width * 0.5) - vw * 0.5;
        const visH = 2 * dist * tanHalf;
        const visW = visH * aspect;
        const dy = (offYpx / vh) * visH;
        const dx = -(offXpx / vw) * visW;
        look.x += dx;
        look.y += dy;
        cam.x += dx;
        cam.y += dy;
        return { look, cam, dist };
      };
      const near = place(nearRect, effW, effH, 0, exactFaceCenter || face);
      /* Mini 50: inquadratura intera, già stabile. Classic e Vintage: stesso punto
         (la facciata) da lontano e da vicino, così la radio non scivola. */
      let far;
      if (isMini50Model) {
        const body = new THREE.Vector3(radioAnchor.x, radioYCenter, radioFrontZ - radioD * 0.5);
        far = place(farR, radioW, radioH, 0.22, body, 1);
      } else {
        const anchor = exactFaceCenter || face;
        far = place(farR, effW, effH, 0, anchor, 1);
      }
      lookEnd.copy(near.look);
      camEnd.copy(near.cam);
      lookStart.copy(far.look);
      camStart.copy(far.cam);
      camDistStart = far.dist;
      worldCamArc = false;
      return;
    }

    /*
     * Posa custom / edit: radio ferma sulla posa.
     * Playback: SEMPRE dolly dalla stanza verso la radio (non riusare la cam di edit =
     * worldCam, altrimenti start==end e l’animazione non si vede).
     */
    if (editPose) {
      /* Editor: stessa direzione della stanza, abbastanza largo da vedere il piano. Radio dritta. */
      const face = new THREE.Vector3(ax, ay, az);
      let dir = new THREE.Vector3(0, 0.12, 1);
      if (useWorld && worldCamPos) dir = worldCamPos.clone().sub(face);
      dir.y = Math.max(0.05, Math.min(0.35, dir.y));
      if (dir.lengthSq() < 1e-4) dir.set(0, 0.12, 1);
      dir.normalize();
      const dist = Math.max(3.4, radioH * 3.5);
      lookEnd.copy(face);
      camEnd.copy(face).addScaledVector(dir, dist);
      camStart.copy(camEnd);
      lookStart.copy(lookEnd);
      camDistStart = dist;
      return;
    }

    /* Falegname: parte con la foto intera. Zoom millimetrico fino al rettangolo ESATTO del .chassis. */
    if (isWorkshop && !editPose && workshopFrame) {
      const distFull = fullPhotoDist(workshopFrame.planeW, workshopFrame.planeH);
      workshopFrame.distStart = distFull;
      const faceCorners = (liveDomFace && isLiveDomFaceModel() && modelRootRef) ? getLiveFaceLocalCorners() : null;
      const isClassicDom = Boolean(faceCorners);
      let fitH = radioH;
      let fitW = radioW;
      let fc = null;
      if (isClassicDom) {
        modelRootRef.updateMatrixWorld(true);
        const pTL = faceCorners[0].clone().applyMatrix4(modelRootRef.matrixWorld);
        const pTR = faceCorners[1].clone().applyMatrix4(modelRootRef.matrixWorld);
        const pBL = faceCorners[2].clone().applyMatrix4(modelRootRef.matrixWorld);
        const pBR = faceCorners[3].clone().applyMatrix4(modelRootRef.matrixWorld);
        fitW = Math.max(1e-4, pTL.distanceTo(pTR));
        fitH = Math.max(1e-4, pTL.distanceTo(pBL));
        fc = pTL.add(pTR).add(pBL).add(pBR).multiplyScalar(0.25);
      }
      const fH = THREE.MathUtils.clamp(fracH, 0.16, 0.96);
      const fW = THREE.MathUtils.clamp(fracW, 0.16, 0.96);
      const dH = fitH / (2 * tanHalf * fH);
      const dW = fitW / (2 * tanHalf * aspect * fW);
      const distEnd = Math.max(0.4, (dH + dW) * 0.5);
      const dropAt = (dist) => 0.03 * (2 * Math.max(0.05, dist) * tanHalf);
      const dropStart = dropAt(distFull);
      lookStart.set(0, dropStart, 0);
      camStart.set(0, dropStart, distFull);
      if (isClassicDom && fc) {
        /*
         * Arrivo = centro esatto del .chassis CSS naturale (misurato senza is-live-3d-face).
         * Se il rettangolo non è affidabile, forza il centro schermo: evita lo scatto a sinistra all’handoff.
         */
        const hasRect = Boolean(rect && rect.width > 60 && rect.height > 40);
        const offYpx = hasRect ? (rect.top + rect.height * 0.5 - vh * 0.5) : 0;
        const offXpx = hasRect ? (rect.left + rect.width * 0.5 - vw * 0.5) : 0;
        const visH = 2 * distEnd * tanHalf;
        const visW = visH * aspect;
        const dy = (offYpx / vh) * visH;
        const dx = -(offXpx / vw) * visW;
        lookEnd.set(fc.x + dx, fc.y + dy, fc.z);
        camEnd.set(fc.x + dx, fc.y + dy, fc.z + distEnd);
      } else {
        const dropEnd = dropAt(distEnd);
        lookEnd.set(ax, ay + dropEnd, az);
        camEnd.set(ax, ay + dropEnd, az + distEnd);
      }
      camDistStart = distFull;
      return;
    }

    /* La radio non si muove. La camera arriva sulla faccia; l’inquadratura resta lo sfondo. */
    const face = radioFaceCenter.lengthSq() > 1e-8
      ? radioFaceCenter.clone()
      : new THREE.Vector3(ax, ay, az);
    const front = getRadioFrontNormal(_frontVec).clone();

    let distEnd;
    const faceCorners = (liveDomFace && isLiveDomFaceModel() && !editPose && modelRootRef) ? getLiveFaceLocalCorners() : null;
    const isClassicDom = Boolean(faceCorners);
    let effH = radioH;
    let effW = radioW;
    let exactFaceCenter = null;
    if (isClassicDom) {
      modelRootRef.updateMatrixWorld(true);
      const pTL = faceCorners[0].clone().applyMatrix4(modelRootRef.matrixWorld);
      const pTR = faceCorners[1].clone().applyMatrix4(modelRootRef.matrixWorld);
      const pBL = faceCorners[2].clone().applyMatrix4(modelRootRef.matrixWorld);
      const pBR = faceCorners[3].clone().applyMatrix4(modelRootRef.matrixWorld);
      effW = Math.max(1e-4, pTL.distanceTo(pTR));
      effH = Math.max(1e-4, pTL.distanceTo(pBL));
      exactFaceCenter = pTL.add(pTR).add(pBL).add(pBR).multiplyScalar(0.25);
    }
    if (useWorld) {
      const fH = THREE.MathUtils.clamp(fracH, 0.25, 0.96);
      const fW = THREE.MathUtils.clamp(fracW, 0.25, 0.96);
      const dH = effH / (2 * tanHalf * fH);
      const dW = effW / (2 * tanHalf * aspect * fW);
      distEnd = (dH + dW) * 0.5;
    } else {
      const distForH = effH / (2 * tanHalf * fracH);
      const distForW = effW / (2 * tanHalf * aspect * fracW);
      distEnd = (distForH + distForW) * 0.5;
    }

    /*
     * Soggiorno 3D: la telecamera avanza lungo un arco orbitale morbido dalla posa
     * panoramica della stanza fino a portarsi perfettamente frontale e in bolla
     * (perpendicolare alla faccia frontale della radio 3D, zero inclinazione)
     * così all'arrivo coincide dritta col gameplay 2D.
     */
    if (useWorld && worldCamPos) {
      /* Compensa eventuale spostamento del .chassis rispetto al centro schermo */
      const offYpx = (rect && rect.height > 40) ? (rect.top + rect.height * 0.5 - vh * 0.5) : 0;
      const offXpx = (rect && rect.width > 60) ? (rect.left + rect.width * 0.5 - vw * 0.5) : 0;
      const worldVisH = 2 * distEnd * tanHalf;
      const worldVisW = worldVisH * aspect;
      const dy = (offYpx / vh) * worldVisH;
      const dx = -(offXpx / vw) * worldVisW;
      /* right = up × front (asse orizzontale destro visto dalla camera verso la faccia) */
      _rightVec.crossVectors(worldUp, front).normalize();

      lookEnd.copy(exactFaceCenter || face).addScaledVector(_rightVec, dx);
      lookEnd.y += dy;
      camEnd.copy(lookEnd).addScaledVector(front, distEnd);
      camEnd.y = lookEnd.y;

      camStart.copy(worldCamPos);
      lookStart.copy(worldCamLook || face);
      worldCamArc = true;
      camDistStart = Math.max(0.5, camStart.distanceTo(face));
      return;
    }
    worldCamArc = false;

    const dirStart = front.clone();
    dirStart.y = 0.1;
    dirStart.normalize();
    const distStart = Math.max(distEnd * (isWorkshop ? 2.2 : 2.7), isWorkshop ? 3.8 : 5.2);
    lookEnd.copy(face);
    camEnd.copy(face).addScaledVector(front, distEnd);
    camEnd.y = lookEnd.y;
    lookStart.copy(face);
    camStart.copy(face).addScaledVector(dirStart, distStart);
    camDistStart = Math.max(0.5, camStart.distanceTo(face));
  }

  function createFeatheredAlphaMap(padFrac = 0.065) {
    const sz = 256;
    const cv = document.createElement('canvas');
    cv.width = sz;
    cv.height = sz;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(sz, sz);
    const pad = Math.max(2, Math.round(sz * padFrac));
    const ramp = (d) => {
      if (d >= pad) return 1;
      const t = Math.max(0, d / pad);
      return 0.5 - 0.5 * Math.cos(Math.PI * t);
    };
    for (let y = 0; y < sz; y++) {
      const ay = Math.min(ramp(y), ramp(sz - 1 - y));
      for (let x = 0; x < sz; x++) {
        const ax = Math.min(ramp(x), ramp(sz - 1 - x));
        const v = Math.round(ax * ay * 255);
        const i = (y * sz + x) * 4;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function buildProjectedRoom(texRoomEmpty, texRoomWall, texRoomDetail) {
    /* Falegname: foto panoramica + inserto centrale HD macro 2.3K fuso senza stacchi. */
    if (isWorkshop) {
      const fr = workshopFrame;
      if (texRoomEmpty && fr) {
        texRoomEmpty.anisotropy = maxAniso;
        texRoomEmpty.generateMipmaps = true;
        texRoomEmpty.minFilter = THREE.LinearMipmapLinearFilter;
        texRoomEmpty.magFilter = THREE.LinearFilter;
        texRoomEmpty.needsUpdate = true;
        const photo = new THREE.Mesh(
          new THREE.PlaneGeometry(fr.planeW, fr.planeH),
          new THREE.MeshBasicMaterial({ map: texRoomEmpty, toneMapped: false })
        );
        photo.position.set(0, 0, 0);
        photo.frustumCulled = false;
        scene.add(photo);

        if (texRoomDetail) {
          texRoomDetail.anisotropy = maxAniso;
          texRoomDetail.generateMipmaps = true;
          texRoomDetail.minFilter = THREE.LinearMipmapLinearFilter;
          texRoomDetail.magFilter = THREE.LinearFilter;
          texRoomDetail.needsUpdate = true;
          /* Finestra UV esatta della patch HD: u in [0.32, 0.68], v in [0.40, 0.88] */
          const du = 0.68 - 0.32;
          const dv = 0.88 - 0.40;
          const uMid = (0.32 + 0.68) * 0.5;
          const vMid = (0.40 + 0.88) * 0.5;
          const detailAlpha = createFeatheredAlphaMap(0.065);
          const detail = new THREE.Mesh(
            new THREE.PlaneGeometry(fr.planeW * du, fr.planeH * dv),
            new THREE.MeshBasicMaterial({
              map: texRoomDetail,
              alphaMap: detailAlpha,
              transparent: true,
              depthWrite: false,
              toneMapped: false
            })
          );
          detail.position.set(
            (uMid - 0.5) * fr.planeW,
            (0.5 - vMid) * fr.planeH,
            0.002
          );
          detail.frustumCulled = false;
          scene.add(detail);
        }
      }
      return;
    }

    const projCam = new THREE.PerspectiveCamera(fovStart, camera.aspect, 0.05, 40);
    projCam.position.copy(camStart);
    projCam.lookAt(lookStart);
    projCam.updateMatrixWorld(true);
    projCam.updateProjectionMatrix();
    const vBias = camera.aspect > photoAspect ? -0.055 : 0.0;

    if (texRoomWall) texRoomWall.anisotropy = maxAniso;
    if (texRoomEmpty) texRoomEmpty.anisotropy = maxAniso;

    const bgZ = -1.45;
    const distToBg = camStart.z - bgZ;
    const visH = 2 * distToBg * Math.tan(THREE.MathUtils.degToRad(fovStart * 0.5));
    const visW = visH * Math.max(photoAspect, camera.aspect);
    const bgGeom = new THREE.PlaneGeometry(visW * 1.55, visH * 1.55, 32, 20);
    const bgMat = new THREE.MeshBasicMaterial({
      map: texRoomEmpty || texRoomWall || null,
      color: 0xffffff
    });
    const bgMesh = new THREE.Mesh(bgGeom, bgMat);
    bgMesh.position.set(0.18, radioYCenter + 0.06, bgZ);
    projectGeometryUVsFromCamera(bgMesh, projCam, photoAspect, vBias);
    scene.add(bgMesh);

    const tableMat = new THREE.MeshBasicMaterial({
      map: texRoomEmpty || null,
      color: 0xffffff
    });

    const tblW = 6.8;
    const tblBackZ = -0.82;
    const tblFrontZ = 0.88;
    const tblD = tblFrontZ - tblBackZ;
    const tblCenterZ = (tblBackZ + tblFrontZ) * 0.5;
    const tblX = 0.12;

    const topGeom = new THREE.PlaneGeometry(tblW, tblD, 48, 24);
    topGeom.rotateX(-Math.PI / 2);
    const tableTop = new THREE.Mesh(topGeom, tableMat);
    tableTop.position.set(tblX, 0.0, tblCenterZ);
    projectGeometryUVsFromCamera(tableTop, projCam, photoAspect, vBias);
    scene.add(tableTop);

    const frontH = 1.55;
    const frontGeom = new THREE.PlaneGeometry(tblW, frontH, 48, 14);
    const tableFront = new THREE.Mesh(frontGeom, tableMat);
    tableFront.position.set(tblX, -frontH * 0.5, tblFrontZ);
    projectGeometryUVsFromCamera(tableFront, projCam, photoAspect, vBias);
    scene.add(tableFront);

    const shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(tblW, tblD),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.set(tblX, 0.0015, tblCenterZ);
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    const contactTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(radioW * 1.14, 0.76),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.84
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0.02, 0.003, -0.01);
    scene.add(contactShadow);
  }

  function applyCameraAt(t) {
    /* Radio inchiodata sulla posa salvata: ogni frame la re-applica. */
    applyLivePoseToModel();
    if (isWorkshop) {
      const e = t * t * (3 - 2 * t);
      /* Zoom proporzionale (esponenziale su Z: crescita visiva costante, arrivo morbido senza strappo finale). */
      const z0 = Math.max(0.05, camStart.z - lookEnd.z);
      const z1 = Math.max(0.05, camEnd.z - lookEnd.z);
      const zRel = z0 * Math.pow(z1 / z0, e);
      const zNow = lookEnd.z + zRel;
      const pLin = Math.abs(z0 - z1) > 1e-4 ? THREE.MathUtils.clamp((z0 - zRel) / (z0 - z1), 0, 1) : e;
      camPos.set(
        lerp(camStart.x, camEnd.x, pLin),
        lerp(camStart.y, camEnd.y, pLin),
        zNow
      );
      lookPos.set(
        lerp(lookStart.x, lookEnd.x, pLin),
        lerp(lookStart.y, lookEnd.y, pLin),
        lerp(lookStart.z, lookEnd.z, pLin)
      );
      camera.fov = lerp(fovStart, fovEnd, e);
      camera.updateProjectionMatrix();
    } else if (useWorld && worldCamArc) {
      /* Soggiorno 3D: mentre la camera avanza, compie un arco fluido per raddrizzarsi
       * completamente di fronte alla faccia della radio un attimo prima dell'arrivo. */
      const eDist = easeInOutQuart(t);
      const tAng = Math.min(1, t / 0.88);
      const eAng = tAng < 0.5
        ? 4 * tAng * tAng * tAng
        : 1 - Math.pow(-2 * tAng + 2, 3) / 2;
      const tLook = Math.min(1, t / 0.84);
      const eLook = tLook < 0.5
        ? 4 * tLook * tLook * tLook
        : 1 - Math.pow(-2 * tLook + 2, 3) / 2;
      const v0 = _worldArcA.copy(camStart).sub(lookEnd);
      const v1 = _worldArcB.copy(camEnd).sub(lookEnd);
      const d0 = Math.max(0.05, v0.length());
      const d1 = Math.max(0.05, v1.length());
      v0.multiplyScalar(1 / d0);
      v1.multiplyScalar(1 / d1);
      _worldArcQ.setFromUnitVectors(v0, v1);
      _worldArcQe.slerpQuaternions(_worldArcIdent, _worldArcQ, eAng);
      camPos.copy(v0).applyQuaternion(_worldArcQe).multiplyScalar(lerp(d0, d1, eDist)).add(lookEnd);
      lookPos.set(
        lerp(lookStart.x, lookEnd.x, eLook),
        lerp(lookStart.y, lookEnd.y, eLook),
        lerp(lookStart.z, lookEnd.z, eLook)
      );
      camera.fov = lerp(fovStart, fovEnd, eDist);
      camera.updateProjectionMatrix();
    } else {
      const e = easeDolly(t);
      camPos.set(
        lerp(camStart.x, camEnd.x, e),
        lerp(camStart.y, camEnd.y, e),
        lerp(camStart.z, camEnd.z, e)
      );
      lookPos.set(
        lerp(lookStart.x, lookEnd.x, e),
        lerp(lookStart.y, lookEnd.y, e),
        lerp(lookStart.z, lookEnd.z, e)
      );
      if (Math.abs(camera.fov - fovEnd) > 0.01) {
        camera.fov = fovEnd;
        camera.updateProjectionMatrix();
      }
    }
    /* Classic e Vintage: inclinazione leggera, uniforme dall’inizio alla fine del viaggio. Mini 50 no. */
    if (videoPlate && !isMini50Model) {
      const lin = plateFixed ? 1 : (1 - THREE.MathUtils.clamp(t, 0, 1));
      const remain = plateHoldFar ? lin * lin : lin;
      const tilt = plateTilt * remain;
      const yaw = plateYaw * remain;
      if (tilt > 0.001 || Math.abs(yaw) > 0.001) {
        const offset = camPos.clone().sub(lookPos);
        const dist = Math.max(0.05, offset.length());
        offset.multiplyScalar(1 / dist);
        const horiz = Math.hypot(offset.x, offset.z);
        const heading = (horiz > 1e-6 ? Math.atan2(offset.x, offset.z) : 0) + yaw;
        const elev = Math.asin(THREE.MathUtils.clamp(offset.y, -1, 1)) + tilt;
        const ce = Math.cos(elev);
        camPos.copy(lookPos).addScaledVector(
          new THREE.Vector3(Math.sin(heading) * ce, Math.sin(elev), Math.cos(heading) * ce),
          dist
        );
      }
    }
    if (![camPos.x, camPos.y, camPos.z, lookPos.x, lookPos.y, lookPos.z].every(Number.isFinite)) {
      return;
    }
    camera.position.copy(camPos);
    camera.lookAt(lookPos);
    try { applyGameplayFace(getFace?.()); } catch (err) { /* ignore */ }
    renderer.render(scene, camera);
    if (liveDomFace && isLiveDomFaceModel() && !editPose) emitFaceQuad(false);
  }

  let parkedAsBg = false;
  let classicDomBacking = null;

  /*
   * 1:1 su misure gameplay: apertura faceplate GLB = facciata DOM = .chassis.
   * Fonte: `02 • Recessed faceplate` (±0.2325 × 0.0025..0.2305).
   * Niente rientranza/boost: altrimenti lo scatolo 3D risulta più grande del gameplay.
   */
  const CLASSIC_FACE_W = 0.465;
  const CLASSIC_FACE_H = 0.228;
  const CLASSIC_FACE_Y = 0.0018;
  const CLASSIC_FACE_CZ = 0.1165;
  const _faceHw = CLASSIC_FACE_W * 0.5;
  const _faceHh = CLASSIC_FACE_H * 0.5;
  const CLASSIC_FACE_LOCAL = [
    new THREE.Vector3(-_faceHw, CLASSIC_FACE_Y, CLASSIC_FACE_CZ + _faceHh), /* TL */
    new THREE.Vector3(_faceHw, CLASSIC_FACE_Y, CLASSIC_FACE_CZ + _faceHh),  /* TR */
    new THREE.Vector3(-_faceHw, CLASSIC_FACE_Y, CLASSIC_FACE_CZ - _faceHh), /* BL */
    new THREE.Vector3(_faceHw, CLASSIC_FACE_Y, CLASSIC_FACE_CZ - _faceHh)   /* BR */
  ];
  const _quadTmp = new THREE.Vector3();

  function isLiveDomFaceModel() {
    return Boolean(
      isClassic7080Model
      || (isVintage50Model && vintage50FaceLocal)
      || (isMini50Model && mini50FaceLocal)
      || (isSonoraModel && sonoraFaceLocal)
    );
  }

  function getLiveFaceLocalCorners() {
    if (isClassic7080Model) return CLASSIC_FACE_LOCAL;
    if (isVintage50Model && vintage50FaceLocal) return vintage50FaceLocal;
    if (isMini50Model && mini50FaceLocal) return mini50FaceLocal;
    if (isSonoraModel && sonoraFaceLocal) return sonoraFaceLocal;
    return null;
  }

  function getFaceScreenQuad() {
    const corners = getLiveFaceLocalCorners();
    if (!modelRootRef || !corners || disposed) return null;
    modelRootRef.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return null;
    const pts = [];
    for (let i = 0; i < 4; i++) {
      _quadTmp.copy(corners[i]).applyMatrix4(modelRootRef.matrixWorld).project(camera);
      if (!Number.isFinite(_quadTmp.x) || !Number.isFinite(_quadTmp.y) || _quadTmp.z > 1.02) return null;
      pts.push({
        x: (_quadTmp.x * 0.5 + 0.5) * rect.width + rect.left,
        y: (-_quadTmp.y * 0.5 + 0.5) * rect.height + rect.top
      });
    }
    return { tl: pts[0], tr: pts[1], bl: pts[2], br: pts[3] };
  }

  function emitFaceQuad(parked = false) {
    if (!onFaceQuad || !liveDomFace || !isLiveDomFaceModel() || editPose) return;
    /* A sfondo parcheggiato emetti solo se richiesto (resize/sync), altrimenti stop. */
    if (parkedAsBg && !parked) return;
    if (!parked && !modelRootRef?.visible) return;
    const q = getFaceScreenQuad();
    if (!q) return;
    try { onFaceQuad({ ...q, parked }); } catch (e) { /* ignore */ }
  }

  function applyClassicShellOnlyForDomFace(modelRoot) {
    if (!liveDomFace || editPose || !modelRoot) return;
    if (isSonoraModel) {
      /* La foto è la facciata. Resta il mobile (fianchi, retro, antenna). */
      modelRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        const nm = `${obj.name || ''} ${obj.parent?.name || ''}`;
        const keep = /Cabinet|rolled_surround|Telescopic_aerial|Aerial_|Vented_service|Inlet_|Power_inlet|Audio_jack|Jack_collar|appliance_inlet|Recessed_power|Screw_slot|Service_cover/i;
        if (!keep.test(nm)) obj.visible = false;
      });
      return;
    }
    if (isMini50Model) {
      /* Mini Radio 50 con facciata gameplay DOM HD completa (maniglia cromata lucida inclusa):
         - Nascondi sempre i 14 nodi piatti frontali 3D (nessun controllo doppio).
         - Su Banco falegname (camera 100% frontale) nascondi anche il cabinet 3D: faccia + ombra identiche al 100% da t=0 a t=1.
         - Su Soggiorno radio (camera orbitale 3/4 → frontale) tieni i fianchi/tetto 3D di Mini50_Cabinet
           rimuovendo solo i triangoli di maniglia 3D (z > 0.1705) e piedini 3D (z < 0.0105) così non si sdoppiano. */
      modelRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        const nm = obj.name || obj.parent?.name || '';
        const isFrontOverlay = /^Mini50_(VolKnob|TuneKnob|ToneKnob|ToneSlider|MonoLever|DialNeedle|DialGlow|SignalLed|Btn_)/i.test(nm);
        if (isFrontOverlay) {
          obj.visible = false;
          return;
        }
        if (isWorkshop) {
          obj.visible = false;
          return;
        }
        obj.visible = true;
        if (/Mini50_Cabinet/i.test(nm) && obj.geometry && obj.geometry.index && !obj.userData.__m50Trimmed) {
          const pos = obj.geometry.attributes?.position;
          const idx = obj.geometry.index;
          if (pos && idx) {
            const arr = idx.array;
            const kept = [];
            const zBot = 0.0105;
            const zTop = 0.1705;
            for (let i = 0; i < arr.length; i += 3) {
              const a = arr[i], b = arr[i + 1], c = arr[i + 2];
              const za = pos.getZ(a), zb = pos.getZ(b), zc = pos.getZ(c);
              if (za >= zBot && zb >= zBot && zc >= zBot && za <= zTop && zb <= zTop && zc <= zTop) {
                kept.push(a, b, c);
              }
            }
            if (kept.length > 0) {
              const Typed = pos.count > 65535 ? Uint32Array : Uint16Array;
              obj.geometry.setIndex(new THREE.BufferAttribute(new Typed(kept), 1));
              obj.userData.__m50Trimmed = true;
            }
          }
        }
      });
      return;
    }
    if (!isClassic7080Model) return;
    /*
     * NON strippare il GLB: la scocca Classic ha cima/fianchi/profondità solo
     * se resta il modello intero. La facciata DOM si sovrappone all’apertura;
     * durante il giro camera si vedono bordo e volume 3D intorno/sopra.
     */
    if (classicDomBacking?.mesh) {
      try {
        classicDomBacking.mesh.visible = false;
        classicDomBacking.mesh.parent?.remove(classicDomBacking.mesh);
      } catch (e) { /* ignore */ }
      classicDomBacking = null;
    }
    modelRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name === '__classicDomBacking') {
        obj.visible = false;
        return;
      }
      obj.visible = true;
    });
  }

  function onResize() {
    if (disposed) return;
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (parkedAsBg) {
      try {
        if (isWorkshop) {
          calibrateCameraEndpoints();
          camera.fov = fovEnd;
          camera.updateProjectionMatrix();
          camera.position.copy(camEnd);
          camera.lookAt(lookEnd);
        }
        renderer.render(scene, camera);
        if (liveDomFace && isLiveDomFaceModel() && !editPose) emitFaceQuad(true);
      } catch (e) { /* ignore */ }
      return;
    }
    calibrateCameraEndpoints();
    if (modelRootRef) {
      renderer.render(scene, camera);
      if (liveDomFace && isLiveDomFaceModel() && !editPose) emitFaceQuad(false);
    }
  }
  window.addEventListener('resize', onResize);

  function getFaceScreenRect() {
    if (!modelRootRef) return null;
    modelRootRef.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(modelRootRef);
    const z = box.max.z;
    const corners = [
      new THREE.Vector3(box.min.x, box.min.y, z),
      new THREE.Vector3(box.max.x, box.min.y, z),
      new THREE.Vector3(box.min.x, box.max.y, z),
      new THREE.Vector3(box.max.x, box.max.y, z)
    ];
    const canvasRect = renderer.domElement.getBoundingClientRect();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const v = new THREE.Vector3();
    corners.forEach((c) => {
      v.copy(c).project(camera);
      const x = (v.x * 0.5 + 0.5) * canvasRect.width + canvasRect.left;
      const y = (-v.y * 0.5 + 0.5) * canvasRect.height + canvasRect.top;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    });
    if (!Number.isFinite(minX) || maxX - minX < 40 || maxY - minY < 24) return null;
    return {
      left: minX,
      top: minY,
      width: maxX - minX,
      height: maxY - minY
    };
  }

  function cleanup() {
    if (disposed) return;
    disposed = true;
    try { unbindPoseEditor?.(); } catch (e) { /* ignore */ }
    unbindPoseEditor = null;
    window.clearTimeout(endTimer);
    window.cancelAnimationFrame(raf);
    window.cancelAnimationFrame(holdRaf);
    window.removeEventListener('resize', onResize);
    try { classicSpec?.tex?.dispose?.(); classicSpec?.mat?.dispose?.(); classicSpec?.geom?.dispose?.(); } catch (e) { /* ignore */ }
    try { classicDial?.tex?.dispose?.(); classicDial?.mat?.dispose?.(); classicDial?.geom?.dispose?.(); } catch (e) { /* ignore */ }
    try { classicClock?.tex?.dispose?.(); classicClock?.mat?.dispose?.(); classicClock?.geom?.dispose?.(); } catch (e) { /* ignore */ }
    try { classicDomBacking?.mat?.dispose?.(); classicDomBacking?.geom?.dispose?.(); } catch (e) { /* ignore */ }
    try { tunerPointerMesh?.geometry?.dispose?.(); tunerPointerMesh?.material?.dispose?.(); } catch (e) { /* ignore */ }
    classicSpec = null;
    classicDial = null;
    classicClock = null;
    classicDomBacking = null;
    tunerPointerMesh = null;
    try { envRT?.dispose?.(); } catch (e) { /* ignore */ }
    envRT = null;
    try { renderer.dispose(); } catch (e) { /* ignore */ }
    if (root.parentNode) root.parentNode.removeChild(root);
  }

  renderer.domElement.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    if (disposed) return;
    cleanup();
    try { (onFail || onDone)?.(); } catch (err) { /* ignore */ }
  });

  function tick(now) {
    if (disposed) return;
    if (pausedAt) {
      raf = window.requestAnimationFrame(tick);
      return;
    }
    if (!startTime) {
      startTime = now;
      if (pendingFastZoom && !fastZoom) {
        const opts = pendingFastZoom;
        pendingFastZoom = null;
        const maxMs = Number(opts.maxMs) || 1050;
        const minMs = Number(opts.minMs) || 380;
        fastZoom = { fromT: 0, startAt: now, durMs: Math.max(minMs, maxMs), gentle: Boolean(opts.gentle) };
      }
    }
    let t;
    if (fastZoom) {
      const u = fastZoom.durMs > 0 ? Math.min(1, Math.max(0, (now - fastZoom.startAt) / fastZoom.durMs)) : 1;
      const ease = 1 - Math.pow(1 - u, 3);
      t = fastZoom.fromT + (1 - fastZoom.fromT) * ease;
    } else {
      const elapsed = now - startTime;
      /* Soggiorno: resta ferma un attimo, poi parte il movimento. */
      t = elapsed < worldHoldMs
        ? 0
        : Math.min(1, (elapsed - worldHoldMs) / dollyMs);
    }
    lastT = t;
    try {
      applyCameraAt(t);
    } catch (e) {
      cleanup();
      try { (onFail || onDone)?.(); } catch (err) { /* ignore */ }
      return;
    }

    /* Fine zoom salotto: prima compare la radio UI intera, poi togli la mesh 3D
       e lascia solo la stanza 3D come sfondo (niente pin che spacca la faccia). */
    if (!arriveFired && t >= 1) {
      arriveFired = true;
      applyLivePoseToModel();
      if (!isWorkshop) {
        camera.position.copy(camEnd);
        camera.lookAt(lookEnd);
        renderer.render(scene, camera);
      }
      if (useWorld) {
        root.classList.add('is-end-world');
        const isClassicDom = Boolean(liveDomFace && isLiveDomFaceModel() && !editPose);
        const hold = () => {
          if (disposed) return;
          applyLivePoseToModel();
          camera.position.copy(camEnd);
          camera.lookAt(lookEnd);
          if (Math.abs(camera.fov - fovEnd) > 0.01) {
            camera.fov = fovEnd;
            camera.updateProjectionMatrix();
          }
          renderer.render(scene, camera);
          if (isClassicDom) emitFaceQuad(false);
          holdRaf = window.requestAnimationFrame(hold);
        };
        holdRaf = window.requestAnimationFrame(hold);
        try { onArrive?.({ fromWorld: true, liveDomFace: isClassicDom }); } catch (err) { /* ignore */ }
        endTimer = window.setTimeout(() => {
          /* All’arrivo la facciata è già centrata 1:1 sul gameplay: ferma holdRaf e nascondi la scocca 3D */
          window.cancelAnimationFrame(holdRaf);
          holdRaf = 0;
          if (modelRootRef) modelRootRef.visible = false;
          parkedAsBg = true;
          camera.position.copy(camEnd);
          camera.lookAt(lookEnd);
          renderer.render(scene, camera);
          root.classList.add('is-world-bg');
          root.classList.remove('is-end-world', 'is-run');
          /* liveDomFace solo informativo: finish fa sempre handoff atomico al .chassis CSS centrato. */
          try { onDone?.({ parked: true, liveDomFace: isClassicDom }); } catch (err) { /* ignore */ }
        }, isClassicDom ? 32 : 420);
      } else if (isWorkshop) {
        /*
         * Falegname: porta fov=fovEnd esatto prima dell’ultimo frame.
         * Con facciata live (Classic 70/80 e Vintage 50), NON distrugge il canvas e NON fa swap CSS:
         * parcheggia lo stesso canvas WebGL 6K HD come sfondo (zero ricarica, zero lampo).
         */
        const isClassicDom = Boolean(liveDomFace && isLiveDomFaceModel() && !editPose);
        if (Math.abs(camera.fov - fovEnd) > 0.001) {
          camera.fov = fovEnd;
          camera.updateProjectionMatrix();
        }
        camera.position.copy(camEnd);
        camera.lookAt(lookEnd);
        renderer.render(scene, camera);
        if (isClassicDom) emitFaceQuad(false);
        const freezeFrame = getBgFrame();
        if (isClassicDom) {
          if (modelRootRef) modelRootRef.visible = false;
          parkedAsBg = true;
          renderer.render(scene, camera);
          root.classList.add('is-world-bg');
          root.classList.remove('is-end-world', 'is-run');
          try { onArrive?.({ freezeFrame, liveDomFace: true, parked: true }); } catch (err) { /* ignore */ }
          try { onDone?.({ freezeFrame, parked: true, liveDomFace: true }); } catch (err) { /* ignore */ }
          return;
        }
        const afterArrive = () => {
          if (disposed) return;
          root.classList.add('is-end');
          endTimer = window.setTimeout(() => {
            cleanup();
            try { onDone?.({ freezeFrame }); } catch (err) { /* ignore */ }
          }, 900);
        };
        let arriveRet;
        try { arriveRet = onArrive?.({ freezeFrame, liveDomFace: false }); } catch (err) { arriveRet = null; }
        Promise.resolve(arriveRet).then(afterArrive, afterArrive);
      } else {
        root.classList.add('is-end');
        try { onArrive?.(); } catch (err) { /* ignore */ }
        endTimer = window.setTimeout(() => {
          cleanup();
          try { onDone?.(); } catch (err) { /* ignore */ }
        }, 700);
      }
      return;
    }
    raf = window.requestAnimationFrame(tick);
  }

  const boot = async () => {
    try {
      const maxTex = renderer.capabilities?.maxTextureSize || 4096;
      const effectiveRoomUrl = (isWorkshop && roomHqUrl && maxTex >= 6144) ? roomHqUrl : roomEmptyUrl;
      /* Lancia subito i fetch in parallelo, poi costruisce envRT mentre scarica. */
      const loadPromise = Promise.all(useWorld
        ? [loadGlb(modelUrl), loadGlb(worldUrl)]
        : videoPlate
          ? [loadGlb(modelUrl)]
          : [
            loadGlb(modelUrl),
            loadTexture(effectiveRoomUrl),
            loadTexture(roomWallUrl),
            (isWorkshop && roomDetailUrl) ? loadTexture(roomDetailUrl) : Promise.resolve(null)
          ]);
      if (!startParked) {
        await nextAnimFrame();
        if (disposed) return;
      }
      envRT = buildWarmRoomEnv(renderer);
      scene.environment = envRT.texture;
      if (!startParked) {
        await nextAnimFrame();
        if (disposed) return;
      }

      const loaded = await loadPromise;
      const gltf = loaded[0];
      let texRoomEmpty = (useWorld || videoPlate) ? null : loaded[1];
      if (!useWorld && !videoPlate && !texRoomEmpty && effectiveRoomUrl !== roomEmptyUrl) {
        texRoomEmpty = await loadTexture(roomEmptyUrl);
      }
      const texRoomWall = (useWorld || videoPlate) ? null : loaded[2];
      const texRoomDetail = (useWorld || videoPlate) ? null : (loaded[3] || null);
      const worldGltf = useWorld ? loaded[1] : null;
      if (disposed) return;
      /* Lascia un frame allo spettro/UI prima del clone/traverse pesante. */
      await new Promise((r) => window.requestAnimationFrame(() => r()));
      if (disposed) return;

      const baseScene = gltf.scene || gltf.scenes?.[0];
      if (!baseScene) {
        cleanup();
        try { (onFail || onDone)?.(); } catch (e) { /* ignore */ }
        return;
      }
      /* Clona la radice così la cache in memoria rimane intatta per replay istantanei */
      const modelRoot = baseScene.clone(true);
      /* Vintage 50 & Mini 50: calcola il rettangolo esatto della facciata PRIMA di ruotare/scalare. */
      modelRoot.updateMatrixWorld(true);
      isSonoraModel = /sonora/i.test(modelUrl);
      isVintage50Model = !isSonoraModel && !/classic7080|mini50/i.test(modelUrl) && Boolean(
        /vintage60|vintage50/i.test(modelUrl) || modelRoot.getObjectByName('Vintage60')
      );
      isMini50Model = !isSonoraModel && Boolean(
        /mini50/i.test(modelUrl)
        || modelRoot.getObjectByName('Mini50_VolKnob')
        || modelRoot.getObjectByName('Mini50_Cabinet')
      );
      vintage50FaceLocal = null;
      mini50FaceLocal = null;
      sonoraFaceLocal = null;
      if (isSonoraModel) {
        /* Piano della fascia, Z-up, prima della rotazione in piedi. La foto include maniglia e piedi. */
        const x0 = -0.1812;
        const x1 = 0.1812;
        const z0 = 0;
        const z1 = 0.2808;
        const yF = -0.078;
        sonoraFaceLocal = [
          new THREE.Vector3(x0, yF, z1),
          new THREE.Vector3(x1, yF, z1),
          new THREE.Vector3(x0, yF, z0),
          new THREE.Vector3(x1, yF, z0)
        ];
      } else if (isVintage50Model) {
        const lb = new THREE.Box3().setFromObject(modelRoot);
        const ls = lb.getSize(new THREE.Vector3());
        if (ls.x > 1e-6 && ls.y > 1e-6 && ls.z > 1e-6) {
          const x0 = lb.min.x;
          const x1 = lb.max.x;
          const z0 = lb.min.z + ls.z * 0.036; /* sopra i micro-piedini di appoggio */
          const z1 = lb.max.z;
          const yF = lb.min.y + ls.y * 0.055; /* piano frontale del legno (dietro la sporgenza manopole) */
          vintage50FaceLocal = [
            new THREE.Vector3(x0, yF, z1), /* TL */
            new THREE.Vector3(x1, yF, z1), /* TR */
            new THREE.Vector3(x0, yF, z0), /* BL */
            new THREE.Vector3(x1, yF, z0)  /* BR */
          ];
        }
      } else if (isMini50Model) {
        /* Allineamento affine esatto tra Mini50_Cabinet (spazio locale GLB Z-up) e mini50-face.webp */
        const cab = modelRoot.getObjectByName('Mini50_Cabinet') || modelRoot;
        const lb = new THREE.Box3().setFromObject(cab);
        const dx = lb.max.x - lb.min.x;
        const dz = lb.max.z - lb.min.z;
        if (dx > 1e-6 && dz > 1e-6) {
          const alignSx = 1.028;
          const alignSy = 1.005;
          const alignDx = -1.5 / 512;
          const alignDy = -6.0 / 369;
          const uToX = (u) => lb.min.x + ((u - 0.5 - alignDx) / alignSx + 0.5) * dx;
          const vToZ = (v) => lb.max.z - ((v - 0.5 - alignDy) / alignSy + 0.5) * dz;
          const x0 = uToX(0);
          const x1 = uToX(1);
          const z1 = vToZ(0);
          const z0 = vToZ(1);
          const yF = -0.0615; /* piano frontale esatto del cabinet 3D */
          mini50FaceLocal = [
            new THREE.Vector3(x0, yF, z1), /* TL */
            new THREE.Vector3(x1, yF, z1), /* TR */
            new THREE.Vector3(x0, yF, z0), /* BL */
            new THREE.Vector3(x1, yF, z0)  /* BR */
          ];
        }
      }
      /* Il modello arriva sdraiato, faccia verso il basso.
         La mette in piedi: faccia verso la camera e verso l'alto, cassa a destra. */
      modelRoot.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(
        1, 0, 0, 0,
        0, 0, 1, 0,
        0, -1, 0, 0,
        0, 0, 0, 1
      ));
      baseUprightQuat = modelRoot.quaternion.clone();
      modelRoot.updateMatrixWorld(true);
      const rawBox = new THREE.Box3().setFromObject(modelRoot);
      const rawH = rawBox.getSize(new THREE.Vector3()).y || 1;
      /* Salotto: ancora più presente sul mobile; a t=1 la camera ricalcola sul .chassis. */
      modelRoot.scale.multiplyScalar((useWorld ? 1.08 : (isWorkshop ? 0.34 : 0.72)) / rawH);
      if (isWorkshop) {
        workshopFrame = computeWorkshopFrame();
        modelRoot.updateMatrixWorld(true);
        const hNow = new THREE.Box3().setFromObject(modelRoot).getSize(new THREE.Vector3()).y || 1;
        modelRoot.scale.multiplyScalar(workshopFrame.targetH / hNow);
      }

      modelRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = !useWorld && !videoPlate;
        obj.receiveShadow = !useWorld && !videoPlate;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          m.side = THREE.DoubleSide;
          ['map', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach((k) => {
            if (m[k]) {
              m[k].anisotropy = maxAniso;
              m[k].needsUpdate = true;
            }
          });
          if ('envMapIntensity' in m) {
            /* Materiali PBR lucidi senza texture diffuse (Classic 70/80): riflessi stanza pieni. */
            m.envMapIntensity = m.map ? 0.18 : ((m.metalness || 0) > 0.5 ? 1.25 : 0.85);
          }
          /* La scala FM/AM è carta stampata: il normal map la faceva sembrare scolpita (ma Mini50 cabinet usa PBR). */
          if (m.normalScale && m.name !== 'Mini50_Cabinet_Mat') m.normalScale.set(0.08, 0.08);
          m.needsUpdate = true;
        });
      });

      scene.add(modelRoot);
      modelRootRef = modelRoot;
      rigGameplayParts(modelRoot);
      applyClassicShellOnlyForDomFace(modelRoot);
      try { applyGameplayFace(getFace?.()); } catch (e) { /* ignore */ }
      /* Attendi il layout vero del .chassis (+ un frame libero per lo spettro). */
      await new Promise((r) => window.requestAnimationFrame(() => r()));
      if (disposed) return;
      await new Promise((r) => window.requestAnimationFrame(() => r()));
      if (disposed) return;
      const faceRect = targetEl?.getBoundingClientRect?.();
      const faceAspect = faceRect && faceRect.width > 80 && faceRect.height > 40
        ? faceRect.width / faceRect.height
        : 978 / 508;
      let box = new THREE.Box3().setFromObject(modelRoot);
      let size = box.getSize(new THREE.Vector3());
      /* Altezza faccia = asse Z locale (dopo upright → Y mondo) → scale.z */
      const faceCorners = (liveDomFace && isLiveDomFaceModel() && !editPose) ? getLiveFaceLocalCorners() : null;
      const faceLocalW = faceCorners ? Math.abs(faceCorners[1].x - faceCorners[0].x) : CLASSIC_FACE_W;
      const faceLocalH = faceCorners ? Math.abs(faceCorners[0].z - faceCorners[2].z) : CLASSIC_FACE_H;
      const haveAspect = faceCorners
        ? (faceLocalW * modelRoot.scale.x) / Math.max(faceLocalH * modelRoot.scale.z, 1e-6)
        : (size.x / Math.max(size.y, 1e-6));
      /* Aspect facciata 3D = aspect .chassis: stessa grandezza gameplay ↔ facciata ↔ fronte 3D. */
      if (haveAspect > 0.2) modelRoot.scale.x *= faceAspect / haveAspect;
      modelRoot.updateMatrixWorld(true);
      box = new THREE.Box3().setFromObject(modelRoot);
      size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      if (useWorld && worldGltf) {
        await new Promise((r) => window.requestAnimationFrame(() => r()));
        if (disposed) return;
        const worldRoot = worldGltf.scene || worldGltf.scenes?.[0];
        worldRoot.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = false;
          obj.receiveShadow = true;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!m) return;
            ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'].forEach((k) => {
              const tex = m[k];
              if (!tex) return;
              tex.anisotropy = maxAniso;
              tex.generateMipmaps = true;
              tex.minFilter = THREE.LinearMipmapLinearFilter;
              tex.magFilter = THREE.LinearFilter;
              tex.needsUpdate = true;
            });
            m.needsUpdate = true;
          });
        });
        scene.add(worldRoot);
        worldRootRef = worldRoot;
        const camHolder = new THREE.Object3D();
        camHolder.applyMatrix4(new THREE.Matrix4().set(
          0.9993798964236851, -0.005201295117062011, 0.03482483529450786, -1.2805290222167969,
          0.0, 0.9890296069671825, 0.14771742125538334, 2.5073909759521484,
          -0.035211115065904644, -0.14762582115417885, 0.9884163061708209, 10.113485336303711,
          0, 0, 0, 1
        ));
        worldCamPos = camHolder.position.clone();
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camHolder.quaternion);
        worldCamLook = worldCamPos.clone().add(fwd.multiplyScalar(8));
        const ray = new THREE.Raycaster();
        const down = new THREE.Vector3(0, -1, 0);
        let spot = null;
        [[-1.15, 2.25], [-0.35, 2.15], [-1.9, 2.45], [0.15, 1.9]].forEach(([x, z]) => {
          if (spot) return;
          ray.set(new THREE.Vector3(x, 3.2, z), down);
          const hits = ray.intersectObject(worldRoot, true);
          const hit = hits[0];
          if (hit && hit.point.y < 0.4 && hit.point.y > -1.2) {
            spot = { x, z, y: hit.point.y };
          }
        });
        if (!spot) spot = { x: -1.15, z: 2.25, y: -0.28 };
        modelRoot.position.set(spot.x - center.x, spot.y - box.min.y, spot.z - center.z);
      } else {
        modelRoot.position.set(-center.x, -box.min.y, -center.z);
        if (isWorkshop && workshopFrame) {
          /* Più indietro sul banco (verso la parete), stessa altezza. Gameplay intatto. */
          const zBase = size.z * 0.5 - 0.64;
          modelRoot.position.add(new THREE.Vector3(
            workshopFrame.seatX,
            workshopFrame.seatY,
            zBase
          ));
        }
      }
      /* Default sul tavolo, poi posa assoluta salvata (Modifica 3D). */
      basePos = modelRoot.position.clone();
      baseScale = modelRoot.scale.clone();
      baseRotY = 0;
      modelRoot.updateMatrixWorld(true);
      tableSurfaceY = new THREE.Box3().setFromObject(modelRoot).min.y;
      const fin = (v, fb) => (Number.isFinite(Number(v)) ? Number(v) : fb);
      if (poseIn?.abs && !editPose) {
        livePose.abs = 1;
        livePose.x = fin(poseIn.x, basePos.x);
        livePose.y = fin(poseIn.y, basePos.y);
        livePose.z = fin(poseIn.z, basePos.z);
        livePose.rotY = fin(poseIn.rotY, 0);
        livePose.sx = baseScale.x;
        livePose.sy = baseScale.y;
        livePose.sz = baseScale.z;
      } else if (poseIn && !poseIn.abs && !editPose) {
        livePose.abs = 1;
        livePose.x = basePos.x + fin(poseIn.x, 0);
        livePose.y = basePos.y + fin(poseIn.y, 0);
        livePose.z = basePos.z + fin(poseIn.z, 0);
        livePose.rotY = fin(poseIn.rotY, 0);
        const sc = 1;
        livePose.sx = baseScale.x * sc;
        livePose.sy = baseScale.y * sc;
        livePose.sz = baseScale.z * sc;
      } else {
        /* Modifica: parti sul piano; riusa X/Z/scala/yaw salvati, Y sempre snap al tavolo. */
        livePose.abs = 1;
        livePose.x = basePos.x;
        livePose.y = basePos.y;
        livePose.z = basePos.z;
        livePose.rotY = 0;
        livePose.sx = baseScale.x;
        livePose.sy = baseScale.y;
        livePose.sz = baseScale.z;
        if (poseIn?.abs && editPose) {
          livePose.x = fin(poseIn.x, basePos.x);
          livePose.z = fin(poseIn.z, basePos.z);
          livePose.rotY = fin(poseIn.rotY, 0);
          livePose.sx = fin(poseIn.sx, baseScale.x) > 0.05 ? fin(poseIn.sx, baseScale.x) : baseScale.x;
          livePose.sy = fin(poseIn.sy, baseScale.y) > 0.05 ? fin(poseIn.sy, baseScale.y) : baseScale.y;
          livePose.sz = fin(poseIn.sz, baseScale.z) > 0.05 ? fin(poseIn.sz, baseScale.z) : baseScale.z;
        }
      }
      applyLivePoseToModel();
      seatOnTable();
      refreshAnchorFromModel();
      if (!startParked) {
        await new Promise((r) => window.requestAnimationFrame(() => r()));
        if (disposed) return;
      }
      calibrateCameraEndpoints();
      if (videoPlate) {
        try {
          const contactTex = createContactShadowTexture();
          const contactShadow = new THREE.Mesh(
            new THREE.PlaneGeometry(Math.max(0.2, radioW * 1.05), Math.max(0.12, radioD * 1.2)),
            new THREE.MeshBasicMaterial({
              map: contactTex,
              transparent: true,
              depthWrite: false,
              opacity: 0.5
            })
          );
          contactShadow.rotation.x = -Math.PI / 2;
          contactShadow.position.set(radioAnchor.x, 0.004, radioFrontZ - radioD * 0.45);
          scene.add(contactShadow);
        } catch (e) { /* ignore */ }
        videoPlateReady = true;
        if (finish === 'wood' && isClassic7080Model && !classicWoodReady()) {
          if (modelRootRef) modelRootRef.visible = false;
          await whenClassicWoodReady();
          if (disposed) return;
          applyClassicFinish('wood');
          if (modelRootRef) modelRootRef.visible = true;
        }
        root.classList.add('is-run', 'is-video-plate');
        let lastSpinT = -1;
        const spin = () => {
          if (disposed) return;
          holdRaf = window.requestAnimationFrame(spin);
          /* Camera ferma: non ridisegnare il 3D a ogni fotogramma (su iPhone blocca i tasti). */
          if (videoPlateT === lastSpinT) return;
          lastSpinT = videoPlateT;
          lastT = videoPlateT;
          applyCameraAt(videoPlateT);
        };
        holdRaf = window.requestAnimationFrame(spin);
        try { onReady?.(); } catch (e) { /* ignore */ }
        return;
      }
      if (!useWorld) buildProjectedRoom(texRoomEmpty, texRoomWall, texRoomDetail);

      if (startParked && !editPose) {
        /* Avvio app: parcheggia subito in 1 solo render (veloce, senza warmup multi-frame). */
        if (modelRootRef) modelRootRef.visible = false;
        parkedAsBg = true;
        camera.position.copy(camEnd);
        camera.lookAt(lookEnd);
        if (Math.abs(camera.fov - fovEnd) > 0.01) {
          camera.fov = fovEnd;
          camera.updateProjectionMatrix();
        }
        renderer.render(scene, camera);
        root.classList.add('is-world-bg');
        root.classList.remove('is-end-world', 'is-run');
        try { onReady?.(); } catch (e) { /* ignore */ }
        const freezeFrame = isWorkshop ? getBgFrame() : null;
        try {
          onArrive?.({
            parked: true,
            fromWorld: useWorld,
            bootParked: true,
            freezeFrame,
            liveDomFace: false
          });
        } catch (err) { /* ignore */ }
        try {
          onDone?.({
            parked: true,
            bootParked: true,
            liveDomFace: false,
            freezeFrame
          });
        } catch (err) { /* ignore */ }
        return;
      }

      /* Animazione live: pre-carica texture + compileAsync shader così lo spettro non si blocca. */
      await warmupSceneGpu(renderer, scene, camera, () => disposed);
      if (disposed) return;

      const initialT = typeof freezeAt === 'number' ? THREE.MathUtils.clamp(freezeAt, 0, 1) : 0;
      if (editPose) {
        setupEditTableView();
      } else {
        applyCameraAt(initialT);
      }

      if (finish === 'wood' && isClassic7080Model && !classicWoodReady()) {
        if (modelRootRef) modelRootRef.visible = false;
        await whenClassicWoodReady();
        if (disposed) return;
        applyClassicFinish('wood');
        if (modelRootRef) modelRootRef.visible = true;
        applyCameraAt(initialT);
      }
      root.classList.add('is-run');
      try { onReady?.(); } catch (e) { /* ignore */ }

      if (typeof freezeAt === 'number') {
        if (editPose) {
          bindPoseEditor();
          /* Anche in Modifica 3D tieni vivi spettro, TV, ago segnale e orologio! */
          const liveEditLoop = () => {
            if (disposed) return;
            try {
              applyGameplayFace(getFace?.());
              renderer.render(scene, camera);
            } catch (e) { /* ignore */ }
            holdRaf = window.requestAnimationFrame(liveEditLoop);
          };
          holdRaf = window.requestAnimationFrame(liveEditLoop);
        }
        return;
      }

      startTime = performance.now();
      raf = window.requestAnimationFrame(tick);
    } catch (e) {
      cleanup();
      try { (onFail || onDone)?.(); } catch (err) { /* ignore */ }
    }
  };

  function applyLivePoseToModel() {
    if (!modelRootRef || !baseUprightQuat) return;
    modelRootRef.position.set(livePose.x, livePose.y, livePose.z);
    modelRootRef.scale.set(livePose.sx, livePose.sy, livePose.sz);
    /* Solo yaw mondo: NON toccare euler.x (altrimenti la radio si inclina in avanti). */
    yawQ.setFromAxisAngle(worldUp, livePose.rotY);
    modelRootRef.quaternion.copy(yawQ).multiply(baseUprightQuat);
  }

  function seatOnTable() {
    if (!modelRootRef) return;
    applyLivePoseToModel();
    modelRootRef.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(modelRootRef);
    if (!Number.isFinite(box.min.y)) return;
    let surface = tableSurfaceY;
    if (worldRootRef) {
      const cx = (box.min.x + box.max.x) * 0.5;
      const cz = (box.min.z + box.max.z) * 0.5;
      const ray = new THREE.Raycaster(
        new THREE.Vector3(cx, 3.4, cz),
        new THREE.Vector3(0, -1, 0)
      );
      const hits = ray.intersectObject(worldRootRef, true);
      const hit = hits.find((h) => h.point && h.point.y < 0.42 && h.point.y > -1.15);
      if (hit) surface = hit.point.y;
      else if (basePos) {
        livePose.x = basePos.x;
        livePose.z = basePos.z;
        applyLivePoseToModel();
        modelRootRef.updateMatrixWorld(true);
        box = new THREE.Box3().setFromObject(modelRootRef);
        surface = tableSurfaceY;
      }
    }
    const h = box.getSize(new THREE.Vector3()).y || 0.3;
    livePose.y += surface - box.min.y - (isWorkshop ? 0 : h * 0.02);
    modelRootRef.position.y = livePose.y;
  }

  function snapToTable() {
    seatOnTable();
  }

  /** Vista modifica: frontale, piano visibile in basso, radio dritta. */
  function setupEditTableView() {
    snapToTable();
    refreshAnchorFromModel();
    if (isWorkshop && workshopFrame) {
      const dist = workshopFrame.distStart;
      camera.position.set(radioAnchor.x, radioAnchor.y, radioFrontZ + dist);
      camera.fov = fovEnd;
      camera.updateProjectionMatrix();
      lookEnd.set(radioAnchor.x, radioAnchor.y, radioFrontZ);
      camera.lookAt(lookEnd);
      editCamFrozen = camera.position.clone();
      editLookFrozen = lookEnd.clone();
      camEnd.copy(editCamFrozen);
      camStart.copy(editCamFrozen);
      lookStart.copy(lookEnd);
      camDistStart = dist;
      renderer.render(scene, camera);
      return;
    }
    const dist = Math.max(4.4, radioH * 4.4);
    camera.position.set(radioAnchor.x, radioAnchor.y, radioFrontZ + dist);
    lookEnd.set(radioAnchor.x, radioAnchor.y, radioFrontZ);
    camera.fov = 46;
    camera.updateProjectionMatrix();
    camera.lookAt(lookEnd);
    editCamFrozen = camera.position.clone();
    editLookFrozen = lookEnd.clone();
    camEnd.copy(editCamFrozen);
    camStart.copy(editCamFrozen);
    lookStart.copy(lookEnd);
    camDistStart = dist;
    renderer.render(scene, camera);
  }

  function emitPose() {
    try { onPoseChange?.({ ...livePose, abs: 1 }); } catch (e) { /* ignore */ }
  }

  function afterPoseEdit() {
    snapToTable();
    refreshAnchorFromModel();
    if (disposed || !editPose) return;
    if (editCamFrozen) camera.position.copy(editCamFrozen);
    if (editLookFrozen) {
      lookEnd.copy(editLookFrozen);
      camera.lookAt(lookEnd);
    }
    livePose.camX = camera.position.x;
    livePose.camY = camera.position.y;
    livePose.camZ = camera.position.z;
    livePose.lookX = lookEnd.x;
    livePose.lookY = lookEnd.y;
    livePose.lookZ = lookEnd.z;
    emitPose();
    renderer.render(scene, camera);
  }

  function bindPoseEditor() {
    const el = renderer.domElement;
    root.classList.add('is-edit-pose');
    el.style.touchAction = 'none';
    root.style.pointerEvents = 'auto';
    el.style.pointerEvents = 'auto';

    let drag = null;
    let pinch = null;

    function clearGesture() {
      drag = null;
      pinch = null;
    }

    function twoFingerMetrics() {
      const arr = [...editPointers.values()];
      if (arr.length < 2) return null;
      const a = arr[0];
      const b = arr[1];
      return {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        midY: (a.y + b.y) * 0.5,
        ang: Math.atan2(b.y - a.y, b.x - a.x)
      };
    }

    const onDown = (ev) => {
      ev.preventDefault();
      el.setPointerCapture?.(ev.pointerId);
      editPointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      clearGesture();
      if (editPointers.size === 1) {
        drag = { lastX: ev.clientX, lastY: ev.clientY };
      } else if (editPointers.size >= 2) {
        const m = twoFingerMetrics();
        if (m && m.dist >= 8) {
          pinch = {
            dist0: m.dist,
            midY0: m.midY,
            ang0: m.ang,
            sx0: livePose.sx,
            sy0: livePose.sy,
            sz0: livePose.sz,
            z0: livePose.z,
            rotY0: livePose.rotY
          };
        }
      }
    };
    const onUp = (ev) => {
      editPointers.delete(ev.pointerId);
      try { el.releasePointerCapture?.(ev.pointerId); } catch (e) { /* ignore */ }
      clearGesture();
      if (editPointers.size === 1) {
        const only = [...editPointers.values()][0];
        drag = { lastX: only.x, lastY: only.y };
      }
    };
    const onMove = (ev) => {
      if (!editPointers.has(ev.pointerId)) return;
      ev.preventDefault();
      editPointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

      if (editPointers.size >= 2) {
        drag = null;
        const m = twoFingerMetrics();
        if (!m || m.dist < 8) return;
        if (!pinch) {
          pinch = {
            dist0: m.dist,
            midY0: m.midY,
            ang0: m.ang,
            sx0: livePose.sx,
            sy0: livePose.sy,
            sz0: livePose.sz,
            z0: livePose.z,
            rotY0: livePose.rotY
          };
          return;
        }
        const ratio = THREE.MathUtils.clamp(m.dist / Math.max(8, pinch.dist0), 0.35, 2.8);
        livePose.sx = pinch.sx0 * ratio;
        livePose.sy = pinch.sy0 * ratio;
        livePose.sz = pinch.sz0 * ratio;
        const twist = m.ang - pinch.ang0;
        if (Math.abs(twist) > 0.04) livePose.rotY = pinch.rotY0 + twist;
        afterPoseEdit();
        return;
      }

      if (editPointers.size === 1) {
        pinch = null;
        if (!drag) {
          drag = { lastX: ev.clientX, lastY: ev.clientY };
          return;
        }
        const dx = ev.clientX - drag.lastX;
        const dy = ev.clientY - drag.lastY;
        drag.lastX = ev.clientX;
        drag.lastY = ev.clientY;
        const axes = tableSlideAxes();
        const k = 0.0042;
        livePose.x += (axes.right.x * dx + axes.fwd.x * dy) * k;
        livePose.z += (axes.right.z * dx + axes.fwd.z * dy) * k;
        afterPoseEdit();
      }
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);
    unbindPoseEditor = () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('lostpointercapture', onUp);
      editPointers.clear();
      clearGesture();
    };
  }

  function tableSlideAxes() {
    const cam = editCamFrozen || camera.position;
    const look = editLookFrozen || lookEnd;
    const fwd = new THREE.Vector3().subVectors(look, cam);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, worldUp);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    return { right, fwd };
  }

  function getPose() {
    snapToTable();
    refreshAnchorFromModel();
    const cam = editCamFrozen || camera.position;
    return {
      abs: 1,
      x: livePose.x,
      y: livePose.y,
      z: livePose.z,
      rotY: livePose.rotY,
      sx: livePose.sx,
      sy: livePose.sy,
      sz: livePose.sz,
      camX: cam.x,
      camY: cam.y,
      camZ: cam.z,
      lookX: radioAnchor.x,
      lookY: radioAnchor.y,
      lookZ: radioFrontZ,
      bench: isWorkshop ? 2 : undefined
    };
  }

  function getBgUv() {
    if (!(isWorkshop && workshopFrame)) return null;
    const dist = Math.max(0.05, camera.position.z);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const visH = 2 * dist * tanHalf;
    const visW = visH * Math.max(0.35, camera.aspect);
    const cx = camera.position.x;
    const cy = camera.position.y;
    const planeW = workshopFrame.planeW;
    const planeH = workshopFrame.planeH;
    const u0 = (cx - visW / 2 + planeW / 2) / planeW;
    const v0 = (planeH / 2 - (cy + visH / 2)) / planeH;
    const su = Math.max(0.02, visW / planeW);
    const sv = Math.max(0.02, visH / planeH);
    return { u0, v0, su, sv };
  }

  function getBgFrame() {
    const uv = getBgUv();
    if (uv) {
      const sx = 100 / uv.su;
      const sy = 100 / uv.sv;
      const uC = uv.u0 + uv.su / 2;
      const vC = uv.v0 + uv.sv / 2;
      const px = (0.5 - uC * (sx / 100)) / (1 - sx / 100);
      const py = (0.5 - vC * (sy / 100)) / (1 - sy / 100);
      return {
        bgSize: `${sx.toFixed(3)}% ${sy.toFixed(3)}%`,
        bgPos: `${(px * 100).toFixed(3)}% ${(py * 100).toFixed(3)}%`,
        ...uv
      };
    }
    return {
      bgSize: root.style.backgroundSize || '',
      bgPos: root.style.backgroundPosition || ''
    };
  }

  boot();

  return {
    stop: () => cleanup(),
    setT: (t) => {
      if (videoPlate) {
        const n = Number(t);
        videoPlateT = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
        return;
      }
      applyCameraAt(t);
    },
    setFace: applyGameplayFace,
    setPaused(on) {
      if (disposed || parkedAsBg || arriveFired) return;
      if (on) {
        if (!pausedAt) pausedAt = performance.now();
      } else if (pausedAt) {
        const delta = Math.max(0, performance.now() - pausedAt);
        pausedAt = 0;
        if (startTime) startTime += delta;
        if (fastZoom) fastZoom.startAt += delta;
      }
    },
    /* Zoom affrettato fluido fino all'arrivo (click fuori: più rapido; regolatori volume/tuning: al rilascio). */
    accelerate(opts = {}) {
      if (disposed || parkedAsBg || arriveFired || editPose) return false;
      const wantGentle = Boolean(opts.gentle);
      if (fastZoom) {
        /* Se era in zoom dolce (da manopola) e ora si clicca fuori, accelera di più; altrimenti lascia finire. */
        if (fastZoom.gentle && !wantGentle) {
          const curT = Math.max(0, Math.min(1, lastT));
          const dist = Math.max(0.05, 1 - curT);
          const maxMs = Number(opts.maxMs) || 1050;
          const minMs = Number(opts.minMs) || 380;
          fastZoom = {
            fromT: curT,
            startAt: performance.now(),
            durMs: Math.max(minMs, Math.round(maxMs * Math.pow(dist, 0.72))),
            gentle: false
          };
        }
        return true;
      }
      if (!startTime) {
        pendingFastZoom = opts;
        return true;
      }
      const curT = Math.max(0, Math.min(1, lastT));
      const dist = Math.max(0.05, 1 - curT);
      const maxMs = Number(opts.maxMs) || (wantGentle ? 2100 : 1050);
      const minMs = Number(opts.minMs) || (wantGentle ? 900 : 380);
      fastZoom = {
        fromT: curT,
        startAt: performance.now(),
        durMs: Math.max(minMs, Math.round(maxMs * Math.pow(dist, 0.72))),
        gentle: wantGentle
      };
      return true;
    },
    getPose,
    getFaceScreenRect,
    getFaceScreenQuad,
    getBgFrame,
    getBgUv,
    el: root,
    /* Dopo i class change finali (has-world-3d-bg): riallinea camEnd al .chassis naturale. */
    recalibrate() {
      if (disposed || parkedAsBg || editPose) return;
      cleanFaceRect = null;
      try {
        if (videoPlate) {
          const w = Math.max(1, window.innerWidth);
          const h = Math.max(1, window.innerHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
        calibrateCameraEndpoints();
        if (videoPlate) {
          applyCameraAt(videoPlateT);
        } else if (fastZoom) {
          applyCameraAt(lastT);
        } else if (startTime) {
          const elapsed = Math.max(0, performance.now() - startTime);
          const t = elapsed < worldHoldMs ? 0 : Math.min(1, (elapsed - worldHoldMs) / dollyMs);
          lastT = t;
          applyCameraAt(t);
        } else {
          applyCameraAt(0);
        }
      } catch (e) { /* ignore */ }
    },
    /* Avvio: riallinea la camera all’arrivo col .chassis già a layout finale. */
    recalibrateParked() {
      if (disposed || !parkedAsBg || editPose) return;
      cleanFaceRect = null;
      try {
        if (modelRootRef) modelRootRef.visible = false;
        calibrateCameraEndpoints();
        camera.position.copy(camEnd);
        camera.lookAt(lookEnd);
        if (Math.abs(camera.fov - fovEnd) > 0.01) {
          camera.fov = fovEnd;
          camera.updateProjectionMatrix();
        }
        renderer.render(scene, camera);
      } catch (e) { /* ignore */ }
    },
    setModelVisible(v) {
      if (!modelRootRef || disposed) return;
      modelRootRef.visible = Boolean(v);
      try { renderer.render(scene, camera); } catch (e) { /* ignore */ }
    },
    isAlive() {
      if (disposed) return false;
      try {
        if (!root.isConnected) return false;
        const gl = renderer?.getContext?.();
        if (!gl) return false;
        if (typeof gl.isContextLost === 'function' && gl.isContextLost()) return false;
        return true;
      } catch (e) {
        return false;
      }
    },
    setFinish(mode) {
      applyClassicFinish(mode);
    },
    redraw() {
      if (disposed || !parkedAsBg) return;
      try {
        renderer.render(scene, camera);
        if (liveDomFace && isLiveDomFaceModel() && !editPose) emitFaceQuad(true);
      } catch (e) { /* ignore */ }
    }
  };
}
