const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Batch } = require('../lib/batch');

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shrimp-queue-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const names = ['first.pdf', '中文 & 2.PDF', 'ignored.txt'];
  const paths = names.map(name => path.join(dir, name));
  for (const file of paths) await fs.writeFile(file, 'invalid PDF');
  const states = [];
  const batch = new Batch(() => states.push(batch.snapshot()));
  return { batch, states, paths };
}

test('filters duplicates, invalid paths and non-PDF files and clears the queue', async t => {
  const { batch, paths } = await setup(t);
  assert.equal(await batch.add([...paths, paths[0], 'relative.pdf', null]), 4);
  const { items } = batch.snapshot();
  assert.deepEqual(items.map(item => item.name), ['first.pdf', '中文 & 2.PDF']);
  batch.remove(items[0].id);
  assert.equal(batch.snapshot().items.length, 1);
  assert.equal(await batch.add([paths[1]]), 1);
  batch.clear();
  assert.deepEqual(batch.snapshot().items, []);
});

test('a bad file does not stall the remaining batch', async t => {
  const { batch, paths, states } = await setup(t);
  await batch.add(paths);
  batch.gs = process.execPath; // Bad signatures must fail before spawning a worker.
  await batch.start('balanced');
  assert.equal(batch.phase, 'done');
  assert.deepEqual(batch.items.map(item => item.error), ['INVALID_PDF', 'INVALID_PDF']);
  assert.ok(states.some(state => state.items[0]?.status === 'failed' && state.items[1]?.status === 'running'));
  batch.clear();
  assert.equal(batch.phase, 'idle');
});

test('stopping prevents later work and blocks queue mutations until done', async t => {
  const { batch, paths } = await setup(t);
  await batch.add(paths);
  batch.gs = process.execPath;
  const finished = batch.start('small');
  batch.remove(batch.items[0].id);
  batch.clear();
  batch.stop();
  await finished;
  assert.equal(batch.phase, 'done');
  assert.deepEqual(batch.items.map(item => item.status), ['cancelled', 'cancelled']);
});

test('a failed check can be retried without losing queued files', async t => {
  const { batch, paths, states } = await setup(t);
  assert.equal(batch.snapshot().detecting, true);
  await batch.add(paths);
  assert.equal(await batch.detect(async () => { throw new Error('Probe failed'); }), false);
  assert.equal(batch.snapshot().detecting, false);
  assert.equal(await batch.detect(async () => null), false);
  await batch.start('balanced');
  assert.equal(batch.phase, 'idle');
  assert.deepEqual(batch.items.map(item => item.status), ['waiting', 'waiting']);
  assert.equal(await batch.detect(async () => process.execPath), true);
  assert.equal(states.at(-2).detecting, true);
  assert.equal(states.at(-1).available, true);
  assert.equal(states.at(-1).detecting, false);
  assert.equal(batch.items.length, 2);
});

test('a vanished executable pauses work and preserves finished results on retry', async t => {
  const { batch, paths } = await setup(t);
  await fs.writeFile(paths[1], '%PDF-1.4\n%%EOF');
  await batch.add(paths);
  await batch.detect(async () => path.join(path.dirname(paths[0]), 'missing-gs.exe'));
  await batch.start('balanced');
  assert.equal(batch.phase, 'idle');
  assert.equal(batch.snapshot().available, false);
  assert.deepEqual(batch.items.map(item => item.status), ['failed', 'waiting']);
  // A previous failure must not be retried even if its source disappears.
  await fs.unlink(paths[0]);
  await fs.writeFile(paths[1], 'invalid PDF');
  await batch.detect(async () => process.execPath);
  await batch.start('balanced');
  assert.equal(batch.phase, 'done');
  assert.deepEqual(batch.items.map(item => item.error), ['INVALID_PDF', 'INVALID_PDF']);
});
