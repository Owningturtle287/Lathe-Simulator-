import { BED, GEARBOX, MATERIALS, SPEEDS, TOOLS, inchDialMarks } from './machine-data.js';

export const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
export const PROFILE_EPSILON = 1e-8;
const INCH_STEP = .0002;
const METRIC_STEP = .005;
const approach = (value, target, max) => value + clamp(target - value, -max, max);
const physicalSelector = code => /^[ABC][1-8][RST]Y$/.test(code) ? code[0] + code[2] + code[1] + code[3] : code;
const copyProfile = profile => ({
  ...profile,
  outer: [...profile.outer],
  inner: [...profile.inner],
  thread: [...profile.thread],
  ...(profile.edges ? { edges: [...profile.edges] } : {}),
});

export function sectionEdge(profile, index) {
  return profile.edges ? profile.edges[index] : Math.min(profile.span, index * profile.step);
}

function sectionIndex(profile, z) {
  if (!profile.edges) return Math.floor(z / profile.step);
  let low = 0;
  let high = profile.edges.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (profile.edges[mid] <= z) low = mid + 1;
    else high = mid;
  }
  return z < 0 ? -1 : low - 1;
}

function splitSection(profile, z) {
  if (z <= PROFILE_EPSILON || z >= profile.span - PROFILE_EPSILON) return;
  const index = sectionIndex(profile, z);
  if (z - sectionEdge(profile, index) < PROFILE_EPSILON ||
      sectionEdge(profile, index + 1) - z < PROFILE_EPSILON) return;
  profile.edges ??= Array.from({ length: profile.outer.length + 1 }, (_, i) => sectionEdge(profile, i));
  profile.edges.splice(index + 1, 0, z);
  for (const values of [profile.outer, profile.inner, profile.thread]) values.splice(index + 1, 0, values[index]);
}

function mergeFlatSections(profile, start, end) {
  // Preserve the original sampling grid for tapered and curved tool paths.
  for (let i = Math.min(end + 1, profile.outer.length - 1); i > Math.max(0, start - 1); i--) {
    const z = profile.edges[i];
    if (Math.abs(z - Math.round(z / profile.step) * profile.step) < PROFILE_EPSILON) continue;
    if ([profile.outer, profile.inner, profile.thread].every(values => Math.abs(values[i - 1] - values[i]) < PROFILE_EPSILON)) {
      profile.edges.splice(i, 1);
      for (const values of [profile.outer, profile.inner, profile.thread]) values.splice(i, 1);
    }
  }
}

export function lastSection(profile) {
  return profile.outer.findLastIndex((radius, index) => radius > profile.inner[index] + PROFILE_EPSILON);
}

export function newProfile(material, length, diameter, grip = Math.min(32, Math.max(12, diameter * .55), length * .4)) {
  const exposed = length - grip;
  const slices = clamp(Math.ceil(exposed * 2), 120, 1200);
  return {
    material, diameter, length, grip,
    span: exposed, step: exposed / slices,
    outer: Array(slices).fill(diameter / 2),
    inner: Array(slices).fill(0),
    thread: Array(slices).fill(0),
    pitch: 0,
    threadPhase: 0,
    handedness: 1,
  };
}

export function dimensions(profile) {
  const last = lastSection(profile);
  if (last < 0) return { length: profile.grip, exposed: 0, diameter: profile.grip ? profile.diameter : 0, bore: 0 };
  const exposed = sectionEdge(profile, last + 1);
  let smallest = Infinity;
  let largest = profile.grip ? profile.diameter / 2 : 0;
  for (let i = 0; i <= last; i++) {
    if (profile.outer[i] > profile.inner[i] + PROFILE_EPSILON) {
      smallest = Math.min(smallest, profile.outer[i]);
      largest = Math.max(largest, profile.outer[i]);
    }
  }
  return {
    length: profile.grip + exposed,
    exposed,
    diameter: 2 * largest,
    minimumExposedDiameter: 2 * smallest,
    bore: profile.inner[last] * 2,
  };
}

