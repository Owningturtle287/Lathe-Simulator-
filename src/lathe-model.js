import * as T from 'three';
import { GEARBOX, SPEEDS, TOOLS } from './machine-data.js';
import { M, batch, bolt, boltGrid, box, canvasTex, contact, cylinder, decal, group, line, mesh, ring, target, textDecal } from './geometry.js';

export const C = { scale: .0032, chuck: -1.23, center: 2.84 };
const front = .86;

const dialMaterials = new Map();

function graduatedBand(parent, radius, width, position, divisions, interval, step) {
  const key = [divisions, interval, step].join('/');
  if (!dialMaterials.has(key)) {
    const map = canvasTex(1536, 112, (ctx, w, h) => {
      const brushed = ctx.createLinearGradient(0, 0, 0, h);
      for (const [at, color] of [[0, '#dce0dd'], [.25, '#f6f7f2'], [.88, '#c6cbc7'], [1, '#979e9b']]) brushed.addColorStop(at, color);
      ctx.fillStyle = brushed;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#333b39';
      ctx.font = '32px Arial';
      ctx.textAlign = 'center';
      for (let tick = 0; tick < divisions; tick++) {
        const x = tick * w / divisions;
        const major = tick % interval === 0;
        ctx.fillRect(x, 2, major ? 2 : 1, major ? 46 : tick % (interval / 2) === 0 ? 34 : 22);
        if (!major) continue;
        const text = divisions === 8 ? String((tick + 4) % 8 + 1) : tick ? (tick / interval * step).toFixed(2).slice(1) : '0';
        ctx.fillText(text, x, 88);
        if (!tick) ctx.fillText(text, w, 88);
      }
    });
    dialMaterials.set(key, [new T.MeshStandardMaterial({ map, metalness: .31, roughness: .28 }), M.chrome, M.chrome]);
  }
  cylinder(parent, radius, width, dialMaterials.get(key), 0, 0, position, 'z', radius, 64);
}

function turned(parent, profile, material, x = 0, y = 0, z = 0, segments = 56) {
  const vertices = profile.map(([height, radius]) => new T.Vector2(radius, height));
  const geometry = new T.LatheGeometry(vertices, segments).toNonIndexed();
  geometry.rotateX(Math.PI / 2);
  return mesh(parent, geometry, material, x, y, z);
}

function wheel(parent, x, y, z, radius, action, label, open = true, axis = 'z') {
  const root = target(group(parent, x, y, z), action, label);
  if (axis === 'x') root.rotation.y = Math.PI / 2;
  const collar = radius * (open ? .50 : .74);
  const rotor = group(root);
  cylinder(root, collar * 1.025, .053, M.steel, 0, 0, -.067, 'z');
  box(root, .003, .002, .034, M.black, 0, collar * 1.028, -.063, 0);
  const divisions = action === 'x' ? 200 : 100;
  graduatedBand(rotor, collar, open ? .028 : .044, -.036, divisions, 10, .01);
  ring(rotor, collar * .981, .005, M.darkSteel, 0, 0, -.010);
  if (open) {
    ring(rotor, radius * .89, radius * .095, M.black, 0, 0, .026);
    for (let i = 0; i < 3; i++) {
      const angle = Math.PI * 2 * i / 3;
      const arm = box(rotor, radius * .20, radius * .77, radius * .18, M.black, -Math.sin(angle) * radius * .52, Math.cos(angle) * radius * .52, .024, .017);
      arm.rotation.z = angle;
    }
    cylinder(rotor, radius * .34, .084, M.black, 0, 0, .035, 'z');
  } else {
    turned(rotor, [
      [-.013, 0], [-.013, collar], [.020, collar], [.047, radius * .94], [.053, radius],
      [.087, radius], [.098, radius * .94], [.093, radius * .51], [.092, radius * .41], [.098, radius * .39], [.098, 0],
    ], M.black);
    ring(rotor, radius * .956, .004, M.darkSteel, 0, 0, .091);
  }
  const front = open ? .049 : .096;
  const gripOffset = -radius * .79;
  cylinder(rotor, radius * .13, .045, M.chrome, 0, gripOffset, front + .020, 'z', undefined, 20);
  turned(rotor, [[0, 0], [0, .025], [.012, .031], [.102, .030], [.117, .024], [.121, 0]], M.black, 0, gripOffset, front + .038, 32);
  batch(rotor);
  return rotor;
}

function knob(parent, x, y, z, radius, action, label, numbered = false) {
  const root = target(group(parent, x, y, z), action, label);
  cylinder(root, radius * 1.04, .014, M.darkSteel, 0, 0, .011, 'z');
  const moving = group(root);
  const r = radius;
  const length = numbered ? .110 : .154;
  turned(moving, [
    [0, 0], [0, r * .91], [.024, r * .96], [.05, r * .96], [.055, r * .94],
    [.064, r], [length - .018, r], [length - .006, r * .95], [length, r * .83], [length, 0],
  ], M.black);
  for (let i = 0; i < 54; i++) {
    const angle = i * Math.PI / 27;
    const rib = box(moving, .004, .003, length - .082, M.darkSteel, Math.sin(angle) * r, Math.cos(angle) * r, (.059 + length - .015) / 2, .001);
    rib.rotation.z = -angle;
  }
  ring(moving, r * .86, .0035, M.darkSteel, 0, 0, length - .001);
  if (numbered) {
    graduatedBand(moving, r * .964, .031, .039, 8, 1, 1);
    cylinder(moving, .012, .004, M.steel, 0, 0, length + .003, 'z', undefined, 6);
  } else {
    const marker = cylinder(moving, r * .115, .004, M.cream, 0, r * .958, .035, 'y', undefined, 16);
    marker.rotation.x = .18;
  }
  batch(moving);
  return moving;
}

function lever(parent, x, y, z, length, dx, dy, knobMat, action, label) {
  const root = target(group(parent, x, y, z), action, label);
  cylinder(root, .058, .059, M.darkSteel, 0, 0, 0, 'z');
  line(root, [[0, 0, .021], [dx * .45, dy * .45, length * .62], [dx, dy, length]], .023, M.darkSteel);
  if (knobMat === M.red || knobMat === M.orange) {
    mesh(root, new T.SphereGeometry(.068, 20, 12).toNonIndexed(), knobMat, dx, dy, length);
  } else {
    const grip = cylinder(root, .039, .116, M.black, dx, dy, length, 'z');
    grip.rotation.y = .33;
  }
  return root;
}

