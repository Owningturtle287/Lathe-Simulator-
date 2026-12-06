import { Lathe, clamp } from './simulation.js';
import { BED, GEARBOX, MATERIALS, TOOLS } from './machine-data.js';
import { icon, layout } from './interface.js';
import { createScene } from './scene.js';
import { partGeometry } from './stock-view.js';
import { C } from './lathe-model.js';
import './style.css';

const sim = new Lathe();
const root = document.getElementById('app');
root.innerHTML = layout();
const val = id => document.getElementById(id).value;
const el = id => document.getElementById(id);
const all = selector => [...root.querySelectorAll(selector)];
const txt = (id, value) => {
  const item = el(id);
  if (item.textContent !== value) item.textContent = value;
};
let scene;
let station = 'machine';
let tab = 'machine';
let currentPartList = '';
let gearboxSignature = '';
let toastTimer;
let lastTick = 0;
let selectedMessage = '';
let gesture = null;
let audio;
let motorOsc;
let motorGain;
let cutNoise;
let cutGain;
let muted = false;
const settingsKey = 'm300-workshop-v1';
const dock = el('dock');
const sheet = el('dock-sheet');
const wheelSticks = el('wheel-sticks');
const stickPads = Object.fromEntries(all('[data-wheel]').map(stick => [stick.dataset.wheel, stick.querySelector('.stick-pad')]));
const floating = el('float-dro');
const readout = el('remote-dro-body');
const cameraMenu = el('camera-views');
const sectionTabs = el('section-tabs');
const selectedGroups = new Map();
const stockTag = el('anchor-stock');
const toolsTag = el('anchor-tools');
const chosen = new Map(all('button[data-action]').map(button => [button.dataset.action, button]));
const panels = all('[data-panel]');
const displays = Object.fromEntries(['x', 'z'].map(axis => [axis, all('[data-dro="' + axis + '"]')]));

try {
  const saved = JSON.parse(localStorage.getItem(settingsKey) || '{}');
  sim.parts = Array.isArray(saved.parts) ? saved.parts.filter(p =>
    p?.profile?.outer?.length && Object.hasOwn(MATERIALS, p.profile.material) &&
    (!p.profile.edges || p.profile.edges.length === p.profile.outer.length + 1)) : [];
  if (saved.bed === BED.limit25) sim.bed = saved.bed;
  if (saved.units === 'mm') sim.units = 'mm';
  muted = saved.muted === true;
  el('bed-length').value = String(sim.bed);
  el('dro-units').value = sim.units;
} catch {
  // Storage can be unavailable in private browsing or on a restricted device.
}

const persist = () => {
  try { localStorage.setItem(settingsKey, JSON.stringify({ parts: sim.parts.slice(0, 30), bed: sim.bed, units: sim.units, muted })); }
  catch { /* The current workshop remains usable for this session. */ }
};

function status(message) {
  if (!message) return;
  const toast = el('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4100);
}

function result(ok, success = '') {
  status(ok ? success : sim.message);
  if (sim.message) selectedMessage = sim.message;
  update(performance.now(), true);
  return ok;
}

function active(name, value) {
  for (const item of all('button[data-action="' + name + '"]')) {
    item.classList.toggle('active', value);
    item.setAttribute('aria-pressed', String(value));
  }
}

function setDockCollapsed(collapsed, settings = false) {
  const hands = !collapsed && station === 'machine' && tab === 'slides';
  dock.classList.toggle('collapsed', collapsed);
  sheet.hidden = collapsed || (hands && !settings);
  wheelSticks.hidden = !hands || settings;
  releaseWheel();
  if (!collapsed && !sheet.hidden) setCameraMenu(false);
  const toggle = chosen.get('collapse');
  const label = hands && sheet.hidden ? 'Handwheel settings' : sheet.hidden ? 'Expand controls' : 'Collapse controls';
  toggle.setAttribute('aria-expanded', String(!sheet.hidden));
  toggle.setAttribute('aria-label', label);
  toggle.title = label;
}

function closeSheet() {
  setDockCollapsed(station !== 'machine' || tab !== 'slides' || dock.classList.contains('collapsed'));
}

function selectGroup(key) {
  const name = station === 'machine' ? tab : station;
  const groups = [...panels.find(panel => panel.dataset.panel === name).children];
  const selected = key || selectedGroups.get(name) || groups[0].dataset.group;
  selectedGroups.set(name, selected);
  el('wheel-settings').hidden = !['jog', 'auxiliary'].includes(selected);
  if (sectionTabs.dataset.panel !== name) {
    sectionTabs.dataset.panel = name;
    sectionTabs.replaceChildren(...groups.map(group => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'section-tab';
      button.dataset.action = 'section:' + group.dataset.group;
      button.textContent = group.querySelector('h3').textContent;
      return button;
    }));
  }
  for (const [index, group] of groups.entries()) {
    const current = group.dataset.group === selected;
    group.hidden = !current;
    sectionTabs.children[index].setAttribute('aria-pressed', String(current));
  }
  el('dock-scroll').scrollTop = 0;
}

