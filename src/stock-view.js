import * as T from 'three';
import { MATERIALS } from './machine-data.js';
import { dimensions, lastSection, PROFILE_EPSILON, sectionEdge } from './simulation.js';
import { C } from './lathe-model.js';

const ribbonMaterial = new T.MeshStandardMaterial({ metalness: .8, roughness: .27 });
const materials = Object.fromEntries(Object.entries(MATERIALS).map(([key, m]) => [
  key, new T.MeshStandardMaterial({ color: m.color, metalness: key === 'acetal' ? .04 : .8, roughness: m.roughness }),
]));

function threadRadius(angle, z, record, radius, depth) {
  if (!depth || !record.pitch) return radius;
  const cycles = z / record.pitch - record.handedness * angle / (Math.PI * 2) - record.threadPhase;
  const phase = Math.abs(cycles - Math.round(cycles)) * 2;
  return radius - depth * Math.max(0, 1 - phase * 1.5);
}

export function partGeometry(record, detail = 1) {
  const count = Math.round(40 * detail);
  const last = lastSection(record);
  if (last < 0 && !record.grip) return new T.BufferGeometry();
  const rings = [];
  const append = (z, o, i = 0, t = 0) => rings.push({ z, o, i, t });
  if (record.grip) append(-record.grip, record.diameter / 2);
  const { outer, inner, thread } = record;
  if (last < 0) append(0, record.diameter / 2);
  else append(0, outer[0], inner[0], thread[0]);
  for (let j = 1; j <= last + 1; j++) {
    const tread = thread[j - 1] > 0;
    const differs = Math.abs(outer[j] - outer[j - 1]) > PROFILE_EPSILON ||
      Math.abs(inner[j] - inner[j - 1]) > PROFILE_EPSILON || thread[j] !== thread[j - 1];
    if (j !== last + 1 && !differs && !tread) continue;
    const end = sectionEdge(record, j);
    if (tread) {
      const start = sectionEdge(record, j - 1);
      const step = end - start;
      const sub = Math.min(8, Math.max(1, Math.ceil(step / record.pitch * 5 * detail)));
      for (let s = 1; s < sub; s++) append(start + s / sub * step, outer[j - 1], inner[j - 1], thread[j - 1]);
    }
    append(end, outer[j - 1], inner[j - 1], thread[j - 1]);
    if (differs && j <= last) {
      append(end, outer[j], inner[j], thread[j]);
    }
  }
  const positions = [];
  const normals = [];
  const indices = [];
  const add = (x, y, z, nx, ny, nz) => { positions.push(x * C.scale, y * C.scale, z * C.scale); normals.push(nx, ny, nz); };
  const outerPoint = (r, a) => threadRadius(a, r.z, record, r.o, r.t);
  const buildSkin = inside => {
    const offset = positions.length / 3;
    for (let j = 0; j < rings.length; j++) {
      const row = rings[j];
      const arow = rings[Math.max(0, j - 1)];
      const brow = rings[Math.min(rings.length - 1, j + 1)];
      for (let k = 0; k < count; k++) {
        const theta = k / count * Math.PI * 2;
        const radius = inside ? row.i : outerPoint(row, theta);
        const last = inside ? arow.i : outerPoint(arow, theta);
        const next = inside ? brow.i : outerPoint(brow, theta);
        const slope = Math.atan2(next - last, Math.max(.013, brow.z - arow.z));
        const direction = inside ? -1 : 1;
        add(row.z, Math.cos(theta) * radius, Math.sin(theta) * radius, -Math.sin(slope) * direction, Math.cos(theta) * Math.cos(slope) * direction, Math.sin(theta) * Math.cos(slope) * direction);
      }
    }
    for (let j = 0; j < rings.length - 1; j++) for (let k = 0; k < count; k++) {
      const a = offset + j * count + k;
      const b = offset + j * count + (k + 1) % count;
      if (inside) indices.push(a, a + count, b, b, a + count, b + count);
      else indices.push(a, b, a + count, b, b + count, a + count);
    }
  };
  buildSkin(false);
  if (inner.some(r => r > 0)) buildSkin(true);
  for (const [row, dir] of [[rings[0], -1], [rings.at(-1), 1]]) {
    const offset = positions.length / 3;
    for (let k = 0; k < count; k++) {
      const theta = k / count * Math.PI * 2;
      const c = Math.cos(theta), s = Math.sin(theta);
      const r = outerPoint(row, theta);
      add(row.z, c * r, s * r, dir, 0, 0);
      add(row.z, c * row.i, s * row.i, dir, 0, 0);
    }
    for (let k = 0; k < count; k++) {
      const a = offset + k * 2;
      const b = offset + (k + 1) % count * 2;
      if (dir > 0) indices.push(a, b, a + 1, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function stockView(scene, table) {
  const work = new T.Mesh(new T.BufferGeometry(), materials.aluminum);
  work.position.set(C.chuck, C.center, 0);
  work.castShadow = work.receiveShadow = true;
  scene.add(work);

  const quantity = 90;
  const chipGeo = new T.TorusGeometry(.015, .004, 4, 9, Math.PI * 1.25);
  const chips = new T.InstancedMesh(chipGeo, ribbonMaterial, quantity);
  chips.frustumCulled = false;
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(chips);
  const matrix = new T.Object3D();
  const pool = Array.from({ length: quantity }, () => ({ x: 0, y: 0, z: 0, life: -1 }));
  const sprayGeometry = new T.BufferGeometry();
  const sprayArray = new Float32Array(23 * 3);
  sprayGeometry.setAttribute('position', new T.BufferAttribute(sprayArray, 3).setUsage(T.DynamicDrawUsage));
  const spray = new T.Points(sprayGeometry, new T.PointsMaterial({ color: 0x91d2e6, size: .024, transparent: true, opacity: .66, depthWrite: false }));
  spray.frustumCulled = false;
  scene.add(spray);
  let index = 0;
  let lastRevision = -1;
  let lastTime = -1;
  let partId = '';
  let priorStock;
  return (sim, now, dt, low) => {
    const stock = sim.stock;
    work.visible = Boolean(stock);
    if (stock && (priorStock !== stock || lastRevision !== sim.changed && now - lastTime > (low ? 120 : 65))) {
      work.geometry.dispose();
      work.geometry = partGeometry(stock, low ? .65 : 1);
      work.material = materials[stock.material];
      lastRevision = sim.changed;
      lastTime = now;
    }
    priorStock = stock;
    work.rotation.x = sim.angle % (2 * Math.PI);
    const names = sim.parts.slice(0, 6).map(part => part.id).join('|');
    if (partId !== names) {
      partId = names;
      for (const child of [...table.children]) { child.geometry.dispose(); child.removeFromParent(); }
      sim.parts.slice(0, 6).forEach((part, i) => {
        const model = new T.Mesh(partGeometry(part.profile, .60), materials[part.profile.material]);
        const length = dimensions(part.profile).length * C.scale;
        const radius = part.diameter * C.scale / 2;
        const scale = Math.min(1, .74 / Math.max(.01, length), .102 / Math.max(.02, radius));
        model.scale.setScalar(scale);
        model.position.set(-length * scale / 2 + part.profile.grip * C.scale * scale, radius * scale, .115 * i);
        model.rotation.y = -.12;
        model.castShadow = true;
        table.add(model);
      });
    }
    const contact = sim.chipContact;
    const depth = sim.chipDepth;
    const fine = depth < .035;
    let spawn = stock && contact && sim.chips > 0 ?
      fine ? Math.min(2, Math.floor(sim.chips)) : Math.min(low ? 3 : 6, Math.floor(sim.chips)) : 0;
    sim.chips = 0;
    sim.chipDepth = 0;
    sim.chipContact = null;
    if (spawn) chips.material.color.setHex(MATERIALS[stock.material].chip);
    while (spawn-- > 0) {
      const p = pool[index++ % quantity];
      p.x = C.chuck + contact.z * C.scale;
      p.y = C.center + .004 + Math.random() * .010;
      p.z = contact.x * C.scale + .006;
      // Small swarf is enlarged just enough to read in the cutting camera.
      p.scale = fine ? .34 + Math.random() * .12 : .63 + Math.random() * .44;
      p.vx = (Math.random() - .5) * .8;
      p.vy = .19 + Math.random() * .54;
      p.vz = .13 + Math.random() * .40;
      p.life = .40 + Math.random() * .72;
    }
    for (const [i, p] of pool.entries()) {
      p.life -= dt;
      if (p.life > 0) {
        p.vy -= dt * 2.8;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 1.9) p.life = -1;
      }
      matrix.scale.setScalar(p.life > 0 ? p.scale : 0);
      matrix.position.set(p.x, p.y, p.z);
      matrix.rotation.set(now * .007 + i, now * .003 + i, i);
      matrix.updateMatrix();
      chips.setMatrixAt(i, matrix.matrix);
    }
    chips.instanceMatrix.needsUpdate = true;
    spray.visible = Boolean(sim.coolant && sim.power && stock);
    if (spray.visible) {
      for (let i = 0; i < 23; i++) {
        const phase = (now * .0036 + i / 23) % 1;
        sprayArray[i * 3] = C.chuck + sim.tip.z * C.scale + (.23 - phase * .25) + Math.sin(i + now * .02) * .014;
        sprayArray[i * 3 + 1] = C.center + .38 - phase * phase * .46;
        sprayArray[i * 3 + 2] = sim.tip.x * C.scale + (1 - phase) * .07;
      }
      sprayGeometry.attributes.position.needsUpdate = true;
    }
  };
}
