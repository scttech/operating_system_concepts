"""Blocking, non-blocking and waiting with select on a pipe: what a program sees when it asks for data that is not there yet."""
import os
import select

r, w = os.pipe()
os.set_blocking(r, False)                                # (1) reads on this end now return at once instead of sleeping

try:
    os.read(r, 100)
except BlockingIOError:                                  # (2) no data yet: the kernel says "try again" (EAGAIN) rather than waiting
    print("non-blocking read on an empty pipe: no data yet (EAGAIN)")

ready, _, _ = select.select([r], [], [], 0.1)            # (3) sleep until the pipe is readable, or 100 ms pass
print("select with a 100 ms timeout:", "readable" if ready else "nothing ready")

os.write(w, b"hello")
ready, _, _ = select.select([r], [], [], 0.1)
print("after a write, select says:", "readable" if ready else "nothing ready")
data = os.read(r, 100)
print(f"read {len(data)} bytes: {data.decode()}")

os.close(w)                                              # (4) with no writers left, a read returns 0 bytes: end of file
print("after the writer closes, read returns", len(os.read(r, 100)), "bytes: end of file")
os.close(r)
