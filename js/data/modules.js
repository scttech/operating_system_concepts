/* Module index.
 *
 * Every module has a permanent id. The id is the page's file name (modules/<id>.html) and the key every other data file uses
 * (quizzes, study aids, prompts, teaching notes, paths, labs, saved progress). Never change an id once published: links from
 * outside the site depend on it.
 *
 * A module's number ("Module 7") is NOT stored: it is its position in the reading order below, so moving a module in `parts`
 * renumbers the course without renaming anything. After changing the order, run `node tools/sync-module-numbers.js` to update the
 * "Module N" wording in the pages and data (npm run check fails until you do).
 *
 * To add a module: add an entry here with a new id, put the id in one part, create modules/<id>.html, and run the sync tool. */
window.OSData = window.OSData || {};
/* Site settings. If you copy this project, set repo to your own repository (or "" to hide the feedback link in the footer) and url to where your copy is published
   (the address that shows in link previews; then run: node tools/build-meta.js). */
window.OSData.site = { repo: "https://github.com/scttech/operating_system_concepts", url: "https://scttech.github.io/operating_system_concepts/" };
window.OSData.modules = [
  { id: "fundamentals", title: "OS Fundamentals & System Calls",
    summary: "What an OS does, kernel vs. user mode, and how a system call crosses the boundary.",
    tags: ["kernel", "syscalls", "structure"] },
  { id: "security", title: "Security & Access Control",
    summary: "Protection domains, Unix permissions, access-control matrices, ACLs and capabilities.",
    tags: ["permissions", "ACL", "least privilege"] },
  { id: "security-depth", title: "Security in Depth",
    summary: "Buffer overflows and the defenses against them, how passwords should be stored and why, and how to find threats before attackers do.",
    tags: ["buffer overflow", "passwords", "STRIDE"] },
  { id: "crypto", title: "Cryptography & Network Security",
    summary: "Hashes, symmetric and public-key encryption, digital signatures, certificates and TLS, and how an operating system defends itself on a network: firewalls, port scans, denial of service and intrusion detection.",
    tags: ["RSA", "TLS", "firewall"] },
  { id: "boot", title: "The Boot Process",
    summary: "From power-on to a login prompt: firmware, boot loaders, the master boot record, the kernel, init, and the chain of trust.",
    tags: ["BIOS", "UEFI", "init"] },
  { id: "processes", title: "Processes",
    summary: "Process states, the PCB, context switches, and fork() process trees.",
    tags: ["states", "fork", "PCB"] },
  { id: "scheduling", title: "CPU Scheduling",
    summary: "FCFS, SJF, SRTF, Round Robin and Priority scheduling with live Gantt charts.",
    tags: ["Gantt", "turnaround", "quantum"] },
  { id: "threads", title: "Threads & Parallel Performance",
    summary: "Threads vs. processes, Amdahl's law, and the cost of context switching.",
    tags: ["Amdahl", "speedup", "multicore"] },
  { id: "advanced-scheduling", title: "Advanced Scheduling",
    summary: "Multilevel feedback queues, real-time scheduling with deadline guarantees (rate-monotonic and EDF), and balancing work across cores.",
    tags: ["MLFQ", "real-time", "multicore"] },
  { id: "synchronization", title: "Process Synchronization",
    summary: "Race conditions, mutual exclusion, semaphores and the bounded-buffer problem.",
    tags: ["race", "mutex", "semaphore"] },
  { id: "monitors", title: "Monitors & Readers–Writers",
    summary: "Condition variables, why a wait belongs in a while loop, and read-write locks with their fairness trade-offs.",
    tags: ["monitor", "condition variable", "starvation"] },
  { id: "deadlocks", title: "Deadlocks",
    summary: "Coffman conditions, dining philosophers, and Banker's algorithm safety checks.",
    tags: ["Banker's", "prevention", "avoidance"] },
  { id: "ipc", title: "Inter-Process Communication",
    summary: "Pipes, message queues, sockets and shared memory: how isolated processes talk, when each side must wait, and what each choice costs.",
    tags: ["pipe", "sockets", "shared memory"] },
  { id: "memory", title: "Memory Management",
    summary: "Contiguous allocation, fragmentation, paging and address translation.",
    tags: ["paging", "fragmentation", "MMU"] },
  { id: "virtual-memory", title: "Virtual Memory",
    summary: "Demand paging, page replacement (FIFO, LRU, OPT, Clock, LFU and MFU), Belady's anomaly, and EAT.",
    tags: ["page fault", "LRU", "TLB"] },
  { id: "kernel-memory", title: "Kernel Memory & Frame Allocation",
    summary: "How frames are shared among processes (equal, proportional, global or local, page-fault frequency) and how the kernel allocates its own memory with the buddy system and slab caches.",
    tags: ["buddy system", "slab", "frame allocation"] },
  { id: "disk-io", title: "Disk Scheduling & I/O",
    summary: "I/O devices, disk geometry and scheduling: FCFS, SSTF, SCAN, C-SCAN, LOOK.",
    tags: ["seek", "SCAN", "DMA"] },
  { id: "file-systems", title: "File Systems",
    summary: "Allocation methods, inodes, indirect blocks and maximum file size.",
    tags: ["inode", "FAT", "allocation"] },
  { id: "storage-reliability", title: "Storage Reliability",
    summary: "RAID levels and parity, why SSDs write more than you ask, and how journaling survives a crash in the middle of an update.",
    tags: ["RAID", "SSD", "journaling"] },
  { id: "os-landscape", title: "Beyond Windows, macOS & Linux",
    summary: "Android, iOS, Qubes, Raspberry Pi, real-time systems and IBM mainframes, with a side-by-side compare tool.",
    tags: ["mobile", "mainframe", "compare"] },
  { id: "virtualization", title: "Virtualization & Containers",
    summary: "Hypervisors and virtual machines, containers built from namespaces and control groups, and what each one really isolates.",
    tags: ["hypervisor", "namespaces", "cgroups"] }
];