export class Lathe {
  constructor() {
    this.range = [2, 1];
    this.gearSet = 'F';
    this.selectors = 'AR4X';
    this.gear = this.lookupGear();
    this.bed = BED.default;
    this.power = true;
    this.guard = true;
    this.chuckClosed = true;
    this.chuck = 'three';
    this.emergency = false;
    this.command = 0;
    this.rpm = 0;
    this.angle = 0;
    this.feed = false;
    this.halfNut = false;
    this.threadArmed = false;
    this.leadMotion = 0;
    this.feedAxis = 'z';
    this.feedDirection = -1;
    this.coolant = false;
    this.carriageLocked = false;
    this.crossLocked = false;
    this.topLocked = false;
    this.tailLocked = true;
    this.quillLocked = false;
    this.steady = false;
    this.attachment = 'center';
    this.tool = 'turn';
    this.tailTool = 'drill12';
    this.stock = newProfile('aluminum', 150, 50);
    this.position = { z: 124, x: 33, c: 0, t: 340, q: 0 };
    this.compound = 30;
    this.jog = { axis: null, direction: 0, speed: 14 };
    this.target = null;
    this.reference = { x: 0, z: this.stock.span };
    this.offsets = {};
    this.units = 'in';
    this.diameterMode = true;
    this.incremental = false;
    this.referenceInc = { ...this.reference };
    this.activeTool = 1;
    this.parts = [];
    this.changed = 0;
    this.load = 0;
    this.cut = 0;
    this.chips = 0;
    this.chipDepth = 0;
    this.chipContact = null;
    this.cutDistance = 0;
    this.removed = 0;
    this.message = '';
  }

  get selectedRpm() { return SPEEDS[this.range[0]][this.range[1]]; }
  get travelIncrement() { return this.units === 'in' ? INCH_STEP * 25.4 : METRIC_STEP; }
  get stopped() { return this.command === 0 && Math.abs(this.rpm) < .1; }
  get tip() {
    const angle = this.compound * Math.PI / 180;
    return { z: this.position.z - this.position.c * Math.cos(angle), x: this.position.x - this.position.c * Math.sin(angle) };
  }
  get centerSupported() {
    if (!this.stock || !this.tailLocked || this.attachment !== 'center') return false;
    const end = dimensions(this.stock).exposed;
    return Math.abs(this.position.t - this.position.q - end) < 1;
  }
  get dialPosition() { return (this.leadMotion - this.position.z) / 25.4; }
  get threadDial() { return 1 + ((Math.round(this.dialPosition) % 8 + 8) % 8); }
  get threadMarks() { return this.gear?.unit === 'TPI' ? inchDialMarks(this.gear.value) : null; }

  say(message) { this.message = message; return false; }

  halt(emergency = false, keepDrive = false) {
    this.command = 0;
    if (!keepDrive) {
      this.feed = false;
      this.halfNut = false;
    }
    this.threadArmed = false;
    this.target = null;
    this.jog.axis = null;
    if (emergency) this.emergency = true;
  }

  setPower(on) {
    this.power = on;
    if (!on) {
      this.halt();
      this.coolant = false;
    }
  }

  spindle(direction) {
    if (!direction) { this.halt(false, true); return true; }
    if (!this.power || this.emergency) return this.say('Switch on the isolator and release the emergency stop.');
    if (!this.guard) return this.say('Close the chuck guard before starting.');
    if (!this.chuckClosed) return this.say('Clamp the chuck before starting.');
    if (this.command === -direction || (Math.abs(this.rpm) > .1 && Math.sign(this.rpm) !== direction)) {
      return this.say('Stop the spindle before reversing.');
    }
    if (this.gearSet === 'G' && this.selectedRpm > 540) return this.say('Gear set G is limited to 540 rpm.');
    if (this.stock && !this.steady && !this.centerSupported) {
      const length = dimensions(this.stock).exposed;
      if (length > Math.max(100, this.stock.diameter * 4) && this.selectedRpm > 180) {
        return this.say('Fit support for the long overhang or use a slower speed.');
      }
    }
    this.command = direction;
    return true;
  }

  setGuard(closed) {
    if (!closed && !this.stopped) return this.say('Stop the spindle before lifting the guard.');
    this.guard = closed;
    return true;
  }

