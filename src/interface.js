import { GEARBOX, MATERIALS, SPEEDS, TOOLS } from './machine-data.js';

const symbols = {
  machine: '<path d="M3 8h18v9H3zM6 17v3m12-3v3M7 8V5h3v3m5 3h4m-5 3h5M6 13h3"/>',
  box: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18m-12 4h6"/>',
  part: '<path d="M4 8h4V5h8v3h4v8h-4v3H8v-3H4zm4 0v8m8-8v8"/>',
  focus: '<path d="M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5"/><circle cx="12" cy="12" r="3"/>',
  top: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 12h8m-4-4v8"/>',
  orbit: '<circle cx="12" cy="12" r="4"/><path d="M7 4c8-6 18 8 12 14M5 20c-5-5-4-13 2-16M5 20h5m-5 0v-5"/>',
  back: '<path d="M6 7H3v-3m0 3a9 9 0 1 1 .5 10"/>',
  dro: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 10h6m-6 4h6m4-4h2m-2 4h2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 1 1 4.6 2.1c-1.4 1-2 .9-2 2.9m.1 2.9h.01"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  arrow: '<path d="m8 10 4 4 4-4"/>',
  status: '<circle cx="12" cy="12" r="4"/>',
  bolt: '<path d="m13 2-8 12h7l-1 8 8-12h-7z"/>',
  measure: '<path d="M5 4v16m14 0V4M5 12h14m-11-3-3 3 3 3m8-6 3 3-3 3"/>',
  down: '<path d="M12 4v12m-4-4 4 4 4-4M4 18v2h16v-2"/>',
  cross: '<path d="M5 12h14m-7-7v14"/><circle cx="12" cy="12" r="9"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
};

export function icon(key, size = 18) {
  return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + symbols[key] + '</svg>';
}