/* Parts: the modules grouped by theme, in the order to read them. This order alone decides the module numbers.
 * Every module belongs to exactly one part. */
window.OSData.parts = [
  { id: "foundations", title: "Foundations", blurb: "What an operating system is, how it protects itself and its network traffic, and how a machine starts.", modules: ["fundamentals", "security", "security-depth", "crypto", "boot"] },
  { id: "processes", title: "Processes and the CPU", blurb: "Programs in execution, how the CPU is shared among them, and how to use several cores.", modules: ["processes", "scheduling", "threads", "advanced-scheduling"] },
  { id: "concurrency", title: "Concurrency", blurb: "What goes wrong when activities share data, and the tools that make it safe: locks, monitors, messages and deadlock handling.", modules: ["synchronization", "monitors", "deadlocks", "ipc"] },
  { id: "memory", title: "Memory and storage", blurb: "From addresses to pages, how memory is shared out and how the kernel allocates its own, to disks and file systems.", modules: ["memory", "virtual-memory", "kernel-memory", "disk-io", "file-systems", "storage-reliability"] },
  { id: "modern", title: "Modern systems", blurb: "Operating systems beyond the desktop, and virtualization and containers.", modules: ["os-landscape", "virtualization"] }
];
/** Module ids in reading order (part by part). */
window.OSData.readingOrder = window.OSData.parts.flatMap((p) => p.modules);
(function (D) {
  // Derived, never stored: the display number is the position in the reading order, and the page is modules/<id>.html.
  // `slug` is kept as the name the page-building code uses for the file name.
  D.modules.forEach((m) => { m.n = D.readingOrder.indexOf(m.id) + 1; m.slug = m.id; });
  D.modules.sort((a, b) => a.n - b.n);
})(window.OSData);
/** The module with this id, or undefined. */
window.OSData.moduleById = function (id) { return window.OSData.modules.find((m) => m.id === id); };
/** The part a module belongs to, with its position: {part, number (of the part, 1-based), index (1-based), of}. */
window.OSData.partOf = function (id) {
  const part = window.OSData.parts.find((p) => p.modules.includes(id));
  return part ? { part, number: window.OSData.parts.indexOf(part) + 1, index: part.modules.indexOf(id) + 1, of: part.modules.length } : null;
};