function setCameraMenu(open) {
  cameraMenu.hidden = !open;
  chosen.get('camera-menu').setAttribute('aria-expanded', String(open));
  if (open) closeSheet();
}

function setRemoteReadout(open) {
  readout.hidden = !open;
  chosen.get('remote-dro').setAttribute('aria-expanded', String(open));
}

function selectStation(next, camera = true) {
  station = next;
  for (const btn of all('.destination')) {
    const selected = btn.dataset.action === next;
    btn.classList.toggle('selected', selected);
    if (selected) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
  }
  panels.forEach(panel => { panel.hidden = panel.dataset.panel !== (next === 'machine' ? tab : next); });
  for (const name of ['machine', 'slides', 'setup']) active('tab:' + name, next === 'machine' && tab === name);
  selectGroup();
  scene?.drawer(next === 'tools');
  if (camera) {
    setCameraMenu(false);
    selectView(next === 'machine' ? 'workshop' : next);
  }
  setDockCollapsed(next === 'machine' && camera);
}

function selectTab(next) {
  tab = next;
  selectStation('machine', false);
}

function selectView(next) {
  scene?.focus(next);
  active('view:top', next === 'top');
  for (const control of all('.camera-button')) control.classList.toggle('active', control.dataset.action === 'view:' + next);
}

function fieldOptions(range, mode, current) {
  const matches = GEARBOX[range].filter(o => o.mode === mode);
  const options = entries => entries.map(o => {
    let label;
    if (o.mode === 'thread') label = o.value + (o.unit === 'TPI' ? ' TPI' : ' mm');
    else label = sim.units === 'mm' ? Number(o.mm.toPrecision(2)) + ' mm/rev' : o.value.toFixed(4).replace(/0+$/, '') + ' in/rev';
    return '<option value="' + o.code + '"' + (o.code === current ? ' selected' : '') + '>' + label + ' · ' + o.code + '</option>';
  }).join('');
  const items = mode === 'thread' ?
    '<optgroup label="Inch threads (TPI)">' + options(matches.filter(o => o.unit === 'TPI')) + '</optgroup>' +
    '<optgroup label="Metric threads (mm pitch)">' + options(matches.filter(o => o.unit === 'mm pitch')) + '</optgroup>' :
    options(matches);
  return '<option value=""' + (!matches.some(o => o.code === current) ? ' selected' : '') + '>Select ' + (mode === 'thread' ? 'pitch' : 'feed') + '</option>' + items;
}

function updateData() {
  const signature = [sim.gearSet, sim.selectors, sim.units].join('-');
  if (signature === gearboxSignature) return;
  gearboxSignature = signature;
  el('feed-choice').innerHTML = fieldOptions(sim.gearSet, 'feed', sim.gear?.code);
  el('thread-choice').innerHTML = fieldOptions(sim.gearSet, 'thread', sim.gear?.code);
  el('gear-set').value = sim.gearSet;
  for (const [index, id] of ['gear-a', 'gear-r', 'gear-n', 'gear-w'].entries()) el(id).value = sim.selectors[index];
}

const millimeters = new Intl.NumberFormat('en-US', { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 5 });
function sizes(value) {
  return 'Ø ' + millimeters.format(value.diameter) + ' × ' + millimeters.format(value.length) + ' mm';
}

function turnedSize(value) {
  return value.minimumExposedDiameter < value.diameter - 1e-8 ?
    ' · Min. exposed Ø ' + millimeters.format(value.minimumExposedDiameter) + ' mm' : '';
}

