# Changelog

All notable changes to the content and behavior of this site are listed here, newest first, so instructors can see what changed between
terms. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

**Things worth knowing when you update a course that links to this site**

* **Link to modules by address, not by number.** Each module's page address is permanent and has no number in it (for example `modules/processes.html`), so links in your course materials keep working. Module numbers follow the course order (Module 1 is first) and can change when a module is added or moved, so a sentence such as "read Module 6" may need updating; the address never does.
* **Quiz progress is tied to the wording of a question.** Learners' saved results are stored against a short fingerprint of each question's text.
  If a question's wording is edited, that one question counts as unanswered again for learners who had answered it. Changes of this kind are
  marked **(resets saved progress for that item)** below.
* **Old page addresses keep working.** The site-level pages (study tools, glossary, problems and the rest) moved into `pages/`. The published site redirects the old addresses, including `?` and `#` parts, so existing links and bookmarks still work. New links should use the `pages/` address.
* **Shared problem links stay stable.** Practice-problem links such as `problems.html#p=disk:48213:2` keep producing the same problem and answer.
  A change that would alter one is marked **(changes shared links)**.

## [Unreleased]

### Changed
- **Modules have permanent addresses.** Each module now has a short id that is also its page address (for example `modules/scheduling.html`), and every quiz, study aid, path and saved-progress record refers to modules by that id. Module numbers come from the reading order alone, so reordering the course no longer changes any address. The old numbered addresses (from every numbering the site has used) redirect to the new ones on the published site. Saved progress from before this change is converted automatically. Links to a module's teaching notes are now `teaching.html#module-<id>`.
- **Modules renumbered in course order.** The numbers used to be the order the modules were written; they now run 1 to 20 in the order a learner reads them (Security in depth is Module 3 and The boot process is Module 5, for example). Page addresses changed to match. Adding Module 4 moved the old Modules 4 to 19 up by one.
- **Tidier source tree:** the site-level pages now live in `pages/`, leaving only `index.html` and `404.html` at the top. Old addresses redirect on the published site.
- **Interface polish:** the theme switch is now an icon button (a moon in light mode, a sun in dark mode) with a label that says what it will do, and it follows the system setting until you choose; the home page Parts fold and unfold (with Expand all and Collapse all, remembered in your browser, and always open when printing or when a link points at one); and the home page links to the Hands-on labs.

