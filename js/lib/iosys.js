/* The kernel I/O subsystem: pure models behind the I/O simulations in the disk scheduling and I/O module.
 *   ioTimeline     : one process reading several blocks from a slow device with blocking, non-blocking (polling) or asynchronous I/O;
 *   bufferPipeline : a device filling buffers while a process empties them, with one, two or more buffers;
 *   ioRequestSteps : the life of one read(), layer by layer, for a cache hit and a cache miss. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const IO_MODES = { blocking: "Blocking", nonblocking: "Non-blocking (polling)", async: "Asynchronous" };

  /**
   * One process must read `n` blocks (each takes the device `device` ms) and do `work` ms of computing per block; the computing for a
   * block can only happen after that block has arrived. Requests go to the device one at a time.
   *   blocking   : request, sleep until the block arrives, compute, repeat. The CPU is free for others while it sleeps.
   *   nonblocking: request, then keep asking "ready?" every `poll` ms (each check costs `check` ms of CPU); compute when it is.
   *   async      : request the next block before computing on the current one, so device time and computing overlap.
   * Returns { mode, total, busy (CPU spent on useful computing), checks (polls made), wasted (CPU spent polling), segments: [{ lane, from, to, label }] }.
   * Lanes: "cpu" (the process computing or polling), "device", "wait" (the process asleep).
   */
  function ioTimeline(mode, o) {
    const opt = Object.assign({ n: 3, device: 4, work: 2, poll: 1, check: 0.25 }, o || {});
    if (!IO_MODES[mode]) throw new Error("unknown mode");
    if (!(opt.n >= 1 && opt.device > 0 && opt.work >= 0 && opt.poll > 0 && opt.check >= 0 && opt.check <= opt.poll)) throw new Error("bad timing");
    const seg = [];
    let t = 0, checks = 0;
    if (mode === "async") {
      let devFree = 0;
      const arrive = [];
      // the first request at time 0; each later one is issued as soon as the previous block has arrived (one request in flight)
      for (let i = 0; i < opt.n; i++) {
        const start = i === 0 ? 0 : arrive[i - 1];
        const end = Math.max(start, devFree) + opt.device;
        seg.push({ lane: "device", from: Math.max(start, devFree), to: end, label: `block ${i + 1}` });
        devFree = end; arrive.push(end);
      }
      let cpu = 0;
      for (let i = 0; i < opt.n; i++) {
        const from = Math.max(cpu, arrive[i]);
        if (from > cpu) seg.push({ lane: "wait", from: cpu, to: from, label: "waiting" });
        seg.push({ lane: "cpu", from, to: from + opt.work, label: `compute ${i + 1}` });
        cpu = from + opt.work;
      }
      t = cpu;
    } else {
      for (let i = 0; i < opt.n; i++) {
        const done = t + opt.device;
        seg.push({ lane: "device", from: t, to: done, label: `block ${i + 1}` });
        if (mode === "blocking") {
          seg.push({ lane: "wait", from: t, to: done, label: "asleep" });
          t = done;
        } else {
          let at = t;
          for (;;) {   // ask, and if not ready, ask again after `poll`
            checks++;
            seg.push({ lane: "cpu", from: at, to: at + opt.check, label: "ready?" });
            if (at + opt.check >= done) { at = at + opt.check; break; }
            at += opt.poll;
            if (at >= done) { checks++; seg.push({ lane: "cpu", from: at, to: at + opt.check, label: "ready?" }); at += opt.check; break; }
          }
          t = Math.max(at, done);
        }
        seg.push({ lane: "cpu", from: t, to: t + opt.work, label: `compute ${i + 1}` });
        t += opt.work;
      }
    }
    const busy = opt.n * opt.work, wasted = checks * opt.check;
    return { mode, total: t, busy, checks, wasted, segments: seg };
  }

  /**
   * A device produces `n` blocks, `fill` ms each, into `buffers` buffers; the process takes `use` ms to empty each one. The device can
   * fill a buffer only when one is free, and the process can use a block only after it is filled. Returns { total, segments }.
   */
  function bufferPipeline(n, fill, use, buffers) {
    if (!(n >= 1 && fill > 0 && use > 0 && Number.isInteger(buffers) && buffers >= 1)) throw new Error("need at least one block, positive times and at least one buffer");
    const filled = [], used = [], seg = [];
    for (let i = 0; i < n; i++) {
      const start = Math.max(i > 0 ? filled[i - 1] : 0, i >= buffers ? used[i - buffers] : 0);   // device busy, and a free buffer
      filled.push(start + fill);
      seg.push({ lane: "device", from: start, to: start + fill, label: `fill ${i + 1}`, buffer: i % buffers });
      const ustart = Math.max(filled[i], i > 0 ? used[i - 1] : 0);
      used.push(ustart + use);
      seg.push({ lane: "process", from: ustart, to: ustart + use, label: `use ${i + 1}`, buffer: i % buffers });
    }
    return { total: used[n - 1], segments: seg };
  }

  /** The steps of one read() of a block, with the layer that does each and a rough typical time in microseconds. */
  function ioRequestSteps(hit, device) {
    const dev = device === "ssd" ? { name: "SSD", us: 80 } : { name: "hard disk", us: 8000 };
    const s = [
      { layer: "process", us: 0, text: "The program calls read() on an open file. The C library makes the read system call." },
      { layer: "kernel", us: 0.2, text: "The trap enters the kernel. It checks the file descriptor and that the process may read the file." },
      { layer: "kernel", us: 0.3, text: "The file system turns the file offset into a block number, and the kernel looks for that block in the page cache." }
    ];
    if (hit) {
      s.push({ layer: "kernel", us: 0.5, text: "Found: the block is already in memory, so no device is involved at all." });
    } else {
      s.push({ layer: "kernel", us: 1, text: "Not in memory: the kernel allocates a page for it and builds a request for the device." });
      s.push({ layer: "driver", us: 2, text: `The block layer queues the request (merging it with neighbours if it can), and the ${dev.name} driver programs the controller with the block number and the memory address for DMA.` });
      s.push({ layer: "process", us: 1, text: "The process is put to sleep on a wait queue. The scheduler runs something else on the CPU." });
      s.push({ layer: "device", us: dev.us, text: `The ${dev.name} finds the data${device === "ssd" ? "" : " (seek and rotation take most of this)"} and the controller copies it into memory by DMA, without the CPU.` });
      s.push({ layer: "driver", us: 3, text: "The controller raises an interrupt. The handler marks the request complete and wakes the sleeping process." });
    }
    s.push({ layer: "kernel", us: 1, text: "The kernel copies the requested bytes from the page cache into the program's buffer and advances the file offset." });
    s.push({ layer: "process", us: 0.2, text: "The system call returns the number of bytes read, and the program carries on." });
    return { steps: s, total: s.reduce((a, x) => a + x.us, 0) };
  }

  return { IO_MODES, ioTimeline, bufferPipeline, ioRequestSteps };
});