  setChuck(closed) {
    if (!this.stopped || this.guard) return this.say('Stop the spindle and lift the guard to handle the chuck.');
    this.chuckClosed = closed;
    return true;
  }

  setSpeed(row, column) {
    if (!SPEEDS[row]?.[column]) return false;
    if (!this.stopped) return this.say('Wait for the spindle to stop before shifting the speed gears.');
    this.range = [row, column];
    return true;
  }

  lookupGear() { return GEARBOX[this.gearSet].find(option => physicalSelector(option.code) === this.selectors) || null; }

  setGear(set, code) {
    if (!this.stopped) return this.say('Wait for the spindle to stop before shifting the gearbox.');
    if (this.feed || this.halfNut || this.threadArmed) return this.say('Disengage the feed and half nut before shifting the gearbox.');
    const physicalCode = physicalSelector(code);
    if (!Object.hasOwn(GEARBOX, set) || !/^[ABC][RST][1-8][WXY]$/.test(physicalCode)) return false;
    this.gearSet = set;
    this.selectors = physicalCode;
    this.gear = this.lookupGear();
    return true;
  }

  toggleFeed(thread = false) {
    const lever = thread ? 'halfNut' : 'feed';
    if (thread && this.threadArmed) { this.threadArmed = false; return true; }
    if (this[lever]) { this[lever] = false; return true; }
    if (!this.gear || this.gear.mode !== (thread ? 'thread' : 'feed')) return this.say(thread ? 'Select a thread pitch on the gearbox.' : 'Select a feed rate on the gearbox.');
    if (!this.command) return this.say('Start the spindle to drive the feed.');
    if (thread && TOOLS[this.tool].type !== 'thread') return this.say('Fit the 60° threading tool first.');
    if ((thread || this.feedAxis === 'z') ? this.carriageLocked : this.crossLocked) return this.say('Release the selected axis lock.');
    if (thread && this.stock && this.stock.pitch && Math.abs(this.stock.pitch - this.gear.mm) > .001) {
      return this.say('This stock already has a different thread pitch.');
    }
    this.target = null;
    if (thread && this.threadMarks) {
      this.threadArmed = true;
      this.feed = false;
      return true;
    }
    this[lever] = true;
    this[thread ? 'feed' : 'halfNut'] = false;
    if (thread) this.engageThread();
    return true;
  }

  engageThread() {
    this.threadArmed = false;
    this.halfNut = true;
    if (this.stock && !this.stock.pitch) {
      const turns = this.angle / (Math.PI * 2);
      this.stock.threadPhase = this.tip.z / this.gear.mm - this.feedDirection * turns;
      this.stock.handedness = this.feedDirection;
    }
  }

  nextStock(item) {
    if (!this.stopped || this.guard || this.chuckClosed) return this.say('Stop the spindle, lift the guard, and open the jaws.');
    if (!Object.hasOwn(MATERIALS, item.material)) return this.say('Choose the stock material.');
    if (!Number.isFinite(item.diameter) || item.diameter < 5 || item.diameter > 150) return this.say('Choose a stock diameter from 5 to 150 mm.');
    if (!Number.isFinite(item.length) || item.length < 25 || item.length > this.bed - 85) return this.say('Choose a stock length from 25 to ' + (this.bed - 85) + ' mm.');
    this.stock = newProfile(item.material, item.length, item.diameter);
    const end = dimensions(this.stock).exposed;
    this.position = { z: end + 14, x: item.diameter / 2 + 7, c: 0, t: Math.min(this.bed + 35, Math.max(245, end + 65)), q: 0 };
    this.tailLocked = true;
    this.target = null;
    this.feed = this.halfNut = this.threadArmed = false;
    this.reference = { x: 0, z: end };
    this.referenceInc = { ...this.reference };
    this.offsets = {};
    this.removed = 0;
    this.cutDistance = 0;
    this.changed++;
    return true;
  }

  setTool(key) {
    if (!Object.hasOwn(TOOLS, key) || !this.stopped) return this.say('Stop the spindle before changing tooling.');
    if (TOOLS[key].type === 'drill') {
      this.tailTool = key;
      this.attachment = 'drill';
      this.position.q = 0;
    } else {
      this.tool = key;
      this.activeTool = Number(TOOLS[key].label);
    }
    return true;
  }

