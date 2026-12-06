import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildLathe, C } from './lathe-model.js';
import { buildWorkshop } from './workshop.js';
import { stockView } from './stock-view.js';

const homes = {
  workshop: { view: [3.75, 5.53, 10.6], at: [-.14, 2.21, 0] },
  cutting: { view: [1.42, 3.97, 3.85], at: [-.89, 2.70, .12] },
  gearbox: { view: [-2.90, 3.88, 3.08], at: [-2.44, 2.57, .70] },
  apron: { view: [.46, 3.35, 2.84], at: [.17, 2.42, .93] },
  stock: { view: [-4.43, 3.72, 3.72], at: [-5.02, 1.47, 0] },
  tools: { view: [5.17, 3.48, 3.8], at: [4.87, 1.18, .10] },
  rear: { view: [-5.55, 5.53, -4.48], at: [-.9, 2.26, -.33] },
  tailstock: { view: [.64, 3.70, 2.31], at: [0, 2.75, .03] },
};

export function createScene(container, sim, ui) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.23;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D lathe workshop');
  renderer.domElement.setAttribute('role', 'application');
  renderer.domElement.tabIndex = 0;
  container.prepend(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0xdde6e4);
  scene.fog = new T.FogExp2(0xbac6c1, .024);
  const environment = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const probe = pmrem.fromScene(environment, .026, .1, 100);
  scene.environment = probe.texture;
  scene.environmentIntensity = .71;
  environment.dispose();
  pmrem.dispose();
  scene.add(new T.HemisphereLight(0xeef5f7, 0x92928a, 1.67));
  const key = new T.DirectionalLight(0xfff3e7, 2.58);
  key.position.set(-5, 10, 6);
  key.target.position.set(-.55, 1, -.4);
  key.castShadow = true;
  const touch = matchMedia('(pointer: coarse)').matches;
  key.shadow.mapSize.setScalar(touch ? 1024 : 1536);
  Object.assign(key.shadow.camera, { left: -8.5, right: 8.5, top: 6, bottom: -6, near: .1, far: 26 });
  key.shadow.normalBias = .037;
  key.shadow.bias = -.00014;
  scene.add(key, key.target);
  const rim = new T.DirectionalLight(0xc3dbef, 1.45);
  rim.position.set(6, 7, -4);
  scene.add(rim);
  const warmFill = new T.DirectionalLight(0xf4ccb5, .49);
  warmFill.position.set(2, 4, 8);
  scene.add(warmFill);

  const { table, cabinet } = buildWorkshop(scene);
  const machine = buildLathe(scene);
  const updateStock = stockView(scene, table.finished);
  const detailViews = {
    dro: { object: machine.dro.face, width: 1.24, height: .65 },
    chart: { object: machine.chart, width: .887, height: .54 },
    'speed-chart': { object: machine.speedChart, width: 1.35, height: .27 },
    'thread-dial': { object: machine.dial, width: .23, height: .345 },
  };
  const camera = new T.PerspectiveCamera(44, 1, .045, 60);
  const topCamera = new T.OrthographicCamera(-1, 1, 1, -1, .045, 20);
  topCamera.up.set(0, 0, -1);
  const activeCamera = () => currentView === 'top' ? topCamera : camera;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.minDistance = .43;
  controls.maxDistance = 20;
  controls.maxPolarAngle = Math.PI * .513;
  controls.minPolarAngle = .035;
  controls.panSpeed = .9;
  controls.zoomSpeed = .85;
  controls.zoomToCursor = true;
  controls.target.fromArray(homes.workshop.at);
  camera.position.fromArray(homes.workshop.view);
  controls.update();

  let travel = null;
  let currentView = 'workshop';
  let atPreset = true;
  let open = false;
  let low = touch;
  let previous = performance.now();
  let frame = 0;
  let accumulator = 0;
  let isVisible = true;
  let slow = 0;
  let drawer = 0;
  let fixedDpr = 0;
  let disposed = false;
  let shadowTime = -1000;
  let lastShadowState = '';
  const moveKeys = new Set();

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    // OrbitControls divides pointer travel by the viewport height.
    controls.rotateSpeed = height / (touch ? 2520 : 2160);
    const dpr = fixedDpr || Math.min(window.devicePixelRatio || 1, low ? 1.05 : 1.45);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 650 ? 49 : 44;
    camera.updateProjectionMatrix();
    const halfHeight = T.MathUtils.clamp(.61 / camera.aspect, .32, .72) / 2;
    topCamera.left = -halfHeight * camera.aspect;
    topCamera.right = halfHeight * camera.aspect;
    topCamera.top = halfHeight;
    topCamera.bottom = -halfHeight;
    topCamera.updateProjectionMatrix();
    if (atPreset && (currentView === 'workshop' || currentView === 'tailstock' || detailViews[currentView])) {
      const { endAt, endView } = pose(currentView);
      if (travel) Object.assign(travel, { endAt, endView });
      else {
        controls.target.copy(endAt);
        camera.position.copy(endView);
        controls.update();
      }
    }
  }

  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  function pose(which) {
    const detail = detailViews[which];
    if (detail) {
      const { object, width, height } = detail;
      object.updateWorldMatrix(true, false);
      const endAt = object.getWorldPosition(new T.Vector3());
      const direction = new T.Vector3(0, 0, 1).transformDirection(object.matrixWorld);
      if (which === 'speed-chart') direction.set(.055, .89, .455).normalize();
      if (which === 'thread-dial') endAt.x = C.chuck + sim.position.z * C.scale + object.position.x;
      const halfFov = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const distance = 1.26 * Math.max(height / 2 / halfFov, width / 2 / (halfFov * camera.aspect));
      const endView = endAt.clone().addScaledVector(direction, Math.max(.52, distance));
      return { endAt, endView };
    }
    const home = homes[which];
    const endAt = new T.Vector3().fromArray(home.at);
    const endView = new T.Vector3().fromArray(home.view);
    if (which === 'workshop') {
      const vertical = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const distance = Math.max(2.83 / vertical, 7.37 / (camera.aspect * vertical));
      endView.sub(endAt).setLength(Math.min(19, distance)).add(endAt);
    }
    if (which === 'cutting') {
      const x = C.chuck + sim.tip.z * C.scale;
      endAt.x = x - .11;
      endView.x = x + 1.17;
    }
    if (which === 'tailstock') {
      const x = C.chuck + sim.position.t * C.scale;
      endAt.x = x + .88 - sim.position.q * C.scale / 2;
      endView.x += endAt.x;
      const halfFov = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const distance = Math.max(endView.distanceTo(endAt), 1.04 / (camera.aspect * halfFov));
      endView.sub(endAt).setLength(distance).add(endAt);
    }
    if (which === 'apron') {
      const x = C.chuck + sim.position.z * C.scale;
      endAt.x += x;
      endView.x += x;
    }
    return { endAt, endView };
  }

  function aimTopCamera() {
    const tip = sim.tip;
    const x = C.chuck + tip.z * C.scale - .034;
    const z = tip.x * C.scale - .038;
    topCamera.position.set(x, C.center + 1.4, z);
    topCamera.lookAt(x, C.center, z);
    topCamera.updateMatrixWorld();
  }

  function focus(which) {
    if (which !== 'top' && !homes[which] && !detailViews[which]) return;
    currentView = which;
    atPreset = true;
    container.dataset.view = which;
    controls.enabled = which !== 'top';
    if (which === 'top') {
      travel = null;
      moveKeys.clear();
      topCamera.zoom = 1;
      topCamera.updateProjectionMatrix();
      aimTopCamera();
      return;
    }
    const { endAt, endView } = pose(which);
    travel = { from: camera.position.clone(), aim: controls.target.clone(), endAt, endView, start: performance.now() };
  }

  renderer.domElement.addEventListener('wheel', e => {
    if (currentView !== 'top') return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? container.clientHeight : 1);
    topCamera.zoom = T.MathUtils.clamp(topCamera.zoom * Math.exp(-delta * .002), .38, 3.2);
    topCamera.updateProjectionMatrix();
  }, { passive: false });

  const ray = new T.Raycaster();
  const click = new T.Vector2();
  let startPointer = null;
  renderer.domElement.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) startPointer = { x: e.clientX, y: e.clientY, time: performance.now() };
  });
  controls.addEventListener('start', () => { travel = null; atPreset = false; });
  const pick = e => {
    const r = renderer.domElement.getBoundingClientRect();
    click.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
    ray.setFromCamera(click, activeCamera());
    const hits = ray.intersectObjects(scene.children, true);
    for (const { object } of hits) {
      if (!object.material || object.material.transparent) continue;
      let node = object;
      let control = null;
      while (node?.visible) {
        if (!control && node.userData.action) control = node.userData;
        node = node.parent;
      }
      if (!node) return control;
    }
    return null;
  };
  renderer.domElement.addEventListener('pointerup', e => {
    if (!startPointer || !e.isPrimary || Math.hypot(e.clientX - startPointer.x, e.clientY - startPointer.y) > 8 ||
      performance.now() - startPointer.time > 670) return;
    const item = pick(e);
    if (item) ui.pick(item.action);
    startPointer = null;
  });
  let lastHover = 0;
  renderer.domElement.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || e.buttons || performance.now() - lastHover < 75) return;
    lastHover = performance.now();
    const item = pick(e);
    renderer.domElement.style.cursor = item ? 'pointer' : '';
    ui.hover(item?.label || '', e.clientX, e.clientY);
  });
  renderer.domElement.addEventListener('pointerleave', () => ui.hover(''));

  const projected = new T.Vector3();
  const edge = new T.Vector3();
  const faceCenter = new T.Vector3();
  const normal = new T.Vector3();
  const eye = new T.Vector3();
  const renderAnchors = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    const viewer = activeCamera();
    const toScreen = p => {
      projected.copy(p).project(viewer);
      return {
        x: (projected.x * .5 + .5) * width, y: (-projected.y * .5 + .5) * height,
        cell: projected.z < 1 && projected.z > -1 && Math.abs(projected.x) < .95 && Math.abs(projected.y) < .9,
      };
    };
    const stock = toScreen(table.anchor);
    const tools = toScreen(cabinet.anchor);
    faceCenter.setFromMatrixPosition(machine.dro.face.matrixWorld);
    normal.set(0, 0, 1).transformDirection(machine.dro.face.matrixWorld);
    eye.copy(viewer.position).sub(faceCenter).normalize();
    const screen = toScreen(faceCenter);
    edge.set(.553, .271, 0).applyMatrix4(machine.dro.face.matrixWorld);
    const topRight = toScreen(edge);
    edge.set(-.553, -.271, 0).applyMatrix4(machine.dro.face.matrixWorld);
    const bottomLeft = toScreen(edge);
    const visible = screen.cell && normal.dot(eye) > .38 &&
      topRight.cell && bottomLeft.cell && topRight.x - bottomLeft.x >= (width < 650 ? 91 : 126);
    ui.anchors({ stock, tools, visible });
  };

  const direction = new T.Vector3();
  const right = new T.Vector3();
  function draw(now) {
    if (disposed) return;
    frame = requestAnimationFrame(draw);
    const elapsed = Math.min(.082, (now - previous) / 1000);
    previous = now;
    if (!isVisible) return;
    if (elapsed > .043) slow++; else slow = Math.max(0, slow - 2);
    if (slow > 12 && !fixedDpr) {
      fixedDpr = low ? .85 : 1;
      low = true;
      resize();
    }
    accumulator += elapsed;
    while (accumulator >= 1 / 120) {
      sim.integrate(1 / 120);
      accumulator -= 1 / 120;
    }
    if (travel) {
      let t = Math.min(1, (now - travel.start) / 780);
      t = t * t * (3 - t * 2);
      camera.position.lerpVectors(travel.from, travel.endView, t);
      controls.target.lerpVectors(travel.aim, travel.endAt, t);
      if (t >= 1) travel = null;
    }
    if (moveKeys.size && currentView !== 'top') {
      travel = null;
      atPreset = false;
      camera.getWorldDirection(direction);
      direction.y = 0; direction.normalize();
      right.crossVectors(direction, new T.Vector3(0, 1, 0)).normalize();
      const forward = Number(moveKeys.has('w')) - Number(moveKeys.has('s'));
      const side = Number(moveKeys.has('d')) - Number(moveKeys.has('a'));
      direction.multiplyScalar(forward).addScaledVector(right, side).multiplyScalar(elapsed * 3.4);
      const next = camera.position.clone().add(direction);
      if (Math.abs(next.x) < 12.9 && next.z > -5.8 && next.z < 12) {
        camera.position.add(direction);
        controls.target.add(direction);
      }
    }
    drawer = T.MathUtils.lerp(drawer, open ? .63 : 0, Math.min(1, elapsed * 12));
    cabinet.drawers[0].position.z = .608 + drawer;
    machine.update(sim, 1 - Math.exp(-elapsed * 15));
    updateStock(sim, now, elapsed, low);
    if (now - shadowTime > (low ? 115 : 53)) {
      const state = [Math.round(machine.guard.rotation.x * 16), sim.chuckClosed, sim.changed, sim.attachment, sim.steady, sim.tool, sim.rpm !== 0, Math.round(drawer * 15), ...Object.values(sim.position).map(Math.round)].join('/');
      if (state !== lastShadowState) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowState = state;
        shadowTime = now;
      }
    }
    controls.update();
    controls.target.x = T.MathUtils.clamp(controls.target.x, -12, 12);
    controls.target.z = T.MathUtils.clamp(controls.target.z, -5.4, 12);
    controls.target.y = T.MathUtils.clamp(controls.target.y, .38, 8);
    if (currentView === 'top') aimTopCamera();
    renderer.render(scene, activeCamera());
    renderAnchors();
    ui.tick(now);
  }
  frame = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => {
    isVisible = !document.hidden;
    previous = performance.now();
    if (!isVisible) {
      sim.jog.axis = null;
      moveKeys.clear();
    }
  });
  return {
    focus,
    activeView: () => currentView,
    drawer: value => { open = value; },
    movement: (key, down) => { if (down) moveKeys.add(key); else moveKeys.delete(key); },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    dispose: () => { disposed = true; observer.disconnect(); cancelAnimationFrame(frame); controls.dispose(); probe.dispose(); renderer.dispose(); },
  };
}
