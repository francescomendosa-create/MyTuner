/* Sonora: radio 3D interattiva. Non tocca il grafo audio. */
import * as THREE from './vendor/three/three.module.js';
import { GLTFLoader } from './vendor/three/examples/jsm/loaders/GLTFLoader.js';

const MODEL = '/img/skins/sonora.glb';
const TONE_KEY = 'mytuner-sonora-tone-v1';
const NEEDLE_FROM = -79 * Math.PI / 180;
const NEEDLE_SWEEP = 158 * Math.PI / 180;
const PRESS = 0.0018;

function centerOf(obj) {
  const box = new THREE.Box3().setFromObject(obj);
  return box.getCenter(new THREE.Vector3());
}

function adopt(group, mesh, origin) {
  mesh.geometry.translate(-origin.x, -origin.y, -origin.z);
  group.add(mesh);
}

export function mountSonora(host, api) {
  const stage = document.createElement('div');
  stage.className = 'sonora-stage';
  const canvas = document.createElement('canvas');
  canvas.className = 'sonora-canvas';
  const readout = document.createElement('div');
  readout.className = 'sonora-readout';
  readout.innerHTML = '<div class="sonora-freq"></div><div class="sonora-status"></div>';
  stage.append(canvas, readout);
  host.append(stage);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x3a2a18, 0.85));
  const key = new THREE.DirectionalLight(0xfff7ee, 1.15);
  key.position.set(0.2, 0.8, 1.4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xd7e4ff, 0.35);
  fill.position.set(-0.6, 0.2, 0.8);
  scene.add(fill);

  const roles = {};
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let running = false;
  let raf = 0;
  let tone = 0.45;
  try { tone = Math.min(1, Math.max(0, Number(localStorage.getItem(TONE_KEY) ?? 0.45))); } catch (e) { /* ignore */ }

  let drag = null;

  function frameCamera() {
    /* Ingombro reale del mobile, maniglia compresa e manopole in basso. */
    const min = new THREE.Vector3(-0.188, -0.006, -0.01);
    const max = new THREE.Vector3(0.188, 0.292, 0.11);
    const c = min.clone().add(max).multiplyScalar(0.5);
    const size = max.clone().sub(min);
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    const aspect = w / Math.max(1, h);
    let halfW = size.x * 0.52;
    let halfH = size.y * 0.52;
    if (halfW / halfH > aspect) halfH = halfW / aspect;
    else halfW = halfH * aspect;
    camera.left = -halfW;
    camera.right = halfW;
    camera.top = halfH;
    camera.bottom = -halfH;
    camera.position.set(c.x, c.y, 0.55);
    camera.lookAt(c.x, c.y, 0);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h, false);
  }

  function placeReadout() {
    const freq = readout.querySelector('.sonora-freq');
    const status = readout.querySelector('.sonora-status');
    const info = api.getInfo();
    const on = Boolean(info.power);
    readout.classList.toggle('is-on', on);
    freq.textContent = on ? info.freqText : '';
    status.textContent = on ? info.line2 : '';
    const corners = [
      new THREE.Vector3(0.052, 0.133, 0.084),
      new THREE.Vector3(0.114, 0.133, 0.084),
      new THREE.Vector3(0.052, 0.098, 0.084),
      new THREE.Vector3(0.114, 0.098, 0.084)
    ];
    const pw = canvas.clientWidth || 1;
    const ph = canvas.clientHeight || 1;
    const pts = corners.map((p) => {
      const v = p.clone().project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * pw,
        y: (-v.y * 0.5 + 0.5) * ph
      };
    });
    const left = Math.min(...pts.map((p) => p.x));
    const top = Math.min(...pts.map((p) => p.y));
    const width = Math.max(...pts.map((p) => p.x)) - left;
    const height = Math.max(...pts.map((p) => p.y)) - top;
    readout.style.left = `${left}px`;
    readout.style.top = `${top}px`;
    readout.style.width = `${width}px`;
    readout.style.height = `${height}px`;
    const chars = Math.max(8, (freq.textContent || '').length);
    freq.style.fontSize = `${Math.max(7, Math.min(height * 0.32, width / (chars * 0.62)))}px`;
    status.style.fontSize = `${Math.max(6, Math.min(height * 0.24, width / 12))}px`;
  }

  function applyPose() {
    const info = api.getInfo();
    const p = Math.min(1, Math.max(0, info.p));
    if (roles.needle) roles.needle.rotation.z = -(NEEDLE_FROM + p * NEEDLE_SWEEP);
    if (roles.tune) roles.tune.rotation.z = -(p - 0.55) * 2.4;
    if (roles.volume) roles.volume.rotation.z = -((info.volume / 10) - 0.5) * 4.2;
    if (roles.tone) roles.tone.rotation.z = (tone - 0.5) * 0.9;
    const held = drag?.role;
    const sink = (group, down) => {
      if (!group) return;
      group.position.z = group.userData.baseZ + (down ? -PRESS : 0);
    };
    sink(roles.power, info.power || held === 'power');
    sink(roles.play, (info.power && !info.stopped) || held === 'play');
    sink(roles.band, held === 'band');
    sink(roles.prev, held === 'prev');
    sink(roles.next, held === 'next');
    placeReadout();
  }

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(scene.children, true);
    for (const h of hits) {
      let o = h.object;
      while (o) {
        if (o.userData.role) return o;
        o = o.parent;
      }
    }
    return null;
  }

  function onDown(event) {
    if (event.button != null && event.button !== 0) return;
    const obj = hit(event);
    if (!obj) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = canvas.getBoundingClientRect();
    const box = new THREE.Box3().setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3()).project(camera);
    drag = {
      role: obj.userData.role,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      cx: (c.x * 0.5 + 0.5) * rect.width + rect.left,
      cy: (-c.y * 0.5 + 0.5) * rect.height + rect.top,
      last: Math.atan2(event.clientY - (((-c.y * 0.5 + 0.5) * rect.height) + rect.top), event.clientX - (((c.x * 0.5 + 0.5) * rect.width) + rect.left))
    };
    drag.cx = rect.left + (c.x * 0.5 + 0.5) * rect.width;
    drag.cy = rect.top + (-c.y * 0.5 + 0.5) * rect.height;
    drag.last = Math.atan2(event.clientY - drag.cy, event.clientX - drag.cx);
    try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    applyPose();
  }

  function onMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    event.preventDefault();
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (dx * dx + dy * dy > 36) drag.moved = true;
    if (drag.role === 'volume' || drag.role === 'tune') {
      const ang = Math.atan2(event.clientY - drag.cy, event.clientX - drag.cx);
      let delta = ang - drag.last;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;
      drag.last = ang;
      if (drag.role === 'volume') api.onVolumeDelta(delta);
      else api.onTuneDelta(delta);
    } else if (drag.role === 'tone') {
      tone = Math.min(1, Math.max(0, tone + dx / 140));
      drag.x = event.clientX;
      try { localStorage.setItem(TONE_KEY, String(tone)); } catch (e) { /* ignore */ }
    }
    applyPose();
  }

  function onUp(event) {
    if (!drag || (event.pointerId != null && event.pointerId !== drag.id)) return;
    const done = drag;
    drag = null;
    if (!done.moved && (done.role === 'power' || done.role === 'play' || done.role === 'band' || done.role === 'prev' || done.role === 'next')) {
      api.onKey(done.role);
    }
    if (done.role === 'tune') api.onTuneEnd();
    if (done.role === 'volume') api.onVolumeEnd();
    applyPose();
  }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  function makeGroup(meshes, origin, role) {
    const g = new THREE.Group();
    g.name = role;
    g.userData.role = role;
    g.position.copy(origin);
    g.userData.baseZ = origin.z;
    meshes.forEach((m) => {
      m.removeFromParent();
      adopt(g, m, origin);
    });
    scene.add(g);
    roles[role] = g;
    return g;
  }

  const loader = new GLTFLoader();
  loader.load(MODEL, (gltf) => {
    const root = gltf.scene;
    scene.add(root);
    root.updateMatrixWorld(true);
    const meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const named = (re) => meshes.filter((m) => re.test(m.name));
    named(/Frequency_readout|Playback_indicator|Readout_band|Readout_unit/).forEach((m) => {
      m.visible = false;
    });
    const needle = named(/Tapered_tuning_needle/)[0];
    const pivot = named(/Pointer_pivot/)[0];
    if (needle && pivot) makeGroup([needle], centerOf(pivot), 'needle');
    const tuneParts = named(/TUNING_fluted_drum|TUNING_ivory_inset/);
    if (tuneParts.length) makeGroup(tuneParts, centerOf(tuneParts[0]), 'tune');
    const volParts = named(/VOLUME_fluted_drum|VOLUME_ivory_inset/);
    if (volParts.length) makeGroup(volParts, centerOf(volParts[0]), 'volume');
    const toneMesh = named(/^Tone_toggle/)[0];
    if (toneMesh) makeGroup([toneMesh], centerOf(toneMesh), 'tone');
    const keys = named(/^Brass_key_/).map((m) => ({ m, x: centerOf(m).x })).sort((a, b) => a.x - b.x);
    const icons = {
      power: named(/^Key_ON/),
      play: named(/^Key_PLAY/),
      band: named(/^Key_FM_AM/),
      prev: named(/^Key_PREV/),
      next: named(/^Key_NEXT/)
    };
    const keyRoles = ['power', 'play', 'band', 'prev', 'next'];
    keys.forEach((entry, i) => {
      const role = keyRoles[i];
      if (!role) return;
      const parts = [entry.m, ...(icons[role] || [])];
      makeGroup(parts, centerOf(entry.m), role);
    });
    frameCamera();
    applyPose();
  });

  const ro = new ResizeObserver(() => {
    if (!running) return;
    frameCamera();
    applyPose();
  });
  ro.observe(host);

  function loop() {
    if (!running) return;
    applyPose();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }

  return {
    start() {
      if (running) return;
      running = true;
      stage.hidden = false;
      frameCamera();
      loop();
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      stage.hidden = true;
    },
    sync() {
      if (running) applyPose();
    }
  };
}