  mountAttachment(key) {
    if (!this.stopped) return this.say('Stop the spindle before changing attachments.');
    if (key === 'center' || key === 'drill' || key === 'empty') {
      this.attachment = key;
      this.position.q = 0;
    } else if (key === 'steady') {
      this.steady = !this.steady;
    } else if (key === 'three' || key === 'four') {
      if (this.stock || this.guard) return this.say('Raise the guard and remove the stock before changing chucks.');
      this.chuck = key;
    } else {
      return false;
    }
    return true;
  }

  savePart(name = 'Turned part') {
    if (!this.stock) return this.say('There is no workpiece in the chuck.');
    if (!this.stopped || this.guard || this.chuckClosed) return this.say('Stop the spindle, lift the guard, and open the jaws to unload.');
    this.recordPart(name, copyProfile(this.stock));
    this.stock = null;
    this.changed++;
    return true;
  }

  recordPart(name, profile) {
    const id = globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(16).slice(2);
    this.parts.unshift({ id, name: name.trim().slice(0, 48) || 'Turned part', profile, ...dimensions(profile) });
  }

  setLocked(axis, locked) {
    if ((axis === 'x' && this.feed && this.feedAxis === 'x') || (axis === 'z' && (this.halfNut || this.feed && this.feedAxis === 'z'))) {
      return this.say('Disengage the feed before locking that axis.');
    }
    const property = { x: 'crossLocked', z: 'carriageLocked', c: 'topLocked', t: 'tailLocked', q: 'quillLocked' }[axis];
    if (!property) return false;
    this[property] = locked;
    return true;
  }

  axisBlocked(axis) {
    return { x: this.crossLocked || (this.feed && this.feedAxis === 'x'),
      z: this.carriageLocked || this.halfNut || (this.feed && this.feedAxis === 'z'),
      c: this.topLocked, t: this.tailLocked || !this.stopped, q: this.quillLocked || !this.tailLocked }[axis];
  }

  beginJog(axis, direction, speed = 12) {
    if (this.axisBlocked(axis)) return this.say(axis === 't' ? 'Stop the spindle and release the tailstock base clamp.' : 'Release the axis lock or powered feed.');
    this.target = null;
    this.jog = { axis, direction, speed };
    return true;
  }

  move(axis, value, speed = 25) {
    if (!Object.hasOwn(this.position, axis) || !Number.isFinite(value)) return false;
    if (this.axisBlocked(axis)) return this.say('Release the axis lock or powered feed.');
    this.jog.axis = null;
    this.target = { axis, value, speed };
    return true;
  }

  stepWheel(axis, direction) {
    const origin = this.target?.axis === axis ? this.target.value : this.position[axis];
    return this.move(axis, origin + direction * this.travelIncrement, 2);
  }

  zero(axis) {
    const ref = this.incremental ? this.referenceInc : this.offsets[this.activeTool] || (this.offsets[this.activeTool] = { ...this.reference });
    ref[axis] = this.tip[axis];
  }

  readings() {
    const ref = this.incremental ? this.referenceInc : this.offsets[this.activeTool] || this.reference;
    const scale = this.units === 'in' ? 25.4 : 1;
    const resolution = this.units === 'in' ? INCH_STEP : METRIC_STEP;
    const quantize = distance => Math.round(distance / scale / resolution) * resolution || 0;
    return { x: quantize((this.tip.x - ref.x) * (this.diameterMode ? 2 : 1)), z: quantize(this.tip.z - ref.z) };
  }

  inspect(z = this.tip.z) {
    if (!this.stock) return null;
    const at = clamp(sectionIndex(this.stock, z), 0, this.stock.outer.length - 1);
    return { ...dimensions(this.stock), at: z, localDiameter: 2 * this.stock.outer[at], localBore: 2 * this.stock.inner[at], threadDepth: this.stock.thread[at] };
  }

