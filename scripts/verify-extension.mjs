import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const extensionDir = join(repoRoot, 'extension');
const manifestPath = join(extensionDir, 'manifest.json');

const failures = [];
const warnings = [];

function ok(message) {
  console.log(`OK  ${message}`);
}

function fail(message) {
  failures.push(message);
  console.error(`ERR ${message}`);
}

function warn(message) {
  warnings.push(message);
  console.warn(`WARN ${message}`);
}

function requireFile(path, label = path) {
  if (!existsSync(path) || !statSync(path).isFile()) {
    fail(`${label} is missing`);
    return false;
  }
  return true;
}

function walk(dir) {
  const entries = [];
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, item.name);
    if (item.isDirectory()) entries.push(...walk(full));
    else if (item.isFile()) entries.push(full);
  }
  return entries;
}

function collectManifestRefs(manifest) {
  const refs = [];

  if (manifest.action?.default_popup) refs.push(manifest.action.default_popup);
  const actionIcon = manifest.action?.default_icon;
  if (typeof actionIcon === 'string') refs.push(actionIcon);
  if (actionIcon && typeof actionIcon === 'object') refs.push(...Object.values(actionIcon));

  if (manifest.background?.service_worker) refs.push(manifest.background.service_worker);
  if (manifest.icons) refs.push(...Object.values(manifest.icons));

  for (const script of manifest.content_scripts ?? []) {
    refs.push(...(script.css ?? []));
    refs.push(...(script.js ?? []));
  }

  for (const group of manifest.web_accessible_resources ?? []) {
    refs.push(...(group.resources ?? []));
  }

  return [...new Set(refs)].sort();
}

console.log('Verifying Separate Window MV3 extension...');

if (!existsSync(extensionDir)) fail('extension directory is missing');
if (!requireFile(manifestPath, 'extension/manifest.json')) process.exit(1);

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

if (manifest.manifest_version === 3) ok('manifest_version is 3');
else fail(`manifest_version should be 3, got ${manifest.manifest_version}`);

if (manifest.background?.service_worker) ok(`service worker declared: ${manifest.background.service_worker}`);
else fail('background.service_worker is not declared');

if (manifest.action) ok('action entry is declared');
else fail('action entry is missing');

if (manifest.permissions?.includes('scripting')) ok('scripting permission is declared');
else fail('scripting permission is missing');

if (Array.isArray(manifest.host_permissions) && manifest.host_permissions.length > 0) ok('host_permissions are declared');
else fail('host_permissions are missing');

if (Array.isArray(manifest.web_accessible_resources) && manifest.web_accessible_resources.every((item) => Array.isArray(item.resources) && Array.isArray(item.matches))) {
  ok('web_accessible_resources uses MV3 object form');
} else {
  fail('web_accessible_resources must use MV3 object form');
}

let refCount = 0;
for (const ref of collectManifestRefs(manifest)) {
  refCount += 1;
  requireFile(join(extensionDir, ref), `manifest reference ${ref}`);
}
if (refCount > 0) ok(`manifest references checked: ${refCount}`);

const textFiles = walk(extensionDir).filter((file) => /\.(js|json|html|css)$/i.test(file));
const forbiddenPatterns = [
  [/chrome\.extension\b/, 'chrome.extension'],
  [/getBackgroundPage\s*\(/, 'getBackgroundPage()'],
  [/chrome\.browserAction\b/, 'chrome.browserAction'],
  [/chrome\.tabs\.executeScript\b/, 'chrome.tabs.executeScript'],
  [/"manifest_version"\s*:\s*2/, 'manifest_version: 2'],
  [/\bpersistent\s*:\s*true\b/, 'persistent: true']
];

for (const file of textFiles) {
  const text = readFileSync(file, 'utf8');
  for (const [pattern, label] of forbiddenPatterns) {
    if (pattern.test(text)) fail(`MV2 residual ${label} in ${relative(repoRoot, file)}`);
  }
}
ok(`MV2 residual scan checked ${textFiles.length} text files`);

const jsSyntaxTargets = [
  'js/service_worker.js',
  'js/mv3_background.js',
  'js/popup.js',
  'js/communication.js'
];

for (const target of jsSyntaxTargets) {
  const file = join(extensionDir, target);
  if (!requireFile(file, target)) continue;
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status === 0) ok(`syntax check passed: ${target}`);
  else fail(`syntax check failed: ${target}\n${result.stderr || result.stdout}`);
}

if (!existsSync(join(extensionDir, '_metadata'))) ok('Chrome Web Store _metadata directory is absent');
else warn('_metadata directory should not be published to GitHub');

if (warnings.length > 0) console.log(`Warnings: ${warnings.length}`);

if (failures.length > 0) {
  console.error(`Verification failed with ${failures.length} issue(s).`);
  process.exit(1);
}

console.log('Verification passed.');