function refreshPartList() {
  const key = sim.parts.map(p => p.id).join(',');
  if (key === currentPartList) return;
  currentPartList = key;
  const list = el('part-list');
  list.replaceChildren();
  txt('part-count', String(sim.parts.length));
  if (!sim.parts.length) {
    const node = document.createElement('p');
    node.className = 'quiet';
    node.textContent = 'Finished workpieces will appear here.';
    list.append(node);
    return;
  }
  for (const part of sim.parts.slice(0, 30)) {
    const node = document.createElement('article');
    node.className = 'stored-part';
    const mark = document.createElement('span');
    mark.innerHTML = icon('part', 17);
    const copy = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = part.name;
    const detail = document.createElement('small');
    detail.textContent = sizes(part) + turnedSize(part) + (part.bore > .01 ? ' · Ø' + millimeters.format(part.bore) + ' bore' : '');
    copy.append(name, detail);
    const download = document.createElement('button');
    download.type = 'button';
    download.className = 'small-icon';
    download.title = 'Export STL';
    download.setAttribute('aria-label', 'Export ' + part.name + ' as STL');
    download.innerHTML = icon('down', 16);
    download.dataset.action = 'download:' + part.id;
    node.append(mark, copy, download);
    list.append(node);
  }
  persist();
}

function update(now, force = false) {
  if (!force && now - lastTick < 78) return;
  lastTick = now;
  const actual = Math.round(Math.abs(sim.rpm));
  txt('actual-rpm', String(actual).padStart(3, '0'));
  txt('header-status', sim.emergency ? 'Emergency stop' : !sim.power ? 'Isolator off' : actual ? 'Spindle running' : 'Machine ready');
  txt('spindle-status', sim.emergency ? 'E-STOP' : actual ? sim.rpm < 0 ? 'REVERSE' : 'FORWARD' : 'STOPPED');
  root.classList.toggle('estopped', sim.emergency);
  root.classList.toggle('running', actual > 0);
  txt('emergency-label', sim.emergency ? 'Reset stop' : 'E-Stop');
  txt('guard-text', sim.guard ? 'Closed' : 'Open');
  txt('chuck-text', sim.chuckClosed ? 'Clamped' : 'Open');
  txt('coolant-text', sim.coolant ? 'On' : 'Off');
  txt('power-text', sim.power ? 'On' : 'Off');
  txt('thread-dial', sim.threadMarks ? sim.threadDial + ' / ' + sim.threadMarks.join('·') : String(sim.threadDial));
  txt('tool-status', TOOLS[sim.tool].name + (sim.attachment === 'drill' ? ' · ' + TOOLS[sim.tailTool].diameter + ' mm drill' : ''));
  txt('load-value', Math.round(sim.load * 100) + '%');
  el('load-bar').style.width = (sim.load * 100).toFixed(1) + '%';
  el('rpm-choice').value = sim.range.join(',');
  for (const command of [-1, 0, 1]) active('spin:' + command, sim.command === command);
  for (const axis of ['z', 'x']) active('feed-axis:' + axis, sim.feedAxis === axis);
  active('feed', sim.feed);
  active('thread', sim.halfNut || sim.threadArmed);
  active('guard', !sim.guard);
  active('chuck', !sim.chuckClosed);
  active('coolant', sim.coolant);
  chosen.get('feed').textContent = sim.feed ? 'Disengage feed' : 'Engage feed';
  chosen.get('thread').textContent = sim.halfNut ? 'Release half nut' : sim.threadArmed ? 'Waiting for dial · Cancel' : 'Engage half nut';
  chosen.get('feed-direction:-1').textContent = sim.feedDirection === -1 ?
    (sim.feedAxis === 'z' ? '← Toward chuck' : '← Infeed') : (sim.feedAxis === 'z' ? '→ Away from chuck' : '→ Outfeed');
  for (const [axis, property] of Object.entries({ x: 'crossLocked', z: 'carriageLocked', q: 'quillLocked', t: 'tailLocked', c: 'topLocked' })) {
    active('lock:' + axis, sim[property]);
    chosen.get('lock:' + axis).textContent = sim[property] ? 'Unlock' : 'Lock';
  }
  for (const item of all('[data-axis-value]')) item.textContent = millimeters.format(sim.position[item.dataset.axisValue]);
  txt('wheel-step', sim.units === 'in' ? 'TAP 0.0002 IN' : 'TAP 0.005 MM');
  for (const [key, tool] of Object.entries(TOOLS)) active('tool:' + key, tool.type === 'drill' ? sim.attachment === 'drill' && sim.tailTool === key : sim.tool === key);
  for (const key of ['center', 'drill', 'empty', 'steady', 'three', 'four']) active('attach:' + key, key === 'steady' ? sim.steady : key === sim.attachment || key === sim.chuck);
  const reading = sim.readings();
  for (const axis of ['x', 'z']) for (const display of displays[axis]) {
    display.textContent = sim.power ? reading[axis].toFixed(sim.units === 'in' ? 4 : 3) : '—';
  }
  for (const entry of all('[data-readout-mode]')) entry.textContent = (sim.units === 'in' ? 'IN' : 'MM') + ' · ' + (sim.diameterMode ? 'DIA' : 'RAD') + (sim.incremental ? ' · INC' : '');
  for (const entry of all('[data-readout-tool]')) entry.textContent = 'TOOL ' + String(sim.activeTool).padStart(2, '0');
  if (document.activeElement !== el('dro-tool')) el('dro-tool').value = sim.activeTool;
  const measure = sim.inspect();
  const touching = measure && sim.tip.z >= 0 && sim.tip.z < measure.exposed;
  txt('instant-measure', touching ? 'Ø ' + millimeters.format(measure.localDiameter) + ' mm' : '—');
  if (station === 'stock' || force) {
    txt('work-material', measure ? MATERIALS[sim.stock.material].name.toUpperCase() : 'EMPTY');
    txt('work-size', measure ? sizes(measure) + turnedSize(measure) + (measure.bore > .02 ? ' · Ø' + millimeters.format(measure.bore) + ' bore' : '') : 'No workpiece mounted');
  }
  if (!el('part-list').hasChildNodes()) currentPartList = 'initial';
  refreshPartList();
  updateData();
  updateAudio(actual);
  if (sim.message && selectedMessage !== sim.message) {
    selectedMessage = sim.message;
    status(sim.message);
  }
}

