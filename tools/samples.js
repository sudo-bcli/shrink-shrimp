// Deterministic, self-contained raster scans for the desktop demo. No user PDFs.
const { mkdir, writeFile } = require('node:fs/promises');
const path = require('node:path');
const { deflateSync } = require('node:zlib');

// A grainy print with a sun and successive layers of water or mountains.
function landscape(width, height, variant) {
  const pixels = Buffer.alloc(width * height * 3);
  const sky = [[250, 166, 123], [98, 192, 215], [218, 154, 179]][variant];
  const sunX = [0.31, 0.7, 0.48][variant];
  let seed = variant + 1;
  for (let x = 0; x < width; x++) {
    const u = x / width;
    const ridges = Array.from({ length: 7 }, (_, i) =>
      0.43 + 0.08 * i + (variant === 1 ? 0.016 : 0.06) *
      Math.sin(u * (9 + i) + 3 * i) + 0.009 * Math.cos(35 * u + i));
    for (let y = 0; y < height; y++) {
      const v = y / height;
      const layer = ridges.findLastIndex(edge => v > edge);
      const border = u < 0.06 || u > 0.94 || v < 0.045 || v > 0.955;
      const sun = (u - sunX) ** 2 + ((v - 0.34) * height / width) ** 2 < 0.145 ** 2;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const grain = (seed >>> 28) - 8;
      for (let c = 0; c < 3; c++) {
        const tone = border || (sun && layer < 0) ? [247, 241, 226][c]
          : layer < 0 ? sky[c] + (v - 0.25) * [45, 125, 88][c]
          : [16, 29, 58][c] + (7 - layer) * [13, 22, 18][c];
        pixels[(y * width + x) * 3 + c] = Math.min(255, tone + grain);
      }
    }
  }
  return deflateSync(pixels, { level: 1 });
}

// Embed one 300 dpi RGB image on a 3:4 portrait sheet.
function scan(width, variant) {
  const height = width * 4 / 3;
  const w = width * 72 / 300;
  const h = height * 72 / 300;
  const image = landscape(width, height, variant);
  const draw = `q ${w} 0 0 ${h} 0 0 cm /Scan Do Q\n`;
  const chunks = [Buffer.from('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n', 'latin1')];
  const offsets = [];
  const position = () => chunks.reduce((length, chunk) => length + chunk.length, 0);
  function object(dictionary, stream) {
    offsets.push(position());
    const length = stream ? ` /Length ${stream.length}` : '';
    chunks.push(Buffer.from(`${offsets.length} 0 obj\n<< ${dictionary}${length} >>\n`));
    if (stream) chunks.push(Buffer.from('stream\n'), stream, Buffer.from('\nendstream\n'));
    chunks.push(Buffer.from('endobj\n'));
  }
  object('/Type /Catalog /Pages 2 0 R');
  object('/Type /Pages /Kids [3 0 R] /Count 1');
  object(`/Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Scan 4 0 R >> >> /Contents 5 0 R`);
  object(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode`, image);
  object('', Buffer.from(draw));
  const xref = offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  chunks.push(Buffer.from(`xref\n0 6\n0000000000 65535 f \n${xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${position()}\n%%EOF\n`));
  return Buffer.concat(chunks);
}

async function createSamples(dir) {
  await mkdir(dir, { recursive: true });
  const files = ['旅行手记', '海洋图鉴', '扫描画册'].map(name => path.resolve(dir, `${name}.pdf`));
  for (const [index, file] of files.entries()) {
    await writeFile(file, scan(1440 + index * 360, index), { flag: 'wx' });
  }
  return files;
}

module.exports = { createSamples };
