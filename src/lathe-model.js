import * as T from 'three';
import { GEARBOX, SPEEDS, TOOLS } from './machine-data.js';
import { M, batch, bolt, boltGrid, box, canvasTex, contact, cylinder, decal, group, line, mesh, ring, target, textDecal } from './geometry.js';

export const C = { scale: .0032, chuck: -1.23, center: 2.84 };
const front = .86;

function wheel(parent, x, y, z, radius, action, label, open = true, axis = 'z') {
  const root = target(group(parent, x, y, z), action, label);
  if (axis === 'x') root.rotation.y = Math.PI / 2;
  const rotor = group(root);
  cylinder(root, radius * .48, .082, M.chrome, 0, 0, -.053, 'z');
  if (open) {
    ring(rotor, radius * .88, radius * .11, M.black, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const angle = Math.PI * 2 * i / 3;
      const arm = box(rotor, radius * .25, radius * .8, radius * .205, M.black, -Math.sin(angle) * radius * .49, Math.cos(angle) * radius * .49, 0, .02);
      arm.rotation.z = angle;
    }
  } else {
    cylinder(rotor, radius, radius * .39, M.black, 0, 0, 0, 'z', radius * .88);
  }
  cylinder(rotor, radius * .4, radius * .42, M.black, 0, 0, .047, 'z');
  cylinder(rotor, radius * .117, radius * .56, M.darkSteel, 0, -radius * .78, .083, 'z', undefined, 16);
  cylinder(rotor, radius * .17, radius * .73, M.black, 0, -radius * .78, .141 + radius * .22, 'z', undefined, 18);
  batch(rotor);
  return rotor;
}