  integrate(dt) {
    dt = Math.min(Math.max(0, dt), .05);
    const targetRpm = this.selectedRpm * this.command;
    this.rpm = approach(this.rpm, targetRpm, (this.command ? 2200 : 3400) * dt);
    const turns = this.rpm * dt / 60;
    this.angle += turns * Math.PI * 2;
    const before = this.tip;
    const priorDial = this.dialPosition;
    if (this.gear?.mode === 'thread') this.leadMotion += turns * this.feedDirection * this.gear.mm;
    const previousQuill = this.position.q;
    if (this.jog.axis && !this.axisBlocked(this.jog.axis)) {
      this.position[this.jog.axis] += this.jog.direction * this.jog.speed * dt;
    }
    if (this.target && !this.axisBlocked(this.target.axis)) {
      const { axis, value, speed } = this.target;
      this.position[axis] = approach(this.position[axis], value, speed * dt);
      if (this.position[axis] === value) this.target = null;
    }
    if (this.threadArmed && turns !== 0) {
      const nextDial = this.dialPosition;
      const mark = Math.round(nextDial);
      const crossing = Math.abs(nextDial - mark) < .009 || (priorDial - mark) * (nextDial - mark) <= 0;
      if (crossing && this.threadMarks?.includes(1 + (mark % 8 + 8) % 8)) this.engageThread();
    }
    if ((this.feed || this.halfNut) && this.gear) {
      const axis = this.halfNut ? 'z' : this.feedAxis;
      this.position[axis] += turns * this.feedDirection * this.gear.mm * (axis === 'x' ? .5 : 1);
    }
    const bounds = { z: [0, this.bed + 25], x: [0, 160], c: [-25, 67], t: [55, this.bed + 35], q: [0, BED.quill] };
    for (const [axis, [low, high]] of Object.entries(bounds)) {
      const value = this.position[axis];
      this.position[axis] = clamp(value, low, high);
      if (this.position[axis] !== value && this.target?.axis === axis) this.target = null;
      if (this.position[axis] !== value && (this.feed || this.halfNut) && (this.halfNut ? axis === 'z' : this.feedAxis === axis)) {
        this.feed = false;
        this.halfNut = false;
        this.say('Travel limit reached. Powered feed disengaged.');
      }
    }
    const tip = this.tip;
    const stock = this.stock;
    this.cut = 0;
    if (stock && this.attachment === 'center' && this.position.q > previousQuill) {
      this.position.q = Math.max(previousQuill, Math.min(this.position.q, this.position.t - dimensions(stock).exposed));
      if (this.target?.axis === 'q' && this.position.q < this.target.value && this.centerSupported) this.target = null;
    }
    const spinning = stock && this.chuckClosed && this.guard && this.rpm > 25;
    if (spinning && this.command && tip.z < 3 && tip.x < stock.diameter / 2 + 2) {
      this.halt();
      this.say('Chuck clearance reached. The spindle stopped.');
    } else if (spinning && this.command) {
      this.cutStock(before, tip, previousQuill);
    }
    this.load = approach(this.load, this.cut, dt * 2.6);
  }