function updateAnchors(data) {
  if (data.visible && !readout.hidden) setRemoteReadout(false);
  floating.hidden = data.visible;
  const mode = scene?.activeView();
  for (const [item, point] of [[stockTag, data.stock], [toolsTag, data.tools]]) {
    item.hidden = mode !== 'workshop' || !point.cell;
    if (!item.hidden) {
      item.style.setProperty('--anchor-x', Math.round(point.x) + 'px');
      item.style.setProperty('--anchor-y', Math.round(point.y) + 'px');
    }
  }
}

function hover(message, x, y) {
  const tip = el('scene-tooltip');
  tip.hidden = !message;
  if (!message) return;
  const bounds = el('viewport').getBoundingClientRect();
  tip.style.left = Math.min(x - bounds.left + 12, bounds.width - 132) + 'px';
  tip.style.top = Math.min(y - bounds.top + 14, bounds.height - 51) + 'px';
  tip.textContent = message;
}

async function wakeAudio() {
  if (muted || audio) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    audio = new Audio();
    motorOsc = audio.createOscillator();
    motorOsc.type = 'triangle';
    motorGain = audio.createGain(); motorGain.gain.value = 0;
    const filter = audio.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 415;
    motorOsc.connect(filter).connect(motorGain).connect(audio.destination);
    motorOsc.start();
    cutNoise = audio.createBufferSource();
    const buffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    cutNoise.buffer = buffer; cutNoise.loop = true;
    const cutFilter = audio.createBiquadFilter(); cutFilter.type = 'bandpass'; cutFilter.frequency.value = 935;
    cutGain = audio.createGain(); cutGain.gain.value = 0;
    cutNoise.connect(cutFilter).connect(cutGain).connect(audio.destination);
    cutNoise.start();
    await audio.resume();
  } catch { /* The simulator does not require audio. */ }
}

function updateAudio(actual) {
  if (!audio || !cutGain || !motorGain) return;
  const at = audio.currentTime;
  motorOsc.frequency.setTargetAtTime(42 + actual * .075, at, .065);
  motorGain.gain.setTargetAtTime(muted || actual < 5 || document.hidden ? 0 : .022 + actual * .000009, at, .09);
  cutGain.gain.setTargetAtTime(muted || document.hidden ? 0 : sim.load * .071 + (sim.coolant ? .009 : 0), at, .10);
}

