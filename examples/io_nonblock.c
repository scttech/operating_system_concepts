/* Blocking, non-blocking and waiting with select on a pipe: what a program sees when it asks for data that is not there yet. Needs a Unix-like system. */
#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <fcntl.h>
#include <stdio.h>
#include <sys/select.h>
#include <unistd.h>

static int readable(int fd, long usec) {
    fd_set set;
    struct timeval tv = { 0, usec };
    FD_ZERO(&set);
    FD_SET(fd, &set);
    return select(fd + 1, &set, NULL, NULL, &tv) > 0;   /* (3) sleep until the pipe is readable, or the time runs out */
}

int main(void) {
    int fds[2];
    char buf[100];
    if (pipe(fds) != 0) return 1;
    fcntl(fds[0], F_SETFL, fcntl(fds[0], F_GETFL) | O_NONBLOCK);   /* (1) reads on this end now return at once instead of sleeping */

    if (read(fds[0], buf, sizeof buf) < 0 && (errno == EAGAIN || errno == EWOULDBLOCK))   /* (2) no data yet: "try again" rather than waiting */
        printf("non-blocking read on an empty pipe: no data yet (EAGAIN)\n");

    printf("select with a 100 ms timeout: %s\n", readable(fds[0], 100000) ? "readable" : "nothing ready");
    if (write(fds[1], "hello", 5) != 5) return 1;
    printf("after a write, select says: %s\n", readable(fds[0], 100000) ? "readable" : "nothing ready");
    ssize_t n = read(fds[0], buf, sizeof buf);
    printf("read %zd bytes: %.*s\n", n, (int)n, buf);

    close(fds[1]);                                          /* (4) with no writers left, a read returns 0 bytes: end of file */
    printf("after the writer closes, read returns %zd bytes: end of file\n", read(fds[0], buf, sizeof buf));
    close(fds[0]);
    return 0;
}
