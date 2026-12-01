#!/usr/bin/env node
/* Writes a small redirect page at each old address, so links made before a page moved keep working:
 *   - site-level pages that once lived at the root (problems.html#p=disk:48213:2 now opens pages/problems.html#p=disk:48213:2);
 *   - module pages from before modules had permanent ids, when their file names carried a number (modules/06-scheduling.html
 *     now opens modules/scheduling.html). Module addresses are permanent now, so this list only ever grows.
 *
 *   node tools/build-redirects.js <output folder>
 *
 * The deploy workflow runs this on the assembled site, so the repository itself holds no stubs. The redirect keeps the ?query and #hash. */
"use strict";
const fs = require("node:fs"), path = require("node:path");

const ROOT = path.resolve(__dirname, "..");

/** Names (without .html) of the pages that once lived at the site root. */
function movedPages() { return fs.readdirSync(path.join(ROOT, "pages")).filter((f) => f.endsWith(".html")).map((f) => f.slice(0, -5)).sort(); }

/**
 * Every numbered module address the site has used, and the permanent id it now redirects to. Three numberings existed:
 * the order the modules were written, the first course order (19 modules) and the course order with Cryptography added (20).
 * Never remove an entry: someone may still have the old link.
 */
const LEGACY_MODULE_PAGES = {
  // written order
  "01-fundamentals": "fundamentals", "02-security": "security", "03-processes": "processes", "04-scheduling": "scheduling", "05-threads": "threads",
  "06-synchronization": "synchronization", "07-deadlocks": "deadlocks", "08-memory": "memory", "09-virtual-memory": "virtual-memory", "10-disk-io": "disk-io",
  "11-file-systems": "file-systems", "12-os-landscape": "os-landscape", "13-ipc": "ipc", "14-virtualization": "virtualization", "15-monitors": "monitors",
  "16-boot": "boot", "17-advanced-scheduling": "advanced-scheduling", "18-security-depth": "security-depth", "19-storage-reliability": "storage-reliability",
  // first course order
  "03-security-depth": "security-depth", "04-boot": "boot", "05-processes": "processes", "06-scheduling": "scheduling", "07-threads": "threads",
  "08-advanced-scheduling": "advanced-scheduling", "09-synchronization": "synchronization", "10-monitors": "monitors", "11-deadlocks": "deadlocks", "12-ipc": "ipc",
  "13-memory": "memory", "14-virtual-memory": "virtual-memory", "15-disk-io": "disk-io", "16-file-systems": "file-systems", "17-storage-reliability": "storage-reliability",
  "18-os-landscape": "os-landscape", "19-virtualization": "virtualization",
  // course order with Cryptography
  "04-cryptography": "crypto", "05-boot": "boot", "06-processes": "processes", "07-scheduling": "scheduling", "08-threads": "threads",
  "09-advanced-scheduling": "advanced-scheduling", "10-synchronization": "synchronization", "11-monitors": "monitors", "12-deadlocks": "deadlocks",
  "14-memory": "memory", "15-virtual-memory": "virtual-memory", "16-disk-io": "disk-io", "17-file-systems": "file-systems", "18-storage-reliability": "storage-reliability",
  "19-os-landscape": "os-landscape", "20-virtualization": "virtualization"
};

/** A redirect page to `to` (relative to where the stub is written). */
function stub(name, to) {
  to = to || `pages/${name}.html`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>This page has moved — OS Concepts</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${to}">
<meta http-equiv="refresh" content="0; url=${to}">
<script>location.replace("${to}" + location.search + location.hash);</script>
</head>
<body>
<p>This page has moved to <a href="${to}">${to}</a>.</p>
</body>
</html>
`;
}

function write(outDir) {
  const names = movedPages();
  names.forEach((n) => fs.writeFileSync(path.join(outDir, `${n}.html`), stub(n)));
  const modDir = path.join(outDir, "modules");
  if (!fs.existsSync(modDir)) fs.mkdirSync(modDir, { recursive: true });
  const old = Object.entries(LEGACY_MODULE_PAGES).filter(([name]) => !fs.existsSync(path.join(modDir, `${name}.html`)));   // never overwrite a real page
  old.forEach(([name, id]) => fs.writeFileSync(path.join(modDir, `${name}.html`), stub(name, `${id}.html`)));
  return [...names, ...old.map(([name]) => `modules/${name}`)];
}

module.exports = { movedPages, stub, write, LEGACY_MODULE_PAGES };

if (require.main === module) {
  const out = process.argv[2];
  if (!out || !fs.existsSync(out)) { console.error("Usage: node tools/build-redirects.js <existing output folder>"); process.exit(1); }
  console.log(`Wrote ${write(out).length} redirect pages to ${out}`);
}