function treadLabel(parent, label, w, h, x, y, z, rx = 0) {
  return textDecal(parent, label, w, h, x, y, z, { bg: '#171b1c', color: '#ede9d9', size: .63, rx });
}

function bedAssembly(scene) {
  const end = 2.83;
  const main = group(scene);
  contact(scene, -.15, .01, 7.7, 3.12);
  box(main, 1.34, 1.78, 1.56, M.enamel, -2.38, .924, .055, .066);
  box(main, 1.31, 1.78, 1.55, M.enamel, 2.23, .924, .055, .064);
  box(main, 1.20, 1.21, .051, M.darkEnamel, -2.38, .83, .862, .022);
  box(main, 1.20, 1.21, .051, M.darkEnamel, 2.23, .83, .857, .022);
  box(main, 3.57, 1.23, .064, M.darkEnamel, -.083, 1.015, .459, .043);
  box(main, 3.56, .072, .108, M.enamel, -.083, .501, .505, .02);
  box(main, 6.41, .18, 1.96, M.enamel, -.14, 1.78, .08, .038);
  box(main, 6.50, .228, .19, M.enamel, -.14, 1.867, 1.045, .035);
  box(main, 6.47, .165, .12, M.darkEnamel, -.14, 1.854, -.859, .023);
  for (const x of [-2.72, -1.98, 1.9, 2.62]) for (const z of [-.53, .62]) {
    box(main, .26, .052, .28, M.black, x, .047, z, .014);
  }
  for (const x of [-2.88, -1.86, 1.71, 2.74]) {
    bolt(main, x, .24, front, 'z', .018);
    bolt(main, x, 1.38, front, 'z', .018);
  }
  for (const x of [-2.12, -.55, .68, 1.86, 2.72]) {
    box(main, .22, .41, 1.12, M.darkEnamel, x, 1.96, .04, .032);
    for (const j of [-1, 1]) bolt(main, x, 1.87, j * .53, 'y', .024);
  }
  for (const z of [-.41, .43]) {
    box(main, 5.77, .31, .204, M.enamel, -.047, 2.12, z, .018);
    box(main, 5.73, .088, .268, M.steel, -.047, 2.292, z, .004);
    const way = box(main, 5.73, .104, .102, M.chrome, -.047, 2.321, z - (z > 0 ? .038 : -.043), .002);
    way.rotation.x = Math.PI / 4;
    box(main, 5.71, .026, .106, M.darkSteel, -.055, 2.247, z + (z > 0 ? .096 : -.057), .002);
  }
  box(main, .16, .49, 1.03, M.enamel, end, 2.075, .02, .024);
  box(main, .085, .35, .55, M.darkEnamel, end + .09, 2.115, .19, .023);
  bolt(main, end - .02, 2.33, -.21, 'y', .027);
  box(main, 5.56, .071, .064, M.darkSteel, -.02, 2.162, .522, .004);
  for (let i = 0; i < 113; i++) {
    const tooth = box(main, .024, .032, .064, M.steel, -2.78 + i * .049, 2.124, .527, 0);
    tooth.rotation.z = Math.PI / 4;
  }
  box(main, 5.61, .116, .10, M.steel, -.025, 2.052, .61, .007);
  cylinder(main, .029, 5.63, M.chrome, -.011, 1.974, .632, 'x', undefined, 18);
  box(main, 5.62, .038, .045, M.darkSteel, -.026, 1.898, .693, .003);
  cylinder(main, .072, .124, M.steel, 2.9, 2.031, .626, 'x');
  for (const x of [-2.805, 2.812]) box(main, .135, .248, .192, M.black, x, 1.968, .613, .018);
  for (const x of [-2.83, 2.834]) bolt(main, x, 2.06, .695, 'z', .021);
  box(main, 6.43, 1.39, .07, M.burgundy, -.10, 2.494, -.901, .018);
  box(main, 6.47, .07, .102, M.edgeRed, -.10, 3.21, -.878, .018);
  box(main, 6.47, .08, .102, M.burgundy, -.10, 1.87, -.878, .017);
  for (const x of [-3.19, 2.99]) {
    box(main, .073, 1.39, .40, M.burgundy, x, 2.516, -.74, .014);
    box(main, .115, .076, .48, M.edgeRed, x, 2.346, -.638, .012);
    bolt(main, x, 2.407, -.474, 'y', .025);
  }
  const brake = target(group(scene, -.09, .25, .645), 'brake', 'Foot brake');
  box(brake, 3.34, .081, .40, M.darkSteel, 0, -.02, .078, .019);
  box(brake, 3.46, .087, .30, M.enamel, 0, .023, .18, .017);
  box(brake, 3.19, .008, .19, M.rubber, 0, .071, .144, .015);
  batch(main);
  textDecal(scene, 'M300', .88, .34, -2.392, 1.255, .899, { color: '#161616', weight: '900' });
  textDecal(scene, 'HARRISON', .98, .20, 2.226, 1.285, .893, { color: '#323d3c', weight: '800' });
  textDecal(scene, '600 GROUP', .52, .093, 2.30, 1.15, .894, { color: '#242e2c' });
  return brake;
}

