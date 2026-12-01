/* Kernel memory and frame allocation: a buddy allocator, slab sizing, dividing frames among processes, and page-fault-frequency control. */
(function () {
  "use strict";
  const { h, panel, select, slider, number, button } = OSUI;
  const L = OSLib;
  const metric = (value, label) => h("div", { class: "metric" }, h("b", { text: value }), h("span", { text: label }));

  // ---------- buddy system ----------
  const BUDDY_PRESETS = {
    split: { label: "One request: watch the splits", ops: [{ op: "alloc", name: "A", size: 21 }] },
    merge: { label: "Allocate four, free them all: watch the merges", ops: [["A", 21], ["B", 30], ["C", 60], ["D", 8]].map(([name, size]) => ({ op: "alloc", name, size })).concat(["B", "A", "D", "C"].map((name) => ({ op: "free", name }))) },
    frag: { label: "Free memory that cannot be used", ops: ["A", "B", "C", "D"].map((name) => ({ op: "alloc", name, size: 64 })).concat([{ op: "free", name: "A" }, { op: "free", name: "C" }, { op: "alloc", name: "E", size: 100 }]) }
  };
  OSUI.register("buddy", (el) => {
    const p = panel(el, "The buddy system: splitting and merging",
      "Kernel memory of <b>256 KB</b>, handed out in blocks whose sizes are powers of two (smallest 8 KB). A request gets the smallest power of two that holds it; a larger free block is <b>split in half</b> until one fits. When a block is freed and its <b>buddy</b> (the other half of the same split) is free too, the two <b>merge</b> back. Allocate and free, or choose a preset.");
    const TOTAL = 256, MIN = 8;
    let ops = BUDDY_PRESETS.split.ops.slice(), next = 1;
    const sizeIn = number({ label: "Request (KB)", min: 1, max: 256, value: 40 });
    const presetSel = select({ label: "Preset", options: [{ value: "", label: "Choose…" }, ...Object.entries(BUDDY_PRESETS).map(([value, x]) => ({ value, label: x.label }))], value: "",
      onChange: (v) => { if (!v) return; ops = BUDDY_PRESETS[v].ops.slice(); next = 1; draw(); } });
    p.controls.append(sizeIn.el, button("Allocate", () => { const name = "R" + next++; ops.push({ op: "alloc", name, size: sizeIn.get() }); draw(); }), button("Start over", () => { ops = []; next = 1; presetSel.set(""); draw(); }, true), presetSel.el);
    const bar = h("div", { class: "buddy-bar", role: "img" }), freeRow = h("div", { class: "row" }), stats = h("div", { class: "metrics" }), log = h("ol", { "aria-live": "polite" });
    p.body.append(bar, h("p", { class: "small", text: "Each box is one block; width is to scale. Shaded boxes are in use, and the hatched part of a box is space inside it that the request did not need (internal fragmentation)." }), freeRow, stats, h("h4", { text: "What happened" }), log);
    function draw() {
      const r = L.buddyRun(TOTAL, MIN, ops), blocks = r.blocks, s = L.buddyStats(blocks);
      bar.setAttribute("aria-label", "Memory: " + blocks.map((b) => (b.free ? `${b.size} KB free` : `${b.name} ${b.size} KB block holding ${b.request} KB`)).join(", "));
      bar.replaceChildren(...blocks.map((b) => h("div", { class: `buddy-block ${b.free ? "free" : "used"}`, style: `flex:${b.size} 0 0`, title: `${b.free ? "free" : b.name}: ${b.size} KB at ${b.start}` },
        b.free ? h("span", { text: `${b.size}` }) : h("span", {}, h("span", { class: "fill", style: `width:${(100 * b.request) / b.size}%` }), h("b", { text: b.name }), h("span", { text: `${b.request}/${b.size}` })))));
      freeRow.replaceChildren(...blocks.filter((b) => !b.free).map((b) => button(`Free ${b.name}`, () => { ops.push({ op: "free", name: b.name }); draw(); }, true)));
      stats.replaceChildren(metric(`${s.used} KB`, "in blocks given out"), metric(`${s.requested} KB`, "actually requested"), metric(`${s.internal} KB`, "wasted inside blocks"), metric(`${s.free} KB`, "free"), metric(`${s.largestFree} KB`, "largest free block"));
      log.replaceChildren(...r.steps.map((st) => h("li", { class: st.ok ? "" : "status-bad", text: st.text })));
    }
    draw();
  });

  // ---------- slab allocation ----------
  OSUI.register("slab", (el) => {
    const p = panel(el, "Slab allocation: a cache for one kind of object",
      "The kernel creates the same small structures over and over (process descriptors, open-file records, network buffers). A <b>slab cache</b> keeps pages carved into slots of exactly that object's size, so allocating one is taking a free slot and freeing it puts the slot back. Compare it with rounding every request up to a power of two.");
    let obj = 192, slabKB = 4, count = 100;
    const objSl = slider({ label: "Object size", min: 16, max: 2048, step: 8, value: obj, format: (v) => `${v} bytes`, onInput: (v) => { obj = v; draw(); } });
    const slabSel = select({ label: "Slab size", options: [{ value: "4", label: "4 KB (one page)" }, { value: "8", label: "8 KB (two pages)" }, { value: "16", label: "16 KB (four pages)" }], value: "4", onChange: (v) => { slabKB = +v; draw(); } });
    const cntSl = slider({ label: "Objects in use", min: 1, max: 2000, value: count, format: (v) => v.toLocaleString(), onInput: (v) => { count = v; draw(); } });
    p.controls.append(objSl.el, slabSel.el, cntSl.el);
    const out = h("div", { "aria-live": "polite" });
    p.body.append(out);
    function draw() {
      const s = L.slabLayout(obj, slabKB * 1024, count);
      out.replaceChildren(h("div", { class: "metrics" }, metric(String(s.perSlab), "objects per slab"), metric(`${s.leftover} B`, "left over in each slab"), metric(String(s.slabs), "slabs needed"), metric(`${(s.wasted / 1024).toFixed(1)} KB`, "unused space in those slabs")),
        h("table", { class: "compact" }, h("thead", {}, h("tr", {}, ["Allocator", "Bytes per object", `Unused for ${count.toLocaleString()} objects`].map((t) => h("th", { text: t })))),
          h("tbody", {}, h("tr", {}, h("td", { text: "Slab cache (exact size)" }), h("td", { text: String(obj) }), h("td", { text: `${(s.wasted / 1024).toFixed(1)} KB (empty slots in the last slab, plus slab leftovers)` })),
            h("tr", {}, h("td", { text: "Rounded up to a power of two" }), h("td", { text: String(s.rounded) }), h("td", { class: s.roundedWaste > s.wasted ? "status-bad" : "", text: `${(s.roundedWaste / 1024).toFixed(1)} KB (${s.rounded - obj} bytes inside every object)` })))),
        h("p", { class: "small", text: s.rounded === obj ? "This size is already a power of two, so rounding wastes nothing; the slab's advantage is speed and keeping objects ready to reuse." : `Rounding ${obj} bytes up to ${s.rounded} wastes ${Math.round(((s.rounded - obj) / s.rounded) * 100)}% of every allocation; the slab wastes only the gaps at the ends of slabs.` }));
    }
    draw();
  });

  // ---------- frame allocation ----------
  OSUI.register("frameshare", (el) => {
    const p = panel(el, "Sharing the frames among processes",
      "The machine has a fixed number of frames. Each process needs some minimum just to run one instruction; beyond that, the operating system must decide how to share. Change the sizes, priorities and number of frames and compare three rules.");
    const procs = [{ name: "Editor", size: 10, priority: 1 }, { name: "Database", size: 127, priority: 1 }, { name: "Compiler", size: 60, priority: 2 }];
    let m = 62, min = 2;
    const mSl = slider({ label: "Frames in the machine", min: 6, max: 200, value: m, onInput: (v) => { m = v; draw(); } });
    const minSl = slider({ label: "Minimum frames each", min: 0, max: 5, value: min, onInput: (v) => { min = v; draw(); } });
    p.controls.append(mSl.el, minSl.el);
    const editor = h("div", { class: "row" }), out = h("div", { "aria-live": "polite" });
    procs.forEach((pr) => editor.append(
      number({ label: `${pr.name}: size (pages)`, min: 1, max: 999, value: pr.size, onInput: (v) => { pr.size = Math.max(1, v); draw(); } }).el,
      number({ label: `${pr.name}: priority`, min: 1, max: 5, value: pr.priority, onInput: (v) => { pr.priority = Math.min(5, Math.max(1, v)); draw(); } }).el));
    p.body.append(editor, out);
    function draw() {
      let rows;
      try { rows = ["equal", "proportional", "priority"].map((how) => L.allocateFrames(procs, m, how, min)); }
      catch (e) { out.replaceChildren(h("p", { class: "status-bad", text: e.message })); return; }
      out.replaceChildren(h("table", { class: "compact" },
        h("thead", {}, h("tr", {}, ["Process", "Size", "Priority", "Equal", "Proportional to size", "Size × priority"].map((t) => h("th", { text: t })))),
        h("tbody", {}, procs.map((pr, i) => h("tr", {}, h("td", { text: pr.name }), h("td", { text: String(pr.size) }), h("td", { text: String(pr.priority) }),
          ...rows.map((r) => h("td", { title: `exact share ${r[i].exact.toFixed(2)}`, text: `${r[i].frames}` })))))),
        h("p", { class: "small", text: `Proportional: each process gets min + (frames left after the minimums) × its size ÷ total size, rounded down; the few frames left over go to the largest remainders, so the total is exactly ${m}. Equal allocation gives the small editor as much as the database, which wastes frames on it and starves the database.` }));
    }
    draw();
  });

  // ---------- page-fault frequency ----------
  const PFF_PATTERNS = {
    phases: { label: "A loop over 5 pages, then 1 page, then 3", refs: () => [...Array.from({ length: 40 }, (_, i) => 1 + (i % 5)), ...Array(30).fill(9), ...Array.from({ length: 40 }, (_, i) => 20 + (i % 3))] },
    growing: { label: "A working set that keeps growing", refs: () => [2, 3, 4, 5, 6, 7].flatMap((k) => Array.from({ length: 20 }, (_, i) => i % k)) },
    random: { label: "Random references over 8 pages", refs: () => { let s = 7; return Array.from({ length: 100 }, () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) % 8)); } }
  };
  OSUI.register("pff", (el) => {
    const p = panel(el, "Page-fault frequency: giving a process the frames it needs",
      "The operating system watches one process's <b>fault rate</b> (faults per reference) over each window of 10 references. Above the upper bound it gives the process another frame; below the lower bound it takes one back for someone else. In between it leaves things alone. The process uses LRU within its own frames.");
    let pat = "phases", lower = 0.1, upper = 0.3;
    const patSel = select({ label: "Program behaviour", options: Object.entries(PFF_PATTERNS).map(([value, x]) => ({ value, label: x.label })), value: pat, onChange: (v) => { pat = v; draw(); } });
    const loSl = slider({ label: "Lower bound", min: 0, max: 0.5, step: 0.05, value: lower, format: (v) => `${Math.round(v * 100)}%`, onInput: (v) => { lower = Math.min(v, upper - 0.05); draw(); } });
    const upSl = slider({ label: "Upper bound", min: 0.05, max: 0.9, step: 0.05, value: upper, format: (v) => `${Math.round(v * 100)}%`, onInput: (v) => { upper = Math.max(v, lower + 0.05); draw(); } });
    p.controls.append(patSel.el, loSl.el, upSl.el);
    const out = h("div", { "aria-live": "polite" });
    p.body.append(out);
    function draw() {
      const w = L.pffRun(PFF_PATTERNS[pat].refs(), { window: 10, lower, upper, start: 2, min: 1, max: 8 });
      const word = { add: "give it a frame", remove: "take a frame back", keep: "leave it alone" };
      out.replaceChildren(h("table", { class: "compact" },
        h("thead", {}, h("tr", {}, ["References", "Frames", "Faults", "Fault rate", "Decision"].map((t) => h("th", { text: t })))),
        h("tbody", {}, w.map((x) => h("tr", {}, h("td", { text: `${x.from}–${x.to}` }), h("td", { text: "■".repeat(x.frames) + ` ${x.frames}` }), h("td", { text: String(x.faults) }),
          h("td", { class: x.rate > upper ? "status-bad" : x.rate < lower ? "status-ok" : "", text: `${Math.round(x.rate * 100)}%` }), h("td", { text: word[x.action] }))))),
        h("p", { class: "small", text: `The frames follow the program: they rise while it needs more pages than it has, and fall when its working set shrinks, so the spare frames can go to other processes. A narrow band reacts quickly but changes its mind often; a wide one is stable but slow.` }));
    }
    draw();
  });
})();
