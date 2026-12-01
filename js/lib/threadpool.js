/* Thread pools: pure model behind the pool-sizing simulator in the threads module.
 *   poolSim      : n identical tasks, each waiting w ticks (for I/O, using no CPU) and then computing c ticks (needing a core),
 *                  run by a pool of N worker threads on C cores;
 *   poolSizeRule : the usual rule of thumb for the number of workers, C × (1 + w / c). */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  /**
   * Returns { makespan, utilization (busy core time / (cores × makespan)), bound (the best any pool could do: max(n c / C, w + c) rounded up),
   * timeline: [{ t, running, waiting, ready }] }. Workers take tasks in order; a ready worker takes a free core first come, first served,
   * and keeps it for its whole compute step.
   */
  function poolSim(n, c, w, workers, cores) {
    if (![n, c, w, workers, cores].every(Number.isInteger) || n < 1 || c < 1 || w < 0 || workers < 1 || cores < 1) throw new Error("whole numbers: at least one task, compute time, worker and core; wait may be 0");
    let next = 0, done = 0, t = 0, busy = 0;
    const W = Array.from({ length: workers }, () => ({ state: "idle", left: 0 }));
    const readyQ = [], timeline = [];
    while (done < n) {
      // idle workers take the next task
      W.forEach((x) => { if (x.state === "idle" && next < n) { next++; if (w > 0) { x.state = "waiting"; x.left = w; } else { x.state = "ready"; readyQ.push(x); } } });
      // free cores go to ready workers in arrival order
      let free = cores - W.filter((x) => x.state === "running").length;
      while (free > 0 && readyQ.length) { const x = readyQ.shift(); x.state = "running"; x.left = c; free--; }
      const running = W.filter((x) => x.state === "running").length;
      timeline.push({ t, running, waiting: W.filter((x) => x.state === "waiting").length, ready: readyQ.length });
      busy += running;
      // one tick passes
      W.forEach((x) => {
        if (x.state === "waiting" && --x.left === 0) { x.state = "ready"; readyQ.push(x); }
        else if (x.state === "running" && --x.left === 0) { x.state = "idle"; done++; }
      });
      t++;
      if (t > 1e6) throw new Error("simulation too long");
    }
    return { makespan: t, utilization: busy / (cores * t), bound: Math.max(Math.ceil((n * c) / cores), w + c), timeline };
  }

  /** Rule of thumb: enough workers that, while some wait, the rest keep every core busy. */
  const poolSizeRule = (cores, wait, compute) => cores * (1 + wait / compute);

  return { poolSim, poolSizeRule };
});
