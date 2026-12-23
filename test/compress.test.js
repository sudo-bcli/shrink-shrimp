'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { compress, findGhostscript } = require('../lib/compress');

// A one-inch page with either an uncompressed 600 dpi grayscale scan or no image.
function samplePDF(scan = true) {
  const commands = scan ? '72 0 0 72 0 0 cm /Scan Do\n' : '';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 72 72] /Resources << ${scan ? '/XObject << /Scan 5 0 R >>' : ''} >> /Contents 4 0 R >>`,
    `<< /Length ${commands.length} >>\nstream\n${commands}endstream`
  ];
  if (scan) {
    const image = Buffer.alloc(600 * 600);
    for (let i = 0; i < image.length; i++) image[i] = (i % 600) * Math.floor(i / 600);
    objects.push(`<< /Type /XObject /Subtype /Image /Width 600 /Height 600 /BitsPerComponent 8 /ColorSpace /DeviceGray /Length ${image.length} >>\nstream\n${image.toString('latin1')}\nendstream`);
  }
  let pdf = '%PDF-1.4\n';
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, i) => {
    xref += `${String(pdf.length).padStart(10, '0')} 00000 n \n`;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  return Buffer.from(`${pdf}${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`, 'latin1');
}

async function sandbox(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'shrimp-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  t.mock.method(os, 'tmpdir', () => dir);
  return dir;
}

test('rejects non-PDFs, invalid options, missing executables and cancelled work', async t => {
  const dir = await sandbox(t);
  const input = path.join(dir, 'file.pdf');
  const gs = path.join(dir, 'missing-gs');
  await fs.writeFile(input, 'Not a PDF.');
  await assert.rejects(compress(input, { gs }), { code: 'INVALID_PDF' });
  await assert.rejects(compress(dir, { gs }), { code: 'INVALID_PDF' });
  await fs.writeFile(input, samplePDF(false));
  await assert.rejects(compress(input, { gs, preset: 'constructor' }), { code: 'INVALID_PRESET' });
  await assert.rejects(compress(input, { gs, signal: AbortSignal.abort() }), { code: 'ABORT_ERR' });
  await assert.rejects(compress(input, { gs: null }), { code: 'GS_MISSING' });
  await assert.rejects(compress(input, { gs }), { code: 'GS_MISSING' });
  assert.deepEqual(await fs.readdir(dir), ['file.pdf']);
});

test('Ghostscript compresses every preset and never overwrites existing files', async t => {
  const gs = await findGhostscript();
  if (!gs) return t.skip('Install Ghostscript for integration tests.');
  const dir = await sandbox(t);
  const name = '扫描件 🦐 %d & (1)';
  const input = path.join(dir, name + '.PdF');
  const old = path.join(dir, `shrink_${name}.pdf`);
  const pdf = samplePDF();
  await fs.writeFile(input, pdf);
  await fs.writeFile(old, 'previous copy');
  for (const [index, preset] of ['small', 'balanced', 'quality'].entries()) {
    const { output, before, after } = await compress(input, { gs, preset });
    assert.equal(output, path.join(dir, `shrink_${name} (${index + 2}).pdf`));
    const result = await fs.readFile(output);
    assert.equal(before, pdf.length);
    assert.equal(after, result.length);
    assert.ok(after > 0 && after < before);
    assert.equal(result.toString('ascii', 0, 5), '%PDF-');
    assert.match(result.toString('latin1'), /%%EOF\s*$/);
    const dpi = [96, 150, 300][index];
    assert.match(result.toString('latin1'), new RegExp(`/Width\\s+${dpi}\\b`));
    assert.match(result.toString('latin1'), new RegExp(`/Height\\s+${dpi}\\b`));
  }
  assert.deepEqual(await fs.readFile(input), pdf);
  assert.equal(await fs.readFile(old, 'utf8'), 'previous copy');
  assert.equal((await fs.readdir(dir)).length, 5);
});

test('Ghostscript discards larger and failed conversions, including temporary files', async t => {
  const gs = await findGhostscript();
  if (!gs) return t.skip('Install Ghostscript for integration tests.');
  const dir = await sandbox(t);
  const input = path.join(dir, 'page.pdf');
  const tiny = samplePDF(false);
  await fs.writeFile(input, tiny);
  const result = await compress(input, { gs });
  assert.equal(result.before, tiny.length);
  assert.ok(result.after >= result.before);
  assert.equal(result.output, null);
  await fs.writeFile(input, '%PDF-1.4\nBroken document');
  await assert.rejects(compress(input, { gs }), { code: 'GS_FAILED' });
  assert.deepEqual(await fs.readdir(dir), ['page.pdf']);
});
