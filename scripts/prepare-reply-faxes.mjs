// Rebuild on this machine with the PA Intake reader and its installed English model.
// First run npm run data. Pass the PA Intake runtime directory and optionally --check.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
if (!process.argv[2]) throw new Error('Pass the local PA Intake runtime directory');
const runtime = resolve(process.argv[2]);
const verify = process.argv.includes('--check');
const { createOcr } = await import(pathToFileURL(join(runtime, 'services/ocr/index.js')));
const engine = JSON.parse(await readFile(join(runtime, 'node_modules/tesseract.js/package.json'), 'utf8'));
const scratch = await mkdtemp(join(tmpdir(), 'desk-fax-'));
const source = join(root, 'src/data/desk.json');
const desk = JSON.parse(await readFile(source, 'utf8'));
const patient = desk.patients['G-301'];
assert.equal(desk.store.synthetic, true);

function field(text, label) {
  const match = text.match(new RegExp('^' + label + ':\\s*(.+)$', 'mi'));
  assert.ok(match, 'Unreadable fixture field ' + label);
  return match[1].trim();
}

function strength(text) {
  const match = text.match(/\b(\d+(?:\.\d+)?)\s*mg\b/i);
  assert.ok(match, 'Missing strength in OCR line ' + text);
  return Number(match[1]);
}

async function main() {
  execFileSync('python3', [join(root, 'scripts/prepare-reply-faxes.py'), source, join(runtime, 'assets'), scratch]);
  const reader = await createOcr();
  const evidence = {};
  const files = [];
  try {
    for (const id of ['next', 'current', 'ambiguous']) {
      const image = 'dana-' + id + '.png';
      const pagePath = join(scratch, image);
      const bytes = await readFile(pagePath);
      const result = await reader.recognize(pagePath);
      const text = result.text;
      const caseId = field(text, 'Case');
      const fields = Object.fromEntries(['Patient', 'Prescriber', 'Order', 'Note'].map(key => [key.toLowerCase(), field(text, key)]));
      assert.equal(caseId, patient.id);
      assert.equal(fields.patient, patient.name);
      assert.equal(fields.prescriber, patient.prescriber.name);
      const order = strength(fields.order);
      const note = strength(fields.note);
      assert.ok(fields.order.startsWith(desk.products[patient.product].brand + ' '));
      assert.equal(order, patient.analysis[id === 'current' ? 'current' : 'next']);
      assert.equal(note, patient.analysis[id === 'next' ? 'next' : 'current']);
      assert.equal(order !== note, id === 'ambiguous');
      evidence[id] = {
        id, caseId, image, sha256: createHash('sha256').update(bytes).digest('hex'),
        engine: 'Tesseract.js ' + engine.version, fields, conflict: order !== note, text
      };
      files.push([join(root, 'public/reply-faxes', image), bytes]);
    }
  } finally { await reader.close(); }
  files.push([join(root, 'src/ui/faxReads.json'), Buffer.from(JSON.stringify(evidence, null, 2) + '\n')]);
  if (!verify) await mkdir(join(root, 'public/reply-faxes'), { recursive: true });
  for (const [file, bytes] of files) {
    if (verify) assert.ok(bytes.equals(await readFile(file)), 'Source page or OCR drift in ' + file);
    else await writeFile(file, bytes);
  }
  for (const item of Object.values(evidence)) console.log(item.id, item.sha256, item.fields.order, item.fields.note);
}
try { await main(); } finally { await rm(scratch, { recursive: true, force: true }); }
