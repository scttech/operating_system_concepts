# Roadmap: enhancements for OS Concepts

A working list of improvements to build together. Tick items off (`[x]`) as they ship, and add notes under them.

**Status key:** `[ ]` not started · `[~]` in progress · `[x]` done · `[-]` dropped (say why)
**Effort (rough guess):** **S** under half a day · **M** about a day · **L** several days

## Positioning and principles

* **An independent supplement.** This site is not tied to any one course or syllabus. It is meant to *supplement* whatever a learner is
  studying, and it is free to grow beyond any syllabus (see the MIT license).
* **From newcomer to advanced.** The reader is assumed to meet operating-system ideas for the first time, but every topic should
  carry them toward intermediate and advanced understanding. Pattern: a plain explanation first, then an opt-in
  **"Going deeper"** block (`<details class="deeper">`) for the advanced material (first used in Module 14, page tables).
* **Code in more than one language.** Samples use **C | Python tabs** (`<div class="code-tabs">`). Use C when it shows the real thing
  more honestly (pointers, bit fields, fixed-size structures) and say so in the C tab. The Python tab should say when Python hides the
  hardware reality or is a little contrived. Numbered comments `(1)`, `(2)` line up across both tabs, both versions must print
  identical output, and the tests compile and run them (`tests/examples.test.js`).
* **Labs and problems supplement the lessons**; they never replace them.

## Where we are today (baseline)