function drawGearPlate(ctx, w, h) {
  const cream = '#eceae1';
  ctx.fillStyle = '#202323'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = cream;
  ctx.strokeStyle = cream;
  ctx.lineWidth = 4;
  for (const y of [12, 517, 984]) {
    ctx.beginPath(); ctx.moveTo(16, y); ctx.lineTo(w - 16, y); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(w / 2, 19); ctx.lineTo(w / 2, 977); ctx.stroke();
  const column = (entries, label, x, y, lineHeight, metric = false) => {
    ctx.font = '700 32px Arial';
    ctx.fillText(label, x + 17, y);
    ctx.font = '600 23px Arial';
    entries.forEach((entry, index) => {
      const value = entry.mode === 'thread' ? entry.value : metric ? Number(entry.mm.toPrecision(2)) : entry.value;
      const row = y + 29 + index * lineHeight;
      ctx.fillText(String(value).replace(/^0\./, '.'), x, row);
      ctx.fillText(entry.code, x + 81, row);
    });
  };
  for (const [index, unit] of ['TPI', 'mm pitch'].entries()) {
    const left = 28 + index * w / 2;
    ctx.font = '700 39px Arial';
    ctx.fillText(index ? 'THREAD   mm' : 'THREAD   ins', left + 196, 66);
    const fine = GEARBOX.F.filter(option => option.unit === unit);
    const coarse = GEARBOX.G.filter(option => option.unit === unit);
    column(fine.slice(0, 15), 'F', left, 108, 25);
    column(fine.slice(15), 'F', left + 244, 108, 25);
    column(coarse, 'G', left + 488, 108, 25);
    ctx.font = '700 39px Arial';
    ctx.fillText(index ? 'FEED   mm / rev' : 'FEED   ins / rev', left + 174, 578);
    const feed = range => GEARBOX[range].filter(option => option.mode === 'feed');
    column(feed('F'), 'F', left + 44, 622, 24, index !== 0);
    column(feed('G'), 'G', left + 390, 622, 24, index !== 0);
  }
}

function gearLayout(parent, x, y, z) {
  const map = canvasTex(256, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#1b2020'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ctx.strokeStyle = '#e9e8de';
    ctx.font = '700 34px Arial';
    ctx.textAlign = 'center';
    for (const [index, gears] of [['40', '44', '88'], ['40', '88', '44']].entries()) {
      const top = 85 + index * 377;
      ctx.fillText(index ? 'G' : 'F', 97, top);
      ctx.lineWidth = 4;
      for (const [i, value] of gears.entries()) {
        const cx = 76 + i * 38;
        const cy = top + 65 + i * 62;
        ctx.beginPath(); ctx.arc(cx, cy, i === 1 ? 49 : 37, 0, Math.PI * 2); ctx.stroke();
        ctx.fillText(value, cx, cy + 12);
      }
      ctx.fillText('95', 200, top + 139);
    }
    ctx.fillText('4 TPI', w / 2, 879);
    ctx.fillRect(35, 911, w - 70, 7);
  });
  decal(parent, .159, 1.155, map, x, y, z);
}

function speedPlate(c, w, h) {
  c.fillStyle = '#181c1d'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#eee7d7'; c.strokeStyle = '#dad4c3';
  c.font = '700 41px Arial'; c.fillText('SPINDLE   r/min', 36, 51);
  c.textAlign = 'center';
  for (const [row, values] of SPEEDS.entries()) {
    const y = 64 + row * 48;
    for (const [col, rpm] of values.entries()) {
      const x = 197 + col * 139;
      c.strokeRect(x, y, 139, 48);
      c.fillText(String(rpm), x + 68, y + 40);
    }
  }
}

