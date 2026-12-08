import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const DIST_DIR = path.join(ROOT, 'dist');
const RELEASE_DIR = path.join(ROOT, 'release-dist');
const MANIFEST_NAME = 'INTEGRITY.sha256';
const VERIFY_ONLY = process.argv.includes('--verify');

function listFilesRecursive(dir, baseDir = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...listFilesRecursive(full, baseDir));
    } else if (entry.isFile()) {
      const rel = path.relative(baseDir, full).replace(/\\/g, '/');
      if (rel !== MANIFEST_NAME) out.push(rel);
    }
  }
  return out.sort();
}

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

if (VERIFY_ONLY) {
  const manifestPath = path.join(RELEASE_DIR, MANIFEST_NAME);
  if (!fs.existsSync(manifestPath)) {
    console.error('[FAIL] Missing release-dist/INTEGRITY.sha256. Run npm run build:release first.');
    process.exit(1);
  }
  const lines = fs
    .readFileSync(manifestPath, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  let okCount = 0;
  for (const line of lines) {
    const [expectedHash, ...rest] = line.split(/\s+/);
    const relPath = rest.join(' ');
    const target = path.join(RELEASE_DIR, relPath);
    if (!fs.existsSync(target)) {
      console.error(`[TAMPERED/MISSING] ${relPath}`);
      process.exit(1);
    }
    const actualHash = sha256File(target);
    if (actualHash !== expectedHash) {
      console.error(`[TAMPERED HASH MISMATCH] ${relPath}`);
      process.exit(1);
    }
    okCount += 1;
  }
  console.log(`[PASS] Integrity verified: ${okCount} sealed files in release-dist/ match SHA-256.`);
  process.exit(0);
}

if (!fs.existsSync(DIST_DIR)) {
  console.error('[FAIL] dist/ not found. Run npm run build first.');
  process.exit(1);
}

// Create clean source-free release-dist/ (NO src/, NO server/, NO .map files!)
fs.rmSync(RELEASE_DIR, { recursive: true, force: true });
fs.cpSync(DIST_DIR, RELEASE_DIR, { recursive: true });

// Remove any accidental sourcemaps if present
for (const rel of listFilesRecursive(RELEASE_DIR)) {
  if (rel.endsWith('.map')) {
    fs.unlinkSync(path.join(RELEASE_DIR, rel));
  }
}

// Required for GitHub Pages static deployment
fs.writeFileSync(path.join(RELEASE_DIR, '.nojekyll'), '');

// Generate SHA-256 tamper-detection manifest for every shipped file
const files = listFilesRecursive(RELEASE_DIR);
const manifestLines = files.map((rel) => `${sha256File(path.join(RELEASE_DIR, rel))}  ${rel}`);
fs.writeFileSync(path.join(RELEASE_DIR, MANIFEST_NAME), `${manifestLines.join('\n')}\n`, 'utf8');

console.log(`[OK] Sealed source-free release bundle in release-dist/ (${files.length} files).`);
console.log(`[OK] SHA-256 manifest written to release-dist/${MANIFEST_NAME}.`);
