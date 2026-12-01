/* Module numbering: numbers come from the reading order, prose is rewritten through the ids, and links that say "Module N" must point
 * at module N. Node only (the tool reads files). */
(function () {
  "use strict";
  if (typeof require === "undefined") return;
  const fs = require("node:fs"), path = require("node:path");
  const T = require("../tools/sync-module-numbers.js");
  const ROOT = path.resolve(__dirname, "..");

  QUnit.module("module numbering");

  QUnit.test("renumberText rewrites single references and lists, through the old -> new map, never twice", (assert) => {
    const map = { 4: 5, 5: 4, 7: 8 };   // two modules swapped, one moved
    assert.equal(T.renumberText("See Module 4 and Module 5.", map), "See Module 5 and Module 4.", "a swap does not collapse into one number");
    assert.equal(T.renumberText("Modules 4, 5 and 7 cover it.", map), "Modules 5, 4 and 8 cover it.");
    assert.equal(T.renumberText("Modules 4–7", map), "Modules 5–8");
    assert.equal(T.renumberText("Module 12 stays; Module 40 is unknown.", map), "Module 12 stays; Module 40 is unknown.", "numbers the map does not know are left alone");
    assert.equal(T.renumberText("Lab 4 and Part 4 are not modules.", map), "Lab 4 and Part 4 are not modules.");
    assert.equal(T.renumberText("Module 45", { 4: 5 }), "Module 45", "whole numbers only");
  });

  QUnit.test("The recorded numbering matches the reading order, and every 'Module N' link in the pages points at module N", (assert) => {
    const recorded = JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "module-numbers.json"), "utf8"));
    assert.deepEqual(recorded, T.currentNumbers(), "tools/module-numbers.json is current (run node tools/sync-module-numbers.js after reordering)");
    assert.deepEqual(T.mismatchedLinks(T.currentNumbers()), [], "no link says one module number and points at another");
    const wrong = Object.assign({}, T.currentNumbers(), { scheduling: 99 });
    assert.ok(T.mismatchedLinks(wrong).length > 0, "the link check would catch a stale number");
  });

  QUnit.test("Every module page is modules/<id>.html and no page name carries a number", (assert) => {
    const files = fs.readdirSync(path.join(ROOT, "modules"));
    assert.deepEqual(files.filter((f) => /^\d/.test(f)), [], "no numbered file names");
    assert.deepEqual(fs.readdirSync(path.join(ROOT, "js", "sims")).filter((f) => /^m\d\d-/.test(f)), [], "simulation files are named by module id too");
  });
})();
