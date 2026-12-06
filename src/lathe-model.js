import * as T from 'three';
import { GEARBOX, SPEEDS, TOOLS, inchDialMarks } from './machine-data.js';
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
      ctx.font = divisions === 8 ? '600 61px Arial' : '32px Arial';
      ctx.textAlign = 'center';
      for (let tick = 0; tick < divisions; tick++) {
        const x = tick * w / divisions;
        const major = tick % interval === 0;
        ctx.fillRect(x, 2, major ? 2 : 1, major ? 46 : tick % (interval / 2) === 0 ? 34 : 22);
        if (!major) continue;
        const text = divisions === 8 ? String((tick + 4) % 8 + 1) : tick ? (tick / interval * step).toFixed(2).slice(1) : '0';
        const baseline = divisions === 8 ? 82 : 88;
        ctx.fillText(text, x, baseline);
        if (!tick) ctx.fillText(text, w, baseline);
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
    const tailWheel = action === 'q';
    if (tailWheel) {
      turned(rotor, [[-.002, radius * .804], [-.002, radius * .965], [.007, radius],
        [.055, radius], [.064, radius * .965], [.064, radius * .804],
        [.053, radius * .786], [.010, radius * .786], [-.002, radius * .804]], M.black);
    } else ring(rotor, radius * .89, radius * .095, M.black, 0, 0, .026);
    for (let i = 0; i < 3; i++) {
      const angle = Math.PI * 2 * i / 3 + (tailWheel ? .30 : 0);
      const arm = box(rotor, radius * (tailWheel ? .27 : .20), radius * .77, radius * .18,
        M.black, -Math.sin(angle) * radius * .52, Math.cos(angle) * radius * .52, .024, .017);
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
    cylinder(moving, .012, .006, M.steel, -.024, -.022, length + .003, 'z', undefined, 20);
    cylinder(moving, .0074, .002, M.inset, -.024, -.022, length + .0065, 'z', undefined, 6);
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

const inchFractions = { .25: '¼', .5: '½', .75: '¾', .875: '⅞' };
function fractionalPitch(value) {
  return Number.isInteger(value) ? String(value) : Math.floor(value) + inchFractions[value % 1];
}

function screwSymbol(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  c.strokeRect(0, 0, 25, 36);
  c.beginPath();
  c.moveTo(25, 0);
  for (let i = 0; i < 5; i++) {
    c.lineTo(33 + i * 13, 0);
    c.lineTo(40 + i * 13, 36);
    c.lineTo(33 + i * 13, 36);
    c.lineTo(28 + i * 13, 0);
  }
  c.stroke();
  c.restore();
}

function drawGearPlate(ctx, width, height) {
  const w = 1536, h = 1000;
  ctx.scale(width / w, height / h);
  ctx.fillStyle = '#171a1a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = '#f6f4e9';
  const rule = (x1, y1, x2, y2, thickness = 4) => {
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  for (const y of [13, 514, 984]) {
    rule(16, y, w / 2 - 12, y, 7);
    rule(w / 2 + 12, y, w - 16, y, 7);
  }
  rule(w / 2, 95, w / 2, 498);
  rule(w / 2, 583, w / 2, 970);
  const column = (entries, mark, left, y, stride, format, width) => {
    ctx.font = '600 37px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(mark, left + width * .47, y);
    ctx.font = '600 25px Arial';
    entries.forEach((entry, index) => {
      const row = y + 28 + index * stride;
      ctx.textAlign = 'right';
      ctx.fillText(format(entry, index), left + width * .33, row);
      ctx.textAlign = 'left';
      ctx.fillText(entry.code, left + width * .44, row);
    });
  };
  const listedMetricFeeds = {
    F: ['.03', '.04', '.05', '.06', '.08', '.09', '.1', '.12', '.16', '.2', '.25', '.3', '.4', '.5'],
    G: ['.12', '.16', '.2', '.25', '.3', '.4', '.5', '.6', '.8', '1', '1.2', '1.5', '1.8', '2.0'],
  };
  for (const [index, unit] of ['TPI', 'mm pitch'].entries()) {
    const left = 24 + index * w / 2;
    ctx.textAlign = 'left';
    ctx.font = '600 40px Arial';
    ctx.lineWidth = 4;
    screwSymbol(ctx, left + 257, 38, 105);
    ctx.fillText(index ? 'mm' : 'ins', left + 377, 71);
    const fine = GEARBOX.F.filter(option => option.unit === unit);
    const coarse = GEARBOX.G.filter(option => option.unit === unit);
    const pitch = entry => index ? String(entry.value).replace(/^0\./, '.') : fractionalPitch(entry.value);
    column(fine.slice(0, 15), 'F', left, 125, 24.7, pitch, 236);
    column(fine.slice(15), 'F', left + 237, 125, 24.7, pitch, 236);
    column(coarse, 'G', left + 474, 125, 24.7, pitch, 236);
    for (const x of [237, 474]) rule(left + x, 100, left + x, 497);

    ctx.font = '600 37px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(index ? 'FEED   mm / rev' : 'FEED   ins / rev', left + 354, 568);
    for (const [i, range] of ['F', 'G'].entries()) {
      const feed = GEARBOX[range].filter(option => option.mode === 'feed');
      column(feed, range, left + i * 356 + 25, 615, 24.7, (entry, row) =>
        index ? listedMetricFeeds[range][row] : entry.value.toFixed(entry.value * 1000 % 1 ? 4 : 3).slice(1), 310);
    }
    rule(left + 354, 587, left + 354, 970);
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
  c.fillStyle = '#181c1d';
  c.fillRect(0, 0, w, h);
  c.scale(w / 1000, h / 220);
  c.fillStyle = c.strokeStyle = '#f3eddf';
  c.font = '600 29px Arial';
  c.fillText('SPINDLE  r/min', 692, 37);
  c.textAlign = 'center';
  c.lineWidth = 2;
  for (const [row, values] of SPEEDS.entries()) {
    const y = 52 + row * 47;
    const elbow = 89 + row * 102;
    c.beginPath();
    c.moveTo(elbow - 35, 215);
    c.lineTo(elbow, y + 23);
    c.lineTo(443, y + 23);
    c.stroke();
    c.font = '600 36px Arial';
    for (const [col, rpm] of values.entries()) {
      const x = 443 + col * 135;
      c.strokeRect(x, y, 135, 47);
      c.fillText(String(rpm), x + 67.5, y + 35);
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
  const chart = decal(scene, .887, .540, canvasTex(3072, 2000, drawGearPlate), -2.254, 2.667, plateFace + .006);
  const speedChart = decal(scene, 1.341, .257, canvasTex(1536, 358, speedPlate), -2.409, 3.387, .457, -Math.PI / 2);
  chart.material.toneMapped = speedChart.material.toneMapped = false;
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

  return { chart, speedChart, speedA, speedB, feedDir, selectorA, selectorR, selectorW, selectorN, iso, coolant, mushroom };
}

const guardArc = { x: -1.618, outer: .563, inner: .533, start: -.30, sweep: Math.PI, width: .447 };

function guardPoint(x, angle, radius = guardArc.outer) {
  return [x, Math.sin(angle) * radius, Math.cos(angle) * radius];
}

function guardPlacard(parent, x, angle, width, height, draw) {
  const geometry = new T.PlaneGeometry(width, height, 1, 12);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const theta = angle + position.getY(i) / guardArc.outer;
    position.setXYZ(i, ...guardPoint(x + position.getX(i), theta, guardArc.outer + .0018));
  }
  geometry.computeVertexNormals();
  const map = canvasTex(768, Math.round(768 * height / width), draw);
  mesh(parent, geometry, new T.MeshBasicMaterial({ map, toneMapped: false }), 0, 0, 0, false);
}

function arcGuard(guard) {
  const path = new T.Shape();
  const { outer, inner, width, start, sweep } = guardArc;
  for (let i = 0; i <= 80; i++) {
    const [, y, z] = guardPoint(0, start + sweep * i / 80, outer);
    if (!i) path.moveTo(-z, y); else path.lineTo(-z, y);
  }
  for (let i = 80; i >= 0; i--) {
    const [, y, z] = guardPoint(0, start + sweep * i / 80, inner);
    path.lineTo(-z, y);
  }
  path.closePath();
  extrudedAxially(guard, path, width, M.enamel, 0);
  line(guard, [
    guardPoint(.096, -.277), guardPoint(.088, -.47, .575), guardPoint(.115, -.535, .571),
    guardPoint(.331, -.535, .571), guardPoint(.365, -.47, .575), guardPoint(.350, -.277),
  ], .017, M.black);
  for (const x of [.096, .350]) {
    const angle = -.277;
    const washer = cylinder(guard, .024, .009, M.darkSteel, ...guardPoint(x, angle, outer + .004), 'z');
    washer.rotation.x = -angle;
  }
  guardPlacard(guard, .224, .95, .134, .094, (c, w, h) => {
    c.fillStyle = '#181b1c';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#efeee4';
    c.lineWidth = 13;
    c.strokeRect(28, 28, w - 56, h - 56);
    c.beginPath();
    c.moveTo(168, h - 86);
    c.lineTo(124, h - 125);
    c.lineTo(229, 184);
    c.lineTo(232, 129);
    c.lineTo(458, 131);
    c.lineTo(555, 169);
    c.lineTo(458, 210);
    c.lineTo(302, 209);
    c.closePath();
    c.stroke();
    for (const offset of [-78, -39, 0, 39, 78]) {
      c.beginPath(); c.moveTo(557, 172); c.lineTo(665, 172 + offset); c.stroke();
    }
    c.lineWidth = 27;
    c.beginPath(); c.moveTo(192, 88); c.lineTo(603, h - 72); c.moveTo(602, 88); c.lineTo(192, h - 72); c.stroke();
  });
  guardPlacard(guard, .224, .65, .253, .109, (c, w, h) => {
    c.fillStyle = '#d49760';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#21190f';
    c.font = '800 89px Arial';
    c.fillText('⚠  Warning', 45, 104);
    c.font = '700 41px Arial';
    ['Never run the machine spindle', 'in excess of the maximum', 'rated speed of the chuck.'].forEach((line, i) =>
      c.fillText(line, 41, 169 + i * 55));
  });
  guardPlacard(guard, .224, .345, .276, .086, (c, w, h) => {
    c.fillStyle = '#171919';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e4e1d9';
    c.font = '27px Arial';
    c.textAlign = 'center';
    ['USE ONLY HIGH SPEED CHUCKS', 'NUR HOCHTOURIGE FUTTER VERWENDEN', 'N’EMPLOYEZ QUE LES MANDRINS À GRANDE VITESSE'].forEach((line, i) =>
      c.fillText(line, w / 2, 65 + i * 57, w - 35));
  });
  for (const [x, theta] of [[.039, -.24], [.040, 1.21], [.405, 1.21]]) {
    const [px, py, pz] = guardPoint(x, theta, outer + .003);
    const screw = cylinder(guard, .014, .009, M.chrome, px, py, pz, 'z', undefined, 18);
    screw.rotation.x = -theta;
  }
}

function extrudedAxially(parent, shape, length, material, x) {
  const geometry = new T.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  const object = mesh(parent, geometry, material, x);
  object.rotation.y = Math.PI / 2;
  return object;
}

function annularFlange(parent, x, inner, outer, length, material) {
  const profile = [[0, inner], [0, outer - .007], [.007, outer],
    [length - .007, outer], [length, outer - .007], [length, inner], [0, inner]];
  const ring = turned(parent, profile, material, x, 0, 0, 72);
  ring.rotation.y = Math.PI / 2;
  return ring;
}

function chuckSleeve(parent, sockets) {
  const sleeve = group(parent);
  const radius = .321;
  const pitch = 2 * Math.PI / sockets;
  const socketAngle = .55;
  const mouth = .076;
  const positions = [], normals = [], uvs = [];
  const add = (x, angle) => {
    const y = Math.sin(angle), z = Math.cos(angle);
    positions.push(x, radius * y, radius * z);
    normals.push(0, y, z);
    uvs.push(angle / (Math.PI * 2), (x + .092) / .184);
  };
  const columns = [[-pitch / 2, -mouth, 20], [-mouth, mouth, 6], [mouth, pitch / 2, 20]];
  const rows = [[-.092, -.023], [-.023, .023], [.023, .092]];
  for (let i = 0; i < sockets; i++) {
    const angle = socketAngle + i * pitch;
    for (const [column, [first, last, steps]] of columns.entries()) {
      for (const [row, [x0, x1]] of rows.entries()) {
        if (column === 1 && row === 1) continue;
        for (let j = 0; j < steps; j++) {
          const a0 = angle + first + (last - first) * j / steps;
          const a1 = angle + first + (last - first) * (j + 1) / steps;
          add(x0, a0); add(x1, a0); add(x0, a1);
          add(x0, a1); add(x1, a0); add(x1, a1);
        }
      }
    }
    const well = group(sleeve);
    well.rotation.x = -angle;
    ring(well, .039, .0031, M.steel, 0, 0, .321);
    box(well, .052, .052, .006, M.inset, 0, 0, .284, 0);
    for (const sign of [-1, 1]) {
      box(well, .007, .052, .037, M.darkSteel, sign * .025, 0, .301, 0);
      box(well, .052, .007, .037, M.darkSteel, 0, sign * .027, .301, 0);
    }
    batch(well);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  mesh(sleeve, geometry, M.steel);
  return sleeve;
}

function buildSpindle(scene) {
  const fixed = group(scene, 0, C.center, 0);
  cylinder(fixed, .379, .083, M.black, -1.669, 0, 0, 'x');
  annularFlange(fixed, -1.655, .365, .545, .062, M.black);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    bolt(fixed, -1.601, Math.sin(a) * .342, Math.cos(a) * .342, 'x', .017);
  }
  batch(fixed);
  const guard = target(group(scene, guardArc.x, C.center, 0), 'guard', 'Rotating chuck guard');
  annularFlange(guard, .020, .509, guardArc.inner + .006, .026, M.darkSteel);
  arcGuard(guard);
  const chuck = target(group(scene, C.chuck - .314, C.center, 0), 'chuck', 'Chuck and key sockets');
  const sleeves = { three: chuckSleeve(chuck, 3), four: chuckSleeve(chuck, 4) };
  sleeves.four.visible = false;
  const staticChuck = group(chuck);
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
  return { guard, chuck, jaws, sleeves };
}

function makeReadout(scene) {
  const stand = group(scene);
  box(stand, .20, .037, .185, M.black, -3.053, 3.410, -.499, .013);
  for (const x of [-3.12, -2.986]) bolt(stand, x, 3.433, -.502, 'y', .011);
  cylinder(stand, .061, .149, M.darkSteel, -3.053, 3.493, -.499);
  box(stand, .117, .418, .107, M.cabinet, -3.053, 3.69, -.499, .020);
  const arm = group(stand, -2.671, 3.899, -.463);
  arm.rotation.z = .11;
  box(arm, .812, .122, .132, M.cabinet, 0, 0, 0, .023);
  box(arm, .543, .032, .014, M.inset, -.032, -.014, .070, .005);
  cylinder(stand, .063, .105, M.darkSteel, -2.253, 3.982, -.427);
  cylinder(stand, .051, .097, M.black, -2.253, 4.051, -.427);
  line(stand, [[-2.31, 4.166, -.51], [-2.48, 4.012, -.59], [-2.98, 3.866, -.583],
    [-3.07, 3.585, -.578], [-3.034, 3.408, -.594], [-2.82, 3.169, -.662]], .014, M.black);
  batch(stand);
  textDecal(arm, 'NEWALL', .263, .041, 0, .014, .067, { color: '#db6555', size: .83 });
  const screen = target(group(scene, -2.233, 4.319, -.403), 'dro', 'Newall DP700 readout');
  screen.rotation.set(.12, .48, 0, 'YXZ');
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

function makeThreadDial(parent) {
  const dial = target(group(parent, .613, 2.286, .891), 'focus:thread-dial', 'Threading dial and engagement chart');
  box(dial, .086, .224, .125, M.darkSteel, -.053, .028, -.064, .011);
  box(dial, .193, .338, .041, M.black, 0, -.004, 0, .008);
  const face = canvasTex(768, 1344, (c, w, h) => {
    c.fillStyle = '#1b1c1c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = '#f0ede4';
    c.lineWidth = 5;
    for (const x of [253, 505]) {
      c.beginPath(); c.moveTo(x, 57); c.lineTo(x, 736); c.stroke();
    }
    c.font = '600 48px Arial';
    const chart = [[2, 2.5, 2.75, 3, 3.25, 3.5, 4, 4.5, 5, 6, 7, 7.5, 8],
      [9, 10, 11, 11.5, 12, 13, 14, 16, 18, 19, 20, 22],
      [24, 26, 27, 28, 30, 32, 36, 40, 44, 48, 56]];
    chart.forEach((pitches, i) => pitches.forEach((pitch, j) => {
      const mark = inchDialMarks(pitch);
      c.fillText(fractionalPitch(pitch), 29 + i * 251, 136 + j * 47);
      c.fillText(mark.length === 8 ? '1–8' : mark.join(''), 131 + i * 251, 136 + j * 47, 108);
    }));
    c.fillRect(374, 1152, 20, 49);
    c.lineWidth = 7;
    screwSymbol(c, 132, 1259, 147);
    c.font = '600 59px Arial';
    c.fillText('INS.', 421, 1301);
  });
  decal(dial, .184, .331, face, 0, -.004, .022);
  for (const [x, y] of [[-.083, .15], [.083, .15], [-.083, -.153], [.083, -.153]]) {
    cylinder(dial, .0064, .008, M.darkSteel, x, y, .025, 'z', undefined, 12);
  }
  cylinder(dial, .022, .044, M.steel, .103, .066, -.011, 'x');
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const ridge = box(dial, .029, .0026, .0027, M.darkSteel, .109,
      .066 + .0215 * Math.sin(a), -.011 + .0215 * Math.cos(a), 0);
    ridge.rotation.x = -a;
  }
  const rotor = group(dial, 0, -.071, .043);
  cylinder(rotor, .0575, .016, M.chrome, 0, 0, 0, 'z', undefined, 56);
  const wheel = canvasTex(768, 768, (c, w, h) => {
    const center = w / 2;
    c.clearRect(0, 0, w, h);
    const silver = c.createLinearGradient(0, 0, w, h);
    silver.addColorStop(0, '#aaa9a0');
    silver.addColorStop(.46, '#e4e1d5');
    silver.addColorStop(1, '#afafa7');
    c.fillStyle = silver;
    c.beginPath(); c.arc(center, h / 2, center - 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#26272a';
    c.font = '500 97px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(center, h / 2);
      c.rotate(i * Math.PI / 4);
      c.fillRect(-10, 331, 20, 48);
      c.fillText(String(i + 1), 0, 264);
      c.restore();
    }
  });
  decal(rotor, .115, .115, wheel, 0, 0, .009);
  cylinder(rotor, .0105, .009, M.chrome, 0, 0, .014, 'z', undefined, 16);
  box(rotor, .012, .0021, .002, M.inset, 0, 0, .019, 0);
  box(rotor, .0021, .011, .002, M.inset, 0, 0, .019, 0);
  return { dial, rotor };
}

const carbideFlank = new T.MeshStandardMaterial({ color: 0x575858, metalness: .68, roughness: .37 });
const carbideLand = new T.MeshStandardMaterial({ color: 0x92908a, metalness: .78, roughness: .26 });
const chipbreaker = new T.MeshStandardMaterial({ color: 0x5f6062, metalness: .67, roughness: .44 });

function socketHead(parent, x, surface, z, r) {
  ring(parent, r * .83, r * .12, M.chrome, x, surface, z, 'y');
  cylinder(parent, r * .72, .0015, M.darkSteel, x, surface + .0004, z, 'y', undefined, 24);
  cylinder(parent, r * .51, .0012, M.inset, x, surface + .0012, z, 'y', undefined, 6);
}

function flatToolPlate(parent, outline, top, depth, material) {
  const face = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)));
  const geometry = new T.ExtrudeGeometry(face, { depth, bevelEnabled: false });
  geometry.rotateX(-Math.PI / 2);
  mesh(parent, geometry, material, 0, top - depth, 0);
}

function turningInsert(parent, threading, noseRadius) {
  const vertices = threading ? [[0, 0], [.022, .033], [-.029, .036]] :
    [[0, 0], [.039, .015], [.036, .054], [-.005, .040]];
  const corners = vertices.map(([x, z], i) => {
    const corner = new T.Vector2(x, z);
    const nearby = index => new T.Vector2(...vertices[index]).sub(corner).setLength(i === 0 ? noseRadius : .0024).add(corner);
    return [nearby((i + vertices.length - 1) % vertices.length), corner, nearby((i + 1) % vertices.length)];
  });
  const outline = corners.flatMap(([from, at, to]) => new T.QuadraticBezierCurve(from, at, to).getPoints(5));
  const nose = outline.reduce((a, b) => b.y < a.y ? b : a);
  const origin = nose.clone();
  const points = outline.map(point => point.sub(origin));
  const center = points.reduce((sum, point) => sum.add(point), new T.Vector2()).multiplyScalar(1 / points.length);
  const profiles = [[.89, -.014], [.96, -.0023], [1, 0], [.88, 0], [.67, -.0037], [.42, -.0020], [0, -.0020]];
  // Keep the outer edge of the honed land at the simulation's point of contact.
  const levels = profiles.map(([scale, h]) => points.map(p => [
    center.x + (p.x - center.x) * scale, h,
    center.y + (p.y - center.y) * scale,
  ]));
  const positions = [];
  const geometry = new T.BufferGeometry();
  for (let level = 1; level < levels.length; level++) {
    const lower = levels[level - 1], upper = levels[level];
    const start = positions.length / 3;
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      positions.push(...lower[i], ...upper[i], ...lower[j]);
      if (level < levels.length - 1) positions.push(...lower[j], ...upper[i], ...upper[j]);
    }
    geometry.addGroup(start, positions.length / 3 - start, level === 1 ? 0 : level < 4 ? 1 : 2);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  mesh(parent, geometry, [carbideFlank, carbideLand, chipbreaker], 0, C.center, 0);
}

function quickChangeToolpost(toolRoot) {
  const post = target(group(toolRoot, .19, 2.727, .214), 'tools', 'Dorian wedge-lock toolpost');
  box(post, .268, .216, .234, M.steel, 0, 0, 0, .009);
  box(post, .07, .152, .175, M.darkSteel, -.144, -.003, -.024, .006);
  cylinder(post, .105, .079, M.black, 0, .146, 0);
  cylinder(post, .083, .008, M.darkSteel, 0, .187, 0);
  cylinder(post, .062, .011, M.steel, 0, .195, 0);
  cylinder(post, .051, .037, M.darkSteel, 0, .215, 0, 'y', undefined, 6);
  mesh(post, new T.SphereGeometry(.028, 20, 12).toNonIndexed(), M.steel, 0, .231, 0);
  line(post, [[.068, .156, .005], [.19, .156, .024], [.33, .156, .041]], .015, M.darkSteel);
  const grip = cylinder(post, .028, .121, M.black, .38, .156, .047, 'x', .023, 24);
  grip.rotation.y = -.12;
  textDecal(post, 'DORIAN', .169, .054, .006, -.009, .118, { bg: '#c4a43d', color: '#422d19', weight: '900' });

  const holder = group(post, -.156, -.003, -.055);
  box(holder, .125, .077, .208, M.black, 0, .025, 0, .004);
  box(holder, .122, .045, .207, M.black, 0, .098, 0, .003);
  box(holder, .032, .062, .207, M.black, .047, .064, 0, .003);
  for (const z of [-.081, -.029, .027, .080]) socketHead(holder, -.029, .1205, z, .012);
  textDecal(holder, 'DORIAN', .040, .014, .021, .121, -.063, { color: '#9c9c91', rx: -Math.PI / 2 });
  const adjuster = group(holder, .022, .121, .018);
  cylinder(adjuster, .036, .014, M.darkSteel, 0, .010, 0, 'y', undefined, 48);
  for (let tooth = 0; tooth < 36; tooth++) {
    const angle = tooth * Math.PI / 18;
    const rib = box(adjuster, .0021, .011, .0021, M.steel, Math.sin(angle) * .0355, .010, Math.cos(angle) * .0355, 0);
    rib.rotation.y = angle;
  }
  cylinder(adjuster, .027, .006, M.chrome, 0, .020, 0);
  cylinder(adjuster, .024, .021, M.steel, 0, .0325, 0, 'y', undefined, 6);
  cylinder(adjuster, .0125, .062, M.darkSteel, 0, .071, 0);
  const thread = Array.from({ length: 85 }, (_, index) => {
    const turn = index * Math.PI / 6;
    return [Math.cos(turn) * .0127, .044 + index * .00065, Math.sin(turn) * .0127];
  });
  line(adjuster, thread, .0011, M.steel);
  socketHead(adjuster, 0, .102, 0, .0123);
  batch(post);
}

function indexableTool(item, definition) {
  if (definition.type === 'part' || definition.type === 'groove') {
    const width = definition.width * C.scale;
    box(item, .031, .034, .196, M.darkSteel, .038, C.center - .020, .143, .003);
    box(item, width, .023, .110, M.darkSteel, 0, C.center - .016, .071, .0015);
    box(item, width, .010, .021, carbideLand, 0, C.center - .005, .0105, .001);
    return;
  }
  const threading = definition.type === 'thread';
  flatToolPlate(item, [[-.006, .027], [.019, .015], [.053, .037], [.066, .087], [.066, .253], [.009, .253], [.009, .072], [-.013, .045]],
    C.center - .012, .030, M.darkSteel);
  turningInsert(item, threading, definition.nose * C.scale);
  const clampX = threading ? -.004 : .019;
  box(item, .016, .007, .042, M.black, clampX, C.center + .001, .047, .0025).rotation.y = threading ? -.12 : .14;
  socketHead(item, clampX, C.center + .0045, .052, .0055);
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
  quickChangeToolpost(toolRoot);
  const toolMeshes = {};
  for (const [key, definition] of Object.entries(TOOLS)) {
    if (definition.type === 'drill') continue;
    const item = group(toolRoot);
    if (definition.type === 'bore') {
      cylinder(item, .021, .38, M.darkSteel, -.041, C.center, .039, 'x');
      box(item, .045, .028, .055, carbideFlank, -.228, C.center, .042, .004);
    } else indexableTool(item, definition);
    batch(item);
    toolMeshes[key] = item;
  }
  const feed = apronLever(carriage, .160, 2.122, 'feed', 'Power feed lever', [-.052, -.126, .209], 'feed');
  const half = apronLever(carriage, .394, 2.109, 'thread', 'Half-nut lever', [.116, -.092, .241], 'thread');
  const spindle = apronLever(carriage, .555, 2.048, 'spindle', 'Spindle control lever', [.245, .096, .218], 'spindle');
  const feedAxis = target(group(carriage, .317, 2.045, .906), 'feed-axis-switch', 'Feed axis selector');
  cylinder(feedAxis, .023, .057, M.steel, 0, 0, .034, 'z', undefined, 22);
  cylinder(feedAxis, .032, .028, M.black, 0, 0, .064, 'z', .026, 24);
  const { dial, rotor: dialFace } = makeThreadDial(carriage);
  return { carriage, carriageWheel, cross, crossWheel, swivel, compound, compoundWheel, toolRoot, toolMeshes, feed, half, spindle, feedAxis, dial, dialFace };
}

function tailstockLever(parent, x, y, z, reach, action, label) {
  const lever = target(group(parent, x, y, z), action, label);
  cylinder(lever, .046, .027, M.darkSteel, 0, 0, 0, 'z');
  const direction = new T.Vector3(...reach).normalize();
  const shaft = group(lever, 0, 0, -.016);
  shaft.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), direction);
  const length = Math.hypot(...reach);
  cylinder(shaft, .015, length, M.darkSteel, 0, 0, length / 2, 'z', undefined, 20);
  turned(shaft, [[0, .015], [.013, .022], [.106, .029], [.143, .026], [.152, .018], [.152, 0]],
    M.black, 0, 0, length - .015, 32);
  return lever;
}