function buildHeadstock(scene) {
  const body = group(scene);
  box(body, 1.53, 1.379, 1.26, M.enamel, -2.44, 2.546, -.001, .058);
  box(body, 1.57, .162, 1.299, M.enamel, -2.44, 3.30, .017, .046);
  const plateFace = .704;
  box(body, 1.29, .890, .078, M.black, -2.414, 2.794, plateFace - .039, .009);
  box(body, .164, 1.16, .045, M.black, -3.155, 2.595, plateFace - .023, .007);
  box(body, 1.29, .445, .078, M.black, -2.414, 2.119, plateFace - .039, .009);
  box(body, .039, .941, .95, M.darkEnamel, -3.232, 2.634, .016, .019);
  cylinder(body, .172, .046, M.darkSteel, -3.253, C.center, .008, 'x');
  ring(body, .128, .023, M.steel, -3.296, C.center, .008, 'x');
  cylinder(body, .113, .054, M.inset, -3.27, C.center, .008, 'x');
  box(body, .128, .041, 1.044, M.rubber, -2.581, 3.384, -.005, .014);
  box(body, .974, .04, .55, M.rubber, -2.444, 3.399, -.16, .024);
  for (let i = 0; i < 25; i++) box(body, .945, .013, .014, M.black, -2.444, 3.425, -.403 + i * .019, .002);
  boltGrid(body, -2.414, 2.794, plateFace + .004, 1.22, .82, .014);
  boltGrid(body, -2.414, 2.119, plateFace + .004, 1.22, .396, .014);
  box(body, 1.18, .006, .008, M.cream, -2.414, 3.202, plateFace + .005, .001);
  box(body, 1.18, .004, .008, M.cream, -2.414, 2.378, plateFace + .005, .001);
  ring(body, .043, .007, M.steel, -2.207, 2.045, plateFace + .011);
  cylinder(body, .038, .012, M.gold, -2.207, 2.045, plateFace + .009, 'z');
  for (const y of [2.23, 3.035]) bolt(body, -3.24, y, .39, 'x', .019);

  // Rear motor, terminal cover, fan grille and conduit shown in the reference photos.
  const motor = group(body, -2.46, 2.266, -.72);
  cylinder(motor, .265, .66, M.darkSteel, 0, 0, 0, 'x');
  cylinder(motor, .281, .098, M.cabinet, -.375, 0, 0, 'x');
  cylinder(motor, .212, .019, M.rubber, -.434, 0, 0, 'x');
  for (let i = 0; i < 18; i++) {
    const angle = i / 18 * Math.PI * 2;
    const fin = box(motor, .48, .039, .04, M.darkSteel, .003, .272 * Math.sin(angle), .272 * Math.cos(angle), .004);
    fin.rotation.x = -angle;
  }
  for (const a of [.09, .14, .19]) ring(motor, a, .007, M.darkSteel, -.448, 0, 0, 'x');
  box(motor, .43, .08, .34, M.cabinet, .04, .272, 0, .027);
  box(motor, .38, .021, .28, M.black, .04, .329, 0, .014);
  line(body, [[-2.32, 2.57, -.87], [-2.07, 2.60, -.95], [-1.96, 2.66, -.89], [-2.07, 2.95, -.62]], .029, M.rubber);
  line(body, [[-2.9, 2.1, -.77], [-3.19, 1.90, -.71], [-3.38, .17, -.79], [-2.98, .145, -.52]], .036, M.black);
  cylinder(body, .081, .22, M.blue, -3.26, .19, -.66, 'x', undefined, 20);
  for (const y of [2.85, 3.036]) cylinder(body, .06, .026, M.steel, -2.36, y, -.657, 'z');
  box(body, .35, .235, .018, M.black, -2.52, 1.415, -.739, .005);
  box(body, .29, .145, .028, M.black, -2.438, 2.29, -1.005, .006);
  box(body, .19, .17, .053, M.yellow, -3.107, 1.43, .833, .018);
  batch(body);

  gearLayout(scene, -3.155, 2.595, plateFace + .003);
  decal(scene, .839, .517, canvasTex(1536, 1000, drawGearPlate), -2.239, 2.661, plateFace + .006);
  decal(scene, 1.361, .254, canvasTex(768, 229, speedPlate), -2.409, 3.387, .434, -Math.PI / 2);
  for (const [x, label] of [[-2.852, 'A   B   C'], [-2.414, 'R   S   T'], [-1.981, 'W   X   Y']])
    textDecal(scene, label, .302, .046, x, 2.303, plateFace + .008, { size: .66 });
  textDecal(scene, '▼', .032, .032, -2.81, 2.089, plateFace + .008, { size: .82 });
  textDecal(scene, '←     →', .241, .043, -2.843, 2.663, plateFace + .008, { size: .76 });
  textDecal(scene, 'OIL', .058, .019, -2.207, 2.045, plateFace + .017, { color: '#171b1c', size: .61 });
  treadLabel(scene, 'LATHE 6', .39, .165, -3.257, 2.46, .259).rotation.y = -Math.PI / 2;
  textDecal(scene, 'HARRISON M300   WF0282', .345, .157, -2.52, 1.413, -.753, { ry: Math.PI, size: .14, bg: '#172128' });

  const speedA = knob(scene, -2.844, 3.047, plateFace + .012, .116, 'speed', 'Spindle speed range');
  const speedB = knob(scene, -2.051, 3.047, plateFace + .012, .116, 'speed', 'Spindle speed selector');
  const feedDir = knob(scene, -2.844, 2.518, plateFace + .012, .092, 'gearbox', 'Feed direction selector');
  const selectorA = knob(scene, -2.852, 2.199, plateFace + .012, .083, 'gearbox', 'Gearbox A / B / C');
  const selectorR = knob(scene, -2.414, 2.199, plateFace + .012, .083, 'gearbox', 'Gearbox R / S / T');
  const selectorW = knob(scene, -1.981, 2.199, plateFace + .012, .083, 'gearbox', 'Gearbox W / X / Y');
  const selectorN = knob(scene, -2.81, 2.005, plateFace + .012, .065, 'gearbox', 'Gearbox numbered dial', true);
  const iso = knob(scene, -3.104, 1.433, .87, .061, 'power', 'Mains isolator');
  cylinder(iso, .041, .056, M.red, 0, .02, .166, 'z');

  const panel = group(scene, -2.395, 1.986, 1.044);
  // The complete switch assembly follows the horizontal tray lip.
  panel.rotation.x = -Math.PI / 2;
  box(panel, 1.292, .164, .015, M.black, 0, 0, 0, .006);
  for (const x of [-.618, .618]) for (const y of [-.062, .062])
    cylinder(panel, .009, .007, M.darkSteel, x, y, .010, 'z', undefined, 12);
  ring(panel, .034, .006, M.darkSteel, -.503, -.011, .013);
  cylinder(panel, .029, .016, M.blue, -.503, -.011, .017, 'z');
  const coolant = target(group(panel, -.265, -.012, .012), 'coolant', 'Coolant switch');
  cylinder(coolant, .033, .019, M.darkSteel, 0, 0, .005, 'z');
  box(coolant, .020, .056, .026, M.rubber, 0, 0, .021, .005);
  box(coolant, .004, .022, .003, M.cream, 0, .012, .035, 0);
  textDecal(panel, 'O   ▾   I', .113, .025, -.264, .053, .012, { size: .73 });
  textDecal(panel, '↔', .070, .030, -.012, .051, .012, { size: .81 });
  for (const x of [-.012, .221]) {
    cylinder(panel, .029, .010, M.darkSteel, x, -.011, .010, 'z', undefined, 20);
    cylinder(panel, .025, .013, M.rubber, x, -.011, .015, 'z', undefined, 20);
  }
  const emergency = target(group(panel, .489, -.009, .014), 'emergency', 'Emergency stop');
  cylinder(emergency, .061, .011, M.yellow, 0, 0, .005, 'z');
  cylinder(emergency, .030, .027, M.red, 0, 0, .021, 'z');
  const mushroom = cylinder(emergency, .049, .028, M.red, 0, 0, .050, 'z', .042);

  return { speedA, speedB, feedDir, selectorA, selectorR, selectorW, selectorN, iso, coolant, mushroom };
}

function arcGuard(guard) {
  const path = new T.Shape();
  const from = -.31;
  const to = Math.PI + .33;
  for (let i = 0; i <= 68; i++) {
    const a = from + (to - from) * i / 68;
    const y = Math.sin(a) * .574;
    const z = Math.cos(a) * .574;
    if (!i) path.moveTo(z, y); else path.lineTo(z, y);
  }
  for (let i = 68; i >= 0; i--) {
    const a = from + (to - from) * i / 68;
    path.lineTo(Math.cos(a) * .538, Math.sin(a) * .538);
  }
  path.closePath();
  const shape = new T.ExtrudeGeometry(path, { depth: .535, bevelEnabled: false });
  const outer = mesh(guard, shape, M.enamel, -.38, 0, .57);
  outer.rotation.y = Math.PI / 2;
  line(guard, [[-.26, -.21, 1.116], [-.26, -.33, 1.164], [-.21, -.365, 1.17], [.02, -.365, 1.17], [.077, -.33, 1.164], [.079, -.203, 1.113]], .023, M.black);
  for (const [x, y] of [[-.32, -.13], [.12, -.13], [-.28, .28], [.11, .28]]) bolt(guard, x, y, 1.071, 'z', .017);
  const plate1 = treadLabel(guard, '⊘  AIR', .23, .092, -.097, .28, 1.08, -.45);
  const plate2 = textDecal(guard, '⚠  CHUCK SPEED LIMIT', .388, .092, -.097, .153, 1.131, { bg: '#be8355', color: '#21190f', size: .4, rx: -.23 });
  const plate3 = textDecal(guard, 'HIGH SPEED CHUCKS ONLY', .334, .064, -.097, .034, 1.151, { bg: '#141719', size: .38, rx: -.04 });
  plate1.renderOrder = plate2.renderOrder = plate3.renderOrder = 1;
}

