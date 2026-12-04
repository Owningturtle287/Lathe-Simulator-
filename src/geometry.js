import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const shapeCache = new Map();
const canvasSize = 256;
let seed = 117;
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}

export function canvasTex(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function texture(kind) {
  const map = canvasTex(canvasSize, canvasSize, (c, w, h) => {
    const wood = kind === 'wood';
    c.fillStyle = wood ? '#c59264' : '#b8b7b2';
    c.fillRect(0, 0, w, h);
    const count = wood ? 1100 : kind === 'steel' ? 1400 : 6500;
    for (let i = 0; i < count; i++) {
      const x = random() * w;
      const y = random() * h;
      const value = 180 + Math.floor((random() - .5) * (kind === 'paint' ? 26 : 100));
      c.strokeStyle = wood ? (i % 2 ? 'rgba(66,33,14,.075)' : 'rgba(255,230,183,.13)') : 'rgba(' + value + ',' + value + ',' + value + ',.38)';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + random() * (kind === 'floor' || kind === 'paint' ? 2 : 100), y + (random() - .5) * (wood ? 5 : 1));
      c.stroke();
    }
    if (wood) {
      c.strokeStyle = 'rgba(93,53,34,.28)';
      for (const y of [58, 120, 187]) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

function mat(color, metalness, roughness, other = {}) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, ...other });
}

const steelTexture = texture('steel');
const paintTexture = texture('paint');
const floorTexture = texture('floor');
floorTexture.repeat.set(36, 36);
const woodTexture = texture('wood');
woodTexture.repeat.set(2, 1);

export const M = {
  enamel: mat(0xe7e0ca, .16, .34, { bumpMap: paintTexture, bumpScale: .018 }),
  darkEnamel: mat(0xc5bfac, .18, .44, { bumpMap: paintTexture, bumpScale: .015 }),
  burgundy: mat(0x6f262c, .3, .36, { bumpMap: paintTexture, bumpScale: .022 }),
  edgeRed: mat(0x8c3139, .29, .28),
  orange: mat(0xbb5944, .16, .29),
  red: mat(0xbe2523, .09, .23),
  yellow: mat(0xd9a642, .09, .32),
  black: mat(0x1f2526, .42, .31, { bumpMap: paintTexture, bumpScale: .008 }),
  rubber: mat(0x181b1d, .02, .72),
  inset: mat(0x0c0e10, .1, .65),
  cream: mat(0xfcf6de, .08, .47),
  steel: mat(0x9ca5a5, .77, .33, { map: steelTexture, bumpMap: steelTexture, bumpScale: .012 }),
  chrome: mat(0xbfc9c9, .79, .235, { map: steelTexture }),
  darkSteel: mat(0x5d696b, .74, .37, { map: steelTexture }),
  gold: mat(0xc99b52, .77, .29),
  cabinet: mat(0x283435, .39, .38),
  floor: mat(0x5f5a54, .21, .44, { map: floorTexture, bumpMap: floorTexture, bumpScale: .032 }),
  wall: mat(0x646b67, .18, .77),
  wallLight: mat(0xa0a29b, .13, .74),
  wood: mat(0xd2ac85, .04, .47, { map: woodTexture }),
  lamp: new T.MeshBasicMaterial({ color: 0xffeee0 }),
  ceiling: mat(0x292e2d, .19, .76),
  glass: mat(0x5f787a, .24, .26, { emissive: 0x1e3031, emissiveIntensity: .35 }),
  blue: mat(0x478ac9, .24, .24, { emissive: 0x2666a9, emissiveIntensity: .56 }),
};

export function group(parent, x = 0, y = 0, z = 0) {
  const obj = new T.Group();
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shadows = true) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  obj.castShadow = shadows;
  obj.receiveShadow = shadows;
  parent.add(obj);
  return obj;
}

function cached(key, factory) {
  if (!shapeCache.has(key)) shapeCache.set(key, factory());
  return shapeCache.get(key);
}

export function box(parent, w, h, d, material, x = 0, y = 0, z = 0, radius = .02) {
  const key = 'b:' + [w, h, d, radius].join(':');
  const geo = cached(key, () => radius ? new RoundedBoxGeometry(w, h, d, 1, Math.min(radius, h / 3, d / 3, w / 3)) : new T.BoxGeometry(w, h, d).toNonIndexed());
  return mesh(parent, geo, material, x, y, z);
}

