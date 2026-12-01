"""fork() in a program with threads: the child gets only the thread that called fork, and any lock another thread held stays locked."""
import os
import threading

lock = threading.Lock()
holding = threading.Event()
release = threading.Event()


def holder():
    with lock:                                           # (1) a second thread takes the lock and keeps it while fork happens
        holding.set()
        release.wait()


def idle():
    release.wait()


threads = [threading.Thread(target=holder)] + [threading.Thread(target=idle) for _ in range(2)]
for t in threads:
    t.start()
holding.wait()
print("parent before fork:", len(os.listdir("/proc/self/task")), "threads", flush=True)

pid = os.fork()                                          # (2) only the calling thread is copied into the child
if pid == 0:
    print("child after fork:", len(os.listdir("/proc/self/task")), "thread", flush=True)
    if not lock.acquire(blocking=False):                 # (3) the copy of the lock is still held, by a thread that does not exist here
        print("child: the lock is still taken, and no thread in the child can ever release it", flush=True)
    os._exit(0)                                          # (4) a child like this should only call exec or exit
os.waitpid(pid, 0)
print("parent after fork:", len(os.listdir("/proc/self/task")), "threads", flush=True)
release.set()
for t in threads:
    t.join()