function buildSpindle(scene) {
  const fixed = group(scene);
  cylinder(fixed, .379, .083, M.black, -1.669, C.center, 0, 'x');
  box(fixed, .14, .185, .179, M.black, -1.71, 3.07, -.548, .026);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    bolt(fixed, -1.601, C.center + Math.sin(a) * .342, Math.cos(a) * .342, 'x', .017);
  }
  batch(fixed);
  const guard = target(group(scene, -1.658, C.center, -.57), 'guard', 'Hinged chuck guard');
  arcGuard(guard);
  const chuck = target(group(scene, C.chuck - .314, C.center, 0), 'chuck', 'Chuck jaws');
  const staticChuck = group(chuck);
  cylinder(staticChuck, .321, .184, M.steel, 0, 0, 0, 'x', undefined, 56);
  cylinder(staticChuck, .349, .064, M.darkSteel, -.116, 0, 0, 'x', undefined, 56);
  cylinder(staticChuck, .31, .045, M.chrome, .104, 0, 0, 'x', undefined, 56);
  cylinder(staticChuck, .110, .049, M.inset, .126, 0, 0, 'x', undefined, 40);
  ring(staticChuck, .28, .006, M.darkSteel, .128, 0, 0, 'x');
  batch(staticChuck);
  const jaws = Array.from({ length: 4 }, (_, idx) => {
    const root = group(chuck);
    const holder = group(root);
    box(holder, .14, .104, .096, M.steel, .148, .20, 0, .008);
    box(holder, .125, .121, .105, M.darkSteel, .204, .157, 0, .008);
    box(holder, .11, .066, .101, M.chrome, .251, .109, 0, .006);
    box(holder, .061, .05, .096, M.steel, .274, .079, 0, .006);
    for (const y of [.15, .228]) bolt(holder, .228, y, 0, 'x', .019);
    for (let j = 0; j < 4; j++) box(holder, .055, .01, .101, M.darkSteel, .258, .058 + j * .006, j % 2 ? .005 : -.005, .001);
    batch(holder);
    root.rotation.x = idx * Math.PI * 2 / 3;
    return { root, holder };
  });
  return { guard, chuck, jaws };
}

function makeReadout(scene) {
  const stand = group(scene);
  box(stand, .21, .06, .33, M.black, -2.969, 3.451, -.406, .014);
  box(stand, .14, .59, .112, M.cabinet, -2.969, 3.695, -.424, .022);
  const arm = box(stand, .79, .127, .14, M.cabinet, -2.64, 3.926, -.398, .023);
  arm.rotation.z = .13;
  cylinder(stand, .072, .08, M.black, -2.26, 4.012, -.392);
  line(stand, [[-2.39, 4.13, -.48], [-2.714, 3.87, -.467], [-2.89, 3.66, -.53], [-2.89, 3.386, -.54], [-2.73, 3.02, -.647]], .019, M.black);
  batch(stand);
  textDecal(scene, 'NEWALL', .35, .069, -2.64, 3.917, -.317, { color: '#d75846', size: .72 });
  const screen = target(group(scene, -2.347, 4.292, -.335), 'dro', 'Newall DP700 readout');
  screen.rotation.set(-.09, -.095, .015);
  box(screen, 1.24, .641, .183, M.black, 0, 0, 0, .044);
  box(screen, 1.13, .551, .036, M.inset, 0, 0, .092, .022);
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 450;
  const ctx = canvas.getContext('2d');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const face = decal(screen, 1.107, .542, map, 0, 0, .113);
  const background = document.createElement('canvas');
  background.width = 900;
  background.height = 450;
  const b = background.getContext('2d');
  b.fillStyle = '#1c2126'; b.fillRect(0, 0, 900, 450);
  b.fillStyle = '#101515';
  b.fillRect(26, 36, 492, 80); b.fillRect(26, 150, 492, 80); b.fillRect(554, 36, 320, 117);
  b.font = 'bold 26px Arial'; b.fillStyle = '#d9dece';
  b.fillText('DP700', 28, 415); b.fillText('NEWALL', 720, 423);
  b.font = '22px Arial';
  b.fillText('ref     ½      ↶      in      abs     zero', 156, 413);
  for (const [i, key] of ['7', '8', '9', '4', '5', '6', '1', '2', '3', '±', '0', '·'].entries()) {
    const x = 695 + i % 3 * 67; const y = 201 + Math.floor(i / 3) * 52;
    b.beginPath(); b.arc(x, y, 23, 0, Math.PI * 2);
    b.fillStyle = '#30373a'; b.fill(); b.strokeStyle = '#8e9694'; b.stroke();
    b.fillStyle = '#e0e3d7'; b.font = '26px Arial'; b.fillText(key, x - 8, y + 9);
  }
  b.fillStyle = '#bbc4c0'; b.font = '35px Arial';
  b.fillText('◀', 515, 91); b.fillText('◀', 515, 203); b.fillText('ⓘ', 563, 224);
  b.fillStyle = '#e85343'; b.fillText('◀  ▶', 548, 278);
  b.fillStyle = '#8acf33'; b.beginPath(); b.arc(32, 432, 5, 0, Math.PI * 2); b.fill();
  let last = '';
  const update = sim => {
    const read = sim.readings();
    const units = sim.units === 'in' ? 4 : 3;
    const x = read.x.toFixed(units);
    const z = read.z.toFixed(units);
    const value = [x, z, sim.activeTool, sim.power, sim.incremental, sim.units].join('|');
    if (value === last) return;
    last = value;
    ctx.drawImage(background, 0, 0);
    if (sim.power) {
      ctx.fillStyle = '#a5e366';
      ctx.font = 'bold 69px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(x, 481, 97); ctx.fillText(z, 481, 211);
      ctx.font = '30px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('FR', 571, 85); ctx.fillText('TOOL  ' + String(sim.activeTool).padStart(2, '0'), 571, 133);
      ctx.fillStyle = '#fd6650';
      for (const [px, py] of [[337, sim.units === 'in' ? 369 : 425], [400, sim.incremental ? 425 : 369], [475, 369]]) {
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    map.needsUpdate = true;
  };
  return { screen, face, update };
}

function apronLever(parent, x, y, action, label, end, style) {
  const pivot = target(group(parent, x, y, .911), action, label);
  const swing = group(pivot);
  const radius = style === 'feed' ? .092 : .061;
  cylinder(pivot, radius, .022, M.black, 0, 0, .012, 'z');
  if (style === 'feed') {
    for (const [bx, by] of [[-.061, .028], [.054, .044], [.012, -.063]])
      cylinder(pivot, .009, .005, M.darkSteel, bx, by, .026, 'z', undefined, 12);
  }
  turned(swing, [[.021, 0], [.021, radius * .58], [.037, radius * .57], [.065, radius * .39], [.07, 0]], M.darkSteel);
  const position = new T.Vector3(...end);
  const shaft = position.clone().sub(new T.Vector3(0, 0, .054));
  line(swing, [[0, 0, .054], ...[.42, .83].map(f => shaft.clone().multiplyScalar(f).add(new T.Vector3(0, 0, .054)).toArray()), end], .017, M.darkSteel);
  if (style === 'feed') {
    const grip = mesh(swing, new T.SphereGeometry(.037, 21, 14).toNonIndexed(), M.black, ...end);
    grip.scale.set(1, 1.57, 1);
    grip.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), shaft.normalize());
  } else if (style === 'thread') {
    const grip = turned(swing, [[-.028, 0], [-.028, .025], [-.018, .031], [.045, .031], [.055, .025], [.055, 0]], M.black, ...end, 32);
    grip.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), shaft.normalize());
  } else {
    mesh(swing, new T.SphereGeometry(.059, 24, 16).toNonIndexed(), M.red, ...end);
  }
  batch(swing);
  return swing;
}