### Added
- **Gaps found by comparing a second textbook:** how operating systems evolved (batch, multiprogramming, time sharing, cooperative against preemptive multitasking) with a simulator that shows how many jobs in memory keep the CPU busy, and the layered, modular and exokernel designs added to the structure table (Module 1); authentication factors, one-time codes (HOTP and TOTP), passkeys and biometrics with a fingerprint-reader simulator showing false accepts against false rejects (Module 3); and where things live on Linux, the pseudo file systems `/proc`, `/sys` and `/dev`, and everyday administration (Module 18). Adds 10 glossary terms, 16 quiz questions, study aids, and 7 FAQ entries (66 in all). The textbook's own wording was not reused.
- **Free textbook link:** every module's further-reading list now also links the whole of *Operating Systems: Three Easy Pieces*, beside the existing chapter links and the companion site for *Operating System Concepts*.
- **FAQ:** 25 new questions (59 in all) covering the newer material: a Security group (hashing against encryption, why HTTPS uses two kinds of cryptography, what the padlock proves, chmod and open files, roles, firewalls), cloud models, open-source licences and tracing, thread-pool sizes and fork in threaded programs, burst prediction and Little's law, the buddy system and slab caches, shared libraries, frame allocation and clean pages, I/O styles, buffers against caches, mounting, shared network files, NAS against SAN, and permanent module addresses, installation and the privacy of progress. Each answer links to the section that explains it in full.
- **Two more simulators:** a step-by-step TLS handshake in Module 4 (a real Diffie–Hellman exchange with small numbers, the certificate and signature checks, a machine in the middle caught at each, and a stolen server key with and without forward secrecy), and enhanced second chance in Module 15 (reference strings that mark writes, with page faults and disk writes compared against plain Clock). 3 quiz questions and 2 glossary terms.
- **Smaller additions from the textbook comparison:** hashed and inverted page tables explained separately, and dynamic linking and shared libraries (Module 14); formatting, partitions, bad blocks, swap space, and NAS against SAN (Module 17); computing environments, open-source licences and copyleft, and debugging and tracing a running kernel (logs, core dumps, perf, strace, DTrace, eBPF) (Module 1). 8 quiz questions and 12 glossary terms. Every module's further reading now also lists the free companion site of the textbook Operating System Concepts (os-book.com).
- **Implicit threading and threading issues** (Module 8): thread pools, fork-join, OpenMP and dispatch queues, with a simulator for sizing a pool against cores and waiting time; and the classic threading issues: fork() and exec() in a threaded program (with C and Python examples showing the child gets one thread and a lock nobody can release), signals and threads, asynchronous against deferred cancellation, thread-local storage and scheduler activations. 6 quiz questions, 5 glossary terms, a pool-size practice generator, and extended study aids, prompts and teaching notes.
- **File-system interface and implementation** (Module 18): directory structures from single-level to general graphs, how directories are stored (lists, hash tables, B-trees), mounting, consistency semantics (UNIX, session, immutable) and file locking, free-space records (bitmap, linked list, grouping, counting), the superblock, the VFS, the unified page cache and NFS. Three simulators: path resolution step by step (through "..", symbolic links, mount points, a hidden file and a link loop), two programs sharing a file under each semantics, and free blocks shown in all four records. 7 quiz questions, 5 glossary terms, a bitmap-size practice generator, and extended study aids, prompts and teaching notes.
- **The I/O subsystem** (Module 17): kinds of device interface (block, character, network, clocks and timers, ioctl), blocking, non-blocking and asynchronous I/O (with a timeline simulator), buffering, caching and spooling (with a double-buffering simulator), error handling and why I/O is privileged, and the life of one read() step by step. C and Python examples for non-blocking reads and select on a pipe, 7 quiz questions, 5 glossary terms, a buffering practice generator, and extended study aids, prompts and teaching notes.
- **Protection** (Module 2): protection domains and domain switching (setuid as the Unix example), the four ways to store the access matrix and why open files act as capabilities, revoking access (with a simulator comparing access lists with plain capabilities, back-pointers, an indirection table and keys), role-based access control (with a simulator including a separation-of-duty rule), and hardware protection rings from MULTICS to x86 and ARM. 6 quiz questions, 5 glossary terms, extended study aids, a new prompt and teaching note.
- **Scheduling evaluation** (Modules 7 and 9): predicting CPU bursts with an exponential average (with a simulator comparing α values on three kinds of program), the dispatcher and dispatch latency, and how schedulers are evaluated (deterministic modelling, queueing models, simulation, implementation), with a simulated queue that checks Little's law against a direct count and the M/M/1 formulas. Module 9 adds contention scope (process against system scope) and the parts of real-time event latency. 7 quiz questions, 4 glossary terms, and two practice-problem generators (burst prediction, Little's law).
- **Module 16: Kernel Memory & Frame Allocation** (new): how frames are shared among processes (the minimum per process, equal, proportional and priority allocation, global against local replacement, page-fault-frequency control) and how the kernel allocates its own memory (the buddy system and slab caches). Four simulations (a buddy allocator that splits and merges, slab sizing, frame shares, page-fault frequency over time), C and Python buddy-allocator examples, 8 quiz questions, 9 glossary terms, two practice-problem generators (buddy system, proportional allocation) and steps on the Memory study path. The page-replacement simulators in Module 15 gain LFU and MFU, and its lesson explains the enhanced second-chance algorithm. Modules 16 to 20 became 17 to 21; their addresses did not change.
- **Module 4: Cryptography & Network Security** (new): hashes and MACs, symmetric and public-key encryption, digital signatures, certificates and TLS, port scans, denial of service, firewalls and intrusion detection. Three simulations (toy RSA with square-and-multiply steps and signatures, a certificate-chain checker including a machine in the middle, and a firewall seen through a port scan), C and Python RSA examples, 9 quiz questions, 14 glossary terms, an RSA practice-problem generator and a place on the Security study path. Existing practice-problem links are unchanged.
- **Shareable simulation setups**: a "Copy link to this setup" button on 22 simulations (schedulers, page replacement, disk, Banker's, paging, memory allocation, Amdahl's law, RAID, SSD wear, journaling, the stack-overflow demo and more). Opening the link restores the setup; invalid or oversized links are ignored.
- **Hands-on with Docker** (optional): `handson/` with an overview, a troubleshooting page, a short appendix on Windows containers and Labs 0 to 8 (the big idea: containers share a kernel; a tour of Linux distributions; processes and namespaces; resource limits with cgroups; filesystems; system calls with `strace`; init, signals and zombies; booting xv6 under an emulator; exploring other operating systems with a verified OpenBSD boot, an honest feasibility list and a worksheet), each with real example output and knowledge checks.
- **Search** now also finds study paths, discussion prompts, teaching notes and the study tools and handouts pages.
- **Study paths** (`paths.html`): seven ordered routes through lessons, simulations, labs and practice.
- **Discussion and journal prompts** on every module page ("Think, discuss, write"), also printable with writing space.
- **Teaching notes** (`teaching.html`) for instructors: misconceptions, a classroom demonstration and what to listen for, for every module.
- **Printable handouts** (`handouts.html`): a study guide with check-off objectives, a quiz worksheet, a matching answer key (print it separately), and a glossary sheet, for any choice of modules. The cheat sheet now prints in two columns.
- **Printing**: a print stylesheet (black on white, no menus or controls, only the chosen code language, tables and code kept whole, link addresses spelled out) and a friendly 404 page that works from any folder. Every page now carries link-preview tags (title, description and the logo) so shared links look right.
- **Module 3, Security in Depth** (part: Foundations): a stack-frame simulator showing how an overflow reaches the return address and what a canary, non-executable memory, ASLR and an information leak each change; password-guessing time estimates and a salted, repeated hashing demo; and STRIDE threat-modeling exercises for three small systems. Two C and Python examples (a simulated stack frame, password hashing with its own SHA-256).
- **Module 18, Storage Reliability** (part: Memory and storage): RAID 0, 1, 5, 6 and 10 with failing disks, XOR parity and rebuilding, rebuild-risk estimates, SSD write amplification and wear, and a journaling simulator that crashes at every step. Two C and Python examples (XOR parity and a write-ahead log).
- **Eight more operating systems** in the Module 19 compare tool and family tree: HarmonyOS, Fuchsia, Solaris and illumos, OpenBSD, z/VM, z/TPF, Plan 9 and MINIX 3, with five new quick comparisons and a short section on what each shows best.
- Module 19 has four new quiz questions.
- `CONTRIBUTING.md`: how to report a problem, how to run the tests (including the glibc check that CI effectively performs), the generated files to
  refresh, and what a good change looks like.