export function cylinder(parent, radius, height, material, x, y, z, axis = 'y', other = radius, segments = 32) {
  const geo = cached('c:' + [radius, other, height, segments].join(':'), () => new T.CylinderGeometry(radius, other, height, segments).toNonIndexed());
  const obj = mesh(parent, geo, material, x, y, z);
  if (axis === 'x') obj.rotation.z = -Math.PI / 2;
  if (axis === 'z') obj.rotation.x = Math.PI / 2;
  return obj;
}

export function ring(parent, radius, section, material, x, y, z, axis = 'z') {
  const geo = cached('r:' + radius + ':' + section, () => new T.TorusGeometry(radius, section, 8, 40).toNonIndexed());
  const obj = mesh(parent, geo, material, x, y, z);
  if (axis === 'x') obj.rotation.y = Math.PI / 2;
  if (axis === 'y') obj.rotation.x = Math.PI / 2;
  return obj;
}

export function line(parent, points, radius, material) {
  const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  return mesh(parent, new T.TubeGeometry(path, Math.max(9, points.length * 4), radius, 5, false).toNonIndexed(), material);
}

export function bolt(parent, x, y, z, axis = 'y', size = .023) {
  cylinder(parent, size * 1.3, .01, M.darkSteel, x, y, z, axis, size * 1.3, 12);
  const offset = .013;
  cylinder(parent, size, .028, M.chrome, x + (axis === 'x' ? offset : 0), y + (axis === 'y' ? offset : 0), z + (axis === 'z' ? offset : 0), axis, size, 6);
}

export function decal(parent, width, height, texture, x, y, z, rotationX = 0, rotationY = 0) {
  const g = new T.PlaneGeometry(width, height).toNonIndexed();
  const m = new T.MeshBasicMaterial({ map: texture, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
  const obj = mesh(parent, g, m, x, y, z, false);
  obj.rotation.set(rotationX, rotationY, 0);
  return obj;
}

export function textDecal(parent, content, width, height, x, y, z, options = {}) {
  const texture = canvasTex(768, Math.max(90, Math.round(768 * height / width)), (c, w, h) => {
    if (options.bg) { c.fillStyle = options.bg; c.fillRect(0, 0, w, h); }
    c.fillStyle = options.color || '#eee8d6';
    c.textAlign = options.align || 'center';
    c.textBaseline = 'middle';
    c.font = (options.weight || '700') + ' ' + Math.round(h * (options.size || .64)) + 'px ' + (options.font || 'Arial,sans-serif');
    c.fillText(content, options.align === 'left' ? w * .065 : w / 2, h * .51, w * .94);
  });
  return decal(parent, width, height, texture, x, y, z, options.rx || 0, options.ry || 0);
}

export function contact(parent, x, z, width, depth, intensity = .6) {
  const t = canvasTex(128, 128, (c, w, h) => {
    const gradient = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, 'rgba(6,8,9,' + intensity + ')');
    gradient.addColorStop(.59, 'rgba(6,8,9,' + intensity * .6 + ')');
    gradient.addColorStop(1, 'rgba(6,8,9,0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  });
  return decal(parent, width, depth, t, x, .012, z, -Math.PI / 2);
}

export function target(obj, action, label) {
  obj.userData.action = action;
  obj.userData.label = label;
  return obj;
}

export function boltGrid(parent, x, y, z, w, h, size = .022) {
  for (const i of [-1, 1]) for (const j of [-1, 1]) bolt(parent, x + i * w / 2, y + j * h / 2, z, 'z', size);
}

export function batch(root) {
  const materials = new Map();
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const originals = [];
  const collect = (obj) => {
    if (obj !== root && obj.userData.action) return;
    if (obj.isMesh && obj.castShadow && !Array.isArray(obj.material)) {
      const list = materials.get(obj.material) || [];
      list.push(obj.geometry.clone().applyMatrix4(inverse.clone().multiply(obj.matrixWorld)));
      materials.set(obj.material, list);
      originals.push(obj);
    }
    for (const child of obj.children) collect(child);
  };
  collect(root);
  for (const [material, list] of materials) {
    const merged = mergeGeometries(list);
    if (merged) mesh(root, merged, material);
    for (const geo of list) geo.dispose();
  }
  for (const obj of originals) obj.removeFromParent();
}
