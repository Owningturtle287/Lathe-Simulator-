import * as T from 'three';
import { M, batch, box, contact, cylinder, group, line, random, target, textDecal } from './geometry.js';

function workshopRoom(scene) {
  const root = group(scene);
  box(root, 33, .14, 34, M.floor, 0, -.075, 2, 0);
  for (let i = -2; i <= 2; i++) {
    box(root, .018, .002, 29, M.ceiling, i * 5.5, .001, 1, 0);
    box(root, 30, .002, .015, M.ceiling, 0, .002, i * 5.5 + 2, 0);
  }
  box(root, 31, 11, .28, M.wall, 0, 5.5, -6.3, 0);
  box(root, .27, 11, 26, M.wall, -13.4, 5.5, 4.5, 0);
  box(root, .27, 11, 26, M.wall, 13.4, 5.5, 4.5, 0);
  box(root, 29, .3, 25, M.ceiling, 0, 10.35, 4, 0);
  box(root, 30, .43, .21, M.ceiling, 0, .28, -6.11, .01);
  box(root, 30, .12, .24, M.darkSteel, 0, 3.95, -6.08, .01);
  for (let x = -12.8; x < 13.1; x += .18) box(root, .03, 3.76, .052, M.wallLight, x, 2.02, -6.125, 0);
  for (const x of [-11.9, -8.5, -3.5, 3.5, 8.5, 11.9]) {
    box(root, .24, 9.65, .34, M.wallLight, x, 5, -5.96, .01);
    box(root, .54, .18, .54, M.cabinet, x, .12, -6.02, .01);
  }
  for (const x of [-6, 0, 6]) {
    box(root, 4.3, 2.08, .11, M.ceiling, x, 6.85, -6.08, .04);
    for (const side of [-1, 1]) for (const top of [-1, 1]) {
      box(root, 2.025, .955, .075, M.glass, x + side * 1.04, 6.85 + top * .493, -6.006, .015);
    }
  }
  for (const x of [-8, -3, 3, 8]) {
    box(root, .19, .25, 21, M.wallLight, x, 9.6, 2.7, .01);
    for (const z of [-3.5, 2.5, 8.5]) {
      box(root, .42, .12, 3.7, M.cabinet, x, 8.85, z, .045);
      box(root, .27, .03, 3.49, M.lamp, x, 8.78, z, .013);
      for (const d of [-1.5, 1.5]) cylinder(root, .014, .64, M.darkSteel, x, 9.2, z + d, 'y', .014, 8);
    }
  }
  // Distant shop fixtures give the camera scale as it moves around the lathe.
  for (const x of [-9.8, 8.9]) {
    box(root, 2.2, .15, .91, M.wood, x, 1.42, -4.94, .018);
    for (const end of [-1, 1]) {
      box(root, .1, 1.38, .95, M.cabinet, x + end * .99, .7, -4.94, .012);
      box(root, .78, .65, .42, M.ceiling, x + end * .5, 1.82, -5.24, .015);
    }
    box(root, 2, .82, .1, M.cabinet, x, 1.91, -5.45, .018);
  }
  box(root, .8, 1.05, .2, M.cabinet, -1.1, 1.94, -5.99, .04);
  box(root, .69, .82, .04, M.wallLight, -1.1, 1.97, -5.868, .02);
  cylinder(root, .018, 4.9, M.yellow, -1.25, 4.72, -5.83, 'y', .018, 8);
  box(root, 1.1, .53, .08, M.ceiling, 5.28, 3.33, -6.0, .04);
  batch(root);
  textDecal(root, 'SHOP 06', .99, .36, 5.28, 3.33, -5.95, { color: '#e3e8d7', size: .68 });
}

