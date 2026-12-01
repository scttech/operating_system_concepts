"""A buddy allocator for 256 KB of memory: requests are rounded up to a power of two, blocks split in half to fit, and a freed block
merges with its buddy whenever the buddy is free too."""

TOTAL, MIN = 256, 8
blocks = [[0, TOTAL, None, 0]]                           # [start, size, owner or None, size requested]


def block_size(request):
    size = MIN
    while size < request:                                # (1) the smallest power of two that holds the request
        size *= 2
    return size


def alloc(name, request):
    want = block_size(request)
    free = sorted((b for b in blocks if b[2] is None and b[1] >= want), key=lambda b: (b[1], b[0]))
    if not free:
        return f"alloc {name} {request} KB -> refused: no free block of {want} KB"
    b, splits = free[0], []
    while b[1] > want:                                   # (2) split: keep the lower half, the upper half becomes its free buddy
        splits.append(b[1])
        half = b[1] // 2
        blocks.append([b[0] + half, half, None, 0])
        b[1] = half
    b[2], b[3] = name, request
    note = f" (split {', '.join(map(str, splits))})" if splits else ""
    return f"alloc {name} {request} KB -> {want} KB block at {b[0]}{note}"


def free(name):
    b = next(x for x in blocks if x[2] == name)
    b[2], b[3] = None, 0
    merged = []
    while b[1] < TOTAL:
        buddy_start = b[0] ^ b[1]                        # (3) a block's buddy is found by flipping one bit of its address
        buddy = next((x for x in blocks if x[0] == buddy_start and x[1] == b[1] and x[2] is None), None)
        if buddy is None:
            break
        blocks.remove(buddy)
        b[0], b[1] = min(b[0], buddy[0]), b[1] * 2       # (4) merge the two halves back into the block they came from
        merged.append(b[1])
    return f"free {name} -> " + (f"merged into {', '.join(map(str, merged))}" if merged else "buddy in use, no merge")


def memory():
    return "".join(f"[{b[1]}]" if b[2] is None else f"[{b[2]}:{b[1]}]" for b in sorted(blocks))


for op in [("A", 21), ("B", 30), ("C", 60), "A", ("D", 100), "B", "C", ("E", 100), "D", "E"]:
    line = alloc(*op) if isinstance(op, tuple) else free(op)
    print(f"{line:<54} {memory()}")
