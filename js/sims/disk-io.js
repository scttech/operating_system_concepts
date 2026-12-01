/* Module 17: disk scheduling with an animated disk arm, and the I/O subsystem: I/O styles, buffering and the life of a request */
(function () {
  "use strict";
  const { h, panel, select, slider, button, svg, number, player } = OSUI;
  const L = OSLib;

  OSUI.register("disk", (el) => {
    const p = panel(el, "Disk-arm scheduling",
      "Requests are cylinder numbers. The chart shows the head's path down the page: each row is one move. Dashed lines are the long return trip of C-SCAN / C-LOOK. Press Play to watch the arm move.");
    let reqs = [98, 183, 37, 122, 14, 124, 65, 67], head = 53, max = 199, algo = "FCFS", dir = "up", seekMs = 0.2;
    let cur = null, scale = null, ov = null, prevFrame = -1;
    const text = h("input", { type: "text", size: 36, value: reqs.join(" "), "aria-label": "Request queue", oninput: parse });
    const err = h("p", { class: "status-bad", "aria-live": "polite" });
    const algoSel = select({ label: "Algorithm", options: Object.entries(L.diskAlgos).map(([value, label]) => ({ value, label })), value: algo, onChange: (v) => { algo = v; dirSel.el.style.display = ["SCAN", "CSCAN", "LOOK", "CLOOK"].includes(v) ? "" : "none"; update(); } });
    const dirSel = select({ label: "Initial direction", options: [{ value: "up", label: "toward higher cylinders" }, { value: "down", label: "toward lower cylinders" }], value: dir, onChange: (v) => { dir = v; update(); } });
    dirSel.el.style.display = "none";
    const headSl = slider({ label: "Head starts at", min: 0, max, value: head, onInput: (v) => { head = v; update(); } });
    const maxIn = number({ label: "Highest cylinder", min: 50, max: 999, value: max, onInput: (v) => { max = Math.floor(v); headSl.el.querySelector("input").max = max; head = Math.min(head, max); headSl.set(head); parse(); } });
    const msSl = slider({ label: "Seek cost / cylinder", min: 0.01, max: 1, step: 0.01, value: seekMs, format: (v) => `${v.toFixed(2)} ms`, onInput: (v) => { seekMs = v; update(); } });
    p.controls.append(h("label", {}, h("span", { text: "Request queue (cylinders)" }), text), algoSel.el, dirSel.el, headSl.el, maxIn.el, msSl.el,
      button("Random queue", () => { reqs = Array.from({ length: 8 }, () => Math.floor(Math.random() * (max + 1))); text.value = reqs.join(" "); update(); }, true),
      button("Textbook queue", () => { max = 199; maxIn.set(199); head = 53; headSl.set(53); reqs = [98, 183, 37, 122, 14, 124, 65, 67]; text.value = reqs.join(" "); update(); }, true));
    const metrics = h("div", { class: "metrics", "aria-live": "polite" }), chart = h("div", { class: "chart" }), cmp = h("div", {});
    const status = h("p", { "aria-live": "polite", style: "min-height:1.6em;margin:.25rem 0" });
    const pl = player({
      total: () => (cur ? cur.path.length - 1 : 0),
      onFrame: (i) => { drawOverlay(i, i === prevFrame + 1); prevFrame = i; },
      label: (i, n) => `move ${i} of ${n}`
    });
    p.body.append(err, metrics, pl.el, status, chart, h("h4", { text: "All algorithms on this queue" }), cmp);

    function parse() {
      const toks = text.value.split(/[\s,]+/).filter(Boolean), nums = toks.map(Number);
      if (!toks.length || toks.length > 30 || nums.some((n) => !Number.isInteger(n) || n < 0 || n > max)) { err.textContent = `Enter 1–30 whole numbers between 0 and ${max}.`; return; }
      err.textContent = ""; reqs = nums; update();
    }

    const W = 720, rowH = 28, m = { l: 16, r: 16, t: 28, b: 8 };
    const yAt = (i) => m.t + i * rowH + 8;

    function update() {
      const r = cur = L.scheduleDisk(reqs, head, algo, { max, dir });
      metrics.replaceChildren(...[[r.total, "cylinders moved"], [`${(r.total * seekMs).toFixed(1)} ms`, "total seek time"], [(r.total / reqs.length).toFixed(1), "avg. movement per request"]]
        .map(([v, k]) => h("div", { class: "metric" }, h("b", { text: v }), h("span", { text: k }))));
      const H = m.t + m.b + rowH * (r.path.length - 1) + 14;
      d3.select(chart).selectAll("*").remove();
      const s = svg(chart, W, H, `Head path for ${L.diskAlgos[algo]}: ${r.path.map((q) => q.pos).join(", ")}`);
      const x = scale = d3.scaleLinear().domain([0, max]).range([m.l + 10, W - m.r - 10]);
      s.append("g").attr("class", "axis").attr("transform", `translate(0,${m.t - 6})`).call(d3.axisTop(x).ticks(10));
      s.selectAll("line.gridv").data(x.ticks(10)).join("line").attr("class", "gridline").attr("x1", (d) => x(d)).attr("x2", (d) => x(d)).attr("y1", m.t - 6).attr("y2", H - m.b);
      // faint "preview" of the entire path, so students can see where the arm is going
      r.path.forEach((pt, i) => {
        if (i === 0) return;
        const prev = r.path[i - 1];
        s.append("line").attr("x1", x(prev.pos)).attr("y1", yAt(i - 1)).attr("x2", x(pt.pos)).attr("y2", yAt(i)).style("stroke", "var(--muted)").attr("opacity", 0.3).attr("stroke-width", 1.5).attr("stroke-dasharray", pt.jump ? "6 4" : null);
      });
      r.path.forEach((pt, i) => {
        if (i === 0) return;
        s.append("circle").attr("cx", x(pt.pos)).attr("cy", yAt(i)).attr("r", 3).style("fill", "none").style("stroke", "var(--muted)").attr("opacity", 0.5);
      });
      ov = s.append("g").attr("class", "overlay");
      const all = Object.keys(L.diskAlgos).map((a) => ({ a, t: L.scheduleDisk(reqs, head, a, { max, dir }).total }));
      const best = Math.min(...all.map((x) => x.t));
      const cmpTable = h("table", { class: "compact" }, h("thead", {}, h("tr", {}, ["Algorithm", "Cylinders moved", "Seek time"].map((t) => h("th", { text: t })))),
        h("tbody", {}, all.map((x) => h("tr", { style: x.a === algo ? "font-weight:700" : "" }, h("td", { text: L.diskAlgos[x.a] + (x.t === best ? "  ★" : "") }), h("td", { text: x.t }), h("td", { text: `${(x.t * seekMs).toFixed(1)} ms` })))));
      cmp.replaceChildren(cmpTable, OSUI.exportBar(cmpTable, "disk scheduling comparison"),
        h("p", { class: "small", text: "★ = least head movement. Remember: the lowest total is not the only goal. SSTF can starve distant requests; C-SCAN gives more uniform waiting times." }));
      pl.reset(); prevFrame = pl.index; drawOverlay(pl.index, false);
    }

    /** Draw the arm's progress after k moves. If animate, the latest move slides in. */
    function drawOverlay(k, animate) {
      const r = cur, x = scale, dur = Math.max(120, pl.ms * 0.8);
      ov.selectAll("*").remove();
      const done = animate ? k - 1 : k; // moves drawn instantly
      for (let i = 1; i <= done; i++) {
        const a = r.path[i - 1], b = r.path[i];
        ov.append("line").attr("x1", x(a.pos)).attr("y1", yAt(i - 1)).attr("x2", x(b.pos)).attr("y2", yAt(i)).style("stroke", b.jump ? "var(--c6)" : "var(--c1)").attr("stroke-width", 2.5).attr("stroke-dasharray", b.jump ? "6 4" : null);
      }
      const dot = (i) => {
        const pt = r.path[i];
        ov.append("circle").attr("cx", x(pt.pos)).attr("cy", yAt(i)).attr("r", i === 0 ? 7 : 5).style("fill", i === 0 ? "var(--c2)" : pt.served ? "var(--c3)" : "var(--card)").style("stroke", pt.served || i === 0 ? "var(--bg)" : "var(--muted)").attr("stroke-width", 2)
          .append("title").text(i === 0 ? "starting position" : pt.served ? `serve request at ${pt.pos}` : `head passes ${pt.pos} (no request)`);
        ov.append("text").attr("x", x(pt.pos) + (x(pt.pos) > W - 60 ? -10 : 10)).attr("y", yAt(i) - 8).attr("text-anchor", x(pt.pos) > W - 60 ? "end" : "start").style("font-size", "11px").text(i === 0 ? `start ${pt.pos}` : pt.pos);
      };
      for (let i = 0; i <= done; i++) dot(i);
      let moved = 0;
      for (let i = 1; i <= k; i++) moved += Math.abs(r.path[i].pos - r.path[i - 1].pos);
      if (animate && k >= 1) {
        const a = r.path[k - 1], b = r.path[k];
        ov.append("line").attr("x1", x(a.pos)).attr("y1", yAt(k - 1)).attr("x2", x(a.pos)).attr("y2", yAt(k - 1)).style("stroke", b.jump ? "var(--c6)" : "var(--c1)").attr("stroke-width", 2.5).attr("stroke-dasharray", b.jump ? "6 4" : null)
          .transition().duration(dur).ease(d3.easeCubicInOut).attr("x2", x(b.pos)).attr("y2", yAt(k));
        const head_ = ov.append("circle").attr("cx", x(a.pos)).attr("cy", yAt(k - 1)).attr("r", 7).style("fill", "var(--c2)").style("stroke", "var(--bg)").attr("stroke-width", 2);
        head_.transition().duration(dur).ease(d3.easeCubicInOut).attr("cx", x(b.pos)).attr("cy", yAt(k));
        ov.append("text").attr("x", x(b.pos) + (x(b.pos) > W - 60 ? -10 : 10)).attr("y", yAt(k) - 8).attr("text-anchor", x(b.pos) > W - 60 ? "end" : "start").style("font-size", "11px").text(b.pos);
      } else if (k >= 1 && k < r.path.length - 1) {
        ov.append("circle").attr("cx", x(r.path[k].pos)).attr("cy", yAt(k)).attr("r", 8).style("fill", "none").style("stroke", "var(--c2)").attr("stroke-width", 3);
      }
      const at = r.path[k];
      status.textContent = k === 0 ? `Head at cylinder ${r.path[0].pos}. Press Play or Step to start.`
        : k < r.path.length - 1 || pl.playing ? `Move ${k}: ${r.path[k - 1].pos} → ${at.pos}${at.jump ? " (return trip)" : ""}. Cylinders moved so far: ${moved} of ${r.total}.`
        : `Finished: ${r.total} cylinders moved in total.`;
    }
    update();

    // Shareable link: the queue, where the head starts, the highest cylinder, the algorithm, the direction and the seek cost.
    if (L.share) {
      const S = L.share;
      OSUI.shareable(p, "disk", {
        spec: { reqs: S.ints(0, 999, 1, 30), head: S.int(0, 999), max: S.int(50, 999), algo: S.oneOf(Object.keys(L.diskAlgos)), dir: S.oneOf(["up", "down"]), seek: S.num(0.01, 1, 2) },
        get: () => ({ reqs, head, max, algo, dir, seek: seekMs }),
        set: (st) => {
          if (st.max) { max = st.max; maxIn.set(max); headSl.el.querySelector("input").max = max; }
          if (st.head !== undefined) head = st.head;
          head = Math.min(head, max); headSl.set(head);
          if (st.algo) { algo = st.algo; algoSel.set(algo); }
          if (st.dir) { dir = st.dir; dirSel.set(dir); }
          dirSel.el.style.display = ["SCAN", "CSCAN", "LOOK", "CLOOK"].includes(algo) ? "" : "none";
          if (st.seek) { seekMs = st.seek; msSl.set(seekMs); }
          if (st.reqs && st.reqs.every((v) => v <= max)) { text.value = st.reqs.join(" "); parse(); } else update();
        }
      });
    }
  });
  // ---------- a timeline helper shared by the I/O simulations ----------
  const LANE_STYLE = { cpu: ["var(--c1)", "var(--on-c1)"], device: ["var(--c3)", "var(--on-c3)"], wait: ["var(--grid)", "var(--fg)"], process: ["var(--c1)", "var(--on-c1)"] };
  function drawLanes(host, rows, total, label) {
    const W = 680, rowH = 28, m = { l: 150, r: 12, t: 8, b: 26 }, H = m.t + rows.length * (rowH + 6) + m.b;
    d3.select(host).selectAll("*").remove();
    const s = svg(host, W, H, label), x = d3.scaleLinear().domain([0, Math.max(total, 1)]).range([m.l, W - m.r]);
    s.append("g").attr("class", "axis").attr("transform", `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(8));
    rows.forEach((r, i) => {
      const y = m.t + i * (rowH + 6);
      s.append("text").attr("x", 4).attr("y", y + rowH / 2 + 4).style("font-size", "12px").text(r.name);
      r.segs.forEach((g) => {
        const [fill, ink] = LANE_STYLE[g.lane] || LANE_STYLE.cpu, w = Math.max(1, x(g.to) - x(g.from));
        s.append("rect").attr("x", x(g.from)).attr("y", y).attr("width", w).attr("height", rowH).attr("rx", 3).style("fill", fill).style("opacity", g.lane === "wait" ? 0.6 : 1)
          .append("title").text(`${g.label}: ${g.from} to ${g.to} ms`);
        if (g.label.length * 5.6 + 6 < w) s.append("text").attr("x", x(g.from) + w / 2).attr("y", y + rowH / 2 + 4).attr("text-anchor", "middle").style("font-size", "10px").style("fill", ink).style("pointer-events", "none").text(g.label);
      });
    });
  }
  const metricEl = (value, label) => h("div", { class: "metric" }, h("b", { text: value }), h("span", { text: label }));

  // ---------- blocking, non-blocking and asynchronous I/O ----------
  OSUI.register("iomodes", (el) => {
    const p = panel(el, "Waiting for a device: three ways to read",
      "A program reads blocks from a slow device and does some computing on each one. With <b>blocking</b> I/O it sleeps until the data arrives. With <b>non-blocking</b> I/O the call returns at once, and the program keeps asking whether the data is ready. With <b>asynchronous</b> I/O it starts the next read and carries on computing, and is told when the data has arrived.");
    const o = { n: 3, device: 4, work: 2, poll: 1, check: 0.25 };
    p.controls.append(
      slider({ label: "Blocks to read", min: 1, max: 6, value: o.n, onInput: (v) => { o.n = v; draw(); } }).el,
      slider({ label: "Device time per block", min: 1, max: 10, value: o.device, format: (v) => `${v} ms`, onInput: (v) => { o.device = v; draw(); } }).el,
      slider({ label: "Computing per block", min: 0, max: 10, value: o.work, format: (v) => `${v} ms`, onInput: (v) => { o.work = v; draw(); } }).el);
    const chart = h("div", {}), stats = h("div", { "aria-live": "polite" });
    p.body.append(chart, stats, h("p", { class: "small", text: "Blue: the program using the CPU (computing, or asking “ready?”). Green: the device working. Grey: the program asleep, so the CPU is free for other programs." }));
    function draw() {
      const rs = Object.keys(L.IO_MODES).map((m) => L.ioTimeline(m, o)), total = Math.max(...rs.map((r) => r.total));
      const rows = [];
      rs.forEach((r) => { rows.push({ name: { blocking: "Blocking", nonblocking: "Polling", async: "Asynchronous" }[r.mode], segs: r.segments.filter((g) => g.lane !== "device") }); rows.push({ name: "   device", segs: r.segments.filter((g) => g.lane === "device") }); });
      drawLanes(chart, rows, total, `Timelines for blocking, polling and asynchronous reads of ${o.n} blocks`);
      stats.replaceChildren(h("table", { class: "compact" }, h("thead", {}, h("tr", {}, ["Style", "Finished at", "CPU wasted asking", "CPU free for others"].map((t) => h("th", { text: t })))),
        h("tbody", {}, rs.map((r) => h("tr", {}, h("td", { text: L.IO_MODES[r.mode] }), h("td", { text: `${r.total} ms` }), h("td", { class: r.wasted ? "status-bad" : "", text: `${r.wasted} ms (${r.checks} checks)` }),
          h("td", { text: `${Math.max(0, r.total - r.busy - r.wasted)} ms` }))))));
    }
    draw();
  });

  // ---------- buffering ----------
  OSUI.register("doublebuf", (el) => {
    const p = panel(el, "Buffering: letting the device and the program overlap",
      "A device fills buffers with data, and the program empties them. With <b>one buffer</b> each side waits for the other. With <b>two</b> (double buffering) the device fills one while the program works on the other.");
    let n = 5, fill = 4, use = 3, k = 1;
    p.controls.append(
      select({ label: "Buffers", options: [{ value: "1", label: "1 (single)" }, { value: "2", label: "2 (double)" }, { value: "3", label: "3" }], value: "1", onChange: (v) => { k = +v; draw(); } }).el,
      slider({ label: "Device fills a buffer in", min: 1, max: 10, value: fill, format: (v) => `${v} ms`, onInput: (v) => { fill = v; draw(); } }).el,
      slider({ label: "Program empties it in", min: 1, max: 10, value: use, format: (v) => `${v} ms`, onInput: (v) => { use = v; draw(); } }).el);
    const chart = h("div", {}), stats = h("div", { class: "metrics", "aria-live": "polite" });
    p.body.append(chart, stats);
    function draw() {
      const r = L.bufferPipeline(n, fill, use, k), single = L.bufferPipeline(n, fill, use, 1).total;
      drawLanes(chart, [{ name: "device", segs: r.segments.filter((g) => g.lane === "device").map((g) => Object.assign({}, g, { label: `${g.label} → B${g.buffer + 1}` })) },
        { name: "program", segs: r.segments.filter((g) => g.lane === "process").map((g) => Object.assign({}, g, { label: `${g.label} (B${g.buffer + 1})` })) }], r.total, `${k} buffer timeline`);
      stats.replaceChildren(metricEl(`${r.total} ms`, `to move ${n} blocks`), metricEl(`${single} ms`, "with a single buffer"), metricEl(`${(single / r.total).toFixed(2)}×`, "speed-up"),
        h("p", { class: "small", text: k === 1 ? "Each block waits for the program to finish the previous one before the device can refill the only buffer." : `The slower side (${fill >= use ? "the device" : "the program"}) sets the pace. ${k > 2 ? "A third buffer helps only when the rates vary from block to block." : "Try 3 buffers: with steady rates they add nothing."}` }));
    }
    draw();
  });

  // ---------- the life of an I/O request ----------
  OSUI.register("iolife", (el) => {
    const p = panel(el, "The life of one read()",
      "Follow one call to <code>read()</code> through the layers of the system. Choose whether the block is already in the kernel's page cache, and what kind of device holds it, then step through.");
    let hit = false, device = "hdd", shown = 1;
    const hitSel = select({ label: "Is the block in the page cache?", options: [{ value: "no", label: "No (a cache miss)" }, { value: "yes", label: "Yes (a cache hit)" }], value: "no", onChange: (v) => { hit = v === "yes"; shown = 1; draw(); } });
    const devSel = select({ label: "Device", options: [{ value: "hdd", label: "Hard disk" }, { value: "ssd", label: "SSD" }], value: device, onChange: (v) => { device = v; shown = 1; draw(); } });
    const next = button("Next step", () => { shown++; draw(); }), all = button("Show all", () => { shown = 99; draw(); }, true);
    p.controls.append(hitSel.el, devSel.el, next, all);
    const list = h("ol", { class: "io-steps", "aria-live": "polite" }), sum = h("p", {});
    p.body.append(list, sum);
    function draw() {
      const r = L.ioRequestSteps(hit, device), k = Math.min(shown, r.steps.length);
      next.disabled = k >= r.steps.length;
      list.replaceChildren(...r.steps.slice(0, k).map((s) => h("li", {}, h("span", { class: `tag io-${s.layer}`, text: s.layer }), " ", s.text, h("span", { class: "small", text: s.us ? ` (about ${s.us >= 1000 ? (s.us / 1000).toFixed(0) + " ms" : s.us + " µs"})` : "" }))));
      sum.textContent = k >= r.steps.length ? `Total: about ${r.total >= 1000 ? (r.total / 1000).toFixed(1) + " ms" : r.total.toFixed(1) + " µs"}. ${hit ? "A cache hit costs about as much as a function call and a copy." : `Waiting for the device is ${((pct) => (pct > 99 ? "more than 99%" : Math.round(pct) + "%"))((r.steps.find((s) => s.layer === "device").us / r.total) * 100)} of it, which is why the kernel caches and reads ahead so eagerly.`}` : `Step ${k} of ${r.steps.length}.`;
    }
    draw();
  });
})();