function makePartsTable(scene) {
  const table = target(group(scene, -5.03, 0, .02), 'stock', 'Parts table');
  contact(scene, -5.03, .02, 3.35, 2.46);
  const staticGroup = group(table);
  for (const x of [-1.01, 1.01]) for (const z of [-.58, .58]) {
    box(staticGroup, .13, 1.48, .13, M.cabinet, x, .75, z, .014);
    box(staticGroup, .26, .067, .25, M.darkSteel, x, .065, z, .018);
  }
  box(staticGroup, 2.19, .125, 1.35, M.wood, 0, 1.48, 0, .025);
  box(staticGroup, 2.12, .034, 1.28, M.wood, 0, 1.565, 0, .012);
  box(staticGroup, 2.12, .135, 1.16, M.cabinet, 0, .40, 0, .02);
  box(staticGroup, 2.08, .11, .045, M.cabinet, 0, 1.38, .685, .01);
  for (const x of [-.55, .53]) {
    box(staticGroup, .94, .055, .81, M.black, x, 1.612, -.015, .025);
    for (const z of [-.42, .40]) box(staticGroup, .94, .077, .035, M.darkSteel, x, 1.651, z, .01);
    for (const offset of [-.478, .478]) box(staticGroup, .033, .077, .82, M.darkSteel, x + offset, 1.651, -.015, .008);
  }
  for (const [idx, radius] of [.068, .09, .055, .081, .06].entries()) {
    const obj = cylinder(staticGroup, radius, .64 - idx * .044, idx === 3 ? M.gold : idx === 4 ? M.darkSteel : M.steel, -.55, 1.64 + radius, -.29 + idx * .15, 'x');
    obj.rotation.y = .064;
  }
  const ruler = box(staticGroup, .53, .018, .07, M.steel, -.49, 1.607, .56, .007);
  ruler.rotation.y = -.132;
  for (const y of [0, .32, .63]) cylinder(staticGroup, .078, .12, M.darkSteel, .44 + y * .63, .58, .04, 'y');
  batch(staticGroup);
  textDecal(table, 'STOCK', .6, .10, -.55, 1.43, .712, { color: '#ece3d1' });
  textDecal(table, 'FINISHED PARTS', .86, .10, .53, 1.43, .712, { color: '#ece3d1' });
  return { anchor: new T.Vector3(-5.03, 1.98, .47), table, finished: group(table, .52, 1.65, -.3) };
}

function makeCabinet(scene) {
  const body = target(group(scene, 4.88, 0, .03), 'tools', 'Tool drawer');
  contact(scene, 4.88, .03, 2.7, 2.2);
  const staticGroup = group(body);
  box(staticGroup, 1.82, 1.47, 1.16, M.burgundy, 0, .916, .012, .039);
  box(staticGroup, 1.89, .135, 1.2, M.black, 0, 1.687, 0, .037);
  box(staticGroup, 1.78, .028, 1.09, M.rubber, 0, 1.758, 0, .024);
  box(staticGroup, 1.63, 1.19, .035, M.inset, 0, .91, .614, .012);
  for (const x of [-.67, .67]) for (const z of [-.42, .42]) {
    box(staticGroup, .21, .13, .13, M.darkSteel, x, .202, z, .02);
    cylinder(staticGroup, .118, .109, M.rubber, x, .109, z, 'x', .118, 20);
    cylinder(staticGroup, .059, .123, M.steel, x, .109, z, 'x', .059, 16);
  }
  const tray = group(staticGroup, .22, 1.8, -.1);
  box(tray, 1.18, .068, .59, M.darkSteel, 0, 0, 0, .031);
  for (const [i, length] of [.42, .48, .27, .34].entries()) {
    const z = -.19 + i * .122;
    cylinder(tray, .035, length, i === 2 ? M.chrome : M.steel, -.025, .076, z, 'x');
    box(tray, .119, .054, .085, i === 1 ? M.gold : M.black, .18, .074, z, .01);
  }
  batch(staticGroup);
  const drawers = [];
  for (let i = 0; i < 5; i++) {
    const drawer = group(body, 0, 1.44 - i * .244, .608);
    box(drawer, 1.62, .213, .088, M.edgeRed, 0, 0, .06, .017);
    box(drawer, 1.48, .035, .049, M.chrome, 0, .062, .132, .009);
    box(drawer, 1.46, .035, .83, M.darkSteel, 0, -.076, -.35, .015);
    for (const x of [-.72, .72]) box(drawer, .033, .116, .815, M.cabinet, x, -.01, -.35, .009);
    if (!i) {
      for (let j = 0; j < 6; j++) {
        box(drawer, .11, .064, .49, M.rubber, -.55 + j * .21, -.035, -.36, .025);
        box(drawer, .072, .071, .36 - (j % 3) * .07, M.steel, -.55 + j * .21, .005, -.36, .006);
        box(drawer, .074, .025, .091, M.gold, -.55 + j * .21, .042, -.23, .005);
      }
    }
    batch(drawer);
    drawers.push(drawer);
  }
  textDecal(body, 'TOOLING', .67, .125, .47, 1.656, .611, { color: '#e5ded2' });
  return { anchor: new T.Vector3(4.88, 2.08, .54), drawers };
}

export function buildWorkshop(scene) {
  workshopRoom(scene);
  const table = makePartsTable(scene);
  const cabinet = makeCabinet(scene);
  const detail = group(scene);
  for (let i = 0; i < 45; i++) {
    const x = random() * 13 - 6;
    const z = random() * 2.5 + 1.1;
    const mark = box(detail, .016 + random() * .036, .002, .024, i % 3 ? M.wall : M.darkSteel, x, .004, z, 0);
    mark.rotation.y = random() * Math.PI;
  }
  line(detail, [[-12.9, 4.32, -5.9], [-4.05, 4.32, -5.9], [-3.92, 4.4, -5.88], [11.8, 4.4, -5.9]], .024, M.darkSteel);
  batch(detail);
  return { table, cabinet };
}
