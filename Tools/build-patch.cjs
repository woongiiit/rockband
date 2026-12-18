'use strict';
const { createHash } = require('node:crypto');
const { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } = require('node:fs');
const { dirname, join, relative } = require('node:path');

const ROOT = join(__dirname, '..');
const DEFAULT_WEB = join(ROOT, 'Web');
const DEFAULT_OUT = join(ROOT, 'Builds', 'Patch');
const MANIFEST_XML = join(ROOT, 'Android', 'AndroidManifest.xml');

function readNativeMeta(xmlPath = MANIFEST_XML) {
  const text = readFileSync(xmlPath, 'utf8');
  const codeMatch = text.match(/android:versionCode="(\d+)"/);
  const nameMatch = text.match(/android:versionName="([^"]+)"/);
  return {
    versionCode: codeMatch ? Number(codeMatch[1]) : 1,
    versionName: nameMatch ? nameMatch[1] : '0.1.0',
  };
}

function collectFiles(dir, baseDir = dir, list = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, baseDir, list);
    } else if (entry.isFile()) {
      const rel = relative(baseDir, full).replaceAll('\\', '/');
      if (rel === 'patch-meta.json' || rel === 'patch-config.json' || rel === 'manifest.json') continue;
      list.push({ rel, full });
    }
  }
  return list.sort((a, b) => a.rel.localeCompare(b.rel));
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function buildManifest({ webDir = DEFAULT_WEB, version, minNativeVersionCode, notes = '' } = {}) {
  const native = readNativeMeta();
  const files = {};
  for (const { rel, full } of collectFiles(webDir)) {
    if (rel === 'account.json') {
      const cfg = JSON.parse(readFileSync(full,'utf8'));
      if (!validAccountConfig(cfg)) throw Error('account.json accepts only a Supabase URL and sb_publishable_ key');
    }
    files[rel] = {
      sha256: sha256File(full),
      size: statSync(full).size,
    };
  }
  return {
    version: version || native.versionName,
    // Shell 3 still plays offline. Only the optional account bridge needs shell 4.
    minNativeVersionCode: Number.isInteger(minNativeVersionCode) ? minNativeVersionCode : 3,
    notes,
    builtAt: new Date().toISOString(),
    files,
  };
}

function diffManifests(localManifest, remoteManifest) {
  const localFiles = (localManifest && localManifest.files) || {};
  const remoteFiles = (remoteManifest && remoteManifest.files) || {};
  const changed = [];
  let downloadBytes = 0;
  for (const [rel, meta] of Object.entries(remoteFiles)) {
    const cur = localFiles[rel];
    if (!cur || cur.sha256 !== meta.sha256) {
      changed.push(rel);
      downloadBytes += Number(meta.size) || 0;
    }
  }
  return {
    changed,
    downloadBytes,
    totalFiles: Object.keys(remoteFiles).length,
  };
}

function writePatchBundle({ webDir = DEFAULT_WEB, outDir = DEFAULT_OUT, version, minNativeVersionCode, notes = '' } = {}) {
  const manifest = buildManifest({ webDir, version, minNativeVersionCode, notes });
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const rel of Object.keys(manifest.files)) {
    const dest = join(outDir, ...rel.split('/'));
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(webDir, ...rel.split('/')), dest);
  }
  const manifestPath = join(outDir, 'manifest.json');
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return { manifest, manifestPath, outDir };
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--version' && argv[i + 1]) opts.version = argv[++i];
    else if (arg === '--min-native' && argv[i + 1]) opts.minNativeVersionCode = Number(argv[++i]);
    else if (arg === '--notes' && argv[i + 1]) opts.notes = argv[++i];
    else if (arg === '--out' && argv[i + 1]) opts.outDir = argv[++i];
    else if (arg === '--web' && argv[i + 1]) opts.webDir = argv[++i];
    else if (arg === '--meta-only' && argv[i + 1]) opts.metaOnly = argv[++i];
  }
  return opts;
}

if (require.main === module) {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.metaOnly) {
    const manifest = buildManifest(opts);
    mkdirSync(dirname(opts.metaOnly), { recursive: true });
    writeFileSync(opts.metaOnly, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    console.log(`Wrote baseline patch metadata: ${opts.metaOnly} (v${manifest.version}, ${Object.keys(manifest.files).length} files)`);
  } else {
    const { manifest, outDir } = writePatchBundle(opts);
    const totalBytes = Object.values(manifest.files).reduce((sum, f) => sum + f.size, 0);
    console.log(`Built patch bundle: ${outDir}`);
    console.log(`Version: ${manifest.version} (minNativeVersionCode=${manifest.minNativeVersionCode})`);
    console.log(`Files: ${Object.keys(manifest.files).length} (${(totalBytes / 1024).toFixed(1)} KB total)`);
  }
}

function validAccountConfig(cfg) {
  return cfg && Object.keys(cfg).sort().join(',')==='publishableKey,url' &&
    typeof cfg.url==='string' && typeof cfg.publishableKey==='string' &&
    ((!cfg.url && !cfg.publishableKey) ||
      (/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(cfg.url) &&
       /^sb_publishable_[A-Za-z0-9_-]{16,150}$/.test(cfg.publishableKey)));
}
module.exports = { buildManifest, diffManifests, readNativeMeta, writePatchBundle, validAccountConfig };