function knob(parent, x, y, z, radius, action, label) {
  const root = target(group(parent, x, y, z), action, label);
  cylinder(root, radius * 1.025, .037, M.darkSteel, 0, 0, 0, 'z');
  const moving = group(root);
  cylinder(moving, radius, .11, M.black, 0, 0, .062, 'z');
  cylinder(moving, radius * .78, .017, M.rubber, 0, 0, .122, 'z');
  for (let i = 0; i < 34; i++) {
    const a = i * Math.PI / 17;
    const rib = box(moving, .015, .081, .013, M.darkSteel, Math.sin(a) * radius, Math.cos(a) * radius, .073, .002);
    rib.rotation.set(Math.PI / 2, 0, -a);
  }
  cylinder(moving, radius * .165, .012, M.cream, 0, radius * .84, .123, 'z', undefined, 12);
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

function drawGearPlate(c, w, h) {
  c.fillStyle = '#171b1c'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#e8e8d9'; c.font = '700 34px Arial';
  c.fillText('INCH THREADS', 37, 43); c.fillText('METRIC THREADS', 611, 43);
  c.fillText('FEEDS   IN / REV', 37, 452); c.fillText('FEEDS   MM / REV', 611, 452);
  c.lineWidth = 3; c.strokeStyle = '#ccc9b9';
  for (const y of [57, 425, 469, h - 13]) { c.beginPath(); c.moveTo(16, y); c.lineTo(w - 16, y); c.stroke(); }
  c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w / 2, h - 15); c.stroke();
  const makeColumns = (options, x, y, max, width) => {
    c.font = '600 25px monospace';
    options.forEach((o, i) => {
      const value = o.unit === 'in/rev' ? o.value.toFixed(4).slice(1).replace(/0+$/, '') : o.value;
      c.fillText(String(value).padEnd(5) + ' ' + o.code, x + Math.floor(i / max) * width, y + i % max * 23);
    });
  };
  for (const [i, unit] of ['TPI', 'mm pitch'].entries()) {
    const entries = ['F', 'G'].flatMap(range => GEARBOX[range].filter(o => o.unit === unit));
    makeColumns(entries, 26 + i * 595, 87, 14, 190);
  }
  for (const [i, range] of ['F', 'G'].entries()) {
    const entries = GEARBOX[range].filter(o => o.mode === 'feed');
    makeColumns(entries, 30 + i * 280, 501, 14, 260);
    makeColumns(entries.map(o => ({ ...o, value: Number(o.mm.toPrecision(2)), unit: 'mm' })), 618 + i * 280, 501, 14, 260);
  }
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
  box(body, 1.32, 1.042, .063, M.black, -2.389, 2.546, .669, .018);
  box(body, .164, 1.13, .049, M.black, -3.12, 2.534, .668, .012);
  box(body, 1.29, .244, .065, M.black, -2.389, 1.902, .669, .017);
  box(body, .039, .941, .95, M.darkEnamel, -3.232, 2.634, .016, .019);
  cylinder(body, .172, .046, M.darkSteel, -3.253, C.center, .008, 'x');
  ring(body, .128, .023, M.steel, -3.296, C.center, .008, 'x');
  cylinder(body, .113, .054, M.inset, -3.27, C.center, .008, 'x');
  box(body, .128, .041, 1.044, M.rubber, -2.581, 3.384, -.005, .014);
  box(body, .974, .04, .55, M.rubber, -2.444, 3.399, -.16, .024);
  for (let i = 0; i < 25; i++) box(body, .945, .013, .014, M.black, -2.444, 3.425, -.403 + i * .019, .002);
  boltGrid(body, -2.387, 2.547, .71, 1.22, .982, .018);
  boltGrid(body, -2.387, 1.91, .707, 1.18, .189, .015);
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

  decal(scene, 1.066, .624, canvasTex(1200, 821, drawGearPlate), -2.245, 2.525, .711);
  decal(scene, 1.361, .254, canvasTex(768, 229, speedPlate), -2.409, 3.395, .434, -Math.PI / 2);
  treadLabel(scene, 'F   40 / 44 / 95 / 88', .456, .1, -3.246, 2.281, .019, 0).rotation.y = -Math.PI / 2;
  treadLabel(scene, 'A B C      R S T      W X Y', 1.191, .105, -2.392, 2.02, .712);
  treadLabel(scene, 'LATHE 6', .39, .165, -3.257, 2.46, .259).rotation.y = -Math.PI / 2;
  textDecal(scene, 'HARRISON M300   WF0282', .345, .157, -2.52, 1.413, -.753, { ry: Math.PI, size: .14, bg: '#172128' });

  const speedA = knob(scene, -2.815, 2.999, .713, .127, 'speed', 'Spindle speed range');
  const speedB = knob(scene, -2.005, 2.999, .713, .127, 'speed', 'Spindle speed selector');
  const feedDir = knob(scene, -2.927, 2.402, .713, .117, 'gearbox', 'Feed direction selector');
  const selectorA = knob(scene, -2.806, 1.956, .713, .106, 'gearbox', 'Gearbox A / B / C');
  const selectorR = knob(scene, -2.401, 1.956, .713, .106, 'gearbox', 'Gearbox R / S / T');
  const selectorW = knob(scene, -1.990, 1.956, .713, .106, 'gearbox', 'Gearbox W / X / Y');
  const selectorN = knob(scene, -2.784, 1.743, .713, .09, 'gearbox', 'Gearbox numbered dial');
  const iso = knob(scene, -3.104, 1.433, .87, .061, 'power', 'Mains isolator');
  cylinder(iso, .041, .056, M.red, 0, .02, .142, 'z');
  const panel = group(scene, -2.383, 1.957, 1.053);
  const panelPlate = box(panel, 1.342, .157, .046, M.black, 0, 0, 0, .011);
  panelPlate.rotation.x = -.24;
  cylinder(panel, .039, .027, M.blue, -.525, .005, .048, 'z');
  const coolant = target(group(panel, -.251, .001, .04), 'coolant', 'Coolant switch');
  cylinder(coolant, .046, .029, M.darkSteel, 0, 0, 0, 'z');
  box(coolant, .023, .077, .036, M.rubber, 0, 0, .027, .007);
  for (const x of [.015, .231]) cylinder(panel, .041, .022, M.rubber, x, .003, .04, 'z', undefined, 20);
  const emergency = target(group(panel, .515, 0, .046), 'emergency', 'Emergency stop');
  cylinder(emergency, .070, .026, M.yellow, 0, 0, .001, 'z');
  const mushroom = cylinder(emergency, .055, .045, M.red, 0, 0, .037, 'z');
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

function buildCarriage(scene) {
  const carriage = group(scene, C.chuck, 0, 0);
  const cast = group(carriage);
  box(cast, .85, .137, 1.27, M.darkSteel, .10, 2.387, .057, .024);
  box(cast, .849, .159, .172, M.steel, .102, 2.407, .622, .017);
  box(cast, .775, .441, .236, M.black, .102, 2.157, .751, .033);
  box(cast, .739, .389, .043, M.black, .102, 2.15, .88, .014);
  for (const [x, z] of [[-.286, .639], [.49, .639], [-.29, -.48], [.48, -.48]]) {
    bolt(cast, x, 2.489, z, 'y', .019);
    box(cast, .075, .115, .21, M.darkSteel, x, 2.353, z, .014);
  }
  boltGrid(cast, .105, 2.162, .91, .676, .309, .015);
  box(cast, .91, .049, .179, M.darkSteel, .106, 2.444, -.593, .017);
  line(cast, [[.57, 2.52, -.68], [.7, 2.52, -.75], [1.03, 2.48, -.834], [1.69, 2.32, -.88]], .013, M.steel);
  batch(cast);

  const carriageWheel = wheel(carriage, -.132, 2.087, .941, .184, 'z', 'Carriage handwheel');
  const cross = group(carriage);
  const crossCast = group(cross);
  box(crossCast, .595, .106, .804, M.steel, .145, 2.516, .202, .014);
  box(crossCast, .548, .025, .814, M.chrome, .143, 2.581, .202, .007);
  box(crossCast, .547, .082, .067, M.darkSteel, .143, 2.504, .622, .009);
  box(crossCast, .066, .038, .704, M.darkSteel, .38, 2.585, .202, .009);
  for (const [x, z] of [[.358, -.136], [.355, .43], [-.111, .48], [-.11, -.13]]) bolt(crossCast, x, 2.6, z, 'y', .013);
  batch(crossCast);
  const crossWheel = wheel(carriage, .135, 2.398, .782, .135, 'x', 'Cross-slide handwheel', false);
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
  const compoundWheel = wheel(compound, .499, .095, 0, .119, 'c', 'Compound handwheel', false, 'x');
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
  const feed = lever(carriage, .23, 2.113, .914, .145, -.10, -.113, M.black, 'feed', 'Power feed lever');
  const half = lever(carriage, .432, 2.107, .914, .158, .125, -.084, M.black, 'thread', 'Half-nut lever');
  const spindle = lever(carriage, .553, 2.071, .716, .119, .241, .084, M.red, 'spindle', 'Spindle control lever');
  const dial = target(group(carriage, .549, 2.16, .868), 'thread', 'Threading dial');
  box(dial, .115, .23, .055, M.black, 0, .034, 0, .008);
  const dialFace = group(dial);
  cylinder(dialFace, .058, .023, M.chrome, 0, 0, .04, 'z');
  bolt(dialFace, 0, 0, .056, 'z', .011);
  const dialTexture = canvasTex(256, 256, (c, w, h) => {
    c.font = 'bold 34px monospace'; c.fillStyle = '#222b2c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) c.fillText(String(i + 1), w / 2 + Math.sin(i * Math.PI / 4) * 90, h / 2 - Math.cos(i * Math.PI / 4) * 90);
  });
  decal(dialFace, .122, .122, dialTexture, 0, 0, .054);
  return { carriage, carriageWheel, cross, crossWheel, swivel, compound, compoundWheel, toolRoot, toolMeshes, feed, half, spindle, dialFace };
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
    head.mushroom.position.z = lerp(head.mushroom.position.z, sim.emergency ? .015 : .037, smooth);
    carriage.carriage.position.x = C.chuck + sim.position.z * C.scale;
    carriage.carriageWheel.rotation.z = -sim.position.z * .073;
    carriage.cross.position.z = sim.position.x * C.scale;
    carriage.crossWheel.rotation.z = -sim.position.x * .182;
    carriage.swivel.rotation.y = -sim.compound * Math.PI / 180;
    carriage.compound.position.x = -sim.position.c * C.scale;
    carriage.compoundWheel.rotation.z = -sim.position.c * .19;
    carriage.toolRoot.position.x = (sim.tip.z - sim.position.z) * C.scale;
    carriage.toolRoot.position.z = sim.tip.x * C.scale;
    for (const [key, obj] of Object.entries(carriage.toolMeshes)) obj.visible = key === sim.tool;
    carriage.feed.rotation.x = lerp(carriage.feed.rotation.x, sim.feed ? .27 : -.05, smooth);
    carriage.half.rotation.z = lerp(carriage.half.rotation.z, sim.halfNut ? -.41 : .04, smooth);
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
