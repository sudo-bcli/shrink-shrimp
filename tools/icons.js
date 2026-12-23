// Package the same part of the homepage cover at the system icon sizes.
// Run from the project root with Node and FFmpeg when the cover changes.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');

function png(size) {
  const side = Math.max(512, size);
  const round = 'hypot(max(abs(X-W/2)-W*.30,0),max(abs(Y-H/2)-H*.30,0))';
  const filter = [
    'crop=ih:ih:(iw-ih)*0.36:0',
    'scale=' + side + ':' + side + ':flags=lanczos', 'format=rgba',
    "geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*clip(W*.2-" + round + ",0,1)'",
    'scale=' + size + ':' + size + ':flags=lanczos', 'format=rgba'
  ].join(',');
  return execFileSync('ffmpeg', ['-v', 'error', '-i', 'docs/media/shrimp.webp',
    '-vf', filter, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-']);
}

fs.mkdirSync('assets/icon', { recursive: true });
fs.writeFileSync('assets/icon/app.png', png(512));
const sizes = [16, 24, 32, 48, 64, 128, 256];
const toc = Buffer.alloc(6 + 16 * sizes.length);
toc.writeUInt16LE(1, 2);
toc.writeUInt16LE(sizes.length, 4);
let offset = toc.length;
const images = sizes.map((size, i) => {
  const data = png(size);
  const entry = 6 + 16 * i;
  toc[entry] = toc[entry + 1] = size % 256;
  toc.writeUInt16LE(1, entry + 4);
  toc.writeUInt16LE(32, entry + 6);
  toc.writeUInt32LE(data.length, entry + 8);
  toc.writeUInt32LE(offset, entry + 12);
  offset += data.length;
  return data;
});
fs.writeFileSync('assets/icon/app.ico', Buffer.concat([toc, ...images]));
