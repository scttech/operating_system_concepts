/* Thread pools: exact results when there is no contention for cores, the lower bound, and the pool-size rule of thumb. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? require("../js/lib/threadpool.js") : window.OSLib;
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  QUnit.module("thread pools");

  QUnit.test("CPU-bound tasks: more workers than cores buy nothing", (assert) => {
    assert.equal(L.poolSim(64, 4, 0, 1, 4).makespan, 256, "one worker uses one core of four");
    assert.equal(L.poolSim(64, 4, 0, 4, 4).makespan, 64, "four workers keep four cores busy");
    assert.equal(L.poolSim(64, 4, 0, 32, 4).makespan, 64, "thirty-two workers finish no sooner");
    assert.equal(L.poolSim(64, 4, 0, 4, 4).utilization, 1);
  });

  QUnit.test("I/O-heavy tasks: workers that wait leave cores idle unless there are more of them", (assert) => {
    const few = L.poolSim(64, 4, 12, 4, 4), rule = L.poolSizeRule(4, 12, 4), enough = L.poolSim(64, 4, 12, rule, 4);
    assert.equal(rule, 16, "4 cores × (1 + 12 / 4)");
    assert.equal(few.makespan, 256, "4 workers each spend 16 ticks per task: 16 tasks × 16");
    assert.ok(enough.makespan <= enough.bound + 12 + 4, `the rule's pool size comes within one task of the best possible (${enough.makespan} against ${enough.bound})`);
    assert.equal(L.poolSim(64, 4, 12, 64, 4).makespan, enough.makespan, "beyond the rule, extra workers add nothing here");
  });

  QUnit.test("Random cases: exact without contention, never below the bound, near it at the rule's size", (assert) => {
    const r0 = rng(12);
    for (let t = 0; t < 150; t++) {
      const n = 1 + Math.floor(r0() * 40), c = 1 + Math.floor(r0() * 6), w = Math.floor(r0() * 12), C = 1 + Math.floor(r0() * 4);
      const N = 1 + Math.floor(r0() * C);   // no more workers than cores: nobody waits for a core
      const free = L.poolSim(n, c, w, N, C);
      const ok1 = free.makespan === Math.ceil(n / N) * (w + c);
      const big = L.poolSim(n, c, w, Math.ceil(L.poolSizeRule(C, w, c)), C);
      const ok2 = big.makespan >= big.bound && big.makespan <= big.bound + w + c;
      const ok3 = [1, 2, 3, 6, 12].map((k) => L.poolSim(n, c, w, k, C)).every((r) => r.makespan >= r.bound && r.utilization <= 1 + 1e-12);
      if (!(ok1 && ok2 && ok3)) assert.ok(false, `case ${t}: n ${n} c ${c} w ${w} C ${C} N ${N}`);
    }
    assert.ok(true, "150 random cases");
    assert.throws(() => L.poolSim(0, 1, 1, 1, 1));
  });
})();
