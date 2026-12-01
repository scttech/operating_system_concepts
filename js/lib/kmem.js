/* Kernel memory and frame allocation: pure models behind the kernel-memory module.
 *   buddyRun / buddyBlockSize : the buddy system, splitting and merging power-of-two blocks step by step;
 *   slabLayout                : how many objects fit in a slab, and the space a slab cache saves over power-of-two rounding;
 *   allocateFrames            : dividing a machine's frames among processes, equally, in proportion to size, or by priority;
 *   pffRun                    : page-fault-frequency control, growing and shrinking one process's frames as its fault rate moves. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const isPow2 = (n) => Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;

  // ---------- buddy system ----------
  /** The block a request receives: the smallest power of two that holds it, and never smaller than the minimum block. */
  function buddyBlockSize(request, minBlock) {
    if (!Number.isInteger(request) || request < 1) throw new Error("a request must be a whole number of at least 1");
    let b = minBlock || 1;
    while (b < request) b *= 2;
    return b;
  }

  /**
   * Run a sequence of requests through a buddy allocator.
   *   total    : size of the memory (a power of two), minBlock: smallest block (a power of two)
   *   ops      : [{ op: "alloc", name, size } | { op: "free", name }]
   * Returns { steps: [{ op, name, size?, ok, text, splits: [sizes], merges: [sizes], blocks }], blocks (final) }.
   * A block is { start, size, free, name?, request? }, listed by address.
   */
  function buddyRun(total, minBlock, ops) {
    if (!isPow2(total) || !isPow2(minBlock) || minBlock > total) throw new Error("total and minimum block must be powers of two, with the minimum no larger than the total");
    let blocks = [{ start: 0, size: total, free: true }];
    const steps = [];
    const sorted = () => blocks.slice().sort((a, b) => a.start - b.start);
    const snap = () => sorted().map((b) => Object.assign({}, b));
    for (const o of ops || []) {
      if (o.op === "alloc") {
        if (blocks.some((b) => !b.free && b.name === o.name)) throw new Error(`${o.name} is already allocated`);
        if (!Number.isInteger(o.size) || o.size < 1) throw new Error("a request must be a whole number of at least 1");
        const want = buddyBlockSize(o.size, minBlock), splits = [];
        if (want > total) { steps.push({ op: "alloc", name: o.name, size: o.size, ok: false, text: `${o.name} asks for ${o.size}, more than the whole memory.`, splits, merges: [], blocks: snap() }); continue; }
        // the smallest free block that is big enough (lowest address among equals)
        const fit = sorted().filter((b) => b.free && b.size >= want).sort((a, b) => a.size - b.size || a.start - b.start)[0];
        if (!fit) { steps.push({ op: "alloc", name: o.name, size: o.size, ok: false, text: `${o.name} asks for ${o.size} (a ${want} block): no free block that large, although ${blocks.filter((b) => b.free).reduce((s, b) => s + b.size, 0)} is free in smaller pieces.`, splits, merges: [], blocks: snap() }); continue; }
        let cur = fit;
        while (cur.size > want) {   // split in half; keep the lower half, the upper half becomes its free buddy
          const half = cur.size / 2;
          splits.push(cur.size);
          blocks = blocks.filter((b) => b !== cur);
          const lo = { start: cur.start, size: half, free: true }, hi = { start: cur.start + half, size: half, free: true };
          blocks.push(lo, hi);
          cur = lo;
        }
        cur.free = false; cur.name = o.name; cur.request = o.size;
        steps.push({ op: "alloc", name: o.name, size: o.size, ok: true, splits, merges: [],
          text: `${o.name} asks for ${o.size}; the smallest power of two that holds it is ${want}.${splits.length ? ` Split ${splits.join(", then ")} to get it.` : " A free block of exactly that size exists."} It gets addresses ${cur.start} to ${cur.start + want - 1}${want > o.size ? `, wasting ${want - o.size} inside the block` : ""}.`,
          blocks: snap() });
      } else if (o.op === "free") {
        let cur = blocks.find((b) => !b.free && b.name === o.name);
        if (!cur) { steps.push({ op: "free", name: o.name, ok: false, text: `${o.name} is not allocated.`, splits: [], merges: [], blocks: snap() }); continue; }
        cur.free = true; delete cur.name; delete cur.request;
        const merges = [];
        for (;;) {   // merge with the buddy while it is free and whole
          if (cur.size === total) break;
          const buddyStart = cur.start ^ cur.size, buddy = blocks.find((b) => b.start === buddyStart && b.size === cur.size && b.free);
          if (!buddy) break;
          merges.push(cur.size * 2);
          blocks = blocks.filter((b) => b !== cur && b !== buddy);
          cur = { start: Math.min(cur.start, buddy.start), size: cur.size * 2, free: true };
          blocks.push(cur);
        }
        steps.push({ op: "free", name: o.name, ok: true, splits: [], merges,
          text: `${o.name} is freed.${merges.length ? ` Its buddy is free too, so they merge into ${merges.join(", then ")}.` : " Its buddy is in use, so it stays a separate free block."}`,
          blocks: snap() });
      } else throw new Error("each step is alloc or free");
    }
    return { steps, blocks: snap() };
  }

  /** Totals for a block list: used (whole blocks), requested, internal (wasted inside blocks), free, largest free block. */
  function buddyStats(blocks) {
    const used = blocks.filter((b) => !b.free), free = blocks.filter((b) => b.free);
    const usedSize = used.reduce((s, b) => s + b.size, 0), requested = used.reduce((s, b) => s + b.request, 0);
    return { used: usedSize, requested, internal: usedSize - requested, free: free.reduce((s, b) => s + b.size, 0), largestFree: free.reduce((m, b) => Math.max(m, b.size), 0) };
  }

  // ---------- slab allocation ----------
  /**
   * Objects of one size kept in slabs of slabBytes. Returns objects per slab, bytes left over in each slab, slabs needed for n objects,
   * the total bytes, and what power-of-two rounding (as a general allocator would do) wastes for the same n objects.
   */
  function slabLayout(objBytes, slabBytes, n) {
    if (![objBytes, slabBytes, n].every((x) => Number.isInteger(x) && x >= 1) || objBytes > slabBytes) throw new Error("object size, slab size and count must be whole numbers, with the object no larger than the slab");
    const perSlab = Math.floor(slabBytes / objBytes), leftover = slabBytes - perSlab * objBytes, slabs = Math.ceil(n / perSlab);
    const rounded = 2 ** Math.ceil(Math.log2(objBytes));
    return { perSlab, leftover, slabs, bytes: slabs * slabBytes, wasted: slabs * slabBytes - n * objBytes, rounded, roundedWaste: n * (rounded - objBytes) };
  }

  // ---------- frame allocation ----------
  /**
   * Divide m frames among processes [{ name, size, priority? }] by "equal", "proportional" (to size) or "priority" (to size × priority).
   * Each process first gets at least `min` frames (the hardware minimum). Shares are rounded down, and the frames left over go to the
   * largest remainders, so the total is exactly m. Returns [{ name, exact, frames }].
   */
  function allocateFrames(procs, m, method, min) {
    const lo = min || 0;
    if (!Array.isArray(procs) || !procs.length) throw new Error("at least one process");
    if (!Number.isInteger(m) || m < procs.length * lo) throw new Error(`not enough frames: ${procs.length} processes need at least ${procs.length * lo}`);
    const weight = (p) => method === "equal" ? 1 : method === "proportional" ? p.size : method === "priority" ? p.size * (p.priority || 1) : NaN;
    if (procs.some((p) => !(weight(p) > 0))) throw new Error("sizes (and priorities) must be positive, and the method equal, proportional or priority");
    const W = procs.reduce((s, p) => s + weight(p), 0), spare = m - procs.length * lo;
    const rows = procs.map((p, i) => { const exact = lo + (spare * weight(p)) / W; return { i, name: p.name, exact, frames: Math.floor(exact) }; });
    let left = m - rows.reduce((s, r) => s + r.frames, 0);
    rows.slice().sort((a, b) => (b.exact - b.frames) - (a.exact - a.frames) || a.i - b.i).forEach((r) => { if (left > 0) { r.frames++; left--; } });
    return rows.map(({ name, exact, frames }) => ({ name, exact, frames }));
  }

  // ---------- page-fault frequency ----------
  /**
   * One process under page-fault-frequency control. It runs refs with LRU replacement in its own frames. After every `window`
   * references the OS looks at the fault rate: above `upper` it adds a frame, below `lower` it takes one away (evicting the least
   * recently used page), within the band it leaves things alone. Returns [{ from, to, frames, faults, rate, action }] per window.
   */
  function pffRun(refs, o) {
    const opt = Object.assign({ window: 10, lower: 0.1, upper: 0.3, start: 2, min: 1, max: 8 }, o || {});
    if (!(opt.lower < opt.upper) || opt.window < 1 || opt.start < opt.min || opt.start > opt.max) throw new Error("need lower < upper, a window of at least 1, and min ≤ start ≤ max");
    let frames = opt.start;
    const resident = [];   // least recently used first
    const out = [];
    for (let from = 0; from < refs.length; from += opt.window) {
      const slice = refs.slice(from, from + opt.window);
      let faults = 0;
      for (const r of slice) {
        const at = resident.indexOf(r);
        if (at >= 0) resident.splice(at, 1);
        else { faults++; while (resident.length >= frames) resident.shift(); }
        resident.push(r);
      }
      const rate = faults / slice.length;
      let action = "keep";
      if (rate > opt.upper && frames < opt.max) { frames++; action = "add"; }
      else if (rate < opt.lower && frames > opt.min) { frames--; action = "remove"; while (resident.length > frames) resident.shift(); }
      out.push({ from, to: from + slice.length - 1, frames: action === "add" ? frames - 1 : action === "remove" ? frames + 1 : frames, faults, rate, action, next: frames });
    }
    return out;
  }

  return { buddyBlockSize, buddyRun, buddyStats, slabLayout, allocateFrames, pffRun };
});
