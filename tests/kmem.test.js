/* Kernel memory and frame allocation: the buddy allocator against its invariants and a brute-force model, slab arithmetic, frame
 * allocation shares, page-fault-frequency control, and LFU and MFU page replacement against an independent implementation. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? Object.assign({}, require("../js/lib/kmem.js"), require("../js/lib/paging.js")) : window.OSLib;
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  QUnit.module("kernel memory and frame allocation");

  QUnit.test("Buddy block size: the smallest power of two that holds the request, never below the minimum", (assert) => {
    assert.deepEqual([1, 2, 3, 21, 32, 33, 100].map((r) => L.buddyBlockSize(r, 1)), [1, 2, 4, 32, 32, 64, 128]);
    assert.equal(L.buddyBlockSize(3, 16), 16, "the minimum block wins for small requests");
    assert.throws(() => L.buddyBlockSize(0, 1));
  });

  QUnit.test("Buddy system: a request splits blocks down to size, and freeing merges buddies back", (assert) => {
    const r = L.buddyRun(256, 8, [{ op: "alloc", name: "A", size: 21 }]);
    assert.deepEqual(r.steps[0].splits, [256, 128, 64], "256 → 128 → 64 → 32");
    assert.deepEqual(r.blocks.map((b) => [b.start, b.size, b.free]), [[0, 32, false], [32, 32, true], [64, 64, true], [128, 128, true]]);
    assert.equal(L.buddyStats(r.blocks).internal, 11, "32 − 21 wasted inside the block");
    const back = L.buddyRun(256, 8, [{ op: "alloc", name: "A", size: 21 }, { op: "alloc", name: "B", size: 30 }, { op: "free", name: "A" }, { op: "free", name: "B" }]);
    assert.deepEqual(back.steps[2].merges, [], "A's buddy (B) is still in use");
    assert.deepEqual(back.steps[3].merges, [64, 128, 256], "freeing B merges all the way back");
    assert.deepEqual(back.blocks, [{ start: 0, size: 256, free: true }]);
  });

  QUnit.test("Buddy system: external fragmentation can refuse a request although enough memory is free", (assert) => {
    const ops = ["A", "B", "C", "D"].map((name) => ({ op: "alloc", name, size: 64 })).concat([{ op: "free", name: "A" }, { op: "free", name: "C" }, { op: "alloc", name: "E", size: 100 }]);
    const r = L.buddyRun(256, 8, ops), last = r.steps[r.steps.length - 1];
    assert.false(last.ok, "128 is free, but in two separate 64 blocks that are not buddies");
    assert.equal(L.buddyStats(r.blocks).free, 128);
    assert.equal(L.buddyStats(r.blocks).largestFree, 64);
    assert.throws(() => L.buddyRun(100, 8, []), /powers of two/);
    assert.throws(() => L.buddyRun(256, 8, [{ op: "alloc", name: "A", size: 8 }, { op: "alloc", name: "A", size: 8 }]), /already/);
  });

  QUnit.test("Buddy system: random runs keep every invariant", (assert) => {
    const r0 = rng(11);
    let checked = 0;
    for (let run = 0; run < 60; run++) {
      const live = [], ops = [];
      for (let k = 0; k < 40; k++) {
        if (live.length && r0() < 0.45) { const i = Math.floor(r0() * live.length); ops.push({ op: "free", name: live.splice(i, 1)[0] }); }
        else { const name = `p${run}-${k}`; ops.push({ op: "alloc", name, size: 1 + Math.floor(r0() * 90) }); live.push(name); }
      }
      const r = L.buddyRun(512, 8, ops);
      r.steps.forEach((s, i) => {
        const b = s.blocks;
        const covered = b.reduce((t, x) => t + x.size, 0);
        let ok = covered === 512 && b.every((x, j) => (j === 0 ? x.start === 0 : x.start === b[j - 1].start + b[j - 1].size));   // tiles memory exactly, in order
        ok = ok && b.every((x) => (x.size & (x.size - 1)) === 0 && x.size >= 8 && x.start % x.size === 0);                       // aligned powers of two
        ok = ok && b.every((x) => x.free || (x.request <= x.size && x.request > x.size / 2 || x.size === 8));                  // the smallest block that fits
        const free = b.filter((x) => x.free);
        ok = ok && !free.some((x) => x.size < 512 && free.some((y) => y.size === x.size && y.start === (x.start ^ x.size)));      // no two free buddies left unmerged
        if (s.op === "alloc" && !s.ok && s.blocks.some((x) => x.free && x.size >= L.buddyBlockSize(s.size, 8))) ok = false;     // refused only when nothing fits
        if (!ok) assert.ok(false, `run ${run}, step ${i}: invariant broken`);
        checked++;
      });
    }
    assert.ok(checked > 2000, `${checked} steps checked`);
  });

  QUnit.test("Slab layout: objects per slab, leftover, and the waste compared with power-of-two rounding", (assert) => {
    const s = L.slabLayout(192, 4096, 100);
    assert.deepEqual([s.perSlab, s.leftover, s.slabs], [21, 64, 5]);
    assert.equal(s.wasted, 5 * 4096 - 100 * 192);
    assert.deepEqual([s.rounded, s.roundedWaste], [256, 100 * 64], "a general allocator would hand out 256-byte pieces");
    assert.throws(() => L.slabLayout(5000, 4096, 1));
  });

  QUnit.test("Frame allocation: equal, proportional and priority shares always add up to the frames available", (assert) => {
    const two = [{ name: "P1", size: 10 }, { name: "P2", size: 127 }];
    assert.deepEqual(L.allocateFrames(two, 62, "equal").map((x) => x.frames), [31, 31]);
    const prop = L.allocateFrames(two, 62, "proportional");
    assert.deepEqual(prop.map((x) => x.frames), [5, 57], "4.53 and 57.47: the spare frame goes to the larger remainder");
    assert.ok(Math.abs(prop[0].exact - (10 / 137) * 62) < 1e-9);
    const pri = L.allocateFrames([{ name: "A", size: 50, priority: 1 }, { name: "B", size: 50, priority: 3 }], 40, "priority");
    assert.deepEqual(pri.map((x) => x.frames), [10, 30]);
    const r0 = rng(3);
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(r0() * 6), procs = Array.from({ length: n }, (_, i) => ({ name: "P" + i, size: 1 + Math.floor(r0() * 300), priority: 1 + Math.floor(r0() * 4) }));
      const min = Math.floor(r0() * 4), m = n * min + Math.floor(r0() * 200);
      for (const how of ["equal", "proportional", "priority"]) {
        const a = L.allocateFrames(procs, m, how, min);
        if (a.reduce((s, x) => s + x.frames, 0) !== m || a.some((x) => x.frames < min || Math.abs(x.frames - x.exact) >= 1)) assert.ok(false, `trial ${t} ${how}`);
      }
    }
    assert.throws(() => L.allocateFrames(two, 3, "equal", 2), /not enough frames/);
    assert.ok(true, "200 random cases add up exactly, respect the minimum and stay within one frame of the exact share");
  });

  QUnit.test("Page-fault frequency: frames grow while faults are frequent and shrink when they are rare", (assert) => {
    const phaseA = Array.from({ length: 40 }, (_, i) => [1, 2, 3, 4, 5][i % 5]);   // needs 5 frames
    const phaseB = Array.from({ length: 40 }, () => 9);                            // needs 1 frame
    const w = L.pffRun([...phaseA, ...phaseB], { window: 10, lower: 0.1, upper: 0.3, start: 2, min: 1, max: 8 });
    assert.equal(w.length, 8);
    assert.deepEqual(w.slice(0, 3).map((x) => x.action), ["add", "add", "add"], "a loop over five pages with too few frames faults on every reference");
    assert.equal(w[3].frames, 5, "five frames hold the loop");
    assert.equal(w[3].faults, 1, "only the fifth page, loaded once, faults; then the loop fits");
    assert.ok(w.slice(4).some((x) => x.action === "remove"), "in the single-page phase frames are handed back");
    assert.ok(w[w.length - 1].next < 5);
    w.forEach((x) => assert.ok(x.next >= 1 && x.next <= 8));
    assert.throws(() => L.pffRun([1, 2], { lower: 0.5, upper: 0.2 }));
  });

  // LFU and MFU, against a separate, deliberately plain implementation
  function plainCounting(refs, n, most) {
    let mem = [], faults = 0;   // [{ page, count, loaded }]
    refs.forEach((r, t) => {
      const hit = mem.find((x) => x.page === r);
      if (hit) { hit.count++; return; }
      faults++;
      if (mem.length === n) {
        const pick = mem.reduce((best, x) => {
          if (most ? x.count > best.count : x.count < best.count) return x;
          return x.count === best.count && x.loaded < best.loaded ? x : best;
        });
        mem = mem.filter((x) => x !== pick);
      }
      mem.push({ page: r, count: 1, loaded: t });
    });
    return faults;
  }
  QUnit.test("LFU and MFU page replacement agree with an independent implementation", (assert) => {
    const classic = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
    assert.equal(L.replacePages(classic, 3, "LFU").faults, plainCounting(classic, 3, false));
    assert.equal(L.replacePages(classic, 3, "MFU").faults, plainCounting(classic, 3, true));
    const r0 = rng(9);
    for (let t = 0; t < 300; t++) {
      const refs = Array.from({ length: 5 + Math.floor(r0() * 30) }, () => Math.floor(r0() * 7)), f = 1 + Math.floor(r0() * 5);
      if (L.replacePages(refs, f, "LFU").faults !== plainCounting(refs, f, false) || L.replacePages(refs, f, "MFU").faults !== plainCounting(refs, f, true)) assert.ok(false, `case ${t}`);
    }
    assert.ok(L.pageAlgos.LFU && L.pageAlgos.MFU, "both are offered in the simulators");
    assert.equal(L.replacePages(classic, 3, "FIFO").faults, 15, "the older algorithms are unchanged");
  });
})();
