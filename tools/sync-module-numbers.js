#!/usr/bin/env node
/* Keeps the "Module N" wording in pages and data in step with the reading order.
 *
 * A module's number is not stored anywhere: it is the module's position in OSData.parts (js/data/modules.js). Prose, however, says
 * "see Module 7". tools/module-numbers.json records the numbering that prose currently uses ({ id: number }). When the reading order
 * changes, this tool rewrites every "Module N" and "Modules A, B and C" from the recorded number to the new one (going through the id,
 * so nothing is shifted twice) and then records the new numbering.
 *
 *   node tools/sync-module-numbers.js           update the wording and tools/module-numbers.json
 *   node tools/sync-module-numbers.js --check   fail if the recorded numbering is out of date, or if a link that says "Module N"
 *                                               points at a different module (npm run check runs this)
 *
 * Page addresses never change: modules/<id>.html. CHANGELOG.md is left alone, because its entries describe the site as it was. */
"use strict";
const fs = require("node:fs"), path = require("node:path"), { execFileSync } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const STATE = path.join(__dirname, "module-numbers.json");
const SKIP = [/^node_modules\//, /^js\/vendor\//, /^images\//, /^DOCKER_HANDS_ON_SPEC\.md$/, /^CHANGELOG\.md$/, /search-index\.js$/, /glossary-index\.js$/,
  /^tools\/module-numbers\.json$/, /^tests\/numbering\.test\.js$/, /\.(png|jpe?g|gif|ico|svg|woff2?|pdf)$/i];   // the numbering test holds sample text on purpose

function currentNumbers() {
  globalThis.window = globalThis;
  delete require.cache[require.resolve("../js/data/modules.js")];
  require("../js/data/modules.js");
  return Object.fromEntries(globalThis.OSData.modules.map((m) => [m.id, m.n]));
}
const readState = () => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : null);
const writeState = (nums) => fs.writeFileSync(STATE, JSON.stringify(nums, null, 2) + "\n");

function textFiles() {
  let list;
  try { list = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).split("\n"); }
  catch (e) { list = []; }
  return list.filter(Boolean).filter((f) => !SKIP.some((r) => r.test(f)) && /\.(html|js|md|yml|css|txt)$/.test(f) && fs.existsSync(path.join(ROOT, f)));
}

/** Rewrite "Module N" / "Modules A, B and C" with map(oldNumber) -> newNumber (numbers the map does not know are left alone). */
function renumberText(text, map) {
  const one = (d) => String(map[+d] !== undefined ? map[+d] : d);
  return text
    .replace(/\bModules (\d+(?:(?:,\s*|\s+(?:and|or|to)\s+|\s*[–-]\s*)\d+)+)/g, (m, list) => "Modules " + list.replace(/\d+/g, one))
    .replace(/\bModule (\d+)\b/g, (m, d) => "Module " + one(d));
}

/** Links whose text says "Module N" but whose target is a different module. Returns ["file: text -> href"]. */
function mismatchedLinks(nums) {
  const bad = [];
  for (const f of textFiles().filter((x) => x.endsWith(".html"))) {
    const html = fs.readFileSync(path.join(ROOT, f), "utf8"), inModules = f.startsWith("modules/");
    for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"#?]*)[^"]*"[^>]*>([^<]*)<\/a>/g)) {
      const [, href, text] = m, said = /^Module (\d+)\b/.exec(text.trim());
      if (!said) continue;
      const target = /(?:^|\/)modules\/([a-z][a-z0-9-]*)\.html$/.exec(href) || (inModules && /^([a-z][a-z0-9-]*)\.html$/.exec(href));
      if (!target || nums[target[1]] === undefined) continue;
      if (nums[target[1]] !== +said[1]) bad.push(`${f}: "${text.trim()}" links to ${target[1]}, which is Module ${nums[target[1]]}`);
    }
  }
  return bad;
}

function sync() {
  const now = currentNumbers(), was = readState();
  if (!was) { writeState(now); console.log("Recorded the current numbering in tools/module-numbers.json (nothing rewritten)."); return; }
  const map = {};   // old number -> new number, through the id
  for (const [id, n] of Object.entries(was)) if (now[id] !== undefined) map[n] = now[id];
  const changed = Object.entries(map).filter(([a, b]) => +a !== b);
  if (!changed.length && Object.keys(now).length === Object.keys(was).length) { console.log("The module numbering has not changed."); return; }
  let files = 0;
  for (const f of textFiles()) {
    const p = path.join(ROOT, f), before = fs.readFileSync(p, "utf8"), after = renumberText(before, map);
    if (after !== before) { fs.writeFileSync(p, after); files++; console.log("updated", f); }
  }
  writeState(now);
  console.log(`Renumbered ${changed.length} module(s) in ${files} file(s). Now run: npm run build:search && node tools/build-glossary-index.js && node tools/build-meta.js`);
}

function check() {
  const now = currentNumbers(), was = readState(), problems = [];
  if (!was) problems.push("tools/module-numbers.json is missing. Run: node tools/sync-module-numbers.js");
  else if (JSON.stringify(Object.entries(was).sort()) !== JSON.stringify(Object.entries(now).sort())) problems.push("The reading order changed since the module numbers in the text were last updated. Run: node tools/sync-module-numbers.js");
  else problems.push(...mismatchedLinks(now));
  if (problems.length) { problems.forEach((p) => console.error(p)); process.exitCode = 1; }
  else console.log("Module numbers in the text are up to date.");
}

module.exports = { renumberText, mismatchedLinks, currentNumbers };

if (require.main === module) (process.argv.includes("--check") ? check : sync)();
