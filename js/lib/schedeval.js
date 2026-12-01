/* Scheduling evaluation: pure models behind the burst-prediction and queueing simulations in the CPU scheduling module.
 *   expAverage       : predicting each CPU burst from the ones before (tau(n+1) = alpha * t(n) + (1 - alpha) * tau(n));
 *   littleSolve      : Little's law, n = lambda * W, solved for whichever of the three is missing;
 *   mm1              : the textbook single-server queue (random arrivals and service), its utilisation, queue length and waiting time;
 *   queueSim / queueTimeAverage : a seeded simulation of that queue, and the number in the system averaged over time, measured directly. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  /**
   * Predict each burst from the ones before. bursts: the actual CPU bursts, in order; alpha in [0, 1]; tau0: the first guess.
   * Returns { rows: [{ n, predicted, actual, error }], next } where row n's prediction was made before burst n was seen,
   * and `next` is the prediction for the burst after the last one.
   */
  function expAverage(bursts, alpha, tau0) {
    if (!(alpha >= 0 && alpha <= 1)) throw new Error("alpha must be between 0 and 1");
    if (!Array.isArray(bursts) || bursts.some((b) => !(b >= 0)) || !(tau0 >= 0)) throw new Error("bursts and the first guess must be numbers of 0 or more");
    let tau = tau0;
    const rows = bursts.map((t, i) => {
      const row = { n: i + 1, predicted: tau, actual: t, error: t - tau };
      tau = alpha * t + (1 - alpha) * tau;
      return row;
    });
    return { rows, next: tau };
  }

  /** The weight each past burst carries in the current prediction: alpha, alpha(1 - alpha), alpha(1 - alpha)^2, ... newest first. */
  const expWeights = (alpha, k) => Array.from({ length: k }, (_, j) => alpha * (1 - alpha) ** j);

  /** Little's law n = lambda * W. Give exactly two of { n, lambda, W }; returns all three. */
  function littleSolve(o) {
    const have = ["n", "lambda", "W"].filter((k) => o[k] !== undefined && o[k] !== null);
    if (have.length !== 2) throw new Error("give exactly two of n, lambda and W");
    if (have.some((k) => !(o[k] >= 0))) throw new Error("the values must be 0 or more");
    if (o.n === undefined || o.n === null) return { n: o.lambda * o.W, lambda: o.lambda, W: o.W };
    if (o.lambda === undefined || o.lambda === null) { if (!(o.W > 0)) throw new Error("W must be more than 0"); return { n: o.n, lambda: o.n / o.W, W: o.W }; }
    if (!(o.lambda > 0)) throw new Error("lambda must be more than 0");
    return { n: o.n, lambda: o.lambda, W: o.n / o.lambda };
  }

  /** The M/M/1 queue: arrivals at rate lambda, one server at rate mu. Unstable (grows without bound) when lambda >= mu. */
  function mm1(lambda, mu) {
    if (!(lambda > 0 && mu > 0)) throw new Error("both rates must be more than 0");
    const rho = lambda / mu;
    if (rho >= 1) return { rho, stable: false };
    return { rho, stable: true, L: rho / (1 - rho), Lq: (rho * rho) / (1 - rho), W: 1 / (mu - lambda), Wq: rho / (mu - lambda) };
  }

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const expo = (rnd, rate) => -Math.log(1 - rnd()) / rate;

  /**
   * Simulate `count` jobs through one first-come-first-served CPU: exponential gaps between arrivals (rate lambda) and exponential
   * service times (rate mu), seeded so the run repeats. Returns { jobs: [{ arrive, start, finish }], T (last finish), N, lambda (N / T),
   * W (average time in the system), Wq (average wait before starting), utilization }.
   */
  function queueSim(lambda, mu, count, seed) {
    if (!(lambda > 0 && mu > 0) || !(count >= 1)) throw new Error("rates must be more than 0 and at least one job");
    const rnd = mulberry(seed || 1), jobs = [];
    let t = 0, free = 0, busy = 0;
    for (let i = 0; i < count; i++) {
      t += expo(rnd, lambda);
      const service = expo(rnd, mu), start = Math.max(t, free), finish = start + service;
      jobs.push({ arrive: t, start, finish });
      free = finish; busy += service;
    }
    const T = jobs[jobs.length - 1].finish;
    const W = jobs.reduce((s, j) => s + (j.finish - j.arrive), 0) / count, Wq = jobs.reduce((s, j) => s + (j.start - j.arrive), 0) / count;
    return { jobs, T, N: count, lambda: count / T, W, Wq, utilization: busy / T };
  }

  /** The number of jobs in the system, averaged over [0, T], measured by sweeping arrival and departure events (not from W). */
  function queueTimeAverage(jobs, T) {
    const ev = [];
    jobs.forEach((j) => { ev.push([j.arrive, 1]); ev.push([j.finish, -1]); });
    ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let n = 0, last = 0, area = 0;
    for (const [time, d] of ev) { area += n * (time - last); last = time; n += d; }
    area += n * (T - last);
    return area / T;
  }

  /**
   * CPU utilization with n jobs in memory, when each job spends the fraction p of its time waiting for I/O and the jobs wait
   * independently of one another: the CPU is idle only when all n wait at once, which has probability p^n. A classic estimate;
   * real jobs are not independent (they queue for the same disk), so it is an upper bound on what one would see.
   */
  function multiprogUtil(p, n) {
    if (!(p >= 0 && p <= 1) || !(n >= 1) || n !== Math.floor(n)) throw new Error("p must be between 0 and 1 and n a whole number of at least 1");
    return 1 - Math.pow(p, n);
  }

  /** The smallest number of jobs that reaches the target utilization (for 0 <= p < 1 and 0 < target < 1), or Infinity if p = 1. */
  function jobsForUtil(p, target) {
    if (p >= 1) return Infinity;
    let n = 1;
    while (multiprogUtil(p, n) < target) n++;
    return n;
  }

  return { multiprogUtil, jobsForUtil, expAverage, expWeights, littleSolve, mm1, queueSim, queueTimeAverage };
});