function tailstockRuler(quill) {
  const radius = .097;
  const width = .435, height = .051;
  const map = canvasTex(1792, 210, (c, w, h) => {
    c.strokeStyle = c.fillStyle = '#263033';
    c.lineWidth = 2.7;
    c.beginPath(); c.moveTo(0, 180); c.lineTo(w, 180); c.stroke();
    c.font = '600 61px Arial';
    c.textAlign = 'center';
    for (let mm = 0; mm <= 130; mm++) {
      const x = 31 + (mm * C.scale / width) * w;
      const tall = mm % 10 === 0;
      c.fillRect(x, 180 - (tall ? 58 : mm % 5 === 0 ? 45 : 28), tall ? 3.5 : 2, tall ? 58 : mm % 5 === 0 ? 45 : 28);
      if (tall) c.fillText(String(mm), x, h * .48);
    }
  });
  const strip = new T.PlaneGeometry(width, height, 1, 8);
  const points = strip.getAttribute('position');
  for (let i = 0; i < points.count; i++) {
    const angle = .53 + points.getY(i) / radius;
    points.setXYZ(i, points.getX(i) - .293, C.center + Math.sin(angle) * radius, Math.cos(angle) * radius);
  }
  strip.computeVertexNormals();
  mesh(quill, strip, new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), 0, 0, 0, false);
}

