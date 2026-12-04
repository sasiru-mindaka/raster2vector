import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../assets/css/app.css', import.meta.url), 'utf8');
const app = fs.readFileSync(new URL('../assets/js/app.js', import.meta.url), 'utf8');
const worker = fs.readFileSync(new URL('../assets/js/workers/trace-worker.js', import.meta.url), 'utf8');
const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8');

assert.match(html, /id="thinkingMode"[^>]*checked/, 'Thinking mode should be visibly enabled by default.');
for (const id of ['terminalOutput', 'terminalState', 'copyTerminal', 'clearTerminal', 'terminalCount', 'terminalElapsed']) {
  assert.match(html, new RegExp(`id=\"${id}\"`), `Terminal should provide ${id}.`);
  assert.ok(app.includes(`$('${id}')`), `App should bind ${id}.`);
}
assert.match(html, /What every setting does/, 'The UI should offer a plain-language settings guide.');
for (const setting of ['Thinking mode', 'Artwork profile', 'GPU processing', 'Colour detail', 'Curve smoothing', 'Speckle cleanup', 'Fidelity target', 'Minimum vector region', 'Seam protection', 'Raster underlay', 'Curve fitting', 'Gradient fills', 'Large-image tiles', 'Working resolution']) {
  assert.ok(html.includes(`<dt>${setting}</dt>`), `The settings guide should explain ${setting}.`);
}
assert.match(app, /navigator\.hardwareConcurrency/, 'Hardware report should show browser-reported logical CPU threads.');
assert.match(app, /navigator\.deviceMemory/, 'Hardware report should use the coarse device memory estimate when available.');
assert.match(app, /navigator\.clipboard\?\.writeText/, 'Terminal copy control should use the Clipboard API when available.');
assert.match(app, /MAX_TERMINAL_LINES = 500/, 'Terminal output should be bounded to avoid unbounded memory growth.');
assert.match(worker, /GPU fallback selected CPU/, 'Actual GPU fallback decisions should be surfaced by the worker.');
assert.match(worker, /measuredPsnr: traced\.quantPsnr/, 'The worker should return the measured palette fidelity metric.');
assert.match(css, /@media \(max-width: 780px\)/, 'Mobile styles should apply below tablet width.');
assert.match(css, /@media \(max-width: 420px\)/, 'Narrow-phone styles should apply.');
assert.match(readme, /Thinking mode/i, 'README should document Thinking mode.');
assert.match(readme, /Conversion terminal/i, 'README should document the live conversion terminal.');

console.log('PASS terminal/thinking regression: default-on deep mode, complete settings guide, live log controls, bounded output, hardware reporting and responsive styles.');