  cutStock(before, tip, previousQuill) {
    const stock = this.stock;
    const tool = TOOLS[this.tool];
    const { outer, inner, thread, step } = stock;
    let removed = 0;
    let depth = 0;
    const change = (index, array, value) => {
      const delta = Math.abs(array[index] - value);
      if (delta < PROFILE_EPSILON) return;
      removed += delta * (sectionEdge(stock, index + 1) - sectionEdge(stock, index));
      depth = Math.max(depth, delta);
      array[index] = value;
    };
    if (this.attachment === 'drill' && this.position.q > previousQuill && this.rpm > 25) {
      const reach = this.position.t - this.position.q;
      const bit = TOOLS[this.tailTool].diameter / 2;
      const last = lastSection(stock);
      for (let index = Math.max(0, sectionIndex(stock, reach)); index <= last; index++) {
        const z = (sectionEdge(stock, index) + sectionEdge(stock, index + 1)) / 2;
        const pilotRadius = bit * clamp((z - reach) / (bit * .58), 0, 1);
        if (pilotRadius > inner[index]) change(index, inner, Math.min(outer[index], pilotRadius));
      }
    }
    const move = Math.hypot(tip.z - before.z, tip.x - before.x);
    if (move > PROFILE_EPSILON || this.halfNut) {
      const half = (tool.width || tool.nose || .4) / 2;
      const radialInfeed = Math.abs(tip.z - before.z) < PROFILE_EPSILON && tip.x < before.x;
      const straightTurn = ['turn', 'groove', 'part'].includes(tool.type) &&
        Math.abs(tip.x - before.x) < PROFILE_EPSILON && tip.x < stock.diameter / 2;
      const face = tool.type === 'turn' && radialInfeed && tip.z >= dimensions(stock).exposed - Math.max(2, 3 * step);
      const left = face ? tip.z : Math.min(before.z, tip.z) - half;
      const right = face ? stock.span : Math.max(before.z, tip.z) + half;
      if (radialInfeed || straightTurn) {
        splitSection(stock, left);
        splitSection(stock, right);
      }
      const start = Math.max(0, sectionIndex(stock, left + PROFILE_EPSILON));
      const end = Math.min(outer.length - 1, sectionIndex(stock, right - PROFILE_EPSILON));
      const boringReach = tool.type === 'bore' ? this.boringReach(stock, tool.minimumHole / 2) : stock.span;
      for (let index = start; index <= end; index++) {
        const z = (sectionEdge(stock, index) + sectionEdge(stock, index + 1)) / 2;
        if (z < 3 || !outer[index]) continue;
        const fraction = Math.abs(tip.z - before.z) > .0001 ? clamp((z - before.z) / (tip.z - before.z), 0, 1) : 1;
        const radius = Math.max(0, before.x + fraction * (tip.x - before.x));
        if (tool.type === 'thread' && this.halfNut && radius < outer[index] && radius >= inner[index]) {
          const depth = Math.min(outer[index] - radius, this.gear.mm * .62);
          stock.pitch = this.gear.mm;
          if (depth > thread[index]) change(index, thread, depth);
        } else if (tool.type === 'bore' && z >= boringReach && radius > inner[index] && radius < outer[index] - .3) {
          change(index, inner, radius);
        } else if (['turn', 'groove', 'part'].includes(tool.type) && radius < outer[index] && z < stock.span) {
          const finalRadius = radius <= inner[index] + PROFILE_EPSILON ? 0 : radius;
          change(index, outer, finalRadius);
          if (!finalRadius) {
            inner[index] = 0;
            thread[index] = 0;
          }
        }
      }
      if (stock.edges && (radialInfeed || straightTurn)) mergeFlatSections(stock, start, end);
      if (tool.type === 'part') this.catchCutoff(stock);
    }
    if (removed > 0) {
      this.removed += removed;
      this.cutDistance += move;
      this.cut = Math.min(1, removed * MATERIALS[stock.material].load * .085);
      this.chips += 1 + removed * 2;
      this.chipDepth = Math.max(this.chipDepth, depth);
      this.chipContact = move > PROFILE_EPSILON ? tip : { z: this.position.t - this.position.q, x: 0 };
      this.changed++;
    }
  }

  boringReach(stock, radius) {
    let index = stock.outer.findLastIndex(value => value > 0);
    while (index >= 0 && stock.inner[index] >= radius * .98) index--;
    if (index < 0) return 0;
    return sectionEdge(stock, index) * .45 + sectionEdge(stock, index + 1) * .55;
  }

  catchCutoff(stock) {
    const last = lastSection(stock);
    const separation = stock.outer.findIndex((value, index) => index < last && !value && sectionEdge(stock, index) > 3);
    if (separation < 0) return;
    let start = separation + 1;
    while (start <= last && !stock.outer[start]) start++;
    if (start > last) return;
    const part = copyProfile(stock);
    for (const channel of ['outer', 'inner', 'thread']) {
      part[channel] = part[channel].slice(start, last + 1);
      stock[channel].fill(0, separation);
    }
    const startZ = sectionEdge(stock, start);
    part.span = part.length = sectionEdge(stock, last + 1) - startZ;
    if (part.edges) part.edges = part.edges.slice(start, last + 2).map(edge => edge - startZ);
    part.grip = 0;
    part.threadPhase -= startZ / (part.pitch || 1);
    this.recordPart('Cut-off part', part);
    this.changed++;
    this.say('Cut-off part placed on the parts table.');
  }
}
