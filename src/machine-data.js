export const SPEEDS = [
  [1200, 800, 1700, 2500],
  [260, 180, 370, 540],
  [58, 40, 85, 125],
];

export const MATERIALS = {
  aluminum: { name: '6061 aluminum', color: 0xc3ccd0, roughness: .25, load: .65, chip: 0xdde7ed },
  steel: { name: '1018 mild steel', color: 0x8d9bab, roughness: .32, load: 1.05, chip: 0xa3afbd },
  brass: { name: '360 brass', color: 0xd3a151, roughness: .27, load: .53, chip: 0xeec779 },
  stainless: { name: '304 stainless', color: 0xadb9c6, roughness: .25, load: 1.46, chip: 0xa1b9d1 },
  acetal: { name: 'Black acetal', color: 0x282c35, roughness: .44, load: .3, chip: 0x515963 },
};

export const TOOLS = {
  turn: { name: 'OD turning tool', type: 'turn', label: '01', nose: .8 },
  finish: { name: 'Fine turning tool', type: 'turn', label: '02', nose: .4 },
  groove: { name: '2 mm grooving tool', type: 'groove', label: '03', width: 2 },
  part: { name: '2 mm parting blade', type: 'part', label: '04', width: 2 },
  thread: { name: '60° threading tool', type: 'thread', label: '05', nose: .2 },
  bore: { name: '10 mm boring bar', type: 'bore', label: '06', minimumHole: 10 },
  drill6: { name: '6 mm pilot drill', type: 'drill', label: '07', diameter: 6 },
  drill12: { name: '12 mm twist drill', type: 'drill', label: '08', diameter: 12 },
  drill16: { name: '16 mm twist drill', type: 'drill', label: '09', diameter: 16 },
};

const feeds = {
  F: [
    [.001, 'AT1X'], [.0016, 'AT4X'], [.002, 'AT8X'], [.0025, 'AS1X'], [.003, 'AS4X'],
    [.0035, 'AS7X'], [.004, 'AS8X'], [.005, 'AR1X'], [.006, 'AR4X'], [.008, 'AR8X'],
    [.010, 'BS8X'], [.012, 'BR1X'], [.016, 'BR4X'], [.020, 'BR8X'],
  ],
  G: [
    [.005, 'AT1X'], [.006, 'AT4X'], [.008, 'AT8X'], [.010, 'AS2X'], [.012, 'BT1X'],
    [.016, 'BT4X'], [.020, 'BT8X'], [.025, 'BS1X'], [.030, 'BS4X'], [.040, 'BS8X'],
    [.050, 'BR2X'], [.060, 'BR4X'], [.070, 'BR6X'], [.080, 'BR8X'],
  ],
};

const inchThreads = {
  F: [
    [56, 'C8RY'], [52, 'C7RY'], [48, 'C6RY'], [46, 'C5RY'], [44, 'C4RY'], [40, 'C3RY'], [36, 'C2RY'],
    [32, 'C1RY'], [28, 'C8SY'], [26, 'C7SY'], [24, 'C6SY'], [23, 'C5SY'], [22, 'C4SY'], [20, 'C3SY'],
    [19, 'B2SY'], [18, 'C2SY'], [16, 'C1SY'], [14, 'C8TY'], [13, 'C7TY'], [12, 'C6TY'],
    [11.5, 'C5TY'], [11, 'C4TY'], [10, 'C3TY'], [9, 'C2TY'], [8, 'C1TY'],
  ],
  G: [
    [7, 'C8SY'], [6.5, 'C7SY'], [6, 'C6SY'], [5.5, 'C4SY'], [5, 'C3SY'], [4.5, 'C2SY'],
    [4, 'C1SY'], [3.5, 'C8TY'], [3.25, 'C7TY'], [3, 'C6TY'], [2.875, 'C5TY'], [2.75, 'C4TY'],
    [2.5, 'C3TY'], [2.25, 'C2TY'], [2, 'C1TY'],
  ],
};

const metricThreads = {
  F: [
    [.2, 'AT1W'], [.225, 'AT2W'], [.25, 'AT3W'], [.3, 'AT6W'], [.35, 'AT8W'], [.4, 'AS1W'],
    [.45, 'AS2W'], [.5, 'AS3W'], [.55, 'AS4W'], [.6, 'AS6W'], [.65, 'AS7W'], [.7, 'AS8W'],
    [.75, 'BT6W'], [.8, 'AR1W'], [.9, 'AR2W'], [1, 'AR3W'], [1.1, 'AR4W'], [1.2, 'AR6W'],
    [1.25, 'BS3W'], [1.3, 'AR7W'], [1.4, 'AR8W'], [1.5, 'BS6W'], [1.75, 'BS8W'], [2, 'BR1W'],
    [2.25, 'BR2W'], [2.5, 'BR3W'], [2.75, 'BR4W'], [3, 'BR6W'], [3.25, 'BR7W'], [3.5, 'BR8W'],
  ],
  G: [
    [4, 'BS1W'], [4.5, 'BS2W'], [5, 'BS3W'], [5.5, 'BS4W'], [6, 'BS6W'], [6.5, 'BS7W'],
    [7, 'BS8W'], [8, 'BR1W'], [9, 'BR2W'], [10, 'BR3W'], [11, 'BR4W'], [11.5, 'BR5W'],
    [12, 'BR6W'], [13, 'BR7W'], [14, 'BR8W'],
  ],
};

export const GEARBOX = Object.fromEntries(['F', 'G'].map(range => [range, [
  ...feeds[range].map(([value, code]) => ({ code, value, mode: 'feed', mm: 25.4 * value, unit: 'in/rev' })),
  ...inchThreads[range].map(([value, code]) => ({ code, value, mode: 'thread', mm: 25.4 / value, unit: 'TPI' })),
  ...metricThreads[range].map(([value, code]) => ({ code, value, mode: 'thread', mm: value, unit: 'mm pitch' })),
]]));

export const BED = { default: 1000, limit25: 635, bore: 40, swing: 330, crossSwing: 210, quill: 110 };
const markedThreads = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48, 56];
export function inchDialMarks(tpi) {
  if (markedThreads.includes(tpi)) return [1, 2, 3, 4, 5, 6, 7, 8];
  if ([2.5, 3.5, 4.5, 7.5, 11.5].includes(tpi)) return [1, 5];
  if ([2.75, 3.25].includes(tpi)) return [1];
  if ([3, 5, 7, 9, 11, 13, 19, 27].includes(tpi)) return [1, 3, 5, 7];
  return null;
}
export const REFERENCES = {
  machine: 'https://www.harrisonlathe.com/documents/harrison-m300-lathe-operations-and-parts-manual-12-speed-gear-head-13-x-40-28525hlnkrf.pdf#page=24',
  readout: 'https://www.sensata.com/sites/default/files/a/sensata-dp700-digital-readout-systems-manual.pdf',
};
