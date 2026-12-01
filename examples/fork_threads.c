/* fork() in a program with threads: the child gets only the thread that called fork, and any lock another thread held stays locked.
 * Needs Linux (it counts threads in /proc). Compile with -pthread. */
#define _GNU_SOURCE
#include <dirent.h>
#include <pthread.h>
#include <stdio.h>
#include <sys/wait.h>
#include <unistd.h>

static pthread_mutex_t lock = PTHREAD_MUTEX_INITIALIZER;
static pthread_mutex_t m = PTHREAD_MUTEX_INITIALIZER;
static pthread_cond_t cv = PTHREAD_COND_INITIALIZER;
static int holding = 0, release_all = 0;

static int count_threads(void) {
    int n = 0;
    DIR *d = opendir("/proc/self/task");
    for (struct dirent *e; d && (e = readdir(d));) if (e->d_name[0] != '.') n++;
    if (d) closedir(d);
    return n;
}

static void wait_for_release(void) {
    pthread_mutex_lock(&m);
    while (!release_all) pthread_cond_wait(&cv, &m);
    pthread_mutex_unlock(&m);
}

static void *holder(void *arg) {
    (void)arg;
    pthread_mutex_lock(&lock);                       /* (1) a second thread takes the lock and keeps it while fork happens */
    pthread_mutex_lock(&m); holding = 1; pthread_cond_broadcast(&cv); pthread_mutex_unlock(&m);
    wait_for_release();
    pthread_mutex_unlock(&lock);
    return NULL;
}

static void *idle(void *arg) { (void)arg; wait_for_release(); return NULL; }

int main(void) {
    pthread_t t[3];
    pthread_create(&t[0], NULL, holder, NULL);
    pthread_create(&t[1], NULL, idle, NULL);
    pthread_create(&t[2], NULL, idle, NULL);
    pthread_mutex_lock(&m);
    while (!holding) pthread_cond_wait(&cv, &m);
    pthread_mutex_unlock(&m);
    printf("parent before fork: %d threads\n", count_threads());
    fflush(stdout);

    pid_t pid = fork();                              /* (2) only the calling thread is copied into the child */
    if (pid == 0) {
        printf("child after fork: %d thread\n", count_threads());
        if (pthread_mutex_trylock(&lock) != 0)       /* (3) the copy of the lock is still held, by a thread that does not exist here */
            printf("child: the lock is still taken, and no thread in the child can ever release it\n");
        fflush(stdout);
        _exit(0);                                    /* (4) a child like this should only call exec or exit */
    }
    waitpid(pid, NULL, 0);
    printf("parent after fork: %d threads\n", count_threads());
    pthread_mutex_lock(&m); release_all = 1; pthread_cond_broadcast(&cv); pthread_mutex_unlock(&m);
    for (int i = 0; i < 3; i++) pthread_join(t[i], NULL);
    return 0;
}