const button = (text, action, cls = '', extra = '') => '<button type="button" class="' + cls + '" data-action="' + action + '" ' + extra + '>' + text + '</button>';
const options = (items, selected) => items.map(([value, label]) => '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + label + '</option>').join('');
const groupTitle = (title, right = '') => '<div class="section-title"><h3>' + title + '</h3>' + right + '</div>';

const axes = [
  ['z', 'Carriage', 'Z', '−Z', '+Z'],
  ['x', 'Cross-slide', 'X', 'In', 'Out'],
  ['c', 'Compound', 'C', 'Back', 'Advance'],
  ['q', 'Quill', 'Q', 'Retract', 'Advance'],
  ['t', 'Tailstock', 'T', 'Left', 'Right'],
];

const wheelControls = rows => rows.map(([axis, title, summary, minus, plus]) =>
  '<div class="axis-box"><div class="axis-heading"><strong>' + title + '<small>' + summary +
  '</small></strong><output data-axis-value="' + axis + '">0.00</output></div><div class="axis-actions">' +
  button(minus, 'jog:' + axis + ':-1', 'mini jog') + button(plus, 'jog:' + axis + ':1', 'mini jog') +
  button('Lock', 'lock:' + axis, 'mini lock') + '</div></div>').join('');

const wheelSticks = axes.slice(0, 3).map(([axis, title, summary, minus, plus]) =>
  '<div class="wheel-stick" data-wheel="' + axis + '">' +
  '<div class="stick-pad" role="slider" tabindex="0" aria-label="' + title + ' handwheel" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0" aria-valuetext="Centered" aria-describedby="stick-help" title="' + title + ' · Tap an end for one increment">' +
  '<div class="stick-track"><span>‹</span><span>›</span></div><span class="stick-puck"></span></div>' +
  '<span class="stick-name"><b>' + summary + '</b>' + title + '</span>' +
  '<span class="visually-hidden">' + minus + ' / ' + plus + '</span></div>').join('');

export function layout() {
  return `
<header class="mast">
  <div class="identity"><img class="brand-mark" src="./icon-192.png" alt="" width="34" height="34"><div><span class="brand">M300 <b>Workshop</b></span><span class="identifier">HARRISON · LATHE 06</span></div></div>
  <nav class="destinations" aria-label="Workshop stations">
    ${button(icon('machine') + '<span>Machine</span>', 'machine', 'destination selected')}
    ${button(icon('part') + '<span>Parts table</span>', 'stock', 'destination')}
    ${button(icon('box') + '<span>Tool drawer</span>', 'tools', 'destination')}
  </nav>
  <div class="header-right"><span class="system-status"><i></i><span id="header-status">Machine ready</span></span>
    ${button(icon('help', 19), 'help', 'icon-button', 'title="Workshop guide" aria-label="Workshop guide"')}
  </div>
</header>
<main class="workspace">
  <section id="viewport" class="viewport" aria-label="3D workshop">
    <div class="scene-status" id="scene-loading" role="status"><span></span> Setting up the workshop</div>
    ${button(icon('top', 17) + '<span>Top view</span>', 'view:top', 'top-view', 'aria-pressed="false" title="Snap directly above the cutting tip"')}
    <div class="wheel-sticks" id="wheel-sticks" role="group" aria-label="Handwheel joysticks" hidden>
      <span class="visually-hidden" id="stick-help">Tap a direction for one increment or drag to jog. Use the arrow keys while focused.</span>
      ${wheelSticks}
    </div>
    <aside class="floating-dro" id="float-dro" hidden aria-label="Remote readout">
      ${button(icon('dro', 16) + '<span>Readout</span>' + icon('chevron', 14), 'remote-dro', 'dro-toggle', 'aria-expanded="false" aria-controls="remote-dro-body"')}
      <div id="remote-dro-body" class="remote-dro-body" hidden>
        <div class="remote-heading"><strong>Newall DP700</strong>${button(icon('focus', 14), 'focus:dro', 'small-icon', 'aria-label="Frame physical readout"')}</div>
        <div class="readout-console">
          <div><span>X</span><output data-dro="x">0.0000</output></div>
          <div><span>Z</span><output data-dro="z">0.0000</output></div>
          <footer><span data-readout-mode>IN · DIA</span><span data-readout-tool>TOOL 01</span></footer>
        </div>
      </div>
    </aside>
    ${button('<span class="hotspot-dot"></span><span>Parts table</span>', 'stock', 'hotspot', 'id="anchor-stock" hidden')}
    ${button('<span class="hotspot-dot"></span><span>Tool drawer</span>', 'tools', 'hotspot', 'id="anchor-tools" hidden')}
    <span id="scene-tooltip" class="tooltip" hidden></span>
  </section>
  <section class="control-dock collapsed" id="dock" aria-label="Machine controls">
    <div class="dock-bar">
      <div class="tabs" id="control-tabs" aria-label="Control panels">
        ${button('Machine', 'tab:machine', 'tab active')}
        ${button('Handwheels', 'tab:slides', 'tab')}
        ${button('Setup', 'tab:setup', 'tab')}
      </div>
      <div class="dock-tools">
        <div class="camera-menu" id="camera-menu">
          ${button(icon('orbit', 16) + '<span>Views</span>', 'camera-menu', 'camera-toggle', 'aria-label="Camera views" aria-expanded="false" aria-controls="camera-views"')}
          <div class="view-strip" id="camera-views" aria-label="Camera views" hidden>
            ${button(icon('orbit') + '<span>Workshop</span>', 'view:workshop', 'camera-button active')}
            ${button(icon('focus') + '<span>Cutting</span>', 'view:cutting', 'camera-button')}
            ${button(icon('machine') + '<span>Gearbox</span>', 'view:gearbox', 'camera-button')}
            ${button(icon('focus') + '<span>Gear chart</span>', 'view:chart', 'camera-button')}
            ${button(icon('cross') + '<span>Apron</span>', 'view:apron', 'camera-button')}
            ${button(icon('focus') + '<span>Tailstock</span>', 'view:tailstock', 'camera-button')}
            ${button(icon('back') + '<span>Rear</span>', 'view:rear', 'camera-button')}
          </div>
        </div>
        ${button('<output id="actual-rpm">000</output><span>RPM</span>', 'show-speed', 'number-rpm', 'aria-label="Show spindle speed controls"')}
        ${button('<i></i><span id="emergency-label">E-Stop</span>', 'emergency', 'emergency')}
        ${button(icon('chevron', 19), 'collapse', 'dock-toggle', 'aria-expanded="false" aria-controls="dock-sheet" aria-label="Expand controls" title="Expand controls"')}
      </div>
    </div>
    <div id="dock-sheet" class="dock-sheet" hidden>
      <nav id="section-tabs" class="section-tabs" aria-label="Control sections"></nav>
      <div class="wheel-settings" id="wheel-settings" hidden>
        <span class="tag" id="wheel-step">TAP 0.0002 IN</span>
        <label for="jog-rate">Hold speed</label>
        <select id="jog-rate">${options([[.1, 'Fine · 0.1 mm/s'], [14, 'Normal · 14 mm/s'], [65, 'Rapid · 65 mm/s']], 14)}</select>
      </div>
    <div class="dock-scroll" id="dock-scroll">
      <div data-panel="machine" class="panel">
        <section class="control-section" data-group="spindle">
          ${groupTitle('Spindle', '<span class="tag" id="spindle-status">STOPPED</span>')}
          <div class="segment spindle-control">
            ${button('Reverse', 'spin:-1')}
            ${button('■ &nbsp; Stop', 'spin:0', 'stop active')}
            ${button('Forward', 'spin:1')}
          </div>
          <div class="inline-field"><label for="rpm-choice">Geared speed</label><select id="rpm-choice">${options(SPEEDS.flatMap((row, r) => row.map((rpm, c) => [r + ',' + c, rpm + ' rpm'])).sort((a, b) => parseInt(a[1], 10) - parseInt(b[1], 10)), '2,1')}</select>${button(icon('focus', 15), 'focus:speed-chart', 'small-icon', 'aria-label="Frame speed plate" title="Frame speed plate"')}</div>
        </section>
        <section class="control-section" data-group="power-feed">
          ${groupTitle('Power feed')}
          <div class="segment small">
            ${button('Carriage Z', 'feed-axis:z', 'active')}
            ${button('Cross-slide X', 'feed-axis:x')}
          </div>
          <div class="inline-field shift"><label for="feed-choice">Feed per revolution</label><select id="feed-choice"></select></div>
          <div class="paired">
            ${button('← Toward chuck', 'feed-direction:-1', 'mini active')}
            ${button('Engage feed', 'feed', 'primary compact')}
          </div>
        </section>
        <section class="control-section" data-group="state">
          ${groupTitle('Machine state')}
          <div class="paired">
            ${button('<span>Guard</span><b id="guard-text">Closed</b>', 'guard', 'switch')}
            ${button('<span>Chuck</span><b id="chuck-text">Clamped</b>', 'chuck', 'switch')}
          </div>
          <div class="paired below">
            ${button('<span>Coolant</span><b id="coolant-text">Off</b>', 'coolant', 'switch')}
            ${button('<span>Brake</span><b>Stop</b>', 'brake', 'switch')}
          </div>
        </section>
        <section class="control-section" data-group="measure">
          ${groupTitle('Cutting load', '<output id="load-value">0%</output>')}
          <div class="meter"><i id="load-bar"></i></div>
          <div class="measure-row"><span>At the tool</span><output id="instant-measure">—</output></div>
        </section>
      </div>
      <div data-panel="slides" class="panel" hidden>
        <section class="control-section" data-group="jog">
          ${groupTitle('Manual travel')}
          <div class="jog-axis-list main-axes">${wheelControls(axes.slice(0, 2))}</div>
        </section>
        <section class="control-section" data-group="auxiliary">
          ${groupTitle('Tailstock & compound')}
          <div class="jog-axis-list auxiliary-axes">${wheelControls(axes.slice(2))}</div>
        </section>
        <section class="control-section" data-group="move">
          ${groupTitle('Move handwheel to')}
          <form id="move-form">
            <div class="fields split"><label>Axis<select id="move-axis">${options(axes.map(([axis, label]) => [axis, label]), 'z')}</select></label><label>Position (mm)<input id="move-value" type="number" step="any" required value="124" inputmode="decimal"></label></div>
            <button class="primary wide" type="submit">Move</button>
          </form>
        </section>
        <section class="control-section" data-group="compound">
          ${groupTitle('Compound angle')}
          <div class="inline-field"><label for="compound-angle">To spindle axis</label><input type="number" inputmode="decimal" min="-90" max="90" step=".5" id="compound-angle" value="30"></div>
          ${button('Frame tailstock', 'focus:tailstock', 'secondary wide')}
        </section>
      </div>
      <div data-panel="setup" class="panel" hidden>
        <section class="control-section" data-group="gears">
          ${groupTitle('Change gears', button(icon('focus', 15), 'focus:chart', 'small-icon', 'aria-label="Frame gear chart" title="Frame gear chart"'))}
          <div class="inline-field"><label for="gear-set">Gear arrangement</label><select id="gear-set"><option value="F">F · fine</option><option value="G">G · coarse</option></select></div>
          <div class="fields selectors">
            <label>Range<select id="gear-a">${options([...'ABC'].map(v => [v, v]), 'A')}</select></label>
            <label>Ratio<select id="gear-r">${options([...'RST'].map(v => [v, v]), 'R')}</select></label>
            <label>Dial<select id="gear-n">${options([...'12345678'].map(v => [v, v]), '4')}</select></label>
            <label>Drive<select id="gear-w">${options([...'WXY'].map(v => [v, v]), 'X')}</select></label>
          </div>
          <div class="inline-field"><label for="thread-choice">Thread pitch</label><select id="thread-choice"></select></div>
          <div class="paired"><span class="mini indicator">Thread dial <output id="thread-dial">1</output>${button(icon('focus', 15), 'focus:thread-dial', 'small-icon', 'aria-label="Frame threading dial" title="Frame threading dial"')}</span>${button('Engage half nut', 'thread', 'primary compact')}</div>
        </section>
        <section class="control-section" data-group="dro-settings">
          ${groupTitle('Newall readout', button(icon('focus', 16), 'focus:dro', 'small-icon', 'aria-label="Frame readout"'))}
          <div class="readout-console"><div><span>X</span><output data-dro="x">0.0000</output>${button('Zero X', 'zero:x', 'mini')}</div><div><span>Z</span><output data-dro="z">0.0000</output>${button('Zero Z', 'zero:z', 'mini')}</div><footer><span data-readout-mode>IN · DIA</span><span data-readout-tool>TOOL 01</span></footer></div>
          <div class="fields selectors dro-choices"><label>Units<select id="dro-units"><option value="in">Inch</option><option value="mm">mm</option></select></label><label>X mode<select id="dro-x"><option value="dia">Diameter</option><option value="rad">Radius</option></select></label><label>Reference<select id="dro-ref"><option value="abs">ABS</option><option value="inc">INC</option></select></label></div>
          <div class="inline-field"><label for="dro-tool">Tool offset</label><input id="dro-tool" type="number" min="1" max="99" step="1" value="1" inputmode="numeric"></div>
        </section>
        <section class="control-section" data-group="configuration">
          ${groupTitle('Machine configuration')}
          <div class="inline-field"><label for="bed-length">Between centers</label><select id="bed-length"><option value="1000">40 in</option><option value="635">25 in</option></select></div>
          ${button('<span>Mains isolator</span><b id="power-text">On</b>', 'power', 'switch wide')}
        </section>
      </div>
      <div data-panel="stock" class="panel station" hidden>
        <section class="control-section" data-group="round">
          ${groupTitle('Round stock')}
          <form id="stock-form">
            <div class="fields"><label>Material<select id="stock-material">${options(Object.entries(MATERIALS).map(([id, mat]) => [id, mat.name]), 'aluminum')}</select></label></div>
            <div class="fields stock-dims"><label>Length<input id="stock-length" type="number" min="25" max="915" step="any" value="150" required inputmode="decimal"></label><label>Diameter<input id="stock-diameter" type="number" min="5" max="150" step="any" value="50" required inputmode="decimal"></label><label>Units<select id="stock-units"><option value="mm">mm</option><option value="in">in</option></select></label></div>
            <button type="submit" class="primary wide">Mount stock</button>
          </form>
        </section>
        <section class="control-section" data-group="workpiece">
          ${groupTitle('Workpiece', '<span class="tag" id="work-material">6061 ALUMINUM</span>')}
          <div id="work-size" class="work-size">Ø 50.00 × 150.00 mm</div>
          <form id="store-form"><div class="fields"><label>Part name<input maxlength="48" id="part-name" placeholder="Turned part"></label></div><button class="secondary wide" type="submit">Unload to parts table</button></form>
        </section>
        <section class="control-section" data-group="finished">
          ${groupTitle('Finished parts', '<output id="part-count">0</output>')}
          <div id="part-list" class="parts-list"></div>
        </section>
      </div>
      <div data-panel="tools" class="panel station" hidden>
        <section class="control-section" data-group="cutters">
          ${groupTitle('Cutting tools', '<span class="tag" id="tool-status">OD turning tool</span>')}
          <div class="tool-list">${Object.entries(TOOLS).map(([key, tool]) => button('<span class="tool-icon ' + tool.type + '" aria-hidden="true"></span><span>' + tool.name + '</span><b>' + tool.label + '</b>', 'tool:' + key, 'tool-item')).join('')}</div>
        </section>
        <section class="control-section" data-group="attachments">
          ${groupTitle('Attachments')}
          <div class="attach-list">
            ${[['center', 'Live center'], ['drill', 'Tailstock drill chuck'], ['empty', 'Empty quill'], ['steady', 'Steady rest'], ['three', 'Three-jaw chuck'], ['four', 'Four-jaw chuck']].map(([key, label]) => button(icon('cross', 16) + '<span>' + label + '</span>', 'attach:' + key, 'attachment')).join('')}
          </div>
        </section>
      </div>
    </div>
    </div>
  </section>
</main>
<div class="toast" id="toast" role="status" hidden></div>
<dialog id="guide" aria-labelledby="guide-title">
  <div class="guide-content"><button class="icon-button guide-close" type="button" data-action="close-help" aria-label="Close guide">${icon('x')}</button>
    <p class="label">WORKSHOP GUIDE</p><h2 id="guide-title">Make a first cut</h2>
    <ol><li>Choose round stock at the parts table and select a turning tool in the drawer.</li><li>In Handwheels, jog the carriage to the end of the stock with the cutter clear. Use Top view to see the cutting edge from directly above. Tap the end of a joystick for a single increment or drag it to feed. Open Handwheel settings for hold speed, axis locks and exact positions.</li><li>Select a speed and forward rotation. Move the cross-slide inward a little, then jog the carriage toward the chuck or engage a fine longitudinal feed.</li><li>Stop the spindle, then unload to the parts table. There you can inspect dimensions and download the geometry.</li></ol>
    <div class="guide-keys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Move view</span><span><kbd>↑</kbd><kbd>↓</kbd> Cross-slide</span><span><kbd>←</kbd><kbd>→</kbd> Carriage</span><span><kbd>Space</kbd> Stop</span></div>
    <p class="quiet">Machine directions and material removal are simulated. Use qualified hands-on training before operating a physical lathe.</p>
    ${button('Toggle workshop sound', 'sound', 'secondary wide')}
  </div>
</dialog>`;
}