function buildTailstock(scene) {
  const unit = target(group(scene, 0, 0, 0), 'tailstock', 'Tailstock');
  const staticBody = group(unit);
  box(staticBody, .688, .087, .831, M.enamel, .268, 2.393, 0, .018);
  box(staticBody, .663, .012, .808, M.darkSteel, .268, 2.437, 0, .003);
  box(staticBody, .671, .101, .826, M.enamel, .264, 2.492, 0, .012);

  const pedestal = new T.Shape();
  pedestal.moveTo(-.395, 2.487);
  pedestal.lineTo(.395, 2.487);
  pedestal.lineTo(.395, 2.535);
  pedestal.bezierCurveTo(.28, 2.564, .234, 2.615, .225, 2.716);
  pedestal.lineTo(.214, 2.842);
  pedestal.lineTo(-.218, 2.842);
  pedestal.lineTo(-.230, 2.682);
  pedestal.bezierCurveTo(-.239, 2.614, -.288, 2.562, -.395, 2.535);
  pedestal.closePath();
  extrudedAxially(staticBody, pedestal, .588, M.enamel, -.039);

  const housing = new T.Shape();
  housing.moveTo(-.135, 2.674);
  housing.quadraticCurveTo(-.227, 2.674, -.230, 2.761);
  housing.lineTo(-.230, 2.935);
  housing.quadraticCurveTo(-.227, 3.039, -.132, 3.039);
  housing.lineTo(.126, 3.039);
  housing.quadraticCurveTo(.225, 3.039, .225, 2.935);
  housing.lineTo(.225, 2.772);
  housing.quadraticCurveTo(.225, 2.674, .133, 2.674);
  housing.closePath();
  const bore = new T.Path();
  bore.absarc(0, C.center, .104, 0, Math.PI * 2, true);
  housing.holes.push(bore);
  extrudedAxially(staticBody, housing, .775, M.enamel, -.119);
  ring(staticBody, .110, .007, M.darkSteel, -.121, C.center, 0, 'x');
  annularFlange(unit, .652, .047, .102, .079, M.darkSteel).position.y = C.center;
  cylinder(staticBody, .057, .107, M.steel, .721, C.center, 0, 'x');
  for (const [x, y] of [[.025, 2.686], [.251, 2.650]]) {
    cylinder(staticBody, .037, .016, M.darkSteel, x, y, .228, 'z', undefined, 24);
    cylinder(staticBody, .031, .012, M.inset, x, y, .235, 'z', undefined, 24);
  }
  bolt(staticBody, .348, 3.039, .035, 'y', .013);
  for (const z of [-.338, .337]) {
    box(staticBody, .021, .089, .120, M.darkSteel, -.081, 2.408, z, .007);
    cylinder(staticBody, .011, .010, M.steel, -.094, 2.419, z + .025, 'x', undefined, 12);
    cylinder(staticBody, .011, .010, M.steel, -.094, 2.419, z - .026, 'x', undefined, 12);
  }
  cylinder(staticBody, .014, .143, M.darkSteel, -.106, 2.442, .315, 'x', undefined, 16);
  cylinder(staticBody, .023, .033, M.steel, -.186, 2.442, .315, 'x', undefined, 6);
  cylinder(staticBody, .016, .008, M.inset, .381, 2.490, .417, 'z', undefined, 14);
  batch(staticBody);

  const wheelTail = wheel(unit, .780, C.center, 0, .253, 'q', 'Tailstock quill handwheel', true, 'x');
  const leverA = tailstockLever(unit, .086, 2.940, -.214, [.102, .238, -.086], 'qlock', 'Quill lock');
  const leverB = tailstockLever(unit, .421, 2.932, -.219, [.169, .324, -.146], 'tlock', 'Tailstock clamp');
  const quill = group(unit);
  cylinder(quill, .0955, .887, M.chrome, -.0915, C.center, 0, 'x', undefined, 64);
  ring(quill, .092, .0030, M.darkSteel, -.529, C.center, 0, 'x');
  tailstockRuler(quill);
  const center = group(unit);
  const live = group(center, -.822, C.center, 0);
  live.rotation.y = Math.PI / 2;
  turned(live, [[0, 0], [.092, .056], [.113, .060], [.122, .091],
    [.135, .110], [.165, .116], [.245, .116], [.254, .106],
    [.275, .095], [.286, .072], [.308, .072], [.308, 0]], M.chrome);
  cylinder(live, .117, .034, M.black, 0, 0, .206, 'z', undefined, 56);
  ring(live, .114, .0035, M.steel, 0, 0, .158);
  ring(live, .103, .0035, M.darkSteel, 0, 0, .265);
  batch(live);
  const drills = {};
  for (const [id, tool] of Object.entries(TOOLS)) {
    if (tool.type !== 'drill') continue;
    const drill = group(unit);
    cylinder(drill, .126, .144, M.black, -.595, C.center, 0, 'x', .062, 28);
    for (const x of [-.647, -.562]) ring(drill, .102, .008, M.steel, x, C.center, 0, 'x');
    const r = tool.diameter * C.scale / 2;
    cylinder(drill, r, .158, M.chrome, -.728, C.center, 0, 'x');
    cylinder(drill, r, .032, M.steel, -.806, C.center, 0, 'x', 0);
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
  const instruction = canvasTex(768, 276, (c, w, h) => {
    c.fillStyle = '#1b1d1d';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#dedbd0';
    c.lineWidth = 5;
    c.strokeRect(17, 17, w - 34, h - 34);
    c.beginPath();
    c.moveTo(112, 57); c.lineTo(48, 198); c.lineTo(176, 198); c.closePath();
    c.moveTo(112, 105); c.lineTo(112, 152); c.stroke();
    c.beginPath(); c.arc(112, 172, 3.5, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(222, 114); c.lineTo(371, 114); c.lineTo(371, 68); c.lineTo(532, 68);
    c.lineTo(532, 103); c.lineTo(607, 103); c.lineTo(607, 180); c.lineTo(534, 180);
    c.lineTo(534, 211); c.lineTo(367, 211); c.lineTo(367, 160); c.lineTo(222, 160); c.closePath();
    c.moveTo(643, 89); c.lineTo(698, 89); c.lineTo(698, 184); c.lineTo(643, 184); c.closePath();
    c.moveTo(252, 55); c.lineTo(303, 100); c.moveTo(302, 56); c.lineTo(250, 100);
    c.stroke();
  });
  decal(unit, .244, .090, instruction, .423, 2.675, .239, -.16);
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
    rotating.guard.rotation.x = lerp(rotating.guard.rotation.x, sim.guard ? 0 : -guardArc.sweep, smooth);
    rotating.chuck.rotation.x = sim.angle % (Math.PI * 2);
    const count = sim.chuck === 'three' ? 3 : 4;
    rotating.sleeves.three.visible = count === 3;
    rotating.sleeves.four.visible = count === 4;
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
    tail.wheelTail.rotation.z = -sim.position.q * 2 * Math.PI / 2.54;
    tail.leverA.rotation.z = lerp(tail.leverA.rotation.z, sim.quillLocked ? -.37 : .12, smooth);
    tail.leverB.rotation.z = lerp(tail.leverB.rotation.z, sim.tailLocked ? -.28 : .17, smooth);
    steady.visible = sim.steady;
    steady.position.x = C.chuck + (sim.stock?.span || 150) * C.scale * .73;
    dro.update(sim);
  };
  return { update, dro, chart: head.chart, speedChart: head.speedChart, dial: carriage.dial,
    guard: rotating.guard, carriage: carriage.carriage, tail: tail.unit };
}
