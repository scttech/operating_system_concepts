/* File-system interface: path resolution through "..", symbolic links and mounts; consistency semantics; free-space records. */
(function () {
  "use strict";
  const L = typeof require !== "undefined" ? require("../js/lib/fsys.js") : window.OSLib;
  const rng = (seed) => () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  QUnit.module("file-system interface");

  QUnit.test("Path resolution: absolute, relative, dot-dot, symbolic links and mount points", (assert) => {
    const t = L.sampleTree(), r = (p, cwd) => L.resolvePath(t, p, { cwd: cwd || "/" });
    assert.deepEqual([r("/home/ana/notes.txt").path, r("/home/ana/notes.txt").lookups], ["/home/ana/notes.txt", 3], "one directory lookup per component");
    assert.equal(r("notes.txt", "/home/ana").lookups, 1, "a relative path starts at the current directory");
    assert.equal(r("../../etc/hosts", "/home/ana").path, "/etc/hosts");
    assert.deepEqual([r("/usr/bin/python").path, r("/usr/bin/python").links], ["/usr/bin/python3", 1], "a relative link is resolved in its own directory");
    assert.deepEqual([r("/tmp/latest").path, r("/tmp/latest").links], ["/home/ana/notes.txt", 2], "an absolute link restarts at the root, then a relative one");
    assert.equal(r("/mnt/usb/photos/cat.jpg").path, "/mnt/usb/photos/cat.jpg", "the search crosses into the mounted file system");
    assert.ok(r("/mnt/usb/photos/cat.jpg").steps.some((s) => /mount point/.test(s)));
    assert.equal(r("/mnt/usb/hidden.txt").error, "ENOENT", "the mount hides what the disk had in that directory");
    assert.equal(r("/mnt/usb/..").path, "/mnt", "“..” at a mounted root leaves through the mount point");
    assert.equal(r("/mnt/usb/../etc/hosts").error, "ENOENT", "so /mnt/usb/../etc is /mnt/etc, which does not exist");
    assert.equal(r("/mnt/usb/../../etc/hosts").path, "/etc/hosts");
    assert.equal(r("/etc/hosts/x").error, "ENOTDIR");
    const loop = r("/home/ana/loop1");
    assert.deepEqual([loop.error, loop.links], ["ELOOP", 9], "a link loop stops after the limit");
    assert.equal(L.resolvePath(t, "/home/ana/latest", { follow: false }).node, "latest", "without following, the last link itself is the result");
    assert.equal(r("/").path, "/");
  });

  const scenario = [{ who: "A", op: "open" }, { who: "B", op: "open" }, { who: "A", op: "write", data: "v2" }, { who: "B", op: "read" },
    { who: "A", op: "close" }, { who: "B", op: "read" }, { who: "B", op: "close" }, { who: "B", op: "open" }, { who: "B", op: "read" }];
  const reads = (model) => L.semanticsRun(model, scenario).steps.filter((s) => s.op === "read").map((s) => s.result);

  QUnit.test("Consistency semantics: when does B see A's write?", (assert) => {
    assert.deepEqual(reads("unix"), ["v2", "v2", "v2"], "UNIX: at once");
    assert.deepEqual(reads("session"), ["v1", "v1", "v2"], "session: only in a session opened after A closes");
    assert.deepEqual(reads("immutable"), ["v1", "v1", "v1"], "immutable: never, the write is refused");
    assert.equal(L.semanticsRun("immutable", scenario).steps[2].result, "denied");
    assert.equal(L.semanticsRun("session", scenario).final, "v2");
    const lastClose = [{ who: "A", op: "open" }, { who: "B", op: "open" }, { who: "A", op: "write", data: "a" }, { who: "B", op: "write", data: "b" }, { who: "B", op: "close" }, { who: "A", op: "close" }];
    assert.equal(L.semanticsRun("session", lastClose).final, "a", "two sessions: the last one to close wins, and the other change is lost");
    assert.throws(() => L.semanticsRun("nope", scenario), /unknown/);
  });

  QUnit.test("Free space: the four records describe the same blocks", (assert) => {
    const free = [false, false, true, true, true, true, false, false, true, true, false, true, true, true, false, false];
    const v = L.freeSpaceViews(free, 4);
    assert.equal(v.bitmap, "0011110011011100");
    assert.deepEqual(v.list, [2, 3, 4, 5, 8, 9, 11, 12, 13]);
    assert.deepEqual(v.runs, [{ start: 2, count: 4 }, { start: 8, count: 2 }, { start: 11, count: 3 }]);
    assert.deepEqual(v.groups, [{ index: 2, holds: [3, 4, 5] }, { index: 8, holds: [9, 11, 12] }, { index: 13, holds: [] }]);
    const r0 = rng(4);
    for (let t = 0; t < 200; t++) {
      const f = Array.from({ length: 1 + Math.floor(r0() * 60) }, () => r0() < 0.5), w = L.freeSpaceViews(f, 2 + Math.floor(r0() * 6));
      const fromRuns = w.runs.flatMap((x) => Array.from({ length: x.count }, (_, i) => x.start + i));
      const fromGroups = w.groups.flatMap((x) => [x.index, ...x.holds]);
      const fromBits = [...w.bitmap].map((c, i) => (c === "1" ? i : -1)).filter((i) => i >= 0);
      if (JSON.stringify(fromRuns) !== JSON.stringify(w.list) || JSON.stringify(fromGroups) !== JSON.stringify(w.list) || JSON.stringify(fromBits) !== JSON.stringify(w.list)) assert.ok(false, `case ${t}`);
    }
    assert.equal(L.bitmapBytes(2 ** 40, 4096), 32 * 2 ** 20, "a 1 TiB disk with 4 KiB blocks needs a 32 MiB bitmap");
    assert.equal(L.bitmapBytes(10000, 4096), 1);
  });
})();