function exportPart(id) {
  const part = sim.parts.find(p => p.id === id);
  if (!part) return;
  const g = partGeometry(part.profile, .82);
  const pos = g.attributes.position;
  const triangles = g.index.array;
  const bytes = new ArrayBuffer(84 + triangles.length / 3 * 50);
  const view = new DataView(bytes);
  let count = 0;
  for (let i = 0; i < triangles.length; i += 3) {
    const coords = i => [pos.getX(i) / C.scale, pos.getY(i) / C.scale, pos.getZ(i) / C.scale];
    const [a, b, c] = [coords(triangles[i]), coords(triangles[i + 1]), coords(triangles[i + 2])];
    const v = b.map((x, j) => x - a[j]); const w = c.map((x, j) => x - a[j]);
    const norm = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]];
    const n = Math.hypot(...norm);
    if (n < 1e-7) continue;
    const px = 84 + count++ * 50;
    [...norm.map(v => v / n), ...a, ...b, ...c].forEach((value, j) => view.setFloat32(px + j * 4, value, true));
  }
  view.setUint32(80, count, true);
  const stl = bytes.slice(0, 84 + count * 50);
  g.dispose();
  const name = part.name.replace(/[^a-z0-9._-]/gi, '-').slice(0, 48) || 'lathe-part';
  if (window.LatheFiles) {
    const data = new Uint8Array(stl);
    let raw = '';
    for (let i = 0; i < data.length; i += 32768) raw += String.fromCharCode(...data.subarray(i, i + 32768));
    window.LatheFiles.saveStl(name + '.stl', btoa(raw));
  } else {
    const blob = new Blob([stl], { type: 'model/stl' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name + '.stl';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  status('STL exported in millimeters.');
}

function doAction(action) {
  const [type, a, b] = action.split(':');
  if (['machine', 'stock', 'tools'].includes(type)) return selectStation(type);
  if (type === 'view' || type === 'focus') {
    setRemoteReadout(false);
    setCameraMenu(false);
    if (a === 'top') closeSheet();
    if (['chart', 'speed-chart', 'thread-dial'].includes(a)) setDockCollapsed(true);
    return selectView(a);
  }
  if (type === 'remote-dro') return setRemoteReadout(readout.hidden);
  if (type === 'camera-menu') return setCameraMenu(cameraMenu.hidden);
  if (type === 'section') return selectGroup(a);
  if (type === 'tab') {
    if (station === 'machine' && tab === a && !dock.classList.contains('collapsed')) return setDockCollapsed(true);
    return selectTab(a);
  }
  if (type === 'collapse') {
    if (!sheet.hidden) return closeSheet();
    return setDockCollapsed(false, !wheelSticks.hidden);
  }
  if (type === 'help') return el('guide').showModal();
  if (type === 'close-help') return el('guide').close();
  if (type === 'show-speed' || type === 'speed' || type === 'spindle') {
    selectTab('machine');
    return selectGroup('spindle');
  }
  if (type === 'gearbox' || type === 'dro') {
    selectTab('setup');
    return selectGroup(type === 'dro' ? 'dro-settings' : 'gears');
  }
  if (['x', 'z', 'c', 'q', 'tailstock'].includes(type)) {
    selectTab('slides');
    if (type === 'q' || type === 'tailstock') {
      selectGroup('auxiliary');
      setDockCollapsed(false, true);
    }
    return;
  }
  if (type === 'tlock' || type === 'qlock') return result(sim.setLocked(type[0], type[0] === 't' ? !sim.tailLocked : !sim.quillLocked));
  if (type === 'lock') {
    const lookup = { x: 'crossLocked', z: 'carriageLocked', c: 'topLocked', t: 'tailLocked', q: 'quillLocked' };
    return result(sim.setLocked(a, !sim[lookup[a]]));
  }
  if (type === 'jog') return result(sim.stepWheel(a, Number(b)));
  if (type === 'spin') {
    if (a === '0') releaseWheel();
    void wakeAudio();
    return result(sim.spindle(Number(a)));
  }
  if (type === 'brake') {
    releaseWheel();
    sim.halt();
    sim.rpm = 0;
    return result(true, 'Foot brake applied.');
  }
  if (type === 'emergency') {
    releaseWheel();
    if (sim.emergency) sim.emergency = false;
    else {
      sim.halt(true);
      sim.coolant = false;
    }
    return result(true, sim.emergency ? 'Emergency stop latched.' : 'Emergency stop released.');
  }
  if (type === 'power') { releaseWheel(); sim.setPower(!sim.power); return result(true); }
  if (type === 'guard') return result(sim.setGuard(!sim.guard));
  if (type === 'chuck') return result(sim.setChuck(!sim.chuckClosed));
  if (type === 'coolant') {
    if (!sim.power || sim.emergency) return result(sim.say('Restore machine power to use coolant.'));
    sim.coolant = !sim.coolant;
    return result(true);
  }
  if (type === 'feed-axis' || type === 'feed-axis-switch' || type === 'feed-direction') {
    if (sim.feed || sim.halfNut || sim.threadArmed) return result(sim.say('Disengage feed or threading before changing direction or axis.'));
    if (type === 'feed-axis') sim.feedAxis = a;
    else if (type === 'feed-axis-switch') sim.feedAxis = sim.feedAxis === 'z' ? 'x' : 'z';
    else sim.feedDirection *= -1;
    return result(true);
  }
  if (type === 'feed' || type === 'thread') return result(sim.toggleFeed(type === 'thread'));
  if (type === 'tool') return result(sim.setTool(a), TOOLS[a].name + ' fitted.');
  if (type === 'attach') return result(sim.mountAttachment(a), a === 'steady' ? sim.steady ? 'Steady rest fitted.' : 'Steady rest removed.' : 'Attachment updated.');
  if (type === 'zero') { sim.zero(a); return result(true); }
  if (type === 'download') return exportPart(a);
  if (type === 'sound') {
    muted = !muted;
    if (!muted) void wakeAudio();
    persist();
    status(muted ? 'Workshop sound muted.' : 'Workshop sound enabled.');
  }
}

root.addEventListener('click', e => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  if (btn.dataset.action.startsWith('jog:') && e.detail > 0) return;
  doAction(btn.dataset.action);
});

function holdWheel(id, axis, direction) {
  if (gesture) return false;
  const press = { id, axis, direction, held: false };
  press.timer = setTimeout(() => {
    press.held = true;
    result(sim.beginJog(axis, direction, Number(val('jog-rate'))));
  }, 240);
  gesture = press;
  return true;
}

function stickDirection(axis) {
  if (axis === 'z') return [1, 0];
  if (axis === 'x') return [0, 1];
  const angle = sim.compound * Math.PI / 180;
  return [-Math.cos(angle), -Math.sin(angle)];
}

function paintStick(press, fraction) {
  const { pad, direction, reach } = press;
  pad.style.setProperty('--stick-x', fraction * reach * direction[0] + 'px');
  pad.style.setProperty('--stick-y', fraction * reach * direction[1] + 'px');
  const value = Math.round(fraction * 100);
  pad.setAttribute('aria-valuenow', value);
  pad.setAttribute('aria-valuetext', value === 0 ? 'Centered' : Math.abs(value) + '% ' + (value < 0 ? 'negative' : 'positive'));
}

function stickOffset(press, e) {
  const [dx, dy] = press.direction;
  return clamp(((e.clientX - press.cx) * dx + (e.clientY - press.cy) * dy) / press.reach, -1, 1);
}

function releaseWheel(tap = false) {
  if (!gesture) return;
  const press = gesture;
  gesture = null;
  if (press.pad) {
    const { axis, pad, dragged, tapDirection, id } = press;
    if (sim.jog.axis === axis) sim.jog.axis = null;
    delete pad.dataset.dragging;
    paintStick(press, 0);
    if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    if (tap && !dragged && tapDirection) result(sim.stepWheel(axis, tapDirection));
  } else {
    clearTimeout(press.timer);
    if (press.held) sim.jog.axis = null;
    else if (tap) result(sim.stepWheel(press.axis, press.direction));
  }
}

root.addEventListener('pointerdown', e => {
  if (!readout.hidden && !floating.contains(e.target)) setRemoteReadout(false);
  if (!cameraMenu.hidden && !el('camera-menu').contains(e.target)) setCameraMenu(false);
  if (!sheet.hidden && !dock.contains(e.target) && !floating.contains(e.target)) closeSheet();
  if (e.button !== 0) return;
  const pad = e.target.closest('.stick-pad');
  if (pad) {
    if (gesture) return;
    const axis = pad.parentElement.dataset.wheel;
    const rect = pad.getBoundingClientRect();
    const press = {
      id: e.pointerId, pad, axis, direction: stickDirection(axis),
      cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, reach: rect.width * .265,
      startX: e.clientX, startY: e.clientY, dragged: false, blocked: false,
    };
    const offset = stickOffset(press, e);
    press.tapDirection = Math.abs(offset) > .50 ? Math.sign(offset) : 0;
    gesture = press;
    pad.setPointerCapture(e.pointerId);
    return;
  }
  const btn = e.target.closest('.jog');
  if (!btn) return;
  const [, axis, direction] = btn.dataset.action.split(':');
  if (holdWheel(e.pointerId, axis, Number(direction))) btn.setPointerCapture(e.pointerId);
});

root.addEventListener('pointermove', e => {
  const press = gesture;
  if (!press?.pad || press.id !== e.pointerId) return;
  if (!press.dragged && Math.hypot(e.clientX - press.startX, e.clientY - press.startY) < 5) return;
  press.dragged = true;
  press.pad.dataset.dragging = '';
  const offset = stickOffset(press, e);
  const magnitude = clamp((Math.abs(offset) - .19) / .81, 0, 1);
  paintStick(press, magnitude ? offset : 0);
  if (!magnitude) {
    if (sim.jog.axis === press.axis) sim.jog.axis = null;
    press.blocked = false;
    return;
  }
  const rate = Number(val('jog-rate')) * magnitude ** 2;
  if (sim.jog.axis === press.axis) {
    sim.jog.direction = Math.sign(offset);
    sim.jog.speed = rate;
  } else if (!press.blocked) {
    press.blocked = !sim.beginJog(press.axis, Math.sign(offset), rate);
    if (press.blocked) result(false);
  }
});

stickPads.x.style.setProperty('--stick-angle', '90deg');
stickPads.x.setAttribute('aria-orientation', 'vertical');
function setCompoundStickAngle() {
  stickPads.c.style.setProperty('--stick-angle', (sim.compound + 180) + 'deg');
}
setCompoundStickAngle();

for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  root.addEventListener(event, e => {
    if (e.pointerId === gesture?.id) releaseWheel(event === 'pointerup');
  });
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !readout.hidden) {
    setRemoteReadout(false);
    chosen.get('remote-dro').focus();
    return;
  }
  if (e.key === 'Escape' && !cameraMenu.hidden) {
    setCameraMenu(false);
    chosen.get('camera-menu').focus();
    return;
  }
  if (e.key === 'Escape' && !sheet.hidden) {
    closeSheet();
    chosen.get('collapse').focus();
    return;
  }
  if (e.key === 'Escape' && !wheelSticks.hidden) {
    setDockCollapsed(true);
    chosen.get('tab:slides').focus();
    return;
  }
  if (e.target.matches?.('input,textarea,select,button') || el('guide').open || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  const item = { arrowleft: ['z', -1], arrowright: ['z', 1], arrowup: ['x', -1], arrowdown: ['x', 1] }[key];
  if (key === ' ') { e.preventDefault(); releaseWheel(); sim.halt(); update(performance.now(), true); }
  if (['w', 'a', 's', 'd'].includes(key)) { e.preventDefault(); scene?.movement(key, true); }
  if (item) {
    const wheel = e.target.closest?.('[data-wheel]')?.dataset.wheel;
    e.preventDefault();
    if (e.repeat) return;
    if (!wheel) holdWheel(e.code, ...item);
    else {
      const projection = stickDirection(wheel)[item[0] === 'z' ? 0 : 1] * item[1];
      if (Math.abs(projection) > .0001) holdWheel(e.code, wheel, Math.sign(projection));
    }
  }
});
document.addEventListener('keyup', e => {
  if (e.code === gesture?.id) releaseWheel(true);
  scene?.movement(e.key.toLowerCase(), false);
});
window.addEventListener('blur', () => {
  releaseWheel();
  sim.jog.axis = null;
  for (const key of ['w', 'a', 's', 'd']) scene?.movement(key, false);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseWheel();
});

