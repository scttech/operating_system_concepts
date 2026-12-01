/* The kernel I/O subsystem: I/O styles against their closed-form totals, buffering against the pipeline formula, and the steps of one read. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? require("../js/lib/iosys.js") : window.OSLib;
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  QUnit.module("I/O subsystem");

  QUnit.test("Blocking, polling and asynchronous reads of three blocks", (assert) => {
    const o = { n: 3, device: 4, work: 2, poll: 1, check: 0.25 };
    const b = L.ioTimeline("blocking", o), p = L.ioTimeline("nonblocking", o), a = L.ioTimeline("async", o);
    assert.deepEqual([b.total, b.checks, b.wasted], [18, 0, 0], "blocking: 3 × (4 + 2), asleep while the device works");
    assert.equal(p.checks, 15, "polling asks five times per block");
    assert.ok(p.total > b.total && p.wasted > 0, "polling finishes no sooner and burns CPU asking");
    assert.equal(a.total, 14, "asynchronous: the device never stops, so 3 × 4 + the last 2 of computing");
    assert.equal(b.busy, 6, "the useful computing is the same in every style");
    assert.throws(() => L.ioTimeline("magic", o), /unknown/);
  });

  QUnit.test("I/O styles match their formulas over random timings, and no lane overlaps itself", (assert) => {
    const r0 = rng(5);
    for (let t = 0; t < 300; t++) {
      const o = { n: 1 + Math.floor(r0() * 6), device: 1 + Math.floor(r0() * 9), work: Math.floor(r0() * 9), poll: 1, check: 0.25 };
      const b = L.ioTimeline("blocking", o), a = L.ioTimeline("async", o), p = L.ioTimeline("nonblocking", o);
      const bOk = b.total === o.n * (o.device + o.work);
      const aOk = Math.abs(a.total - (o.device + (o.n - 1) * Math.max(o.device, o.work) + o.work)) < 1e-9;
      const order = [b, a, p].every((r) => ["cpu", "device"].every((lane) => {
        const s = r.segments.filter((x) => x.lane === lane).sort((x, y) => x.from - y.from);
        return s.every((x, i) => x.to >= x.from && (i === 0 || x.from >= s[i - 1].to - 1e-9));
      }));
      if (!(bOk && aOk && order && p.total >= b.total && a.total <= b.total)) assert.ok(false, `case ${t}: ${JSON.stringify(o)}`);
    }
    assert.ok(true, "300 random cases");
  });

  QUnit.test("Buffering: one buffer serialises; two overlap filling and using; more help only when rates vary", (assert) => {
    assert.equal(L.bufferPipeline(5, 4, 3, 1).total, 35, "5 × (4 + 3)");
    assert.equal(L.bufferPipeline(5, 4, 3, 2).total, 23, "4 + 4 × 4 + 3: the slower side sets the pace");
    assert.equal(L.bufferPipeline(5, 4, 3, 3).total, 23, "a third buffer adds nothing when both sides are steady");
    const r0 = rng(8);
    for (let t = 0; t < 300; t++) {
      const n = 1 + Math.floor(r0() * 8), f = 1 + Math.floor(r0() * 9), u = 1 + Math.floor(r0() * 9), k = 1 + Math.floor(r0() * 4);
      const got = L.bufferPipeline(n, f, u, k).total, want = k === 1 ? n * (f + u) : f + (n - 1) * Math.max(f, u) + u;
      if (got !== want) assert.ok(false, `n ${n}, fill ${f}, use ${u}, buffers ${k}: ${got}, expected ${want}`);
    }
    assert.throws(() => L.bufferPipeline(3, 1, 1, 0));
  });

  QUnit.test("One read(): a cache hit skips the device entirely; a miss sleeps while the device works", (assert) => {
    const hit = L.ioRequestSteps(true), hdd = L.ioRequestSteps(false, "hdd"), ssd = L.ioRequestSteps(false, "ssd");
    assert.notOk(hit.steps.some((s) => s.layer === "device"), "no device step on a hit");
    assert.ok(hdd.steps.some((s) => s.layer === "device") && hdd.steps.some((s) => /interrupt/.test(s.text)) && hdd.steps.some((s) => /sleep/.test(s.text)));
    assert.ok(hit.total < 10 && ssd.total > 50 && hdd.total > 1000, "microseconds, tens of microseconds, milliseconds");
    assert.equal(hit.steps[0].layer, "process"); assert.equal(hit.steps[hit.steps.length - 1].layer, "process");
  });
})();