function apronMarks(parent) {
  const texture = canvasTex(768, 320, (ctx, w, h) => {
    ctx.strokeStyle = ctx.fillStyle = '#e0e4db';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    for (const [x, y] of [[407, 49], [414, 245]]) {
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 0; i < 8; i++) ctx.lineTo(x + (i + 1) * 10, y + (i % 2 ? 8 : -8));
      ctx.stroke();
      ctx.font = '29px Arial';
      ctx.fillText(y < 100 ? '↕' : '↔', x + 94, y + 10);
    }
    for (const [y, closed] of [[102, true], [184, false]]) {
      const x = 640;
      ctx.strokeRect(x - 37, y - 12, 25, 24);
      ctx.strokeRect(x + 30, y - 12, 25, 24);
      ctx.beginPath(); ctx.moveTo(x - 12, y);
      for (let i = 0; i < 10; i++) ctx.lineTo(x - 12 + (i + 1) * 4.25, y + (i % 2 ? -8 : 8));
      ctx.stroke();
      const offset = closed ? 17 : 27;
      ctx.strokeRect(x - 12, y - offset, 42, 10);
      ctx.strokeRect(x - 12, y + offset - 10, 42, 10);
    }
  });
  decal(parent, .724, .360, texture, .105, 2.152, .905);
}

function buildCarriage(scene) {
  const carriage = group(scene, C.chuck, 0, 0);
  const cast = group(carriage);
  box(cast, .85, .137, 1.27, M.darkSteel, .10, 2.387, .057, .024);
  box(cast, .849, .159, .172, M.steel, .102, 2.407, .622, .017);
  box(cast, .775, .441, .236, M.black, .102, 2.157, .751, .033);
  box(cast, .739, .389, .043, M.black, .102, 2.15, .88, .014);
  box(cast, .196, .128, .258, M.darkSteel, .132, 2.433, .843, .021);
  cylinder(cast, .092, .15, M.steel, .132, 2.433, .997, 'z');
  cylinder(cast, .092, .159, M.darkSteel, -.137, 2.096, .991, 'z');
  cylinder(cast, .071, .159, M.steel, -.137, 2.096, 1.073, 'z');
  for (const [x, z] of [[-.286, .639], [.49, .639], [-.29, -.48], [.48, -.48]]) {
    bolt(cast, x, 2.489, z, 'y', .019);
    box(cast, .075, .115, .21, M.darkSteel, x, 2.353, z, .014);
  }
  boltGrid(cast, .105, 2.162, .91, .676, .309, .015);
  box(cast, .91, .049, .179, M.darkSteel, .106, 2.444, -.593, .017);
  line(cast, [[.57, 2.52, -.68], [.7, 2.52, -.75], [1.03, 2.48, -.834], [1.69, 2.32, -.88]], .013, M.steel);
  batch(cast);

  apronMarks(carriage);
  const carriageWheel = wheel(carriage, -.137, 2.096, 1.182, .197, 'z', 'Carriage handwheel');
  const cross = group(carriage);
  const crossCast = group(cross);
  box(crossCast, .595, .106, .804, M.steel, .145, 2.516, .202, .014);
  box(crossCast, .548, .025, .814, M.chrome, .143, 2.581, .202, .007);
  box(crossCast, .547, .082, .067, M.darkSteel, .143, 2.504, .622, .009);
  box(crossCast, .066, .038, .704, M.darkSteel, .38, 2.585, .202, .009);
  for (const [x, z] of [[.358, -.136], [.355, .43], [-.111, .48], [-.11, -.13]]) bolt(crossCast, x, 2.6, z, 'y', .013);
  batch(crossCast);
  const crossWheel = wheel(carriage, .132, 2.433, 1.148, .151, 'x', 'Cross-slide handwheel', false);
  const swivel = group(cross, .196, 2.62, .244);
  cylinder(swivel, .237, .049, M.darkSteel, 0, 0, 0, 'y');
  cylinder(swivel, .218, .028, M.chrome, 0, .033, 0, 'y');
  bolt(swivel, -.167, .051, .066, 'y', .02);
  bolt(swivel, .159, .051, -.075, 'y', .02);
  const compound = group(swivel);
  box(compound, .642, .112, .255, M.steel, .07, .101, 0, .014);
  box(compound, .635, .023, .248, M.chrome, .07, .169, 0, .006);
  box(compound, .078, .084, .243, M.darkSteel, .407, .096, 0, .012);
  for (const x of [-.19, -.08, .07, .21, .34]) bolt(compound, x, .1, .127, 'z', .012);
  cylinder(compound, .085, .11, M.darkSteel, .462, .096, 0, 'x');
  cylinder(compound, .077, .051, M.steel, .522, .096, 0, 'x');
  const compoundWheel = wheel(compound, .614, .096, 0, .117, 'c', 'Compound handwheel', false, 'x');
  const toolRoot = group(carriage);
  const post = target(group(toolRoot, .19, 2.727, .214), 'tools', 'Dorian wedge-lock toolpost');
  box(post, .268, .216, .234, M.steel, 0, 0, 0, .015);
  box(post, .045, .17, .195, M.black, -.155, 0, -.03, .008);
  cylinder(post, .103, .086, M.black, 0, .133, 0);
  bolt(post, 0, .191, 0, 'y', .044);
  line(post, [[.035, .16, .006], [.17, .16, .024], [.32, .16, .041], [.425, .16, .048]], .022, M.darkSteel);
  mesh(post, new T.SphereGeometry(.053, 20, 12).toNonIndexed(), M.orange, .436, .16, .049);
  const toolHolder = group(post, -.139, -.003, -.086);
  box(toolHolder, .144, .11, .167, M.black, 0, .008, 0, .007);
  for (let i = 0; i < 3; i++) bolt(toolHolder, 0, .071, -.054 + i * .055, 'y', .012);
  bolt(toolHolder, -.032, .087, .068, 'y', .019);
  textDecal(post, 'DORIAN', .194, .064, .007, -.009, .12, { bg: '#dcb94a', color: '#712b20', weight: '900' });
  const toolMeshes = {};
  for (const [key, definition] of Object.entries(TOOLS)) {
    if (definition.type === 'drill') continue;
    const item = group(toolRoot);
    if (definition.type === 'bore') {
      cylinder(item, .021, .38, M.darkSteel, -.041, C.center, .039, 'x');
      box(item, .045, .028, .055, M.gold, -.228, C.center, .042, .004);
    } else {
      box(item, .092, .043, .238, M.darkSteel, .053, C.center - .014, .117, .008);
      const insert = box(item, definition.type === 'part' || definition.type === 'groove' ? .018 : .059, .016, .063, M.gold, .008, C.center + .011, .032, .004);
      insert.rotation.y = definition.type === 'thread' ? .77 : .42;
      bolt(item, .015, C.center + .023, .045, 'y', .008);
    }
    batch(item);
    toolMeshes[key] = item;
  }
  const feed = apronLever(carriage, .160, 2.122, 'feed', 'Power feed lever', [-.052, -.126, .209], 'feed');
  const half = apronLever(carriage, .394, 2.109, 'thread', 'Half-nut lever', [.116, -.092, .241], 'thread');
  const spindle = apronLever(carriage, .555, 2.048, 'spindle', 'Spindle control lever', [.245, .096, .218], 'spindle');
  const feedAxis = target(group(carriage, .317, 2.045, .906), 'feed-axis-switch', 'Feed axis selector');
  cylinder(feedAxis, .023, .057, M.steel, 0, 0, .034, 'z', undefined, 22);
  cylinder(feedAxis, .032, .028, M.black, 0, 0, .064, 'z', .026, 24);
  const dial = target(group(carriage, .544, 2.156, .886), 'thread', 'Threading dial');
  box(dial, .114, .228, .071, M.black, 0, .047, 0, .008);
  textDecal(dial, 'INS', .089, .025, 0, .113, .039, { size: .59 });
  const dialFace = group(dial);
  cylinder(dialFace, .058, .023, M.chrome, 0, 0, .04, 'z');
  bolt(dialFace, 0, 0, .056, 'z', .011);
  const dialTexture = canvasTex(256, 256, (c, w, h) => {
    c.font = 'bold 34px monospace'; c.fillStyle = '#222b2c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) c.fillText(String(i + 1), w / 2 + Math.sin(i * Math.PI / 4) * 90, h / 2 - Math.cos(i * Math.PI / 4) * 90);
  });
  decal(dialFace, .122, .122, dialTexture, 0, 0, .054);
  return { carriage, carriageWheel, cross, crossWheel, swivel, compound, compoundWheel, toolRoot, toolMeshes, feed, half, spindle, feedAxis, dialFace };
}

