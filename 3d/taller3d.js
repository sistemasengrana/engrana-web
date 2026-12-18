/* Engrana · Recepción 3D (prototipo)
   6 modelos hechos con piezas de Three.js, sin archivos descargados:
   vehículos: sedán, pickup, camioneta · motocicletas: pasola, cuatrimoto, de cambios.
   Arrastrar = girar · tocar = marcar un golpe con el nombre de la pieza.
   Cada marca se guarda como {x,y,a,n,p,m}: x,y = vista de arriba (0 a 1, igual que el 2D de hoy),
   a = altura, n = dirección de la superficie, p = pieza, m = modelo. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/+esm';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js/+esm';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/environments/RoomEnvironment.js/+esm';
import { RoundedBoxGeometry } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/geometries/RoundedBoxGeometry.js/+esm';

const easeOutExpo = (k) => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
const easeOutBack = (k) => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const r3 = (v) => Math.round(v * 1000) / 1000;
const r2 = (v) => Math.round(v * 100) / 100;

export const MODELOS = {
  sedan:      { grupo: 'vehiculo', nombre: 'Sedán' },
  pickup:     { grupo: 'vehiculo', nombre: 'Pickup' },
  camioneta:  { grupo: 'vehiculo', nombre: 'Camioneta' },
  cambios:    { grupo: 'moto',     nombre: 'De cambios' },
  pasola:     { grupo: 'moto',     nombre: 'Pasola' },
  cuatrimoto: { grupo: 'moto',     nombre: 'Cuatrimoto' }
};
export const MAX_MARCAS = 60;   // el mismo tope que tiene hoy el sistema

export function createTaller3D(container, { initial = 'sedan', onChange = () => {}, onHover = () => {}, onReady = () => {} } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;

  /* ---------- Render ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 't3d__gl';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  const target = new THREE.Vector3(0, 0.7, 0);
  const homeDir = new THREE.Vector3(1, 0.4, 1.2).normalize();

  scene.add(new THREE.HemisphereLight(0xdbe6ff, 0x0b1220, 0.45));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3.5, 8, 4.5);
  key.castShadow = true;
  key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 });
  key.shadow.bias = -0.0004;
  key.shadow.radius = 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x5b8bff, 2.6);
  rim.position.set(-5, 3, -4);
  scene.add(rim);
  const warm = new THREE.DirectionalLight(0xffb27a, 0.9);
  warm.position.set(4, 1.5, -5);
  scene.add(warm);

  /* ---------- Materiales ---------- */
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xe9edf3, metalness: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0c1322, metalness: 0.25, roughness: 0.05, clearcoat: 1 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.92 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xc8d0db, metalness: 1, roughness: 0.22 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.55, metalness: 0.2 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe5e9ef, metalness: 1, roughness: 0.12 }),
    head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf2ff, emissiveIntensity: 1.5 }),
    tail: new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xdc2626, emissiveIntensity: 1.1 }),
    brand: new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.45, roughness: 0.32 }),
    engine: new THREE.MeshStandardMaterial({ color: 0x3b4250, metalness: 0.75, roughness: 0.38 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.82 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }),
    mark: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    halo: new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
  };

  /* ---------- Plataforma ---------- */
  const discMat = new THREE.MeshStandardMaterial({ color: 0x0a1226, roughness: 0.9, metalness: 0.0 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 0.1, 96), discMat);
  disc.position.y = -0.05;
  disc.receiveShadow = true;
  scene.add(disc);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3b74f0, transparent: true, opacity: 0.7 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.88, 3.93, 180), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003;
  scene.add(ring);
  const scanMat = new THREE.MeshBasicMaterial({ color: 0x6aa0ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const scan = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 120), scanMat);
  scan.rotation.x = -Math.PI / 2; scan.position.y = 0.006;
  scene.add(scan);

  /* ---------- Constructores de piezas ---------- */
  const part = (mesh, name) => { mesh.userData.part = name; mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };
  const rbox = (w, h, d, r, mat, name, x = 0, y = 0, z = 0) => {
    const m = part(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat), name);
    m.position.set(x, y, z);
    return m;
  };
  function rod(a, b, r, mat, name) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const m = part(new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 14), mat), name);
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return m;
  }
  function tube(points, r, mat, name) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return part(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, r, 12, false), mat), name);
  }
  function carWheel(name, r = 0.36, w = 0.26) {
    const g = new THREE.Group();
    const tire = part(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 48), M.tire), name);
    const rimM = part(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.012, 40), M.rim), name);
    const cap = part(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, w + 0.024, 20), M.brand), name);
    [tire, rimM, cap].forEach((m) => { m.rotation.x = Math.PI / 2; g.add(m); });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const hole = part(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.14, r * 0.14, w + 0.016, 14), M.trim), name);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(Math.cos(a) * r * 0.39, Math.sin(a) * r * 0.39, 0);
      g.add(hole);
    }
    return g;
  }
  function motoWheel(name, s = 1) {
    const g = new THREE.Group();
    g.add(part(new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.058, 18, 60), M.tire), name));
    g.add(part(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.016, 10, 48), M.brand), name));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = part(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.014), M.brand), name);
      sp.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0); sp.rotation.z = a; g.add(sp);
    }
    const hub = part(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.11, 16), M.chrome), name);
    hub.rotation.x = Math.PI / 2; g.add(hub);
    const brake = part(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.008, 32), M.chrome), name);
    brake.rotation.x = Math.PI / 2; brake.position.z = 0.05; g.add(brake);
    g.scale.setScalar(s);
    return g;
  }
  const lights = (g, xF, yF, xB, yB, zs, w = 0.42) => zs.forEach((z) => {
    g.add(rbox(0.08, 0.1, w, 0.03, M.head, 'Faro delantero {m}', xF, yF, z));
    g.add(rbox(0.06, 0.1, w * 0.95, 0.03, M.tail, 'Stop trasero {m}', xB, yB, z));
  });
  const mirrors = (g, x, y, z) => [1, -1].forEach((s) => g.add(rbox(0.16, 0.1, 0.14, 0.04, M.paint, 'Retrovisor {m}', x, y, z * s)));

  /* ---------- 1. Sedán ---------- */
  function buildSedan() {
    const g = new THREE.Group();
    const W = 1.62;
    const s = new THREE.Shape();
    s.moveTo(-2.12, 0.34); s.lineTo(-1.81, 0.34); s.absarc(-1.35, 0.36, 0.46, Math.PI, 0, true);
    s.lineTo(0.89, 0.34); s.absarc(1.35, 0.36, 0.46, Math.PI, 0, true); s.lineTo(2.1, 0.34);
    s.quadraticCurveTo(2.2, 0.36, 2.2, 0.55); s.lineTo(2.16, 0.74); s.quadraticCurveTo(2.1, 0.85, 1.9, 0.87);
    s.lineTo(0.9, 0.97); s.lineTo(-1.55, 1.0); s.quadraticCurveTo(-2.05, 1.0, -2.12, 0.9);
    s.lineTo(-2.18, 0.6); s.quadraticCurveTo(-2.2, 0.36, -2.12, 0.34);
    const geo = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 5, curveSegments: 28 });
    geo.translate(0, 0, -W / 2);
    g.add(part(new THREE.Mesh(geo, M.paint), 'body'));
    const c = new THREE.Shape();
    c.moveTo(0.95, 0.96); c.quadraticCurveTo(0.45, 1.25, 0.12, 1.42); c.lineTo(-0.95, 1.45);
    c.quadraticCurveTo(-1.35, 1.38, -1.7, 1.0); c.lineTo(0.95, 0.96);
    const cab = new THREE.ExtrudeGeometry(c, { depth: 1.36, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 4, curveSegments: 20 });
    cab.translate(0, 0, -0.68);
    g.add(part(new THREE.Mesh(cab, M.glass), 'glass'));
    g.add(rbox(1.12, 0.07, 1.46, 0.03, M.paint, 'Techo', -0.42, 1.47, 0));
    [0.735, -0.735].forEach((z) => { const p = rbox(0.09, 0.46, 0.04, 0.015, M.paint, 'body', -0.36, 1.2, z); p.rotation.z = 0.05; g.add(p); });
    [[1.35, 0.76, 'delantera derecha'], [1.35, -0.76, 'delantera izquierda'], [-1.35, 0.76, 'trasera derecha'], [-1.35, -0.76, 'trasera izquierda']]
      .forEach(([x, z, n]) => { const w = carWheel('Llanta ' + n); w.position.set(x, 0.36, z); g.add(w); });
    [0.52, -0.52].forEach((z) => {
      const hl = rbox(0.08, 0.1, 0.42, 0.03, M.head, 'Faro delantero {m}', 2.14, 0.77, z); hl.rotation.z = -0.35; g.add(hl);
      g.add(rbox(0.06, 0.1, 0.4, 0.03, M.tail, 'Stop trasero {m}', -2.17, 0.84, z * 1.05));
    });
    g.add(rbox(0.06, 0.15, 0.86, 0.03, M.trim, 'Bumper delantero', 2.2, 0.55, 0));
    g.add(rbox(0.12, 0.08, 1.62, 0.03, M.trim, 'Bumper delantero', 2.16, 0.37, 0));
    g.add(rbox(0.12, 0.08, 1.62, 0.03, M.trim, 'Bumper trasero', -2.17, 0.38, 0));
    g.add(rbox(0.02, 0.12, 0.38, 0.01, M.plate, 'Bumper trasero', -2.24, 0.62, 0));
    [0.89, -0.89].forEach((z) => {
      g.add(rbox(1.82, 0.07, 0.05, 0.02, M.trim, 'Estribo {m}', -0.02, 0.39, z));
      g.add(rbox(0.16, 0.1, 0.14, 0.04, M.paint, 'Retrovisor {m}', 0.74, 1.06, z * 1.03));
      [0.2, -0.86].forEach((x) => g.add(rbox(0.16, 0.03, 0.02, 0.008, M.chrome, 'body', x, 0.88, z * 0.997)));
    });
    g.userData.zona = (p, n, name) => {
      if (name === 'glass') { if (p.x > 0.3 && n.x > 0.25) return 'Parabrisas'; if (p.x < -1.0 && n.x < -0.25) return 'Vidrio trasero'; return 'Vidrio {m}'; }
      if (name !== 'body') return name;
      if (n.y > 0.55) { if (p.y > 1.38) return 'Techo'; if (p.x > 0.85) return 'Capó'; if (p.x < -1.5) return 'Baúl'; }
      if (p.x > 2.0) return 'Bumper delantero';
      if (p.x < -2.0) return 'Bumper trasero';
      if (p.x > 0.92) return 'Guardafango delantero {m}';
      if (p.x > -0.38) return 'Puerta delantera {f}';
      if (p.x > -1.2) return 'Puerta trasera {f}';
      return 'Guardafango trasero {m}';
    };
    return g;
  }

  /* ---------- 2. Pickup ---------- */
  function buildPickup() {
    const g = new THREE.Group();
    g.add(rbox(4.9, 0.44, 1.8, 0.07, M.paint, 'body', 0, 0.64, 0));
    g.add(rbox(1.7, 0.34, 1.8, 0.07, M.paint, 'body', 0.3, 0.98, 0));
    g.add(rbox(1.35, 0.12, 1.72, 0.05, M.paint, 'Capó', 1.72, 0.97, 0));
    g.add(rbox(1.45, 0.68, 1.6, 0.08, M.glass, 'glass', 0.28, 1.34, 0));
    g.add(rbox(1.38, 0.07, 1.62, 0.03, M.paint, 'Techo', 0.22, 1.7, 0));
    [0.9, -0.9].forEach((z) => g.add(rbox(1.9, 0.34, 0.07, 0.03, M.paint, 'Costado de tolva {m}', -1.55, 1.0, z)));
    g.add(rbox(0.07, 0.4, 1.8, 0.03, M.paint, 'Pared de tolva', -0.62, 1.02, 0));
    g.add(rbox(0.07, 0.4, 1.8, 0.03, M.paint, 'Puerta de tolva', -2.46, 1.0, 0));
    g.add(rbox(1.9, 0.05, 1.7, 0.02, M.trim, 'Piso de tolva', -1.55, 0.87, 0));
    g.add(rbox(0.16, 0.2, 1.95, 0.05, M.trim, 'Bumper delantero', 2.48, 0.5, 0));
    g.add(rbox(0.16, 0.2, 1.95, 0.05, M.chrome, 'Defensa trasera', -2.5, 0.5, 0));
    g.add(rbox(0.06, 0.26, 1.0, 0.03, M.trim, 'Parrilla', 2.47, 0.82, 0));
    g.add(rbox(0.02, 0.12, 0.4, 0.01, M.plate, 'Defensa trasera', -2.52, 0.74, 0));
    lights(g, 2.45, 0.9, -2.49, 0.95, [0.68, -0.68], 0.4);
    mirrors(g, 0.88, 1.28, 0.95);
    [0.92, -0.92].forEach((z) => g.add(rbox(1.5, 0.07, 0.05, 0.02, M.trim, 'Estribo {m}', 0.3, 0.42, z)));
    [[1.65, 0.92, 'delantera derecha'], [1.65, -0.92, 'delantera izquierda'], [-1.5, 0.92, 'trasera derecha'], [-1.5, -0.92, 'trasera izquierda']]
      .forEach(([x, z, n]) => { const w = carWheel('Llanta ' + n, 0.44, 0.3); w.position.set(x, 0.44, z); g.add(w); });
    g.userData.zona = (p, n, name) => {
      if (name === 'glass') { if (n.x > 0.5) return 'Parabrisas'; if (n.x < -0.5) return 'Vidrio trasero'; return 'Vidrio {m}'; }
      if (name !== 'body') return name;
      if (p.x > 2.3) return 'Bumper delantero';
      if (p.x < -2.3) return 'Defensa trasera';
      if (n.y > 0.6) return p.x > 0 ? 'Capó' : 'Piso de tolva';
      if (p.x > 1.05) return 'Guardafango delantero {m}';
      if (p.x > -0.55) return 'Puerta {f}';
      return 'Costado de tolva {m}';
    };
    return g;
  }

  /* ---------- 3. Camioneta ---------- */
  function buildCamioneta() {
    const g = new THREE.Group();
    g.add(rbox(4.7, 0.52, 1.85, 0.09, M.paint, 'body', 0, 0.68, 0));
    g.add(rbox(1.3, 0.12, 1.75, 0.05, M.paint, 'Capó', 1.7, 1.0, 0));
    g.add(rbox(3.1, 0.74, 1.68, 0.1, M.glass, 'glass', -0.35, 1.34, 0));
    g.add(rbox(3.12, 0.07, 1.7, 0.03, M.paint, 'Techo', -0.4, 1.72, 0));
    g.add(rbox(0.09, 0.95, 1.66, 0.04, M.paint, 'Portón trasero', -1.95, 1.27, 0));
    [0.7, -0.7].forEach((z) => { g.add(rod([0.9, 1.8, z], [-1.8, 1.8, z], 0.025, M.chrome, 'Barras de techo')); });
    g.add(rbox(0.16, 0.2, 1.95, 0.05, M.trim, 'Bumper delantero', 2.38, 0.5, 0));
    g.add(rbox(0.16, 0.2, 1.95, 0.05, M.trim, 'Bumper trasero', -2.38, 0.5, 0));
    g.add(rbox(0.06, 0.22, 0.95, 0.03, M.trim, 'Parrilla', 2.36, 0.85, 0));
    lights(g, 2.34, 0.92, -2.4, 1.0, [0.7, -0.7], 0.38);
    mirrors(g, 1.0, 1.3, 0.97);
    [0.93, -0.93].forEach((z) => g.add(rbox(2.2, 0.07, 0.05, 0.02, M.trim, 'Estribo {m}', 0, 0.43, z)));
    [[1.45, 0.93, 'delantera derecha'], [1.45, -0.93, 'delantera izquierda'], [-1.45, 0.93, 'trasera derecha'], [-1.45, -0.93, 'trasera izquierda']]
      .forEach(([x, z, n]) => { const w = carWheel('Llanta ' + n, 0.42, 0.28); w.position.set(x, 0.42, z); g.add(w); });
    g.userData.zona = (p, n, name) => {
      if (name === 'glass') { if (n.x > 0.5) return 'Parabrisas'; if (n.x < -0.5) return 'Vidrio trasero'; return 'Vidrio {m}'; }
      if (name !== 'body') return name;
      if (p.x > 2.2) return 'Bumper delantero';
      if (p.x < -2.2) return 'Bumper trasero';
      if (p.x > 1.05) return 'Guardafango delantero {m}';
      if (p.x > 0.0) return 'Puerta delantera {f}';
      if (p.x > -1.1) return 'Puerta trasera {f}';
      return 'Guardafango trasero {m}';
    };
    return g;
  }

  /* ---------- 4. Motocicleta de cambios (naked) ---------- */
  function buildCambios() {
    const g = new THREE.Group();
    const m = new THREE.Group(); m.scale.setScalar(1.8); m.position.x = -0.12; g.add(m);
    const fw = motoWheel('Llanta delantera'); fw.position.set(0.7, 0.32, 0); m.add(fw);
    const rw = motoWheel('Llanta trasera'); rw.position.set(-0.7, 0.32, 0); m.add(rw);
    [0.075, -0.075].forEach((z) => {
      m.add(rod([0.7, 0.32, z], [0.5, 0.93, z], 0.021, M.chrome, 'Horquilla'));
      m.add(rod([0.7, 0.32, z], [0.645, 0.52, z], 0.032, M.trim, 'Horquilla'));
      m.add(rod([-0.12, 0.43, z * 1.1], [-0.7, 0.32, z * 1.1], 0.022, M.trim, 'Basculante'));
    });
    m.add(rbox(0.08, 0.045, 0.22, 0.015, M.trim, 'Manubrio', 0.5, 0.95, 0));
    m.add(tube([[0.44, 1.0, -0.34], [0.49, 1.035, -0.16], [0.49, 1.035, 0.16], [0.44, 1.0, 0.34]], 0.015, M.trim, 'Manubrio'));
    [1, -1].forEach((s) => {
      m.add(rod([0.44, 1.0, 0.27 * s], [0.42, 0.995, 0.37 * s], 0.022, M.seat, 'Manubrio'));
      m.add(rod([0.47, 1.02, 0.22 * s], [0.45, 1.17, 0.27 * s], 0.008, M.trim, 'Espejo {m}'));
      const mirror = part(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.016, 24), M.trim), 'Espejo {m}');
      mirror.rotation.z = Math.PI / 2; mirror.position.set(0.45, 1.185, 0.28 * s); m.add(mirror);
      const shroud = rbox(0.3, 0.17, 0.04, 0.02, M.paint, 'Tanque', 0.3, 0.78, 0.16 * s); shroud.rotation.z = -0.42; m.add(shroud);
      m.add(rod([-0.06, 0.38, 0.1 * s], [-0.06, 0.38, 0.19 * s], 0.014, M.trim, 'Pedal'));
    });
    m.add(rbox(0.14, 0.15, 0.18, 0.05, M.paint, 'Faro', 0.58, 0.87, 0));
    m.add(rbox(0.02, 0.08, 0.11, 0.01, M.head, 'Faro', 0.655, 0.86, 0));
    m.add(rbox(0.06, 0.05, 0.09, 0.015, M.trim, 'Manubrio', 0.48, 1.04, 0));
    m.add(tube([[0.5, 0.92, 0], [0.25, 0.72, 0], [0.05, 0.5, 0], [-0.15, 0.42, 0]], 0.03, M.brand, 'Chasis'));
    m.add(tube([[0.48, 0.9, 0], [0.1, 0.8, 0], [-0.3, 0.78, 0], [-0.66, 0.83, 0]], 0.022, M.brand, 'Chasis'));
    const tank = part(new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), M.paint), 'Tanque');
    tank.scale.set(0.3, 0.15, 0.17); tank.position.set(0.2, 0.89, 0); tank.rotation.z = -0.15; m.add(tank);
    const seat = rbox(0.58, 0.07, 0.22, 0.035, M.seat, 'Asiento', -0.3, 0.87, 0); seat.rotation.z = 0.06; m.add(seat);
    const tail = rbox(0.36, 0.1, 0.16, 0.04, M.paint, 'Colín', -0.62, 0.87, 0); tail.rotation.z = 0.22; m.add(tail);
    m.add(rbox(0.03, 0.045, 0.1, 0.01, M.tail, 'Stop', -0.8, 0.92, 0));
    m.add(rod([-0.72, 0.81, 0], [-0.86, 0.62, 0], 0.012, M.trim, 'Porta placa'));
    const plate = rbox(0.012, 0.1, 0.16, 0.006, M.plate, 'Porta placa', -0.865, 0.6, 0); plate.rotation.z = -0.3; m.add(plate);
    m.add(rbox(0.34, 0.28, 0.24, 0.04, M.engine, 'Motor', 0.06, 0.48, 0));
    const cyl = new THREE.Group(); cyl.position.set(0.19, 0.64, 0); cyl.rotation.z = -0.35; m.add(cyl);
    cyl.add(rbox(0.15, 0.2, 0.17, 0.03, M.engine, 'Motor'));
    for (let i = 0; i < 4; i++) { const fin = rbox(0.2, 0.012, 0.21, 0.004, M.engine, 'Motor'); fin.position.y = -0.07 + i * 0.045; cyl.add(fin); }
    m.add(rod([-0.26, 0.46, 0], [-0.17, 0.75, 0], 0.022, M.chrome, 'Amortiguador'));
    m.add(tube([[0.16, 0.42, 0.1], [0.02, 0.27, 0.15], [-0.3, 0.3, 0.17]], 0.026, M.chrome, 'Escape'));
    m.add(rod([-0.3, 0.3, 0.17], [-0.64, 0.43, 0.17], 0.056, M.engine, 'Escape'));
    const fender = part(new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.022, 8, 28, Math.PI * 0.55), M.paint), 'Guardafango delantero');
    fender.rotation.z = Math.PI * 0.22; fender.scale.z = 3; fender.position.set(0.7, 0.32, 0); m.add(fender);
    return g;
  }

  /* ---------- 5. Pasola (scooter) ---------- */
  function buildPasola() {
    const g = new THREE.Group();
    const m = new THREE.Group(); m.scale.setScalar(2.1); g.add(m);
    const fw = motoWheel('Llanta delantera', 0.78); fw.position.set(0.5, 0.205, 0); m.add(fw);
    const rw = motoWheel('Llanta trasera', 0.78); rw.position.set(-0.46, 0.205, 0); m.add(rw);
    m.add(rbox(0.58, 0.05, 0.24, 0.02, M.paint, 'Piso', 0.02, 0.2, 0));
    const shield = rbox(0.07, 0.52, 0.26, 0.03, M.paint, 'Escudo frontal', 0.3, 0.52, 0); shield.rotation.z = 0.22; m.add(shield);
    [0.07, -0.07].forEach((z) => m.add(rod([0.5, 0.205, z], [0.4, 0.82, z], 0.02, M.chrome, 'Horquilla')));
    m.add(tube([[0.37, 0.86, -0.3], [0.4, 0.9, -0.15], [0.4, 0.9, 0.15], [0.37, 0.86, 0.3]], 0.016, M.trim, 'Manubrio'));
    m.add(rbox(0.2, 0.15, 0.24, 0.05, M.paint, 'Carenaje del manubrio', 0.4, 0.93, 0));
    m.add(rbox(0.02, 0.07, 0.14, 0.01, M.head, 'Faro', 0.505, 0.94, 0));
    [1, -1].forEach((s) => {
      m.add(rod([0.4, 0.98, 0.2 * s], [0.36, 1.12, 0.26 * s], 0.008, M.trim, 'Espejo {m}'));
      const mir = part(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.014, 24), M.trim), 'Espejo {m}');
      mir.rotation.z = Math.PI / 2; mir.position.set(0.36, 1.13, 0.27 * s); m.add(mir);
    });
    const fender = part(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 8, 28, Math.PI * 0.6), M.paint), 'Guardafango delantero');
    fender.rotation.z = Math.PI * 0.2; fender.scale.z = 3; fender.position.set(0.5, 0.205, 0); m.add(fender);
    m.add(rbox(0.62, 0.3, 0.27, 0.08, M.paint, 'Carenaje trasero', -0.3, 0.43, 0));
    const seat = rbox(0.6, 0.075, 0.24, 0.035, M.seat, 'Asiento', -0.22, 0.62, 0); seat.rotation.z = 0.03; m.add(seat);
    m.add(rbox(0.22, 0.12, 0.23, 0.05, M.paint, 'Colín', -0.62, 0.52, 0));
    m.add(rbox(0.03, 0.05, 0.12, 0.01, M.tail, 'Stop', -0.74, 0.55, 0));
    const plate = rbox(0.012, 0.1, 0.15, 0.006, M.plate, 'Porta placa', -0.745, 0.42, 0); plate.rotation.z = -0.15; m.add(plate);
    m.add(rbox(0.34, 0.2, 0.2, 0.05, M.engine, 'Motor', -0.34, 0.24, 0.02));
    m.add(rod([-0.3, 0.2, 0.15], [-0.66, 0.28, 0.15], 0.045, M.chrome, 'Escape'));
    return g;
  }

  /* ---------- 6. Cuatrimoto ---------- */
  function buildCuatri() {
    const g = new THREE.Group();
    const m = new THREE.Group(); m.scale.setScalar(2.2); g.add(m);
    const wheel = (x, z, n) => {
      const w = carWheel('Llanta ' + n, 0.24, 0.2);
      w.position.set(x, 0.24, z);
      m.add(w);
    };
    wheel(0.5, 0.38, 'delantera derecha'); wheel(0.5, -0.38, 'delantera izquierda');
    wheel(-0.5, 0.38, 'trasera derecha'); wheel(-0.5, -0.38, 'trasera izquierda');
    [0.2, -0.2].forEach((z) => { m.add(rod([0.5, 0.3, z * 1.9], [0.38, 0.4, z * 0.4], 0.018, M.trim, 'Suspensión')); m.add(rod([-0.5, 0.3, z * 1.9], [-0.36, 0.4, z * 0.4], 0.018, M.trim, 'Suspensión')); });
    m.add(rbox(0.5, 0.1, 0.52, 0.04, M.paint, 'Guardafango delantero', 0.52, 0.55, 0));
    m.add(rbox(0.62, 0.1, 0.62, 0.04, M.paint, 'Guardafango trasero', -0.5, 0.6, 0));
    m.add(rbox(0.5, 0.24, 0.34, 0.06, M.paint, 'Tanque', 0.14, 0.68, 0));
    m.add(rbox(0.5, 0.07, 0.26, 0.03, M.seat, 'Asiento', -0.18, 0.82, 0));
    m.add(rbox(0.3, 0.2, 0.26, 0.04, M.engine, 'Motor', -0.04, 0.42, 0));
    m.add(rbox(0.3, 0.025, 0.42, 0.01, M.trim, 'Parrilla delantera', 0.56, 0.64, 0));
    m.add(rbox(0.38, 0.025, 0.46, 0.01, M.trim, 'Parrilla trasera', -0.56, 0.69, 0));
    m.add(rod([0.38, 0.58, 0], [0.34, 0.96, 0], 0.025, M.trim, 'Manubrio'));
    m.add(tube([[0.32, 0.99, -0.3], [0.34, 1.02, -0.14], [0.34, 1.02, 0.14], [0.32, 0.99, 0.3]], 0.016, M.trim, 'Manubrio'));
    [1, -1].forEach((s) => { m.add(rbox(0.05, 0.09, 0.12, 0.02, M.head, 'Faro {m}', 0.78, 0.6, 0.15 * s)); });
    m.add(rbox(0.04, 0.05, 0.12, 0.015, M.tail, 'Stop', -0.82, 0.66, 0));
    m.add(rod([-0.2, 0.34, 0.14], [-0.74, 0.5, 0.2], 0.04, M.chrome, 'Escape'));
    return g;
  }

  const FABRICA = { sedan: buildSedan, pickup: buildPickup, camioneta: buildCamioneta, cambios: buildCambios, pasola: buildPasola, cuatrimoto: buildCuatri };
  const medidas = {};
  const vehiculos = {};
  Object.keys(FABRICA).forEach((k) => {
    const v = FABRICA[k]();
    v.visible = false; scene.add(v);
    const box = new THREE.Box3().setFromObject(v);
    const size = box.getSize(new THREE.Vector3());
    medidas[k] = { L: size.x, W: size.z, H: size.y };
    vehiculos[k] = v;
  });
  let current = MODELOS[initial] ? initial : 'sedan';
  vehiculos[current].visible = true;

  /* ---------- Marcas ---------- */
  const marcas = {};
  Object.keys(MODELOS).forEach((k) => { marcas[k] = []; });
  const markGeo = new THREE.SphereGeometry(0.05, 20, 14);
  const haloGeo = new THREE.RingGeometry(0.075, 0.12, 36);
  const tweens = [];
  const tween = (dur, fn, done) => tweens.push({ t0: performance.now(), dur, fn, done });

  const nombrePieza = (modelo, p, n, name) => {
    const z = vehiculos[modelo].userData.zona;
    let label = z ? z(p, n, name) : name;
    if (!label || label === 'body') label = 'Carrocería';
    const der = p.z >= 0;
    return label.replace('{f}', der ? 'derecha' : 'izquierda').replace('{m}', der ? 'derecho' : 'izquierdo');
  };

  function crearMarca(modelo, punto, normal, pieza, animar) {
    const root = vehiculos[modelo];
    const g = new THREE.Group();
    g.add(new THREE.Mesh(markGeo, M.mark));
    g.add(new THREE.Mesh(haloGeo, M.halo));
    root.add(g);
    g.position.copy(punto);
    g.lookAt(root.localToWorld(punto.clone().add(normal)));
    const el = document.createElement('div');
    el.className = 't3d__pin';
    container.appendChild(el);
    const m = { obj: g, pieza, punto: punto.clone(), normal: normal.clone(), el };
    marcas[modelo].push(m);
    if (animar && !reduce) { g.scale.setScalar(0.4); tween(460, (k) => g.scale.setScalar(0.4 + 0.6 * easeOutBack(k))); }
    return m;
  }

  const emitir = () => { marcas[current].forEach((m, i) => { m.el.textContent = String(i + 1); }); onChange(current, exportar(current)); };

  function agregar(hit) {
    if (marcas[current].length >= MAX_MARCAS) return;
    const root = vehiculos[current];
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
    const nl = n.clone().transformDirection(root.matrixWorld.clone().invert()).normalize();
    const local = root.worldToLocal(hit.point.clone());
    const pieza = nombrePieza(current, local, nl, hit.object.userData.part);
    crearMarca(current, local.clone().addScaledVector(nl, 0.015), nl, pieza, true);
    emitir();
  }

  function quitar(i) {
    const m = marcas[current][i];
    if (!m) return;
    vehiculos[current].remove(m.obj);
    m.el.remove();
    marcas[current].splice(i, 1);
    emitir();
  }
  function limpiar() {
    marcas[current].forEach((m) => { vehiculos[current].remove(m.obj); m.el.remove(); });
    marcas[current] = [];
    emitir();
  }

  /* Formato que se guarda: x,y compatibles con el 2D de hoy (0 a 1, frente arriba) */
  function exportar(modelo = current) {
    const { L, W } = medidas[modelo];
    return marcas[modelo].map((m) => ({
      x: r3(Math.min(1, Math.max(0, 0.5 + m.punto.z / W))),
      y: r3(Math.min(1, Math.max(0, 0.5 - m.punto.x / L))),
      a: r3(m.punto.y),
      n: [r2(m.normal.x), r2(m.normal.y), r2(m.normal.z)],
      p: m.pieza,
      m: modelo
    }));
  }
  function importar(modelo, lista) {
    if (!vehiculos[modelo]) return;
    marcas[modelo].forEach((m) => { vehiculos[modelo].remove(m.obj); m.el.remove(); });
    marcas[modelo] = [];
    const { L, W } = medidas[modelo];
    (lista || []).slice(0, MAX_MARCAS).forEach((d) => {
      const n = Array.isArray(d.n) ? new THREE.Vector3(d.n[0], d.n[1], d.n[2]).normalize() : new THREE.Vector3(0, 1, 0);
      const enPlano = typeof d.a !== 'number';
      const p = new THREE.Vector3((0.5 - d.y) * L, enPlano ? medidas[modelo].H + 0.02 : d.a, (d.x - 0.5) * W);
      crearMarca(modelo, p, n, d.p || (enPlano ? 'Marcado en plano' : 'Carrocería'), false);
    });
    if (modelo === current) emitir();
  }

  /* ---------- Controles ---------- */
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.minPolarAngle = 0.6;
  controls.maxPolarAngle = 1.45;
  controls.autoRotate = !reduce;
  controls.autoRotateSpeed = 0.8;
  canvas.style.touchAction = 'pan-y';
  let resume = 0;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(resume); });
  controls.addEventListener('end', () => { clearTimeout(resume); resume = setTimeout(() => { controls.autoRotate = !reduce; }, 5000); });

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(vehiculos[current], true).find((h) => h.object.userData.part);
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 600;
    down = null;
    if (moved < 8 && quick) { const h = pick(e); if (h) agregar(h); }
  });
  let hoverEvt = null;
  canvas.addEventListener('pointermove', (e) => { if (!down) hoverEvt = e; });
  canvas.addEventListener('pointerleave', () => { hoverEvt = null; onHover(null); });

  /* ---------- Cambio de modelo ---------- */
  let dist = 12;
  function encuadrar(k) {
    const { L, W, H } = medidas[k];
    target.set(0, H * 0.45, 0);
    controls.target.copy(target);
    const radio = Math.max(L, W * 1.3, H * 1.6) * 0.5;
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    return (radio * 1.12) / Math.sin(Math.min(vfov, hfov) / 2);
  }
  const mirarCamara = (d) => { const dir = camera.position.clone().sub(target).normalize(); camera.position.copy(target).addScaledVector(dir, d); };
  function setModelo(k) {
    if (k === current || !vehiculos[k]) return;
    const out = vehiculos[current], inn = vehiculos[k];
    current = k;
    emitir();
    const nuevaDist = encuadrar(k);
    const d0 = dist;
    const aplicar = () => { out.visible = false; out.scale.setScalar(1); out.position.y = 0; inn.visible = true; };
    if (reduce) { aplicar(); dist = nuevaDist; mirarCamara(dist); return; }
    scan.scale.setScalar(0.2); scanMat.opacity = 0.9;
    tween(900, (q) => { scan.scale.setScalar(0.2 + 3.7 * easeOutExpo(q)); scanMat.opacity = 0.9 * (1 - q); });
    tween(200, (q) => { out.scale.setScalar(1 - 0.12 * q); out.position.y = -0.4 * q; }, () => {
      aplicar();
      tween(900, (q) => {
        const e = easeOutExpo(q);
        inn.scale.setScalar(0.86 + 0.14 * e); inn.position.y = -0.4 * (1 - e); inn.rotation.y = -0.9 * (1 - e);
        dist = d0 + (nuevaDist - d0) * e;
        mirarCamara(dist);
      }, () => { inn.rotation.y = 0; });
    });
  }

  const color = (hex) => M.paint.color.set(hex);

  /* ---------- Tamaño ---------- */
  function fit() {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dist = encuadrar(current);
    const dir = camera.position.lengthSq() ? camera.position.clone().sub(target).normalize() : homeDir;
    camera.position.copy(target).addScaledVector(dir, dist);
  }
  const ro = new ResizeObserver(fit); ro.observe(container);
  fit();

  /* Entrada: la cámara llega girando */
  if (!reduce) {
    const startDir = homeDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -1.0);
    controls.enabled = false;
    tweens.push({ t0: performance.now(), dur: 1900, fn: (k) => {
      const d = startDir.clone().lerp(homeDir, easeOutExpo(k)).normalize();
      camera.position.copy(target).addScaledVector(d, dist * (1.4 - 0.4 * easeOutExpo(k)));
    }, done: () => { controls.enabled = true; } });
    scanMat.opacity = 0.9;
    tween(1500, (q) => { scan.scale.setScalar(0.2 + 3.7 * easeOutExpo(q)); scanMat.opacity = 0.9 * (1 - q); });
  } else {
    camera.position.copy(target).addScaledVector(homeDir, dist);
  }

  /* ---------- Bucle ---------- */
  const v3 = new THREE.Vector3(), dirCam = new THREE.Vector3();
  function actualizarPines() {
    const w = container.clientWidth, h = container.clientHeight;
    const root = vehiculos[current];
    marcas[current].forEach((m) => {
      v3.copy(m.punto); root.localToWorld(v3);
      const nW = m.normal.clone().transformDirection(root.matrixWorld);
      dirCam.copy(camera.position).sub(v3).normalize();
      const frente = nW.dot(dirCam) > 0.05;
      v3.project(camera);
      m.el.style.opacity = frente && v3.z < 1 ? '1' : '0';
      m.el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * w}px, ${(-v3.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
    });
    Object.keys(marcas).forEach((k) => { if (k !== current) marcas[k].forEach((m) => { m.el.style.opacity = '0'; }); });
  }
  let visible = true, raf = 0, ready = false;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start(); }, { threshold: 0 }); io.observe(container);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  function start() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i];
      const k = Math.min(1, (now - t.t0) / t.dur);
      t.fn(k);
      if (k >= 1) { tweens.splice(i, 1); t.done && t.done(); }
    }
    controls.update();
    if (hoverEvt) {
      const h = pick(hoverEvt);
      canvas.style.cursor = h ? 'crosshair' : 'grab';
      if (h) {
        const root = vehiculos[current];
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
        const nl = n.clone().transformDirection(root.matrixWorld.clone().invert()).normalize();
        onHover(nombrePieza(current, root.worldToLocal(h.point.clone()), nl, h.object.userData.part), hoverEvt);
      } else onHover(null);
      hoverEvt = null;
    }
    ring.rotation.z += 0.0015;
    actualizarPines();
    renderer.render(scene, camera);
    if (!ready) { ready = true; onReady(); }
    raf = requestAnimationFrame(frame);
  }
  start();

  return {
    setModelo, limpiar, quitar, exportar, importar, color,
    destruir() {
      cancelAnimationFrame(raf); raf = 0; visible = false;
      ro.disconnect(); io.disconnect(); controls.dispose();
      Object.values(marcas).forEach((l) => l.forEach((m) => m.el.remove()));
      renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
    get modelo() { return current; },
    medidas: (k = current) => medidas[k]
  };
}
