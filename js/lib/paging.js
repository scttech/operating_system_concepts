/* Page replacement simulation. Pure logic. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const ALGOS = { FIFO: "FIFO", LRU: "LRU", OPT: "Optimal (OPT)", CLOCK: "Clock (second chance)", LFU: "LFU (least frequently used)", MFU: "MFU (most frequently used)" };

  /**
   * Returns {faults, steps:[{ref, frames, fault, evicted, slot, hand, refbits, counts}]}.
   * LFU and MFU count the references to each page since it was last loaded (the count starts again after eviction), and break a tie
   * by evicting the page that was loaded first.
   */
  function replacePages(refs, nFrames, algo) {
    const frames = Array(nFrames).fill(null);
    const refbit = Array(nFrames).fill(0);
    const count = Array(nFrames).fill(0), loaded = Array(nFrames).fill(0);
    const lastUse = new Map();
    let fifo = 0, hand = 0, faults = 0;
    const steps = [];
    refs.forEach((r, i) => {
      let slot = frames.indexOf(r), fault = false, evicted = null;
      if (slot >= 0) {
        if (algo === "CLOCK") refbit[slot] = 1;
        count[slot]++;
      } else {
        fault = true; faults++;
        const empty = frames.indexOf(null);
        if (empty >= 0) {
          slot = empty;
          if (algo === "CLOCK") hand = (slot + 1) % nFrames;
        } else if (algo === "FIFO") {
          slot = fifo; fifo = (fifo + 1) % nFrames;
        } else if (algo === "LRU") {
          slot = 0;
          frames.forEach((f, s) => { if (lastUse.get(f) < lastUse.get(frames[slot])) slot = s; });
        } else if (algo === "OPT") {
          let far = -1; slot = 0;
          frames.forEach((f, s) => {
            let next = refs.indexOf(f, i + 1);
            if (next < 0) next = Infinity;
            if (next > far) { far = next; slot = s; }
          });
        } else if (algo === "LFU" || algo === "MFU") {
          const better = algo === "LFU" ? (a, b) => a < b : (a, b) => a > b;
          slot = 0;
          frames.forEach((f, s) => { if (better(count[s], count[slot]) || (count[s] === count[slot] && loaded[s] < loaded[slot])) slot = s; });
        } else { // CLOCK
          while (refbit[hand]) { refbit[hand] = 0; hand = (hand + 1) % nFrames; }
          slot = hand; hand = (hand + 1) % nFrames;
        }
        evicted = frames[slot];
        frames[slot] = r;
        count[slot] = 1; loaded[slot] = i;
        if (algo === "CLOCK") refbit[slot] = 1;
      }
      lastUse.set(r, i);
      steps.push({ ref: r, frames: frames.slice(), fault, evicted, slot, hand, refbits: refbit.slice(), counts: count.slice() });
    });
    return { faults, steps };
  }

  function faultsByFrames(refs, algo, maxFrames) {
    const out = [];
    for (let f = 1; f <= maxFrames; f++) out.push({ frames: f, faults: replacePages(refs, f, algo).faults });
    return out;
  }

  /** Effective access time in ns. p = page-fault probability. */
  function effectiveAccessTime(memNs, faultNs, p) { return (1 - p) * memNs + p * faultNs; }

  /** Read a reference string with writes marked: "1 2w 3 1w" -> [{ page, write }]. A "w" (or "W") after a page number means a write. */
  function parseRW(text) {
    const out = [];
    for (const tok of String(text).split(/[\s,]+/).filter(Boolean)) {
      const m = /^(\d{1,3})([wWrR]?)$/.exec(tok);
      if (!m) throw new Error(`“${tok}” is not a page number, optionally followed by w for a write`);
      out.push({ page: +m[1], write: /w/i.test(m[2]) });
    }
    return out;
  }

  /**
   * The clock algorithm with reference (R) and modify (M) bits. refs: [{ page, write }].
   *   algo "CLOCK"   : evict the first page with R = 0, clearing R bits as the hand passes (it ignores M).
   *   algo "ENHANCED": evict from the lowest class present: (0,0), then (0,1), then (1,0), then (1,1). The hand first sweeps for (0,0)
   *                    without changing anything; if none, it sweeps for (0,1) clearing each R it passes; and repeats until it finds one.
   * A victim with M = 1 must be written to disk first. Returns { faults, writes, steps: [{ ref, write, fault, frames: [{ page, r, m }], hand,
   * evicted, evictedClass, writeBack }] } where hand is where the hand stops after the step.
   */
  function clockRW(refs, nFrames, algo) {
    if (algo !== "CLOCK" && algo !== "ENHANCED") throw new Error("algo must be CLOCK or ENHANCED");
    if (!Number.isInteger(nFrames) || nFrames < 1) throw new Error("at least one frame");
    const fr = Array.from({ length: nFrames }, () => ({ page: null, r: 0, m: 0 }));
    let hand = 0, faults = 0, writes = 0;
    const steps = refs.map(({ page, write }) => {
      let slot = fr.findIndex((f) => f.page === page), fault = false, evicted = null, evictedClass = null, writeBack = false;
      if (slot >= 0) { fr[slot].r = 1; if (write) fr[slot].m = 1; }
      else {
        fault = true; faults++;
        slot = fr.findIndex((f) => f.page === null);
        if (slot < 0) {
          if (algo === "CLOCK") {
            while (fr[hand].r) { fr[hand].r = 0; hand = (hand + 1) % nFrames; }
            slot = hand;
          } else slot = enhancedVictim(fr, hand);
        }
        if (fr[slot].page !== null) {
          evicted = fr[slot].page; evictedClass = `(${fr[slot].r}, ${fr[slot].m})`;
          if (fr[slot].m) { writeBack = true; writes++; }
        }
        fr[slot] = { page, r: 1, m: write ? 1 : 0 };
        hand = (slot + 1) % nFrames;
      }
      return { ref: page, write, fault, frames: fr.map((f) => Object.assign({}, f)), hand, evicted, evictedClass, writeBack };
    });
    return { faults, writes, steps };
  }
  /** The enhanced second-chance victim: sweep for (0,0) without changes; else sweep for (0,1) clearing R bits; repeat. Mutates R bits. */
  function enhancedVictim(fr, hand) {
    const n = fr.length;
    for (;;) {
      for (let k = 0; k < n; k++) { const i = (hand + k) % n; if (!fr[i].r && !fr[i].m) return i; }
      for (let k = 0; k < n; k++) { const i = (hand + k) % n; if (!fr[i].r && fr[i].m) return i; fr[i].r = 0; }
    }
  }

  return { pageAlgos: ALGOS, replacePages, faultsByFrames, effectiveAccessTime, parseRW, clockRW };
});