el('rpm-choice').addEventListener('change', e => result(sim.setSpeed(...e.target.value.split(',').map(Number))));
for (const [id, mode] of [['feed-choice', 'feed'], ['thread-choice', 'thread']]) {
  el(id).addEventListener('change', e => {
    const code = e.target.value;
    if (!code) return;
    const chosen = GEARBOX[sim.gearSet].find(o => o.code === code && o.mode === mode);
    gearboxSignature = '';
    result(Boolean(chosen) && sim.setGear(sim.gearSet, code));
  });
}
for (const id of ['gear-set', 'gear-a', 'gear-r', 'gear-n', 'gear-w']) el(id).addEventListener('change', () => {
  gearboxSignature = '';
  result(sim.setGear(val('gear-set'), ['gear-a', 'gear-r', 'gear-n', 'gear-w'].map(val).join('')));
});
el('compound-angle').addEventListener('change', e => {
  if (!sim.stopped || sim.topLocked) {
    e.target.value = sim.compound;
    return result(sim.say('Stop the spindle and release the compound lock to swivel it.'));
  }
  sim.compound = clamp(Number(e.target.value), -90, 90);
  e.target.value = sim.compound;
  setCompoundStickAngle();
  result(true);
});
el('move-form').addEventListener('submit', e => {
  e.preventDefault();
  result(sim.move(val('move-axis'), Number(val('move-value')), Number(val('jog-rate'))));
});
el('move-axis').addEventListener('change', () => { el('move-value').value = Number(sim.position[val('move-axis')].toFixed(5)); });
el('dro-units').addEventListener('change', e => { sim.units = e.target.value; persist(); result(true); });
el('dro-x').addEventListener('change', e => { sim.diameterMode = e.target.value === 'dia'; result(true); });
el('dro-ref').addEventListener('change', e => {
  sim.incremental = e.target.value === 'inc';
  if (sim.incremental) sim.referenceInc = { ...sim.tip };
  result(true);
});
el('dro-tool').addEventListener('change', e => {
  sim.activeTool = clamp(Math.round(Number(e.target.value)), 1, 99);
  e.target.value = sim.activeTool;
  result(true);
});
el('bed-length').addEventListener('change', e => {
  const next = Number(e.target.value);
  if (!sim.stopped || sim.stock?.length > next - 85) {
    e.target.value = String(sim.bed);
    return result(sim.say('Stop the spindle and unload long stock before changing bed limits.'));
  }
  sim.bed = next;
  persist();
  result(true);
});