function buildTailstock(scene) {
  const unit = target(group(scene, 0, 0, 0), 'tailstock', 'Tailstock');
  const staticBody = group(unit);
  box(staticBody, .595, .111, .847, M.enamel, .25, 2.398, 0, .022);
  box(staticBody, .525, .136, .658, M.darkEnamel, .25, 2.514, 0, .028);
  box(staticBody, .423, .241, .514, M.enamel, .296, 2.63, 0, .049);
  box(staticBody, .753, .326, .398, M.enamel, .272, C.center, 0, .096);
  cylinder(staticBody, .149, .082, M.darkSteel, -.128, C.center, 0, 'x');
  cylinder(staticBody, .129, .048, M.chrome, -.166, C.center, 0, 'x');
  cylinder(staticBody, .083, .172, M.chrome, .725, C.center, 0, 'x');
  for (const x of [.145, .333]) cylinder(staticBody, .035, .027, M.rubber, x, 2.606, .29, 'z', undefined, 18);
  bolt(staticBody, .18, C.center + .169, 0, 'y', .015);
  batch(staticBody);
  const wheelTail = wheel(unit, .809, C.center, 0, .242, 'q', 'Tailstock quill handwheel', true, 'x');
  const leverA = lever(unit, .16, 2.931, -.178, -.08, .118, .16, M.black, 'qlock', 'Quill lock');
  const leverB = lever(unit, .43, 2.93, -.165, -.09, .169, .177, M.black, 'tlock', 'Tailstock clamp');
  const quill = group(unit);
  cylinder(quill, .096, .395, M.chrome, -.34, C.center, 0, 'x');
  for (let i = 0; i < 28; i++) {
    box(quill, .002, .003, i % 5 === 0 ? .079 : .043, M.darkSteel, -.18 - i * .011, C.center + .092, .017, 0);
  }
  ring(quill, .096, .007, M.red, -.376, C.center, 0, 'x');
  batch(quill);
  const center = group(unit);
  cylinder(center, .114, .119, M.steel, -.588, C.center, 0, 'x');
  cylinder(center, .104, .071, M.black, -.649, C.center, 0, 'x');
  cylinder(center, .07, .142, M.chrome, -.752, C.center, 0, 'x', .002);
  batch(center);
  const drills = {};
  for (const [id, tool] of Object.entries(TOOLS)) {
    if (tool.type !== 'drill') continue;
    const drill = group(unit);
    cylinder(drill, .126, .144, M.black, -.595, C.center, 0, 'x', .062, 28);
    for (const x of [-.647, -.562]) ring(drill, .102, .008, M.steel, x, C.center, 0, 'x');
    const r = tool.diameter * C.scale / 2;
    cylinder(drill, r, .18, M.chrome, -.728, C.center, 0, 'x');
    cylinder(drill, r, .033, M.steel, -.817, C.center, 0, 'x', 0);
    for (const offset of [0, Math.PI]) {
      const points = Array.from({ length: 47 }, (_, i) => {
        const a = i / 46 * Math.PI * 5 + offset;
        return [-.659 - i / 46 * .152, C.center + Math.sin(a) * r * .94, Math.cos(a) * r * .94];
      });
      line(drill, points, .0032, M.darkSteel);
    }
    batch(drill);
    drills[id] = drill;
  }
  textDecal(unit, '◆    MT3', .239, .098, .355, 2.68, .264, { bg: '#23292a', color: '#d7d3c1' });
  return { unit, wheelTail, leverA, leverB, quill, center, drills };
}

