/* File-system interface and implementation: pure models behind the path, sharing and free-space simulations in the file systems module.
 *   resolvePath      : turning a path name into a file, component by component, through "..", symbolic links and mount points;
 *   semanticsRun     : what two clients sharing a file see under UNIX, session and immutable-file semantics;
 *   freeSpaceViews   : the same free blocks recorded as a bitmap, a linked list, groups and counted runs;
 *   bitmapBytes      : the size of a free-space bitmap. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OSLib = Object.assign(root.OSLib || {}, api);
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // ---------- path resolution ----------
  /**
   * A small tree of nodes. Each node: { fs, type: "dir" | "file" | "symlink", children?: { name: id }, target?: path }.
   * `mounts` maps a directory node id (the mount point) to the root node id of the file system mounted there.
   * Returns { ok, node, path (the canonical path reached), steps: [text], lookups, links, error } where error is
   * "ENOENT" (no such name), "ENOTDIR" (a component is not a directory) or "ELOOP" (too many symbolic links).
   */
  function resolvePath(tree, path, opts) {
    const o = Object.assign({ cwd: "/", maxLinks: 8, follow: true }, opts || {});
    const { nodes, root, mounts = {} } = tree;
    const parent = {};   // node id -> parent node id, within its own file system
    Object.entries(nodes).forEach(([id, n]) => Object.values(n.children || {}).forEach((c) => { parent[c] = id; }));
    const mountedOn = {}; Object.entries(mounts).forEach(([at, r]) => { mountedOn[r] = at; });
    const steps = [];
    let lookups = 0, links = 0;
    const fail = (error, text) => { steps.push(text); return { ok: false, node: null, steps, lookups, links, error }; };
    const canonical = (id) => {   // the absolute path of a node, walking up through mount points
      const parts = [];
      let cur = id;
      for (;;) {
        if (cur === root) break;
        if (mountedOn[cur]) { cur = mountedOn[cur]; continue; }
        const p = parent[cur];
        parts.unshift(Object.keys(nodes[p].children).find((k) => nodes[p].children[k] === cur));
        cur = p;
      }
      return "/" + parts.join("/");
    };
    const enter = (id) => (mounts[id] ? mounts[id] : id);
    const split = (p) => p.split("/").filter((x) => x !== "");
    let cur, queue;
    if (path.startsWith("/")) { cur = root; steps.push("The path starts with “/”, so the search starts at the root directory."); }
    else {
      const c = resolvePath(tree, o.cwd, { maxLinks: o.maxLinks });
      if (!c.ok) return fail(c.error, "The current directory cannot be found.");
      cur = c.node; steps.push(`A relative path: the search starts at the current directory, ${o.cwd}.`);
    }
    queue = split(path);
    if (!queue.length) return { ok: true, node: cur, path: canonical(cur), steps, lookups, links, error: null };
    while (queue.length) {
      const name = queue.shift(), last = queue.length === 0;
      const here = nodes[cur];
      if (here.type !== "dir") return fail("ENOTDIR", `“${canonical(cur)}” is not a directory, so it cannot contain “${name}”.`);
      if (name === ".") { steps.push("“.” means the directory itself: stay where we are."); continue; }
      if (name === "..") {
        if (cur === root) { steps.push("“..” at the root is the root itself."); continue; }
        if (mountedOn[cur]) {
          const at = mountedOn[cur];
          cur = parent[at];
          steps.push(`“..” at the root of the ${here.fs} file system leaves it through its mount point, up to ${canonical(cur)}.`);
          continue;
        }
        cur = parent[cur];
        steps.push(`“..”: up to the parent, ${canonical(cur)}.`);
        continue;
      }
      lookups++;
      const next = (here.children || {})[name];
      if (next === undefined) return fail("ENOENT", `Look up “${name}” in ${canonical(cur)}: there is no such entry.`);
      const n = nodes[next];
      if (n.type === "symlink" && (!last || o.follow)) {
        links++;
        if (links > o.maxLinks) return fail("ELOOP", `“${name}” is a symbolic link again: more than ${o.maxLinks} links followed, so the kernel gives up (too many levels of symbolic links).`);
        steps.push(`Look up “${name}” in ${canonical(cur)}: a symbolic link to “${n.target}”. Its path is put in place of the name and the search goes on${n.target.startsWith("/") ? " from the root" : ""}.`);
        if (n.target.startsWith("/")) cur = root;
        queue = [...split(n.target), ...queue];
        continue;
      }
      if (mounts[next]) {
        const r = enter(next);
        steps.push(`Look up “${name}” in ${canonical(cur)}: a mount point. The search crosses into the root of the ${nodes[r].fs} file system mounted there.`);
        cur = r;
        continue;
      }
      steps.push(`Look up “${name}” in ${canonical(cur)}: found a ${n.type === "dir" ? "directory" : n.type === "file" ? "file" : "symbolic link"} on the ${n.fs} file system.`);
      cur = next;
    }
    return { ok: true, node: cur, path: canonical(cur), steps, lookups, links, error: null };
  }

  /**
   * The example used by the simulator and the tests. The root file system (on disk) has /home/ana, /etc, /usr/bin and /mnt/usb;
   * a USB stick is mounted on /mnt/usb, which hides the file the disk has in that directory.
   */
  function sampleTree() {
    const nodes = {
      r: { fs: "disk", type: "dir", children: { home: "home", etc: "etc", usr: "usr", mnt: "mnt", tmp: "tmpl" } },
      home: { fs: "disk", type: "dir", children: { ana: "ana" } },
      ana: { fs: "disk", type: "dir", children: { "notes.txt": "notes", latest: "latest", loop1: "loop1", loop2: "loop2" } },
      notes: { fs: "disk", type: "file" },
      latest: { fs: "disk", type: "symlink", target: "notes.txt" },
      loop1: { fs: "disk", type: "symlink", target: "loop2" },
      loop2: { fs: "disk", type: "symlink", target: "loop1" },
      etc: { fs: "disk", type: "dir", children: { hosts: "hosts" } },
      hosts: { fs: "disk", type: "file" },
      usr: { fs: "disk", type: "dir", children: { bin: "bin" } },
      bin: { fs: "disk", type: "dir", children: { python3: "py3", python: "py" } },
      py3: { fs: "disk", type: "file" },
      py: { fs: "disk", type: "symlink", target: "python3" },
      tmpl: { fs: "disk", type: "symlink", target: "/home/ana" },
      mnt: { fs: "disk", type: "dir", children: { usb: "usb" } },
      usb: { fs: "disk", type: "dir", children: { "hidden.txt": "hidden" } },
      hidden: { fs: "disk", type: "file" },
      u: { fs: "USB", type: "dir", children: { photos: "photos" } },
      photos: { fs: "USB", type: "dir", children: { "cat.jpg": "cat" } },
      cat: { fs: "USB", type: "file" }
    };
    return { nodes, root: "r", mounts: { usb: "u" } };
  }

  // ---------- consistency semantics ----------
  const SEMANTICS = { unix: "UNIX semantics", session: "Session semantics", immutable: "Immutable shared files" };
  /**
   * Two or more clients share one file whose content starts as `initial`. ops: [{ who, op: "open" | "write" | "read" | "close", data? }].
   * Returns [{ ...op, result, note }] where result is what a read saw (or "denied" for a refused write) and `final` is the file's stored content.
   */
  function semanticsRun(model, ops, initial) {
    if (!SEMANTICS[model]) throw new Error("unknown model");
    let stored = initial === undefined ? "v1" : initial;
    const client = {};   // who -> { open, copy, dirty }
    const out = ops.map((x) => {
      const c = client[x.who] || (client[x.who] = { open: false, copy: null, dirty: false });
      if (x.op === "open") {
        c.open = true; c.dirty = false; c.copy = model === "session" ? stored : null;
        return Object.assign({}, x, { result: null, note: model === "session" ? `${x.who} gets its own copy, as it is now (${stored}).` : `${x.who} opens the shared file.` });
      }
      if (!c.open) return Object.assign({}, x, { result: "error", note: `${x.who} has not opened the file.` });
      if (x.op === "write") {
        if (model === "immutable") return Object.assign({}, x, { result: "denied", note: "A shared file can never change. To publish new data, write a new file under a new name." });
        if (model === "session") { c.copy = x.data; c.dirty = true; return Object.assign({}, x, { result: null, note: `Only ${x.who}'s own copy changes; nobody else sees it yet.` }); }
        stored = x.data;
        return Object.assign({}, x, { result: null, note: "The shared file changes at once, for everyone." });
      }
      if (x.op === "read") {
        const v = model === "session" ? c.copy : stored;
        return Object.assign({}, x, { result: v, note: model === "session" ? `${x.who} reads its own copy.` : `${x.who} reads the shared file.` });
      }
      if (x.op === "close") {
        let note = `${x.who} closes the file.`;
        if (model === "session" && c.dirty) { stored = c.copy; note = `${x.who}'s copy is written back: the change becomes visible to sessions opened from now on.`; }
        c.open = false; c.copy = null; c.dirty = false;
        return Object.assign({}, x, { result: null, note });
      }
      throw new Error("unknown operation");
    });
    return { steps: out, final: stored };
  }

  // ---------- free space ----------
  /** The same free blocks recorded four ways. free: array of booleans, one per block (true = free). */
  function freeSpaceViews(free, groupSize) {
    const g = groupSize || 4;
    const list = free.map((f, i) => (f ? i : -1)).filter((i) => i >= 0);
    const runs = [];
    list.forEach((b) => { const r = runs[runs.length - 1]; if (r && r.start + r.count === b) r.count++; else runs.push({ start: b, count: 1 }); });
    const groups = [];   // each group: an index block (itself free) holding up to g - 1 addresses and a link to the next index block
    for (let i = 0; i < list.length; i += g) groups.push({ index: list[i], holds: list.slice(i + 1, i + g) });
    return {
      bitmap: free.map((f) => (f ? "1" : "0")).join(""), list, runs, groups,
      cost: { bitmapBits: free.length, listPointers: list.length, groupBlocks: groups.length, runPairs: runs.length }
    };
  }
  /** Bytes needed for a bitmap with one bit per block. */
  function bitmapBytes(diskBytes, blockBytes) {
    if (!(diskBytes > 0 && blockBytes > 0)) throw new Error("sizes must be positive");
    return Math.ceil(diskBytes / blockBytes / 8);
  }

  return { resolvePath, sampleTree, SEMANTICS, semanticsRun, freeSpaceViews, bitmapBytes };
});