let stockUnit = val('stock-units');
function stockBounds() {
  const scale = stockUnit === 'in' ? 25.4 : 1;
  const length = el('stock-length'); const diameter = el('stock-diameter');
  length.min = String(25 / scale); length.max = String((sim.bed - 85) / scale);
  diameter.min = String(5 / scale); diameter.max = String(150 / scale);
}
el('stock-units').addEventListener('change', e => {
  for (const id of ['stock-length', 'stock-diameter']) {
    const input = el(id);
    const converted = Number(input.value) * (stockUnit === 'in' ? 25.4 : 1 / 25.4);
    if (input.value) input.value = Number(converted.toFixed(4));
  }
  stockUnit = e.target.value;
  stockBounds();
});
el('bed-length').addEventListener('change', stockBounds);
el('stock-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!sim.stopped) return result(sim.say('Stop the spindle before mounting stock.'));
  if (sim.stock && sim.removed > 0) return result(sim.say('Unload the current workpiece before mounting fresh stock.'));
  const scale = stockUnit === 'in' ? 25.4 : 1;
  const setup = { material: val('stock-material'), length: Number(val('stock-length')) * scale, diameter: Number(val('stock-diameter')) * scale };
  const previous = { guard: sim.guard, chuckClosed: sim.chuckClosed };
  sim.setGuard(false);
  sim.setChuck(false);
  const done = sim.nextStock(setup);
  sim.setChuck(done || previous.chuckClosed);
  sim.setGuard(done || previous.guard);
  if (result(done, MATERIALS[setup.material].name + ' mounted.')) {
    selectTab('slides');
    selectGroup('jog');
    selectView('cutting');
  }
});
el('store-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!sim.stock || !sim.stopped) return result(sim.say('Stop the spindle with a workpiece mounted to unload.'));
  sim.setGuard(false);
  sim.setChuck(false);
  if (result(sim.savePart(val('part-name')), 'Workpiece stored on the parts table.')) selectGroup('finished');
  el('part-name').value = '';
});

const loading = el('scene-loading');
try {
  scene = createScene(el('viewport'), sim, { pick: doAction, hover, anchors: updateAnchors, tick: update });
  loading.hidden = true;
} catch (error) {
  console.error(error);
  loading.textContent = 'Enable hardware acceleration or use a browser with WebGL 2 to open the 3D workshop.';
  floating.hidden = false;
  let then = performance.now();
  const run = now => {
    sim.integrate((now - then) / 1000);
    then = now;
    update(now);
    requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}
selectStation('machine');
stockBounds();
update(performance.now(), true);
if (import.meta.env.PROD && 'serviceWorker' in navigator && !window.LatheFiles) {
  navigator.serviceWorker.register(new URL('sw.js', document.baseURI)).catch(() => {});
}
