/* Study aids for each module: what you should be able to do afterwards, the ideas to take away, and free further reading.
 *   objectives: skills, phrased as things you can check yourself against;
 *   takeaways : the few ideas worth remembering;
 *   reading   : [title, url, what it is]. Every link is free to read online. Add more by appending to the module's list. */
window.OSData = window.OSData || {};
(function () {
  "use strict";
  const OSTEP = (file, title) => [`OSTEP: ${title}`, `https://pages.cs.wisc.edu/~remzi/OSTEP/${file}.pdf`, "free textbook chapter (Operating Systems: Three Easy Pieces)"];
  // The companion site of the textbook Operating System Concepts (Silberschatz, Galvin, Gagne): free slides, exercises with solutions and a study guide.
  const OSBOOK = ["Operating System Concepts: the authors' companion site", "https://www.os-book.com/", "free slides, practice exercises with solutions and a study guide for the standard textbook"];
  // The whole of Operating Systems: Three Easy Pieces (Arpaci-Dusseau and Arpaci-Dusseau), which its authors publish free online. Chapters are linked per module through OSTEP().
  const OSTEPBOOK = ["Operating Systems: Three Easy Pieces (the whole book)", "https://pages.cs.wisc.edu/~remzi/OSTEP/", "the free textbook by Remzi and Andrea Arpaci-Dusseau, with homework simulators and projects"];
  const MAN = (section, name, what) => [`${name}(${section}) manual page`, `https://man7.org/linux/man-pages/man${section}/${name}.${section}.html`, what || "Linux manual page"];
  const DOCS = (path, title, what) => [title, `https://docs.kernel.org/${path}`, what || "Linux kernel documentation"];
  const PY = (mod, what) => [`Python: the ${mod} module`, `https://docs.python.org/3/library/${mod}.html`, what || "Python documentation"];

  window.OSData.study = {
    "fundamentals": {
      objectives: [
        "Name the main jobs of an operating system: sharing the hardware, hiding its details, and protecting programs from each other.",
        "Explain why the CPU has user and kernel modes, and what the only ways into kernel mode are.",
        "Tell an interrupt, a trap and an exception apart, with an example of each.",
        "Trace what happens, step by step, when a program makes a system call, and say why batching I/O is cheaper.",
        "Describe how batch, multiprogramming and time-sharing systems differ, and estimate CPU utilization from the share of time jobs wait for I/O.",
        "Compare monolithic, layered, modular, microkernel, hybrid and exokernel designs by what runs in kernel mode."
      ],
      takeaways: [
        "The kernel is the part of the OS that runs with full privilege. Everything else, including the shell, is an ordinary program.",
        "A program cannot jump into the kernel. It can only use entry points the hardware and kernel agreed on: interrupts, exceptions and traps.",
        "A system call costs a mode switch plus argument checking, which is why library buffering (printf, stdio) exists.",
        "Each stage of operating-system history removed a waste: an idle machine (batch), an idle CPU (multiprogramming), a slow response (time sharing).",
        "Kernel designs differ mainly in what runs in kernel mode, because that is the code whose bugs can crash the machine."
      ],
      reading: [OSTEP("intro", "Introduction to Operating Systems"), OSTEP("cpu-mechanisms", "Limited Direct Execution (modes, traps, system calls)"), MAN(2, "syscalls", "the full list of Linux system calls"), OSTEPBOOK, OSBOOK]
    },
    "security": {
      objectives: [
        "State the goals of protection and security, and the principle of least privilege.",
        "Read and compute Unix permission bits in octal and symbolic form, including the effect of a umask.",
        "Read an access-control matrix by rows (capabilities) and by columns (access-control lists).",
        "Match common attacks to the defenses that address them.",
        "Explain protection domains and how a process switches between them, with setuid as the Unix example.",
        "Compare the ways of storing the access matrix and of revoking rights, and explain role-based access control and hardware protection rings."
      ],
      takeaways: [
        "Permissions are checked by the kernel on every access, so they hold even if a program is buggy or malicious.",
        "Every process runs on behalf of a user, so the damage a compromised program can do is limited by that user's rights.",
        "Least privilege: give each program and user only what the job needs, and nothing more.",
        "How rights are stored decides what is easy: access lists make revocation simple, capabilities make checking and passing rights simple.",
        "Rights should follow roles, not people, and hardware rings are what stop a program from simply ignoring them."
      ],
      reading: [OSTEP("security-intro", "Security"), MAN(7, "credentials", "users, groups and process identity on Linux"), MAN(7, "capabilities", "how Linux splits root's power into pieces"), OSTEPBOOK, OSBOOK]
    },
    "processes": {
      objectives: [
        "List what a process contains and what the kernel keeps about it (the process control block).",
        "Draw the process state diagram and explain what causes each transition.",
        "Describe what fork, exec and wait do, and draw the process tree for a small program with several fork calls.",
        "Explain what happens during a context switch and why it is pure overhead."
      ],
      takeaways: [
        "A process is a program in execution: its own address space, registers, open files and state.",
        "fork copies a process; exec replaces its program. Keeping them separate is what lets a shell set up a child before it runs.",
        "A child that has exited stays as a zombie until its parent waits for it."
      ],
      reading: [OSTEP("cpu-intro", "The Abstraction: The Process"), OSTEP("cpu-api", "Interlude: Process API"), MAN(2, "fork"), MAN(2, "execve"), MAN(2, "wait"), OSTEPBOOK, OSBOOK]
    },
    "scheduling": {
      objectives: [
        "Define turnaround time, waiting time and response time, and compute them from a schedule.",
        "Simulate FCFS, SJF, SRTF, Round Robin and priority scheduling by hand for a small set of processes.",
        "Explain the effect of the time quantum on Round Robin, and the convoy effect on FCFS.",
        "Say why no single scheduling algorithm is best for every goal.",
        "Predict CPU bursts with an exponential average, and explain what the weight α trades off.",
        "Use Little's law to find the length of a queue, the arrival rate or the time spent waiting, and name the ways a scheduler can be evaluated."
      ],
      takeaways: [
        "Shortest-job-first minimizes average waiting time, but it needs the future and can starve long jobs.",
        "A short quantum helps response time and costs context switches; a long one approaches FCFS.",
        "Scheduling is a trade-off between throughput, fairness and responsiveness, so real systems combine ideas.",
        "A scheduler cannot know the future, so it predicts it from the recent past; Little's law (n = λW) then links queue length, arrival rate and waiting for any algorithm."
      ],
      reading: [OSTEP("cpu-sched", "Scheduling: Introduction"), OSTEP("cpu-sched-mlfq", "Multi-Level Feedback Queue"), MAN(7, "sched", "scheduling policies and priorities on Linux"), OSTEPBOOK, OSBOOK]
    },
    "threads": {
      objectives: [
        "Say what threads share and what each one keeps for itself, compared with separate processes.",
        "Compare user-level, kernel-level and hybrid threading models.",
        "Use Amdahl's law to find the speedup limit of a program with a given serial fraction.",
        "Explain why threads are cheaper to create and switch than processes, and what that costs in safety.",
        "Choose a thread-pool size for CPU-bound and for waiting-heavy work, and describe fork-join and OpenMP.",
        "Explain what fork, signals and cancellation mean in a threaded program, and why deferred cancellation and fork-then-exec are the safe patterns."
      ],
      takeaways: [
        "Threads of one process share memory, which makes cooperation easy and bugs easy too.",
        "The serial part of a program limits its speedup, however many cores you add.",
        "In CPython, the global interpreter lock means threads speed up waiting (I/O) but not pure computation.",
        "Describe tasks and let a pool or runtime manage the threads: one thread per core for computing, more when tasks spend time waiting."
      ],
      reading: [OSTEP("threads-intro", "Concurrency: An Introduction"), OSTEP("threads-api", "Interlude: Thread API"), MAN(7, "pthreads", "POSIX threads overview"), PY("threading"), OSTEPBOOK, OSBOOK]
    },
    "synchronization": {
      objectives: [
        "Show how an interleaving of two threads can lose an update to a shared counter.",
        "State the three requirements of a critical-section solution: mutual exclusion, progress and bounded waiting.",
        "Use a mutex and counting semaphores to protect shared data and to coordinate a producer and a consumer.",
        "Explain why spinlocks suit very short critical sections on multicore machines and sleeping locks suit long ones."
      ],
      takeaways: [
        "counter++ is three machine steps, so two threads can interleave them. A race condition is a bug that depends on timing.",
        "Locks make a critical section atomic as far as other lock users can tell, but only if everyone uses the lock.",
        "A semaphore counts, so it can represent a pool of resources; a mutex only says locked or unlocked."
      ],
      reading: [OSTEP("threads-locks", "Locks"), OSTEP("threads-sema", "Semaphores"), MAN(2, "futex", "the Linux primitive underneath most user-space locks"), OSTEPBOOK, OSBOOK]
    },
    "deadlocks": {
      objectives: [
        "State the four Coffman conditions and break a given deadlock by removing one of them.",
        "Find a cycle in a resource-allocation or wait-for graph.",
        "Run the banker's algorithm to decide whether a state is safe and whether a request can be granted.",
        "Compare prevention, avoidance, detection and ignoring, and say why most systems mostly ignore deadlock."
      ],
      takeaways: [
        "Deadlock needs all four conditions at once: mutual exclusion, hold and wait, no preemption, circular wait.",
        "A safe state has an order in which everyone can finish; an unsafe state is not yet a deadlock, only a risk.",
        "The cheapest practical fix is a global lock ordering, which removes circular wait."
      ],
      reading: [OSTEP("threads-bugs", "Common Concurrency Problems (includes deadlock)"), MAN(7, "pthreads", "see the sections on mutexes and thread safety"), OSTEPBOOK, OSBOOK]
    },
    "memory": {
      objectives: [
        "Compare first-fit, best-fit and worst-fit allocation, and explain external and internal fragmentation.",
        "Translate a logical address to a physical one with a page table, splitting it into page number and offset.",
        "Walk a multi-level page table, count the memory references a translation needs, and compute the memory a sparse address space uses.",
        "Explain what a TLB does and compute its effect on average access time."
      ],
      takeaways: [
        "Paging removes external fragmentation by making every allocation the same size.",
        "A page table is a data structure the hardware reads, so its format is fixed by the CPU.",
        "Multi-level tables save memory because unused parts of the address space need no table at all.",
        "Without the TLB, every memory access would cost several more accesses."
      ],
      reading: [OSTEP("vm-paging", "Paging: Introduction"), OSTEP("vm-tlbs", "Paging: Faster Translations (TLBs)"), OSTEP("vm-smalltables", "Paging: Smaller Tables"), OSTEP("vm-freespace", "Free-Space Management"), OSTEPBOOK, OSBOOK]
    },
    "virtual-memory": {
      objectives: [
        "Describe what happens on a page fault, from the trap to the restarted instruction.",
        "Run FIFO, LRU, OPT and Clock page replacement on a reference string and count the faults.",
        "Explain Belady's anomaly and which algorithms are immune to it.",
        "Compute effective access time and recognize thrashing."
      ],
      takeaways: [
        "Demand paging loads a page only when it is first touched, so a process can be larger than the memory it uses.",
        "OPT is the lower bound but needs the future; LRU approximates it, and Clock approximates LRU cheaply.",
        "A tiny page-fault rate is already expensive, because a fault costs millions of times a memory access."
      ],
      reading: [OSTEP("vm-beyondphys", "Beyond Physical Memory: Mechanisms"), OSTEP("vm-beyondphys-policy", "Beyond Physical Memory: Policies"), DOCS("admin-guide/mm/concepts.html", "Linux memory management concepts"), OSTEPBOOK, OSBOOK]
    },
    "kernel-memory": {
      objectives: [
        "Explain why every process needs a minimum number of frames, and what happens below it.",
        "Compute equal, proportional and priority shares of the frames for a set of processes.",
        "Compare global and local replacement, and say what each costs.",
        "Describe how page-fault-frequency control grows and shrinks a process's frames, and predict its decisions for a simple program.",
        "Trace a buddy allocator through a sequence of requests and frees, showing each split, merge and the internal fragmentation.",
        "Explain how slab caches allocate small kernel objects, and why they waste less than rounding to a power of two."
      ],
      takeaways: [
        "Frames are shared by a rule (equal, proportional or by priority) above a floor set by the processor: below it, an instruction can never finish.",
        "Global replacement uses memory better; local replacement keeps each process's performance its own.",
        "Page-fault frequency watches the symptom directly: too many faults, more frames; too few, give some back.",
        "The buddy system makes splitting and merging cheap, at the price of rounding every block up to a power of two.",
        "Slab caches sit on top of it and carve pages into exact-size slots for the kernel's many small, short-lived objects."
      ],
      reading: [OSTEP("vm-freespace", "Free-space management (including the buddy allocator)"), OSTEP("vm-beyondphys-policy", "Beyond physical memory: policies"), DOCS("core-api/memory-allocation.html", "Linux kernel: Memory allocation guide", "which kernel allocator to use, from kmalloc and slab caches to whole pages"), DOCS("admin-guide/mm/concepts.html", "Linux kernel: Memory management concepts", "zones, nodes, reclaim, compaction and the OOM killer"), MAN(5, "slabinfo", "the slab caches of a running Linux kernel"), OSTEPBOOK, OSBOOK]
    },
    "disk-io": {
      objectives: [
        "Break the time to read a disk block into seek, rotation and transfer, and compute each.",
        "Simulate FCFS, SSTF, SCAN, C-SCAN and LOOK disk scheduling and total the head movement.",
        "Say why disk scheduling matters far less for flash storage.",
        "Describe programmed I/O, interrupts and DMA, and when each is used.",
        "Compare blocking, non-blocking and asynchronous I/O, and predict when each finishes and how much CPU it wastes.",
        "Trace one read() from the system call through the page cache, driver, device and interrupt back to the program, and explain what buffering, caching and spooling each do."
      ],
      takeaways: [
        "Seek time dominates a spinning disk, so scheduling reduces head movement.",
        "SSTF can starve distant requests; SCAN-style algorithms bound the wait.",
        "DMA lets a device move data without the CPU copying it, and an interrupt says when it is finished.",
        "The kernel hides devices behind a few kinds of interface, and its caching, buffering and asynchronous I/O exist to keep the CPU busy while slow devices work."
      ],
      reading: [OSTEP("file-devices", "I/O Devices"), OSTEP("file-disks", "Hard Disk Drives"), OSTEP("file-raid", "Redundant Arrays of Inexpensive Disks (RAIDs)"), OSTEP("file-ssd", "Flash-based SSDs"), OSTEPBOOK, OSBOOK]
    },
    "file-systems": {
      objectives: [
        "Compare contiguous, linked and indexed allocation, and compute the maximum file size for an inode with direct, indirect and double-indirect pointers.",
        "Explain the difference between a hard link and a symbolic link, and what happens when each target is removed.",
        "Describe why file systems journal or use copy-on-write.",
        "Trace how a path name is resolved through directories, \"..\", symbolic links and mount points, and explain why directory graphs are kept free of cycles.",
        "Compare UNIX, session and immutable consistency semantics, and the bitmap, linked-list, grouping and counting records of free space.",
        "Name where programs, configuration, logs, user files, devices and kernel information live in a Linux directory tree, and say which are pseudo file systems."
      ],
      takeaways: [
        "The file's name lives in a directory; everything else lives in its inode. A hard link is another name for the same inode; a symbolic link is a small file that holds a path.",
        "After a crash, a journal lets the file system repair itself in seconds instead of scanning the whole disk.",
        "One tree can hold many file systems: mounting attaches them, and the VFS gives them all the same interface.",
        "When several programs share a file, the consistency semantics decide when each sees the others' writes; across a network the answer is rarely \"at once\".",
        "A Linux tree follows a convention: programs in /usr, settings in /etc, changing data and logs in /var, user files in /home. /proc, /sys and /dev are made by the kernel on demand, not stored on disk."
      ],
      reading: [OSTEP("file-intro", "Files and Directories"), OSTEP("file-implementation", "File System Implementation"), OSTEP("file-journaling", "Crash Consistency: FSCK and Journaling"), MAN(7, "inode"), MAN(7, "symlink"), OSTEPBOOK, OSBOOK]
    },
    "os-landscape": {
      objectives: [
        "Explain why operating systems for phones, servers, embedded devices and mainframes are designed differently.",
        "Place the major operating systems on a family tree and name what each descends from.",
        "Compare two or more systems on kernel design, scheduling, memory, files and security using the comparison tool.",
        "Use a short checklist of questions to understand any unfamiliar operating system."
      ],
      takeaways: [
        "Most differences come from different pressures: battery, deadlines, trust, scale or backward compatibility.",
        "The same ideas (processes, virtual memory, file systems) appear everywhere, in different proportions.",
        "Real-time means predictable timing, not high speed."
      ],
      reading: [["Android architecture", "https://source.android.com/docs/core/architecture", "how Android's layers fit on the Linux kernel"], OSTEP("intro", "Introduction to Operating Systems (the common ideas)"), OSTEPBOOK, OSBOOK]
    },
    "ipc": {
      objectives: [
        "Explain why isolated processes need kernel-provided ways to communicate.",
        "Compare message passing and shared memory, and say when each is the better choice.",
        "Predict what a reader and a writer on a pipe see: blocking, end of file and broken pipe.",
        "Say why shared memory still needs synchronization and what each IPC mechanism costs."
      ],
      takeaways: [
        "A pipe is a byte stream with no message boundaries, and a full or empty pipe puts a process to sleep.",
        "Forgetting to close an unused end is the classic reason a reader never sees end of file.",
        "Shared memory is the fastest local mechanism and the one that gives back all the concurrency bugs."
      ],
      reading: [MAN(7, "pipe"), MAN(7, "unix", "Unix-domain sockets"), MAN(7, "mq_overview", "POSIX message queues"), MAN(7, "shm_overview", "POSIX shared memory"), PY("multiprocessing"), OSTEPBOOK, OSBOOK]
    },
    "virtualization": {
      objectives: [
        "Explain what a hypervisor does and the difference between type 1 and type 2.",
        "Say what Linux namespaces and control groups each control, and how together they make a container.",
        "Choose between a container and a virtual machine for a described situation, and justify it by isolation and cost.",
        "Explain VM exits and why paravirtual devices batch their work."
      ],
      takeaways: [
        "A container is an ordinary process with a restricted view (namespaces) and limited resources (cgroups). It has no kernel of its own.",
        "A VM virtualizes hardware and boots its own kernel, which is why it isolates more strongly and costs more.",
        "Containers on one kernel share its attack surface; clouds often put a VM boundary between customers."
      ],
      reading: [MAN(7, "namespaces"), MAN(7, "cgroups"), DOCS("admin-guide/cgroup-v2.html", "Control group v2"), DOCS("virt/kvm/index.html", "KVM: the Linux hypervisor"), OSTEPBOOK, OSBOOK]
    },
    "monitors": {
      objectives: [
        "Describe a monitor and what the wait, signal and broadcast operations of a condition variable do.",
        "Explain why a condition wait must sit in a while loop (Mesa semantics, spurious wake-ups).",
        "Build a bounded queue with one lock and two condition variables.",
        "Compare reader, writer and fair policies for a read-write lock, and say which one can starve whom."
      ],
      takeaways: [
        "A signal is a hint that a condition might now be true, so re-check it every time you wake up.",
        "wait releases the lock and sleeps in one atomic step, which is what prevents a lost wake-up.",
        "No read-write policy is best: sharing, freshness and fairness pull in different directions."
      ],
      reading: [OSTEP("threads-cv", "Condition Variables"), OSTEP("threads-locks-usage", "Lock-based Concurrent Data Structures"), MAN(3, "pthread_cond_wait", "the POSIX condition-variable call"), PY("threading", "includes Condition objects"), OSTEPBOOK, OSBOOK]
    },
    "boot": {
      objectives: [
        "Order the stages of a boot, from power-on to a login prompt, and say what runs at each.",
        "Compare BIOS with an MBR disk and UEFI with GPT.",
        "Read the layout of a master boot record: boot code, four partition entries and the 55 AA signature.",
        "Explain how Secure Boot's chain of trust refuses modified code, and how an init system orders services by dependency."
      ],
      takeaways: [
        "Each boot stage is just capable enough to load the next one, which is more capable.",
        "The kernel needs a way to reach its root file system, which is why a temporary RAM file system (initramfs) exists.",
        "Boot time is set by the longest chain of dependencies, not the number of services."
      ],
      reading: [MAN(7, "boot", "the Linux boot process in outline"), ["systemd: system bootup process", "https://www.freedesktop.org/software/systemd/man/latest/bootup.html", "what happens after the kernel starts"], ["UEFI specifications", "https://uefi.org/specifications", "the reference for UEFI and Secure Boot"], ["Arch Linux wiki: boot process", "https://wiki.archlinux.org/title/Arch_boot_process", "a practical walk-through"], OSTEPBOOK, OSBOOK]
    },
    "advanced-scheduling": {
      objectives: [
        "Apply the rules of a multilevel feedback queue to a set of jobs, including demotion and priority boost.",
        "Explain how a time-sharing system tells interactive jobs from CPU-bound ones without knowing their lengths.",
        "Test a periodic task set for schedulability under rate-monotonic scheduling and EDF, and find a missed deadline.",
        "Explain why moving a task between cores has a cost, and how work stealing and CPU affinity respond to it.",
        "Explain the difference between process and system contention scope, and describe the parts of event latency in a real-time system."
      ],
      takeaways: [
        "A feedback queue learns from behavior: using the whole slice means CPU-bound, giving it up early means interactive.",
        "Without a priority boost, the lowest queue can starve.",
        "On one CPU, EDF meets every deadline exactly when utilization is at most 100%; rate-monotonic is guaranteed only up to about 69%.",
        "Balancing load is always traded against cache warmth.",
        "A real-time guarantee is only as good as the worst-case latency: interrupts switched off or a kernel that cannot be preempted break it."
      ],
      reading: [OSTEP("cpu-sched-mlfq", "Multi-Level Feedback Queue"), OSTEP("cpu-sched-lottery", "Proportional Share (lottery and stride)"), OSTEP("cpu-sched-multi", "Multiprocessor Scheduling"), MAN(7, "sched"), DOCS("scheduler/sched-deadline.html", "Linux deadline scheduler (EDF)"), MAN(2, "sched_setaffinity"), OSTEPBOOK, OSBOOK]
    },
    "crypto": {
      objectives: [
        "Name the places an operating system relies on cryptography: boot, updates, password storage, disk encryption and network connections.",
        "Say what a hash, a MAC, symmetric encryption and public-key encryption each guarantee, and what each leaves unsolved.",
        "Compute a small RSA key pair, encrypt and decrypt a number, and explain why the key must be large to be secure.",
        "Explain how a digital signature and a certificate chain let a client trust a server it has never met, and how this defeats a man-in-the-middle attack.",
        "Describe the steps of a TLS handshake and what TLS does and does not protect.",
        "Predict what a port scan reports through a set of ordered firewall rules, and describe denial-of-service attacks and intrusion detection."
      ],
      takeaways: [
        "Each primitive solves one problem: hashes detect change, symmetric ciphers are fast but need a shared key, public keys remove that need, signatures prove origin.",
        "Real protocols combine them: public-key cryptography to authenticate and agree on a key, then a fast symmetric cipher for the data.",
        "A certificate is only as good as the chain behind it and the list of roots the device trusts; a warning you click through throws that protection away.",
        "A firewall hides services that should not be public, with the first matching rule deciding; it cannot protect a service that must be public.",
        "Assume some attacks will succeed: detection, logs kept somewhere safe and integrity checks let you notice and recover."
      ],
      reading: [OSTEP("security-crypto", "Protecting information with cryptography"), OSTEP("security-distributed", "Distributed system security"), ["MDN: Transport Layer Security (TLS)", "https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security", "how TLS protects web traffic, from the Mozilla developer documentation"], ["Nmap: Port Scanning Basics", "https://nmap.org/book/man-port-scanning-basics.html", "what open, closed and filtered mean to a scanner"], ["nftables wiki", "https://wiki.nftables.org/wiki-nftables/index.php/Main_Page", "the Linux kernel's packet filter and how its rules are written"], MAN(2, "getrandom", "where a Linux program gets the random numbers that keys are made from"), PY("hashlib"), PY("ssl"), OSTEPBOOK, OSBOOK]
    },
    "security-depth": {
      objectives: [
        "Explain how an unchecked copy into a stack buffer can overwrite a function's return address, and what an attacker gains.",
        "Describe what a stack canary, non-executable memory and address-space layout randomization each stop, and how each can be bypassed.",
        "Show why defenses are layered, and why an information leak is so valuable to an attacker.",
        "Compute the number of possible passwords for a length and alphabet, and explain why they are stored as salted, slow hashes and never as plain text.",
        "Name the three kinds of authentication factor, and explain how one-time codes, passkeys and a biometric reader's threshold each change what a password alone gives.",
        "Classify the threats to a small system with STRIDE and name a usual defense for each."
      ],
      takeaways: [
        "A memory-safety bug is dangerous because the program trusts data it should have checked. Checking the length is the real fix; the defenses only make exploitation harder.",
        "No single defense is enough. Each of canary, NX and ASLR can be bypassed in a way another covers, so they are used together.",
        "A password's strength is how many guesses an attacker needs, and the system should store a salted, slow hash of it: the salt makes every record unique, and the slowness makes every guess expensive.",
        "Multi-factor authentication needs different kinds of evidence. A one-time code stops replay but not live phishing; a passkey ties its signature to the real site. A biometric match is a score against a threshold, so it always makes some mistakes.",
        "Think of threats before attackers do. A short list such as STRIDE finds problems that no amount of testing the normal case will."
      ],
      reading: [OSTEP("security-intro", "Security: introduction"), OSTEP("security-authentication", "Authentication (passwords and their storage)"), ["Smashing the stack for fun and profit (Aleph One, Phrack 49)", "https://phrack.org/issues/49/14.html", "the classic 1996 explanation of stack buffer overflows"], ["OWASP: Password Storage Cheat Sheet", "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html", "current practical advice on salting and slow hashes"], ["OWASP: Threat modeling", "https://owasp.org/www-community/Threat_Modeling", "an introduction to the process"], DOCS("admin-guide/sysctl/kernel.html", "Linux kernel settings (including randomize_va_space for ASLR)"), OSTEPBOOK, OSBOOK]
    },
    "storage-reliability": {
      objectives: [
        "Compute the usable capacity of a RAID 0, 1, 5, 6 or 10 array, and say how many disk failures it always survives.",
        "Rebuild a lost block from the surviving blocks and the XOR parity, and explain why two lost disks cannot be recovered.",
        "Explain why large RAID 5 rebuilds are risky and why RAID is not a backup.",
        "Explain why a flash drive needs garbage collection, what write amplification is, and what lowers it.",
        "Say why a crash in the middle of a multi-step update can corrupt a file system, and how a journal prevents it.",
        "Trace what is left on disk after a crash at each step, with and without a journal."
      ],
      takeaways: [
        "Redundancy has a price in capacity, and it protects only against what it was designed for: a failed disk is not a deleted file.",
        "Parity works because XOR is its own inverse: any one missing block is the XOR of all the others.",
        "The risky moment for an array is the rebuild, when the redundancy is already used up.",
        "Flash cannot overwrite in place, so an SSD writes more than you ask; spare space, TRIM and sequential writes keep it low.",
        "A journal turns a multi-step update into one that either happens completely or not at all, with a single commit write."
      ],
      reading: [OSTEP("file-raid", "Redundant Arrays of Inexpensive Disks (RAIDs)"), OSTEP("file-ssd", "Flash-based SSDs"), OSTEP("file-journaling", "Crash Consistency: FSCK and Journaling"), OSTEP("file-integrity", "Data Integrity and Protection"), ["Linux md (software RAID) documentation", "https://docs.kernel.org/admin-guide/md.html", "how Linux builds RAID arrays"], DOCS("filesystems/ext4/journal.html", "The ext4 journal (jbd2)"), OSTEPBOOK, OSBOOK]
    }
  };
})();
