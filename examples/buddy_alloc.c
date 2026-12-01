/* A buddy allocator for 256 KB of memory: requests are rounded up to a power of two, blocks split in half to fit, and a freed block
 * merges with its buddy whenever the buddy is free too. Runs anywhere. */
#include <stdio.h>
#include <string.h>

#define TOTAL 256
#define MIN 8
#define MAXB 64

struct block { int start, size, request; char owner; };   /* owner 0 = free */
static struct block blocks[MAXB];
static int nblocks;

static int block_size(int request) {
    int size = MIN;
    while (size < request) size *= 2;                      /* (1) the smallest power of two that holds the request */
    return size;
}

static void alloc(char name, int request, char *line, size_t cap) {
    int want = block_size(request), best = -1, splits[16], ns = 0;
    for (int i = 0; i < nblocks; i++)
        if (!blocks[i].owner && blocks[i].size >= want &&
            (best < 0 || blocks[i].size < blocks[best].size || (blocks[i].size == blocks[best].size && blocks[i].start < blocks[best].start))) best = i;
    if (best < 0) { snprintf(line, cap, "alloc %c %d KB -> refused: no free block of %d KB", name, request, want); return; }
    while (blocks[best].size > want) {                     /* (2) split: keep the lower half, the upper half becomes its free buddy */
        int half = blocks[best].size / 2;
        splits[ns++] = blocks[best].size;
        blocks[nblocks++] = (struct block){ blocks[best].start + half, half, 0, 0 };
        blocks[best].size = half;
    }
    blocks[best].owner = name; blocks[best].request = request;
    int n = snprintf(line, cap, "alloc %c %d KB -> %d KB block at %d", name, request, want, blocks[best].start);
    for (int i = 0; i < ns; i++) n += snprintf(line + n, cap - (size_t)n, "%s%d", i ? ", " : " (split ", splits[i]);
    if (ns) snprintf(line + n, cap - (size_t)n, ")");
}

static void release(char name, char *line, size_t cap) {
    int b = 0, merged[16], nm = 0;
    while (blocks[b].owner != name) b++;
    blocks[b].owner = 0; blocks[b].request = 0;
    while (blocks[b].size < TOTAL) {
        int buddy_start = blocks[b].start ^ blocks[b].size, k = -1;   /* (3) a block's buddy is found by flipping one bit of its address */
        for (int i = 0; i < nblocks; i++) if (blocks[i].start == buddy_start && blocks[i].size == blocks[b].size && !blocks[i].owner) k = i;
        if (k < 0) break;
        if (blocks[k].start < blocks[b].start) blocks[b].start = blocks[k].start;
        blocks[b].size *= 2;                               /* (4) merge the two halves back into the block they came from */
        merged[nm++] = blocks[b].size;
        blocks[k] = blocks[--nblocks];                     /* remove the buddy */
        if (b == nblocks) b = k;                           /* our block was the one moved into the gap */
    }
    int n = snprintf(line, cap, "free %c -> ", name);
    if (!nm) { snprintf(line + n, cap - (size_t)n, "buddy in use, no merge"); return; }
    for (int i = 0; i < nm; i++) n += snprintf(line + n, cap - (size_t)n, "%s%d", i ? ", " : "merged into ", merged[i]);
}

static void memory(char *out, size_t cap) {
    int n = 0, at = 0;
    while (at < TOTAL) {                                   /* walk the blocks in address order */
        int i = 0;
        while (blocks[i].start != at) i++;
        if (blocks[i].owner) n += snprintf(out + n, cap - (size_t)n, "[%c:%d]", blocks[i].owner, blocks[i].size);
        else n += snprintf(out + n, cap - (size_t)n, "[%d]", blocks[i].size);
        at += blocks[i].size;
    }
}

int main(void) {
    struct { char name; int request; } ops[] = { {'A', 21}, {'B', 30}, {'C', 60}, {'A', 0}, {'D', 100}, {'B', 0}, {'C', 0}, {'E', 100}, {'D', 0}, {'E', 0} };
    char line[128], mem[256];
    blocks[0] = (struct block){ 0, TOTAL, 0, 0 }; nblocks = 1;
    for (size_t i = 0; i < sizeof ops / sizeof ops[0]; i++) {
        if (ops[i].request) alloc(ops[i].name, ops[i].request, line, sizeof line);
        else release(ops[i].name, line, sizeof line);
        memory(mem, sizeof mem);
        printf("%-54s %s\n", line, mem);
    }
    return 0;
}