function buildSteady(scene) {
  const obj = group(scene);
  box(obj, .213, .11, .929, M.darkSteel, 0, 2.382, 0, .019);
  ring(obj, .368, .049, M.darkSteel, 0, C.center, 0, 'x');
  for (let i = 0; i < 3; i++) {
    const angle = i * Math.PI * 2 / 3;
    const lever = box(obj, .09, .21, .081, M.steel, 0, C.center + Math.cos(angle) * .288, Math.sin(angle) * .288, .009);
    lever.rotation.x = angle;
  }
  batch(obj);
  return obj;
}

export function buildLathe(scene) {
  const brake = bedAssembly(scene);
  const head = buildHeadstock(scene);
  const rotating = buildSpindle(scene);
  const carriage = buildCarriage(scene);
  const tail = buildTailstock(scene);
  const dro = makeReadout(scene);
  const steady = buildSteady(scene);
  const update = (sim, smooth) => {
    const lerp = T.MathUtils.lerp;
    rotating.guard.rotation.x = lerp(rotating.guard.rotation.x, sim.guard ? 0 : -1.61, smooth);
    rotating.chuck.rotation.x = sim.angle % (Math.PI * 2);
    const count = sim.chuck === 'three' ? 3 : 4;
    rotating.jaws.forEach(({ root, holder }, index) => {
      root.visible = index < count;
      root.rotation.x = 2 * Math.PI * index / count;
      const r = (sim.stock?.diameter || 24) * C.scale / 2;
      holder.position.y = lerp(holder.position.y, Math.max(-.044, r - .067) + (sim.chuckClosed ? 0 : .104), smooth);
    });
    brake.rotation.x = lerp(brake.rotation.x, sim.emergency ? .11 : 0, smooth);
    head.speedA.rotation.z = lerp(head.speedA.rotation.z, .65 - .61 * sim.range[0], smooth);
    head.speedB.rotation.z = lerp(head.speedB.rotation.z, .96 - .61 * sim.range[1], smooth);
    head.feedDir.rotation.z = lerp(head.feedDir.rotation.z, sim.feedDirection * .62, smooth);
    head.selectorA.rotation.z = lerp(head.selectorA.rotation.z, Math.PI / 3 * ('ABC'.indexOf(sim.selectors[0]) - 1), smooth);
    head.selectorR.rotation.z = lerp(head.selectorR.rotation.z, Math.PI / 3 * ('RST'.indexOf(sim.selectors[1]) - 1), smooth);
    head.selectorW.rotation.z = lerp(head.selectorW.rotation.z, Math.PI / 3 * ('WXY'.indexOf(sim.selectors[3]) - 1), smooth);
    head.selectorN.rotation.z = lerp(head.selectorN.rotation.z, -Math.PI / 4 * (Number(sim.selectors[2]) - 1), smooth);
    head.iso.rotation.z = lerp(head.iso.rotation.z, sim.power ? -.4 : .45, smooth);
    head.coolant.rotation.z = lerp(head.coolant.rotation.z, sim.coolant ? -.65 : .42, smooth);
    head.mushroom.position.z = lerp(head.mushroom.position.z, sim.emergency ? .028 : .050, smooth);
    carriage.carriage.position.x = C.chuck + sim.position.z * C.scale;
    carriage.carriageWheel.rotation.z = -sim.position.z * .073;
    carriage.cross.position.z = sim.position.x * C.scale;
    carriage.crossWheel.rotation.z = -sim.position.x * 2 * Math.PI / 2.54;
    carriage.swivel.rotation.y = -sim.compound * Math.PI / 180;
    carriage.compound.position.x = -sim.position.c * C.scale;
    carriage.compoundWheel.rotation.z = -sim.position.c * 2 * Math.PI / 2.54;
    carriage.toolRoot.position.x = (sim.tip.z - sim.position.z) * C.scale;
    carriage.toolRoot.position.z = sim.tip.x * C.scale;
    for (const [key, obj] of Object.entries(carriage.toolMeshes)) obj.visible = key === sim.tool;
    carriage.feed.rotation.z = lerp(carriage.feed.rotation.z, sim.feed ? -.46 : .07, smooth);
    carriage.feedAxis.position.z = lerp(carriage.feedAxis.position.z, sim.feedAxis === 'x' ? .936 : .906, smooth);
    carriage.half.rotation.z = lerp(carriage.half.rotation.z, sim.halfNut ? -.36 : .04, smooth);
    carriage.spindle.rotation.z = lerp(carriage.spindle.rotation.z, sim.command * -.38, smooth);
    carriage.dialFace.rotation.z = sim.dialPosition * Math.PI / 4;
    tail.unit.position.x = C.chuck + sim.position.t * C.scale + .822;
    tail.quill.position.x = tail.center.position.x = -sim.position.q * C.scale;
    tail.center.visible = sim.attachment === 'center';
    for (const [key, obj] of Object.entries(tail.drills)) {
      obj.visible = sim.attachment === 'drill' && sim.tailTool === key;
      obj.position.x = -sim.position.q * C.scale;
    }
    tail.wheelTail.rotation.z = -sim.position.q * .175;
    tail.leverA.rotation.z = lerp(tail.leverA.rotation.z, sim.quillLocked ? -.37 : .12, smooth);
    tail.leverB.rotation.z = lerp(tail.leverB.rotation.z, sim.tailLocked ? -.28 : .17, smooth);
    steady.visible = sim.steady;
    steady.position.x = C.chuck + (sim.stock?.span || 150) * C.scale * .73;
    dro.update(sim);
  };
  return { update, dro, carriage: carriage.carriage, tail: tail.unit };
}