* 19 modules with 49+ d3 simulations, many with playback controls (scheduler, page replacement, disk arm, Amdahl timeline,
  fork tree, Banker's, race lab, process states).
* Module 20: family tree and a compare tool for 14 operating systems (share a comparison via `#compare=windows,zos`).
* About 100 glossary terms, each linked back to the lesson where it is discussed (`npm run build:glossary`).
* 25 FAQ entries, a mixed practice quiz, a cheat sheet.
* **Calculation practice:** 10 kinds of randomized problems (two levels) with worked solutions and shareable problem codes.
* **Python labs:** 4 labs with real, tested scripts (`labs/code/`) and sample output from real runs.
* About 185 automated tests (QUnit) in Node, including independent re-computation of every generated answer and actual execution
  of the Python labs. The logic, data and problem tests also run in a browser (checked in Edge, Chrome and Firefox).
* `npm run audit`: real-browser layout, tap-target and accessibility (axe) audit at phone, tablet and desktop widths.
* GitHub Pages deployment through Actions, MIT license, logo and favicon.

## Suggested order

| Phase | Theme | Why first |
|------:|-------|-----------|
| 0 | Quality pass | Biggest risk is things we have not looked at yet (phones, other browsers, accessibility, factual accuracy) |
| 1 | Randomized practice problems | Tests skills that multiple choice cannot; reuses the tested logic libraries |
| 2 | Shareable simulation links | Cheap, high value for assignments and discussion prompts |
| 3 | Instructor page and syllabus map | Makes the site usable in the course immediately |
| 4 | Python labs | Matches the syllabus activities |
| 5 | New content modules | Grow beyond the syllabus |
| 6 | More learning features | Flashcards, objectives, progress, scenarios |
| 7 | Site polish | Search, print, offline, feedback |
| 8 | Hands-on with Docker (optional) | Lets learners observe a real kernel: processes, namespaces, limits, system calls, booting other kernels |
| 9 | Hands-on with VirtualBox (optional, planned) | Shows what containers cannot: real boot, installing an OS, `systemd` as PID 1, swap; being developed on a Mac |
| 10 | Textbook coverage gaps (done) | Closed the gaps against the standard textbook's topics: cryptography, kernel memory, scheduling evaluation, protection, I/O, file systems, threading issues and smaller topics |

Phases are independent enough to reorder. Pick what matters most for the next class or assignment.

---

## Phase 0: Quality pass

Goal: find and fix what we have not verified. Nothing here adds features, but it protects everything else.

- [x] **QA-1 Phone and tablet layout** (S). Screenshot every page at 360, 768 and 1024 px wide. So far only desktop widths were checked.
  *Watch for:* wide SVG charts, the scheduler table, the compare table (it scrolls horizontally), long module menus.
  *Done when:* no horizontal page scroll (except inside tables), and controls are tappable (at least 44 px).
  *Result:* audited 17 pages at 360, 768 and 1280 px. Wide tables and charts now scroll inside their own boxes; charts shrink to 75% of their natural size and then scroll, so labels stay legible. Sliders and tree nodes meet the 24 px minimum target (WCAG 2.2).
- [x] **QA-2 Other browsers** (S). Check Firefox and Safari (and an iPhone/Android browser if possible). So far we only tested in Edge and jsdom.
  *Watch for:* `color-mix()`, `transform-box`, `:has`-style selectors, SVG text rendering, `file://` behavior.
  *Result:* `npm run audit` drives real Edge, Chrome and Firefox (set `AUDIT_BROWSERS=edge,chrome,firefox`) and is clean in all three. **Safari/WebKit and real phones are still untested** (not available here): worth a manual look on an iPhone.
- [x] **QA-3 Accessibility audit** (M).
  * Run an automated checker (axe or Lighthouse) on every page and fix the findings.
  * Give each chart a text alternative (a data table, or a short description of what to notice).
  * Verify keyboard-only use of every simulation and the compare tool, including visible focus.
  * Check color contrast in both light and dark themes, especially chart colors and `.muted` text.
  * Make sure live updates (`aria-live`) are not too chatty during animations.
  *Done when:* no serious/critical automated findings; a manual screen-reader pass of one module goes smoothly.
  *Result:* axe-core (WCAG 2.0–2.2 A/AA plus best practices) is clean on every page, in light and dark. Fixed: palette text contrast (new `--on-cN` and `--cNt` variables), glossary list markup, empty table headers, heading order, button names, nested interactive SVG, keyboard access to scrollable regions. **Still manual:** a real screen-reader pass, and written descriptions of what each chart shows (charts have short labels only).
- [~] **QA-4 Content accuracy review** (M). A subject-matter pass over lesson text, quiz explanations and especially Module 20's profiles.
  Mainframe and midrange entries (z/OS, z/VSE, IBM i) deserve a read by someone who works with them. Log corrections here.
  *Status:* I re-read the riskiest numeric and historical claims (rotational latency, address-bit arithmetic, EAT figures, scheduler history, OS dates, version-specific statements) and found no errors, but **a human subject-matter review is still needed**, especially for Module 20.
- [x] **QA-5 Performance check** (S). Page weight and load time on a slow connection. The home hero is now a 126 KB JPEG; `d3.min.js` is 280 KB.
  Consider loading d3 only on pages that use it (home and glossary currently load it unnecessarily).
  *Result:* the home page no longer loads d3 (280 KB); hero image is 126 KB; every page that loads d3 uses it.
- [x] **QA-6 Link and spell check** (S). Add an automated external-link check (none today) and a spell-check pass on content files.
  *Result:* the pages contain no external links (internal links, images and anchors are tested). cspell over the content found no real typos; British spellings were normalized to American English.

## Phase 1: Randomized practice problems with worked solutions

Goal: a "Problems" page where students practice the calculations they will meet on exams. A new problem each time, a checked answer, and step-by-step working.

- [x] **PP-1 Problem framework** (M). A small generator interface: `generate(seed)` returns the problem text, inputs, the correct answer and the worked steps.
  Seeded, so a problem can be reproduced from a link (see Phase 2). Numeric answers allow a tolerance.
  *Result:* `js/lib/problems.js`. A problem code `kind:seed:level` (for example `disk:48213:2`) always gives the same problem. Numeric, multiple-choice and text answers; a tolerance per problem; a "close" hint for near misses.
- [x] **PP-2 Generators** (L, one at a time):
  - [x] CPU scheduling: average waiting/turnaround time for FCFS, SJF, SRTF, RR (priority scheduling not included yet)
  - [x] Page replacement: count faults (FIFO, LRU, OPT) for a reference string
  - [x] Disk scheduling: total head movement (FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK); SSTF problems never contain ties
  - [x] Paging: split a logical address, translate through a page table
  - [x] Effective access time (page faults and TLB)
  - [x] Banker's algorithm: safe or unsafe, and grant or deny a request (the Need matrix and safe sequence appear in the worked steps)
  - [x] Memory allocation: first/best/worst-fit placements (one or two requests)
  - [x] Inode maximum file size
  - [x] Amdahl's law speedup (and the limit)
  - [x] Unix permissions (octal to symbolic, symbolic to octal, umask)
- [x] **PP-3 Interface** (M). Answer boxes, "Check", "Show steps", "New problem", difficulty (small or large numbers), and a link back to the matching simulation.
  *Result:* `problems.html`: topic and difficulty pickers, hint, worked solution, copy-link, first-try score for the visit (nothing is stored). Each lesson links to its matching topic. Open idea: link from each problem to the matching *simulation* with the same numbers (needs Phase 2).
- [x] **PP-4 Tests** (M). Every generator's stated answer must equal what the existing `js/lib/` code computes, across many seeds. This is where bugs would hide.
  *Result:* better than the plan: answers are compared with *independent* re-implementations written in the test (a separate scheduler, page-replacement and disk calculators, and a brute-force search over all process orderings for Banker's), across 240 problems per kind, plus textbook cases and a link-stability snapshot. This caught a real bug (a link such as `constructor:1:1` was accepted).

*Open question:* should answers accept partial credit (e.g., correct method, wrong arithmetic)? Probably show "your answer vs. correct" with the steps. Not done: the page currently shows the correct answer and steps, but does not grade intermediate steps.

## Phase 2: Shareable simulation links

Goal: an instructor can assign "run this exact case and explain it" by sending one URL. The compare tool already works this way.

- [x] **SL-1 URL state for simulations** (M). **Done** for the scheduler, page replacement, disk, Banker's, paging and memory allocation (`#scheduling.algo=RR&scheduling.q=3&...`); 22 simulations in all are shareable (the original six, then the two comparison tools, Amdahl's law, context-switch cost, effective access time, file allocation, inodes, fork trees, the feedback queue, multicore balancing, RAID, RAID rebuild risk, SSD wear, journaling, the stack-overflow demo and password guessing). Not yet: the page-table walk, the permission and access-matrix tools, the real-time scheduler, process states and the others that are mostly stepping through a fixed story. Original plan: *(Already done for practice problems: `problems.html#p=disk:48213:2`, and for the OS compare tool: `#compare=windows,zos`.)* Encode inputs in the hash:
  scheduler (processes, algorithm, quantum), page replacement (string, frames, algorithm), disk (queue, head, algorithm),
  Banker's (matrices), paging (page size, table, address), memory allocation requests.
- [x] **SL-2 "Copy link" button** on each simulation (S). **Done** for those six, with a select-and-copy box when the browser blocks the clipboard.
- [x] **SL-3 Safe parsing** (S). **Done** in `js/lib/share.js`: every field is checked whole against its limits, bad fields are ignored and reported, oversized links are ignored, and nothing from a link is ever inserted as markup. Ignore bad or oversized input in links; never execute or inject it.
- [x] **SL-4 Tests** (S). **Done:** `tests/share.test.js` (round trips of random states, hostile links) and page tests for all six simulations. Round-trip: state to link to state, plus malformed links.

## Phase 3: Instructor page and syllabus map

Goal: make the site easy to use in the actual course.

- [x] **IN-1 Learning paths** (S). **Done:** `paths.html`, seven paths (newcomer to advanced, how programs run, memory and storage, concurrency, security, performance, and other designs), data in `js/data/paths.js`; a test checks every step's link and that the paths together cover every module and lab. *Reframed:* the site is an independent supplement, so instead of mapping one course's syllabus,
  provide a few study paths (newcomer to advanced; "how programs run"; "memory and storage"; "concurrency"; "security") that name which
  lessons, simulations, labs and problems to use in what order. Anyone can then map a path onto their own course.
- [x] **IN-2 Prompts** (M). **Done:** three or more prompts for every module (`js/data/prompts.js`), shown on each module page as "Think, discuss, write" and printable with writing space from the handouts page. Discussion and journal prompts per module, each linked to a simulation or comparison ("use the scheduler to show a convoy effect, then argue for a better algorithm").
- [x] **IN-3 Answer keys and teaching notes** (M). **Done:** `teaching.html` (misconceptions, a classroom demonstration and what to listen for in each prompt, for every module; `js/data/teaching.js`); answer keys come from the handouts page. Notes on common misconceptions and suggested in-class demos.
- [x] **IN-4 Printable handouts** (M). A print stylesheet and print-friendly versions of the cheat sheet and key tables (see Phase 7).
  **Done:** `handouts.html` (study guide, worksheet, answer key, glossary sheet for chosen modules; logic and tests in `js/lib/handouts.js`) and a two-column printed cheat sheet with a Print button.

## Phase 4: Python labs

Goal: hands-on practice that matches the syllabus activities (system utility processes, implementing threads, exploring system resources with Python, semaphores and deadlocks).

- [x] **PY-1 Lab page format** (S). Objective, setup, annotated starter code, expected output, "what to notice", common mistakes, an extension.
  *Result:* every lab has: objectives, setup, "predict first", the script (injected from the real file by `npm run build:labs`, with Download and Copy), example output, numbered "what to notice", "try it" experiments, common mistakes, journal-style reflection questions and an extension.
- [x] **PY-2 Labs** (M each):
  - [x] Processes: `os.fork`, `subprocess`, process trees, zombies (Lab 1; the fork half is Unix-only and was verified on real Linux in Docker)
  - [x] Threads: threading, locks, race conditions (matching the race-condition lab here), `multiprocessing` and the GIL (Lab 2)
  - [x] System resources: `psutil` (CPU, memory, disks, processes), with sample output (Lab 3; the sample output is a clearly labelled illustrative example, not a real machine's process list)
  - [x] Semaphores and deadlock prevention: bounded buffer, dining philosophers with ordering (Lab 4)
- [x] **PY-3 Decision: run Python in the browser?** (S to decide).
  Option A: annotated code and sample output only (small, fully offline, safe).
  Option B: Pyodide in the page (editable and runnable code, but roughly 10 MB vendored, slower first load, and no real `fork` or `psutil`).
  *Decision:* Option A. The labs are about real OS behavior (`fork`, real threads, `psutil`) that a browser sandbox cannot show. Revisit only for small, pure-Python warm-ups.
  *Tested:* `tests/labs.test.js` actually runs every script (and checks the page shows exactly the script's code). Two real bugs were found by running them: unflushed output reordering after `fork`, and a GIL demo whose tasks were too small to show any effect.

## Phase 5: New content modules

Each new module follows the existing pattern: lesson, one or more simulations (pure logic in `js/lib/` with tests, UI in `js/sims/`), quiz questions, glossary terms with `<dfn>` markers, and FAQ entries.

- [x] **C-1 Virtualization and containers** (L). Hypervisors (type 1 and 2), VMs vs. containers, namespaces, cgroups, a "what is isolated?" comparison. **Done:** Module 21, with five simulations and two tested C and Python examples.
- [x] **C-2 Boot process** (M). Firmware (BIOS/UEFI), bootloader, kernel start, init. A step-through animation. **Done:** Module 5, with four simulations and two tested C and Python examples.
- [x] **C-3 Multi-level page tables and TLB simulator** (L). Module 14 describes these but has no simulation.
  *Result:* a general N-level page-table and TLB library (`js/lib/pagetable.js`, tested against independent BigInt calculations and
  brute-force prefix counts), a step-through walk simulator (three real layouts: a 16-bit teaching machine, 32-bit x86 and x86-64),
  table-memory comparison, TLB reach and EAT, a tested C and Python translation example in language tabs, an opt-in "Going deeper"
  section (page-walk caches, ASIDs, huge pages, nested paging, KPTI), 8 quiz questions, 6 glossary terms and 2 FAQ entries.
  *Follow-ups:* a page-fault service step (demand paging) in the same simulator; copy-on-write demonstrated through the PTE flags.
- [x] **C-4 Advanced scheduling** (L). Multilevel feedback queue; real-time (rate-monotonic, earliest-deadline-first) with a schedulability check; multicore load balancing. **Done:** Module 9, with three simulations and two tested C and Python examples.
- [x] **C-5 Readers–writers, monitors and condition variables** (M). Simulator plus a starvation demonstration. **Done:** Module 11, with two simulations and two tested C and Python examples.
- [x] **C-6 Security depth** (L). Buffer-overflow stack diagram, authentication and password hashing, a threat-model exercise. **Done:** Module 3: stack-smashing simulator (canary, NX, ASLR, leaks), password guessing and salted hashing, and STRIDE exercises, with two tested C and Python examples.
- [x] **C-7 Storage reliability** (M). RAID levels, SSD wear leveling and write amplification, journaling crash recovery. **Done:** Module 19: RAID and parity, rebuild risk, SSD write amplification and wear, and journaling at every crash point, with two tested C and Python examples.
- [x] **C-8 More operating systems for the compare tool** (S each). HarmonyOS, Fuchsia, Solaris/illumos, OpenBSD, z/VM, z/TPF, watchOS/tvOS, Plan 9, Minix. **Done:** Eight more profiles in the compare tool (HarmonyOS, Fuchsia, Solaris and illumos, OpenBSD, z/VM, z/TPF, Plan 9, MINIX 3), placed in the family tree, with new quick comparisons and a section in Module 20.
  Each needs all 15 profile rows and a place in the family tree (the data tests enforce this).
- [x] **C-9 Inter-process communication** (M). Pipes, shared memory, message passing, sockets with a visual. **Done:** Module 13, with a pipe and message-queue explorer, a cost comparison, and three tested C and Python examples (pipe, socket pair, shared memory).

## Phase 6: More learning features

- [x] **L-8 "Going deeper" tiers for every module** (L). Add an opt-in advanced block to each lesson (the pattern from Module 14) so readers can move from beginner to advanced inside one site. **Done:** every module has one, and a page test requires it.
- [x] **L-9 C | Python tabs in the labs and older lessons** (M). Where C shows the real thing better (`fork`/`exec`, threads with pthreads, semaphores, signals), add a tested C version next to the Python one, with a note on how the two differ. **Done:** Labs 1, 2 and 4 and seven lesson examples (modules 1, 2, 7, 9, 13, 14, 16) have tested C and Python tabs.
- [x] **L-10 Group modules into parts** (M). Foundations, Systems in practice, Security, Modern infrastructure, so the list stays coherent as it grows past 12 modules. **Done:** five parts with a reading order; the home page, jump menu and Previous/Next links follow it, and each lesson names its part.
- [x] **L-1 Learning objectives, key takeaways and further reading** per module (M). Map objectives to the course competencies. Include free references (for example OSTEP) next to the course text. **Done:** Every module has objectives, takeaways and free reading (OSTEP chapters, Linux manual pages and kernel documentation), rendered from `js/data/study.js`, searchable, with link shapes checked by tests.
- [x] **L-2 Flashcards** (S). Built from the glossary, with "I knew it / still learning" piles. **Done:** `flashcards.html`: weighted by box, term-to-definition or the reverse, with keyboard shortcuts.
- [x] **L-3 Progress tracking** (M). Modules visited and quiz scores kept in the student's own browser. Private by default; the instructor cannot see it, and students can export or clear it. **Done:** `progress.html`: modules visited, per-question mastery, flashcard boxes and exam scores, kept only in the browser, with validated export, import and clear.
- [x] **L-4 Scenario questions** (M). "Which scheduler, page-replacement policy or OS fits this situation, and why?" with a model answer. **Done:** `scenarios.html`: 17 scenarios, each with a note on why every option does or does not fit.
- [x] **L-5 Side-by-side algorithm comparison** (M). Two schedulers (or page-replacement algorithms) on the same workload, stacked. **Done:** Compare two schedulers (Module 7) or two page-replacement policies (Module 15) on one workload, with a plain-language verdict.
- [x] **L-6 Exam mode** (M). Timed, shuffled, scored quiz with a review of misses. **Done:** `exam.html`: shuffled, timed, no feedback until submission, per-module score and review of misses.
- [x] **L-7 Export results** (S). Copy or download a simulation's results table (CSV) for journals and reports. **Done:** Copy or download any results table as CSV (formula-safe), in Modules 7, 17 and 9.

## Phase 8: Hands-on with Docker (optional)

Goal: let learners *observe* operating-system ideas on a real kernel, with Docker, in small self-guided labs. Everything is optional and separate from the lessons. Built in phases; every command is run by an opt-in test, and example output comes from real runs.

- [x] **HD-1 Overview, troubleshooting, appendix and Labs 0 to 3** (L). **Done:** `handson/`: the big idea (containers share a kernel), a tour of five Linux distributions (user space, package managers, glibc against musl), processes and namespaces (PID 1, `unshare`, `NSpid`), and cgroup limits (OOM killer, CPU quota). Tested on Docker Desktop with WSL2, x86-64, cgroup v1; not tested on cgroup v2, macOS or ARM64 (the pages say so).
- [x] **HD-2 Labs 4 to 6** (L). **Done:** filesystems (layers, copy-on-write, volumes, tmpfs, `/proc`, inodes and links), system calls (`strace`), init, signals and zombies (`--init`). Found while verifying: `strace` needed no `SYS_PTRACE` on the tested setup, and the default `docker stop` timeout there was 1 second, so the labs say so and pass `-t` explicitly.
- [x] **HD-3 Lab 7** (L). **Done:** boot a different kernel: xv6 (RISC-V) built from a pinned commit and run under QEMU, headless, no KVM; read its source; change the boot message and add a program. The image is about 1 GB and the first build takes 3 to 5 minutes. The secondary idea in the spec (booting a tiny Linux under QEMU) was left out.
- [x] **HD-4 Lab 8** (M). **Done:** exploring other operating systems. One verified recipe: the OpenBSD 8.0 install image (pinned, SHA-256 checked) booted headless under QEMU over a serial console, compared with Linux (`/proc` against `sysctl`, device numbers, tools, the installer as a shell script), plus a feasibility table and a worksheet. 9front, FreeBSD, MINIX 3 and FreeDOS are listed as unverified or not attempted (downloads too slow or unreachable from the test setup, or no serial console), and macOS and Windows as out of scope. Worth retrying later: FreeBSD and 9front recipes from a better network.
- [ ] Possible later: run the Docker test in CI (it would also exercise cgroup v2), and link the labs from more lessons and the study paths.


## Phase 9: Hands-on with VirtualBox (optional, planned)

Goal: let learners observe the parts of an operating system that containers cannot show, because a container shares the host's kernel and a virtual machine boots its own. A sibling to Phase 8, in a separate optional section (for example `handson-vm/`, with its own overview, troubleshooting page and labs), never mixed into the lessons. **Status: planned; development is moving to a Mac. Nothing is built.**

**Why a VM, not a container.** Docker labs cannot cover: the real boot path (firmware, boot loader, kernel parameters, init), installing an OS (partitions, a real file system, swap, LVM), `systemd` as a true PID 1, kernel modules, a firewall on a full system, swap and the OOM killer on a whole machine, snapshots, and NAT or host-only networking. It also pairs with Module 21 (a Type 2 hypervisor with hardware help, against Lab 7's emulation).

**Rules carried over from Phase 8 (the user's `DOCKER_HANDS_ON_SPEC.md` is the model).**
- Every command is run and verified before it is published; example output comes from real runs; never invent output. Mark anything unverified, and say what was tested on (host, CPU, VirtualBox version).
- Keep the site neutral and independent. Do not commit or push; the user does that.
- Name everything `oslab-vm-<lab>-<purpose>` and tag it so cleanup is checkable. Every lab ends with a clean-up that removes every VM and disk it made, and a test confirms nothing is left.
- No Extension Pack (its licence differs from VirtualBox itself, GPLv3). No Windows or macOS guests (licensing, weight). Pin and checksum every ISO. No answers hidden, labs as a supplement.
- Same page template as the Docker labs: goal, concept link, learn, time and level, prerequisites, platform notes, steps with why-it-matters, try it, 4 to 6 checks, clean-up, troubleshooting, takeaways.
- Reuse the existing infrastructure: `tools/build-labs.js` and `tools/build-meta.js` (generated files), `js/data/handson.js` pattern for the lab list and checks, the opt-in test pattern in `tests/handson.test.js` (a `VBOX=1` test that runs every command block in order), and `npm run check`.

**Facts and constraints found so far.**
- The Windows development machine has WSL2 and Docker Desktop (a hypervisor already running), and VirtualBox is not installed there. VirtualBox can coexist with Hyper-V but slowly and sometimes unreliably, so it was not installed and nothing here is verified on Windows.
- **Apple silicon:** VirtualBox 7.1 and later run on Macs with Apple silicon but only Arm guests, not x86-64, so those labs would use Debian's arm64 image and cannot verify x86-64. An Intel Mac runs x86-64 guests. First step on the Mac: record which it is, and `VBoxManage --version`.
- Weight: an ISO is 0.5 to 2 GB, a VM needs 10 to 20 GB of disk and an install takes 10 to 30 minutes. State this at the top of each lab.
- `VBoxManage` can create, start and snapshot VMs headless, and `VBoxManage unattended install` can install Debian, Ubuntu or Fedora with no clicking, so an opt-in test is feasible, but each VM install is slow. Verify that the unattended install works for the chosen ISO on the Mac before writing any lab on top of it.

**Proposed labs (Debian only to start).**
1. Setup and the first VM: install VirtualBox, check the ISO checksum, make an unattended Debian VM, log in, compare what is inside with a container.
2. Boot: the boot loader (GRUB), kernel parameters, boot messages, runlevels or `systemd` targets.
3. `systemd` and services: PID 1 for real, units, the journal, restarting a failed service (links to Docker Lab 6).
4. Disks and memory: partitions, a file system, swap, `free` and `vmstat`, a real OOM kill (links to Docker Labs 3 and 4).
5. Users, permissions and a firewall.
6. Snapshots and networking modes (NAT and host-only), and how they differ from container networking.
7. A second operating system, a BSD or FreeDOS, only if it installs unattended and is verified; otherwise leave it out and say why. (This is what Docker Lab 8 could not do for FreeBSD, MINIX 3 and 9front.)

**Open decisions for the user.**
- [ ] Apple silicon or Intel Mac (decides the guest architecture).
- [ ] Section name and folder (`handson-vm/` suggested) and whether to link it from the Docker overview.
- [ ] Debian only, or also another distribution later.
- [ ] Phase the work like Phase 8: overview and Labs 1 to 2 first, then the rest.

- [ ] **VM-1 Overview, troubleshooting page and Labs 1 to 2** (L).
- [ ] **VM-2 Labs 3 to 5** (L).
- [ ] **VM-3 Labs 6 and 7** (M).
- [ ] Possible later: the same Docker and VM opt-in tests in CI; also re-run the Docker labs on the Mac and drop the "not tested on macOS or ARM64" caveats if they pass.

## Phase 10: Textbook coverage gaps (done)

Goal: close the gaps found by comparing the site with the topics of *Operating System Concepts* (Silberschatz, Galvin, Gagne), using John Bell's UIC course notes as the chapter checklist (https://www.cs.uic.edu/~jbell/CourseNotes/OperatingSystems/, 9th edition, 15 chapters). Checked on 2026-12-01 against every module, lab and data file, not just headings, so "missing" means no real coverage was found.

**Rules for this phase.**
- The notes carry no licence or copyright notice, so treat them as all rights reserved: use them only as a list of topics. Never copy their text, examples or figures; write our own explanations and worked numbers.
- No free full copy of the textbook is known to be legitimate. The authors' companion site, https://www.os-book.com/, offers free slides, review questions, practice-exercise solutions, a study guide, source code and a Linux VM (10th edition); link to it, not to unofficial copies.
- Each new module or section follows the Phase 5 pattern: lesson, simulation (pure logic in `js/lib/` with tests, UI in `js/sims/`), quiz questions, glossary terms with `<dfn>`, FAQ entries, learning objectives and free further reading in `js/data/study.js`, and practice generators where there is a calculation.
- Left out on purpose (dated or belongs to other courses): the 8th edition's atomic transactions (serializability, two-phase locking, timestamps), STREAMS, tertiary storage (tapes, optical jukeboxes), and the Windows XP and Solaris case studies.

**Gaps, in priority order.**
- [x] **TX-1 Cryptography and network defences** (L). The largest gap (textbook Ch. 15). Symmetric against public-key encryption, hashes, digital signatures, certificates and TLS, key distribution and man-in-the-middle; port scanning, denial of service, intrusion detection, firewalls, auditing and logging. **Done:** new Module 4 (`modules/crypto.html`) in the Foundations part; the old Modules 4 to 20 became 5 to 20. Three simulations on a tested library (`js/lib/crypto.js`, checked against BigInt and brute force): toy RSA with square-and-multiply steps, signatures and factoring; a certificate-chain checker (wrong name, expiry, forgery, non-CA signer, untrusted root, machine in the middle); a firewall seen through a port scan (open, closed, filtered, rule order). C and Python RSA examples with identical output, 9 quiz questions, 14 glossary terms, study aids, teaching notes, prompts, an RSA practice generator and Security-path steps. The TLS handshake was first a numbered walkthrough; a step-through simulator followed (Diffie–Hellman with real numbers, two machines in the middle, forward secrecy), tested in `tests/handshake-clock.test.js`.
- [x] **TX-2 Kernel memory and frame allocation** (L). Ch. 9.5 to 9.8. Buddy system and slab allocation (none today); equal against proportional frame allocation; global against local replacement; page-fault-frequency control; LFU and MFU; enhanced second chance (reference and modify bits). **Done:** new Module 16 (`modules/kernel-memory.html`) after Virtual Memory, on a tested library (`js/lib/kmem.js`: buddy invariants checked over 2,000+ random steps, frame shares over random cases): a buddy allocator that splits and merges (with a preset where free memory cannot be used), slab sizing against power-of-two rounding, equal / proportional / priority frame shares, and page-fault-frequency control over time. C and Python buddy-allocator examples, 8 quiz questions, 9 glossary terms, study aids, teaching notes, prompts, buddy and proportional-allocation practice generators, and Memory-path steps. LFU and MFU were added to the Module 15 simulators (checked against an independent implementation), and enhanced second chance followed as its own simulator, with reference strings that mark writes, checked against an independent implementation and compared with plain Clock on disk writes. This was the first module added with permanent ids: the sync tool renumbered Modules 16 to 20 in 31 files, and no address changed.
- [x] **TX-3 Scheduling evaluation** (M). Ch. 6. Predicting CPU bursts with an exponential average (tau(n+1) = alpha * t(n) + (1 - alpha) * tau(n)); algorithm evaluation by deterministic modelling, queueing models with Little's law (n = lambda * W) and simulation; dispatch latency; process against system contention scope. Extends Modules 7 and 9. Practice generators: exponential average, Little's law. **Done:** a tested library (`js/lib/schedeval.js`: the textbook prediction series, recursive against expanded forms, the M/M/1 formulas, and a seeded queue whose event-swept time average equals λW, approaching the formulas on long runs). Module 7 gains three sections (predicting the next burst, the dispatcher and dispatch latency, evaluating a scheduler) with a burst-prediction simulator and a Little's-law queue simulator; Module 9 gains contention scope and real-time event latency (interrupt and dispatch latency, preemptible kernels). 7 quiz questions, 4 glossary terms, extended study aids, one new prompt with its teaching note, and burst and Little's-law practice generators. No C/Python example this time: none was planned, and the simulators already show the computations.
- [x] **TX-4 Protection** (M). Ch. 14. Protection domains and domain switching (setuid as the UNIX example), access lists against capability lists as the two ways to store the access matrix, revoking rights, role-based access control, hardware rings (MULTICS rings, x86 rings 0 to 3). Extends Module 2. **Done:** Module 2 gains protection domains, a comparison of the four storage schemes (global table, access lists, capability lists, lock and key) and why a file descriptor is a capability, revocation, role-based access control and hardware rings (MULTICS, x86, ARM exception levels), plus capability systems, language-based protection and delayed revocation in its Going deeper section. Two simulations on a tested library (`js/lib/protection.js`): revocation of one holder or all under an access list, plain capabilities, back-pointers, an indirection table and keys; and role-based access control in a small clinic with a separation-of-duty check. 6 quiz questions, 5 glossary terms, study aids, a new prompt and teaching note. No practice generator: this material is about reasoning rather than calculation.
- [x] **TX-5 The I/O subsystem** (M). Ch. 13. Block, character and network device interfaces; clocks and timers; blocking, non-blocking and asynchronous I/O; buffering (double buffering) and caching; error handling; the life of one I/O request from system call to hardware and back. Extends Module 17, or splits it into "I/O systems" and "disks". **Done:** extended Module 17 rather than splitting it: the new I/O sections sit before the disk material and the module stays a readable length. Five new sections (device interfaces, I/O styles, buffering and spooling, errors and protection, the life of a request) with three simulators on a tested library (`js/lib/iosys.js`: I/O styles and buffering checked against closed-form totals over random cases): blocking, polling and asynchronous reads on one timeline; single, double and triple buffering; and one read() stepped through layer by layer for a cache hit or miss on a disk or SSD. C and Python examples (non-blocking read and select on a pipe, Unix only), 7 quiz questions, 5 glossary terms, a buffering practice generator, study aids, prompt and teaching note. The "Talking to devices" heading keeps its automatic anchor so existing links still work.
- [x] **TX-6 File-system interface and implementation** (M). Ch. 11 and 12. The directory structures (single-level, two-level, tree, acyclic graph, general graph); mounting; consistency semantics (UNIX, session, immutable files); directory lookup by list or hash table; free-space methods (bitmap, linked list, grouping, counting); buffer cache against unified page cache; the superblock; NFS beyond a mention. Extends Module 18. **Done:** Module 18 gains "Directory structures and path names" (with mounting and how directories are stored), "Sharing files: consistency semantics and locking", an expanded free-space section, and "The layers: VFS, caches and network file systems" (superblock, VFS objects, unified page cache, NFS statelessness and close-to-open consistency). Three simulators on a tested library (`js/lib/fsys.js`): path resolution through "..", relative and absolute symbolic links, a mount point, a file hidden by the mount and a link loop (ELOOP); two programs sharing a file under UNIX, session and immutable semantics; and free blocks you can toggle, shown as a bitmap, linked list, groups and runs (all four checked to agree on 200 random disks). 7 quiz questions, 5 glossary terms, a bitmap-size practice generator, study aids, prompt, misconception and teaching note. The existing "Free space and reliability" heading was kept so its anchor still works.
- [x] **TX-7 Threading issues and implicit threading** (M). Ch. 4.5 and 4.6. fork() in a threaded program, delivering signals to threads, thread cancellation (asynchronous and deferred), scheduler activations; OpenMP and thread pools. Extends Module 8. **Done:** Module 8 gains "Implicit threading: pools, fork-join and OpenMP" with a pool-sizing simulator on a tested library (`js/lib/threadpool.js`: exact results without core contention, never below the lower bound, and within one task of it at the rule-of-thumb size, over random cases), and "Threading issues" (fork and exec, signals, cancellation, thread-local storage, scheduler activations). C and Python examples show that a forked child of a threaded program has one thread and a lock nobody can release (Linux only). 6 quiz questions, 5 glossary terms, a pool-size practice generator, study aids, prompt, misconception and teaching note.
- [x] **TX-8 Smaller additions** (S each). Hashed page tables (Module 14); shared libraries and dynamic linking (Module 14); swap-space management, disk formatting and bad blocks, NAS and SAN (Modules 17 and 19); computing environments (client-server, peer-to-peer, cloud IaaS, PaaS and SaaS) and open-source history and licences (Module 1 or 18); OS debugging and tracing (crash dumps, DTrace and eBPF) (Module 1). **Done:** Module 14 explains hashed and inverted page tables separately and gains "Sharing code: dynamic linking and shared libraries"; Module 17 gains "Preparing and attaching storage" (formatting, partitions, bad blocks and SMART, swap space, host-attached storage, NAS against SAN); Module 1 gains "Computing environments", "Open-source operating systems" (GNU, GPL and copyleft, Linux, permissive BSD licences) and "Debugging and tracing an operating system" (logs, core dumps and kdump, profilers, strace, DTrace and eBPF). 8 quiz questions and 12 glossary terms. Text only, as planned: none of these needed a simulator.
- [x] **TX-9 Further reading** (S). Add https://www.os-book.com/ (the authors' free slides, exercises and study guide) to the further-reading lists in `js/data/study.js`, next to OSTEP. **Done:** a shared `OSBOOK` entry in every module's reading list (21 modules).

## Phase 7: Site polish

- [x] **P-1 Site-wide search** (M). Client-side index of lessons, glossary and FAQ. **Done:** `search.html`, covering lessons, glossary, FAQ, labs, cheat sheet and OS profiles, with a generated page-text index and highlighted results.
- [x] **P-2 Print stylesheet** (S). **Done:** a print section in `css/style.css`: black on white, no navigation or controls, the chosen code language only, no page breaks inside tables, code or answers, external addresses spelled out.
- [x] **P-3 404 page and social preview** (S). **Done:** `404.html` (finds the site root from any folder) and Open Graph/Twitter tags on every page, generated by `tools/build-meta.js` from `OSData.site.url`; a test keeps them current.
- [x] **P-4 Feedback and contribution** (S). "Report an issue" link, `CONTRIBUTING.md`, issue templates. **Done:** `CONTRIBUTING.md`, three issue forms, a pull-request checklist, and a footer link on every page (set by `OSData.site.repo`, so a fork can change it).
- [x] **P-5 Offline use** (M). *Dropped:* not needed for this project, and a service worker adds the risk of learners seeing stale pages after an update.
- [x] **P-6 Changelog** (S). A short `CHANGELOG.md`, so instructors know what changed between terms. **Done:** `CHANGELOG.md` with notes for instructors about stable module numbers, saved progress and shared links; tests keep it consistent with `package.json`.
- [x] **P-7 License** (S). MIT, chosen so that people can copy and adapt the material. The file is `LICENSE.txt` (linked from every page's footer and shipped with the deployed site), and the README explains reuse in plain language.
  *Still optional:* the copyright line reads "The Operating System Concepts contributors". Replace it with a name or organization if you prefer.

---

## Working agreement

For every item:

1. **Logic first:** new calculations go in `js/lib/` (pure, no DOM) with tests using known answers.
2. **Tests with the feature:** page-level tests drive the new controls; the data tests cover new content.
3. **Accessible by default:** keyboard operable, text alternatives for charts, works in both themes and at phone width.
4. **No CDN:** third-party code is vendored with its license.
5. **Check visually** in a real browser before calling it done.
6. **Update this file** (status and notes) and the README when something ships.

## Questions to settle with the instructor

- Which phase should come first for the next assignment or term?
- Should student progress and scores be tracked at all, and if so is "private to the student" acceptable?
- Are the Python labs meant to replace or supplement the course's Codio activities?
- Is there a deadline (term start, a specific assignment) that sets the order?
- Who can review the Module 20 profiles, especially the mainframe and midrange entries?
- (Optional) What copyright holder name should replace "The Operating System Concepts contributors" in LICENSE.txt?

## Notes and decisions

*(Add dated notes here as we work through the list.)*

- **Phase 0 (quality pass) found and fixed:** a stray literal "null" shown in the scheduler's CPU strip, the family-tree panel,
  the compare table and Banker's step list (DOM `replaceChildren` prints `null` as text), now guarded by `OSUI.fill` and a test that
  scans every page for `null`/`undefined`/`NaN`. The test was first written with `\b` boundaries and *missed* the bug
  (it rendered as `nullDone:`), so it now uses lookarounds. Lesson: prove a regression test fails against the bug.
- Added `npm run audit` (real-browser layout, tap-target and axe checks). It needs locally installed browsers, so it is not part of `npm test`.
