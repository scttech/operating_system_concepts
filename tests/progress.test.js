/* Learner progress: recording, summarizing, and the strict reading of imported (untrusted) data. */
(function () {
  "use strict";
  let L, D;
  if (typeof require !== "undefined") {
    globalThis.window = globalThis;
    delete globalThis.OSData;
    ["modules", "quizzes"].forEach((f) => { delete require.cache[require.resolve(`../js/data/${f}.js`)]; require(`../js/data/${f}.js`); });
    L = require("../js/lib/progress.js");
  } else L = window.OSLib;
  D = window.OSData;

  QUnit.module("learner progress");

  QUnit.test("Visits keep the first day and reject bad input", (assert) => {
    const p = L.newProgress();
    L.markVisited(p, "security-depth", "2026-11-01"); L.markVisited(p, "security-depth", "2026-11-09");
    assert.deepEqual(p.visited, { "security-depth": "2026-11-01" });
    assert.throws(() => L.markVisited(p, 3, "2026-11-01"), "a number is not a module id");
    assert.throws(() => L.markVisited(p, "", "2026-11-01"));
    assert.throws(() => L.markVisited(p, "Bad Id", "2026-11-01"));
    assert.throws(() => L.markVisited(p, "security", "yesterday"));
  });

  QUnit.test("Mastery follows the latest answer to each question", (assert) => {
    const p = L.newProgress(), mods = [{ id: "aa", n: 1, title: "A" }, { id: "bb", n: 2, title: "B" }];
    L.recordAnswer(p, "aa", "a", false); L.recordAnswer(p, "aa", "a", true);     // wrong, then right: mastered
    L.recordAnswer(p, "aa", "b", true); L.recordAnswer(p, "aa", "b", false);     // right, then wrong: not mastered
    L.recordAnswer(p, "aa", "c", true);
    const s = L.summarize(p, mods, { aa: 4, bb: 5 });
    assert.deepEqual([s.rows[0].id, s.rows[0].n], ["aa", 1], "rows carry the id and the current number");
    assert.deepEqual([s.rows[0].answered, s.rows[0].correct, s.rows[0].mastered, s.rows[0].percent], [5, 3, 2, 50]);
    assert.deepEqual([s.rows[1].answered, s.rows[1].mastered, s.rows[1].percent, s.rows[1].visited], [0, 0, 0, null]);
    assert.deepEqual([s.mastered, s.questions], [2, 9]);
    assert.throws(() => L.recordAnswer(p, "aa", "", true));
    assert.throws(() => L.recordAnswer(p, 1, "a", true));
  });

  QUnit.test("Mastery never exceeds the questions that exist", (assert) => {
    const p = L.newProgress();
    ["a", "b", "c"].forEach((id) => L.recordAnswer(p, "aa", id, true));
    const s = L.summarize(p, [{ id: "aa", n: 1, title: "A" }], { aa: 2 });   // two questions were removed from the bank since
    assert.deepEqual([s.rows[0].mastered, s.rows[0].percent], [2, 100]);
  });

  QUnit.test("Flashcard boxes: up one when known, back to the start when not, capped", (assert) => {
    const p = L.newProgress();
    [true, true, true, true, true].forEach(() => L.gradeCard(p, "Deadlock", true));
    assert.deepEqual(p.cards.Deadlock, { box: 3, seen: 5 });
    L.gradeCard(p, "Deadlock", false);
    assert.deepEqual(p.cards.Deadlock, { box: 0, seen: 6 });
    L.gradeCard(p, "Mutex", true);
    const s = L.summarize(p, [], {});
    assert.deepEqual(s.cards, { seen: 2, known: 0, learning: 2 });
    assert.throws(() => L.gradeCard(p, "", true));
  });

  QUnit.test("Exams keep the latest twenty and validate what they store", (assert) => {
    const p = L.newProgress();
    for (let i = 0; i < 25; i++) L.recordExam(p, { date: "2026-11-02", mods: ["fundamentals", "security"], total: 10, correct: i % 11, seconds: 100 + i });
    assert.equal(p.exams.length, 20);
    assert.equal(p.exams[0].seconds, 105, "the oldest five were dropped");
    [{ date: "x", mods: ["boot"], total: 5, correct: 1, seconds: 1 }, { date: "2026-11-02", mods: [], total: 0, correct: 0, seconds: 1 }, { date: "2026-11-02", mods: ["boot"], total: 5, correct: 6, seconds: 1 }, { date: "2026-11-02", mods: [1], total: 5, correct: 1, seconds: 1 }, { date: "2026-11-02", mods: ["boot"], total: 5, correct: 1, seconds: -1 }]
      .forEach((e, i) => assert.throws(() => L.recordExam(p, e), `bad exam ${i}`));
    assert.equal(p.exams.length, 20, "bad exams are not stored");
  });

  QUnit.test("Question ids are stable, short, and unique across the whole quiz bank", (assert) => {
    assert.equal(L.questionId("What is a process?"), L.questionId("What is a process?"));
    assert.notEqual(L.questionId("What is a process?"), L.questionId("What is a thread?"));
    const ids = D.quizzes.map((q) => L.questionId(q.q));
    assert.ok(ids.every((id) => /^[a-z0-9]{1,8}$/.test(id)));
    assert.equal(new Set(ids).size, ids.length, `no collisions among ${ids.length} questions`);
  });

  QUnit.test("Export and import round-trip exactly", (assert) => {
    const p = L.newProgress();
    L.markVisited(p, "crypto", "2026-11-03"); L.recordAnswer(p, "crypto", "x1", true); L.recordAnswer(p, "crypto", "x2", false); L.gradeCard(p, "Semaphore", true);
    L.recordExam(p, { date: "2026-11-04", mods: ["crypto", "boot"], total: 12, correct: 9, seconds: 400 });
    const r = L.parseProgress(L.serializeProgress(p));
    assert.true(r.ok);
    assert.deepEqual(r.progress, p);
  });

  QUnit.test("Imported text is untrusted: bad shapes are refused, bad parts are dropped, nothing leaks into Object.prototype", (assert) => {
    ["", "   ", "not json", "[]", "null", "42", '{"v":3}', '{"visited":{}}', JSON.stringify("x".repeat(300000))].forEach((t) => assert.false(L.parseProgress(t).ok, `refuses ${t.slice(0, 20)}`));
    assert.false(L.parseProgress(null).ok);
    const evil = '{"v":1,"visited":{"3":"2026-11-01","99999":"2026-11-01","abc":"2026-11-01","4":"<script>"},"quiz":{"3":{"answered":2,"correct":5,"q":{}},"5":{"answered":3,"correct":1,"q":{"ok1":1,"bad id":1,"x":7}},"__proto__":{"answered":1,"correct":1,"q":{}}},"cards":{"Deadlock":{"box":9,"seen":1},"Mutex":{"box":2,"seen":4},"__proto__":{"box":1,"seen":1}},"exams":[{"date":"nope"},{"date":"2026-11-02","mods":[1],"total":3,"correct":2,"seconds":5}],"extra":"ignored"}';
    const r = L.parseProgress(evil);
    assert.true(r.ok);
    // version 1 keyed modules by their old number: 3 was Security in depth and 5 was Processes
    assert.deepEqual(r.progress.visited, { "security-depth": "2026-11-01" }, "only valid modules and dates survive, converted to ids");
    assert.deepEqual(Object.keys(r.progress.quiz), ["processes"], "an impossible score is dropped");
    assert.deepEqual(r.progress.quiz.processes.q, { ok1: 1 }, "bad question ids and values are dropped");
    assert.deepEqual(r.progress.exams[0].mods, ["fundamentals"], "exam modules are converted too");
    assert.equal(r.progress.v, 2, "saved again as version 2");
    assert.deepEqual(Object.keys(r.progress.cards), ["Mutex"]);
    assert.equal(r.progress.exams.length, 1);
    assert.false("extra" in r.progress);
    assert.equal({}.answered, undefined, "Object.prototype is untouched");
    assert.equal({}.box, undefined);
    assert.equal(r.progress.cards.box, undefined, "a __proto__ card did not become the prototype of the card table");
  });

  QUnit.test("Version 1 progress (modules by number) converts to ids; version 2 keeps only well-formed ids", (assert) => {
    const v1 = L.parseProgress(JSON.stringify({ v: 1, visited: { 1: "2026-10-01", 4: "2026-10-02", 6: "2026-10-03", 19: "2026-10-04", 20: "2026-10-05" }, quiz: { 13: { answered: 1, correct: 1, q: { a: 1 } } }, cards: {}, exams: [] }));
    assert.true(v1.ok);
    assert.deepEqual(v1.progress.visited, { fundamentals: "2026-10-01", boot: "2026-10-02", scheduling: "2026-10-03", virtualization: "2026-10-04" }, "the 19-module numbering, and nothing past it");
    assert.deepEqual(Object.keys(v1.progress.quiz), ["memory"]);
    assert.equal(L.PROGRESS_LEGACY_V1.length, 20, "19 modules, indexed from 1");
    const v2 = L.parseProgress(JSON.stringify({ v: 2, visited: { crypto: "2026-12-01", "Bad Id": "2026-12-01", 7: "2026-12-01", __proto__: "2026-12-01" }, quiz: {}, cards: {}, exams: [] }));
    assert.deepEqual(v2.progress.visited, { crypto: "2026-12-01" }, "numbers and malformed ids are dropped in version 2");
    const ADDED_AFTER_V1 = ["crypto", "kernel-memory"];   // modules created after progress files keyed by number stopped being written
    D.modules.forEach((m) => assert.ok(L.PROGRESS_LEGACY_V1.includes(m.id) || ADDED_AFTER_V1.includes(m.id), `${m.id} existed when version 1 was in use, or is listed as added after`));
    L.PROGRESS_LEGACY_V1.slice(1).forEach((id) => assert.ok(D.moduleById(id), `${id}, a version 1 module, still exists`));
  });
})();
