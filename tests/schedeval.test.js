/* Scheduling evaluation: burst prediction by exponential averaging, Little's law, the M/M/1 formulas, and a seeded queue simulation
 * whose time-averaged queue length (measured by an event sweep) matches lambda × W. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? require("../js/lib/schedeval.js") : window.OSLib;
  const near = (a, b, tol) => Math.abs(a - b) <= tol;

  QUnit.module("scheduling evaluation");

  QUnit.test("Exponential average: the textbook series with alpha = 1/2 and a first guess of 10", (assert) => {
    const r = L.expAverage([6, 4, 6, 4, 13, 13, 13], 0.5, 10);
    assert.deepEqual(r.rows.map((x) => x.predicted), [10, 8, 6, 6, 5, 9, 11]);
    assert.equal(r.next, 12);
    assert.deepEqual(r.rows.map((x) => x.error), [-4, -4, 0, -2, 8, 4, 2]);
  });

  QUnit.test("Exponential average: alpha = 0 never learns, alpha = 1 trusts only the last burst, and the weights add up", (assert) => {
    const b = [3, 9, 1, 7];
    assert.deepEqual(L.expAverage(b, 0, 5).rows.map((x) => x.predicted), [5, 5, 5, 5], "alpha = 0: the first guess forever");
    assert.deepEqual(L.expAverage(b, 1, 5).rows.map((x) => x.predicted), [5, 3, 9, 1], "alpha = 1: the previous burst");
    // the prediction equals the weighted sum of past bursts plus what is left of the first guess
    const a = 0.3, r = L.expAverage(b, a, 5), w = L.expWeights(a, b.length);
    const direct = b.slice().reverse().reduce((s, t, j) => s + w[j] * t, 0) + (1 - a) ** b.length * 5;
    assert.ok(near(r.next, direct, 1e-12), "the recursive and the expanded forms agree");
    assert.ok(near(w.reduce((s, x) => s + x, 0) + (1 - a) ** b.length, 1, 1e-12), "weights plus the first guess's share make 1");
    assert.throws(() => L.expAverage(b, 1.5, 5), /alpha/);
  });

  QUnit.test("Little's law solves for whichever value is missing", (assert) => {
    assert.deepEqual(L.littleSolve({ lambda: 7, W: 2 }), { n: 14, lambda: 7, W: 2 }, "7 arrivals a second, 2 seconds each: 14 in the system");
    assert.equal(L.littleSolve({ n: 14, W: 2 }).lambda, 7);
    assert.equal(L.littleSolve({ n: 14, lambda: 7 }).W, 2);
    assert.throws(() => L.littleSolve({ n: 1 }), /exactly two/);
    assert.throws(() => L.littleSolve({ n: 1, lambda: 0 }), /lambda/);
  });

  QUnit.test("M/M/1 formulas, and instability at full load", (assert) => {
    const q = L.mm1(4, 5);
    assert.ok(q.stable && near(q.rho, 0.8, 1e-12) && near(q.L, 4, 1e-12) && near(q.W, 1, 1e-12) && near(q.Lq, 3.2, 1e-12) && near(q.Wq, 0.8, 1e-12));
    assert.ok(near(q.L, 4 * q.W, 1e-12), "Little's law holds for the formulas: L = lambda W");
    assert.false(L.mm1(5, 5).stable, "arriving as fast as they are served: the queue grows without bound");
    assert.false(L.mm1(6, 5).stable);
  });

  QUnit.test("Queue simulation: repeatable, and the measured time average equals lambda × W", (assert) => {
    const a = L.queueSim(4, 5, 400, 7), b = L.queueSim(4, 5, 400, 7);
    assert.deepEqual(a, b, "the same seed gives the same run");
    a.jobs.forEach((j, i) => { if (!(j.start >= j.arrive && j.finish > j.start && (i === 0 || j.start >= a.jobs[i - 1].finish - 1e-9))) assert.ok(false, `job ${i} is out of order`); });
    for (const [lam, mu, seed] of [[4, 5, 7], [1, 3, 2], [2.5, 3, 9], [9, 10, 4]]) {
      const s = L.queueSim(lam, mu, 2000, seed), measured = L.queueTimeAverage(s.jobs, s.T);
      assert.ok(near(measured, s.lambda * s.W, 1e-9), `lambda ${lam}, mu ${mu}: time average ${measured.toFixed(4)} = lambda W ${(s.lambda * s.W).toFixed(4)}`);
    }
    const long = L.queueSim(2, 4, 20000, 3), theory = L.mm1(2, 4);
    assert.ok(near(long.W, theory.W, 0.05), `a long run approaches the formula: W ${long.W.toFixed(3)} against ${theory.W}`);
    assert.ok(near(long.utilization, theory.rho, 0.03), `utilisation ${long.utilization.toFixed(3)} against ${theory.rho}`);
  });

  QUnit.test("Multiprogramming: utilization is 1 - p^n, checked against a simulation of independent jobs", (assert) => {
    assert.ok(near(L.multiprogUtil(0.8, 1), 0.2, 1e-12));
    assert.ok(near(L.multiprogUtil(0.8, 4), 0.5904, 1e-12));
    assert.ok(near(L.multiprogUtil(0.5, 3), 0.875, 1e-12));
    assert.equal(L.multiprogUtil(0, 1), 1, "a job that never waits keeps the CPU busy");
    assert.equal(L.multiprogUtil(1, 5), 0, "jobs that only wait never use it");
    // independent check: each tick every job is waiting with probability p; the CPU is busy if at least one is not
    let seed = 12345;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const [p, n] of [[0.8, 3], [0.6, 5], [0.9, 8]]) {
      let busy = 0; const ticks = 40000;
      for (let t = 0; t < ticks; t++) { let any = false; for (let j = 0; j < n; j++) if (rnd() >= p) any = true; if (any) busy++; }
      assert.ok(near(busy / ticks, L.multiprogUtil(p, n), 0.01), `p=${p}, n=${n}`);
    }
    assert.throws(() => L.multiprogUtil(1.2, 2));
    assert.throws(() => L.multiprogUtil(0.5, 0));
  });

  QUnit.test("Multiprogramming: how many jobs to reach a target", (assert) => {
    assert.equal(L.jobsForUtil(0.8, 0.9), 11, "0.8^10 = 0.107 is still above 0.1, so ten jobs fall short");
    assert.equal(L.jobsForUtil(0.5, 0.9), 4);
    assert.equal(L.jobsForUtil(0, 0.99), 1);
    assert.equal(L.jobsForUtil(1, 0.5), Infinity);
  });
})();