- Issue forms for a content problem, a bug and a topic request, and a pull-request checklist.
- "Report a problem or suggest a change" link in every page's footer. A fork can point it at its own repository (or remove it) with
  `OSData.site.repo` in `js/data/modules.js`.
- This changelog.

## [1.0.0] - 2026-11-17

First complete release.

### Lessons (17 modules in five parts)
- **Foundations:** 1 OS fundamentals and system calls, 2 security and access control, 16 the boot process.
- **Processes and the CPU:** 3 processes, 4 CPU scheduling, 5 threads and parallel performance, 17 advanced scheduling.
- **Concurrency:** 6 synchronization, 15 monitors and readers-writers, 7 deadlocks, 13 inter-process communication.
- **Memory and storage:** 8 memory management (including multi-level page tables and the TLB), 9 virtual memory, 10 disk scheduling and I/O, 11 file systems.
- **Modern systems:** 12 operating systems beyond Windows, macOS and Linux (with a compare tool and a family tree), 14 virtualization and containers.
- Each module has learning objectives, key takeaways, a collapsed **Going deeper** section for advanced readers, and free further reading.
- The home page, the Modules menu and the Previous/Next links follow the order of the parts.

### Simulations
- More than 40 interactive d3 simulations with playback controls where they help: scheduler, page replacement, disk arm, Amdahl, race condition,
  bounded buffer, Banker's algorithm, dining philosophers, page-table walk with a TLB, pipes and message queues, namespaces, control groups,
  VM exits, boot stages, service start order, multilevel feedback queue, real-time scheduling, work stealing, and more.
- Side-by-side comparison of two schedulers (Module 7) and two page-replacement policies (Module 15).
- Results tables in Modules 7, 16 and 9 can be copied or downloaded as CSV.

### Code in C and Python
- 18 lesson examples, each in C and Python with the same numbered comments and identical output. Both versions are compiled and run by the tests.
  The Python tab says honestly where an idea is clearer in C or contrived in Python.
- 4 Python labs (processes, threads and the GIL, system resources, semaphores and deadlock), with C versions of Labs 1, 2 and 4.
- Syntax-highlighted source viewer with a C and Python tab, remembered across pages.

### Study tools
- 134 quiz questions with instant feedback and explanations.
- Randomized calculation practice with worked solutions: scheduling, page replacement, disk scheduling, paging, effective access time,
  inode size, Amdahl's law, permissions, Banker's algorithm and memory allocation. Answers are checked against independent calculations.
- Flashcards from the glossary, 17 scenario questions, a timed exam mode with a review of misses, and a private progress record kept only in the
  learner's browser (exportable, importable, clearable).
- A 161-term glossary whose entries link back to the lesson where each term is discussed, 34 FAQ entries, a cheat sheet, and a site-wide search.

### Site
- Neutral, independent branding, light and dark themes, a layout that works on phones, and keyboard and screen-reader support. A real-browser
  audit (layout, tap targets and axe) is part of the checks.
- No build step, no framework and no CDN: d3, Prism and QUnit are vendored.
- MIT license. GitHub Actions runs the tests and deploys to GitHub Pages.
