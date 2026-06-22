import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const extensionDir = join(repoRoot, 'extension');
const manifestPath = join(extensionDir, 'manifest.json');
const distDir = join(repoRoot, 'dist');

if (!existsSync(manifestPath)) {
  console.error('extension/manifest.json is missing.');
  process.exit(1);
}

const verify = spawnSync(process.execPath, [join(repoRoot, 'scripts', 'verify-extension.mjs')], {
  cwd: repoRoot,
  stdio: 'inherit'
});
if (verify.status !== 0) process.exit(verify.status ?? 1);

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const safeName = String(manifest.short_name || manifest.name || 'extension')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');
const zipPath = join(distDir, `${safeName}-mv3-${manifest.version}.zip`);

mkdirSync(distDir, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(date.getFullYear(), 1980);
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function u16(value) {
  const out = Buffer.alloc(2);
  out.writeUInt16LE(value);
  return out;
}

function u32(value) {
  const out = Buffer.alloc(4);
  out.writeUInt32LE(value >>> 0);
  return out;
}

function listFiles(dir) {
  const entries = [];
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (item.name === '.DS_Store' || item.name === 'Thumbs.db') continue;
    const full = join(dir, item.name);
    if (item.isDirectory()) entries.push(...listFiles(full));
    else if (item.isFile()) entries.push(full);
  }
  return entries;
}

const output = createWriteStream(zipPath);
const centralDirectory = [];
let offset = 0;

function write(buffer) {
  output.write(buffer);
  offset += buffer.length;
}

for (const file of listFiles(extensionDir).sort()) {
  const data = readFileSync(file);
  const stat = statSync(file);
  const name = relative(extensionDir, file).split(sep).join('/');
  const nameBuffer = Buffer.from(name, 'utf8');
  const { time, day } = dosDateTime(stat.mtime);
  const crc = crc32(data);
  const localOffset = offset;

  const localHeader = Buffer.concat([
    u32(0x04034b50),
    u16(20),
    u16(0x0800),
    u16(0),
    u16(time),
    u16(day),
    u32(crc),
    u32(data.length),
    u32(data.length),
    u16(nameBuffer.length),
    u16(0),
    nameBuffer
  ]);

  write(localHeader);
  write(data);

  centralDirectory.push({ nameBuffer, time, day, crc, size: data.length, offset: localOffset });
}

const centralStart = offset;
for (const entry of centralDirectory) {
  write(Buffer.concat([
    u32(0x02014b50),
    u16(20),
    u16(20),
    u16(0x0800),
    u16(0),
    u16(entry.time),
    u16(entry.day),
    u32(entry.crc),
    u32(entry.size),
    u32(entry.size),
    u16(entry.nameBuffer.length),
    u16(0),
    u16(0),
    u16(0),
    u16(0),
    u32(0),
    u32(entry.offset),
    entry.nameBuffer
  ]));
}
const centralSize = offset - centralStart;

write(Buffer.concat([
  u32(0x06054b50),
  u16(0),
  u16(0),
  u16(centralDirectory.length),
  u16(centralDirectory.length),
  u32(centralSize),
  u32(centralStart),
  u16(0)
]));

await new Promise((resolveDone, reject) => {
  output.end((error) => (error ? reject(error) : resolveDone()));
});

const digest = createHash('sha256').update(readFileSync(zipPath)).digest('hex');
console.log(`Packaged ${centralDirectory.length} files: ${relative(repoRoot, zipPath)}`);
console.log(`SHA-256 ${digest}`);
