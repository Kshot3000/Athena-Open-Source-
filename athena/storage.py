"""Shared interprocess locks for Athena's local persistent stores.

Lock files remain in place intentionally: unlinking a released lock file
could allow different processes to lock different inodes. This protects
cooperating processes on a shared local filesystem only; it is not a
distributed lock for concurrent GitHub commits.
"""
from __future__ import annotations

import os
import threading
from contextlib import contextmanager
from pathlib import Path

# In-process per-path lock, layered over the OS lock below.
#
# ``msvcrt.locking`` (the Windows byte-range lock) cannot serialize several
# threads of ONE process: a second thread's lock request on the same range
# fails (``OSError`` errno 36, "resource deadlock avoided") instead of
# blocking, so ``tests/test_council_concurrency.py`` is red on Windows while
# green on POSIX (where ``flock`` is per open-file-description and blocks).
# A Python-level reentrant lock per path serializes in-process writers; the
# OS lock below still provides cross-process exclusion (the separate-process
# test), which is unchanged.


_thread_locks: dict[str, threading.RLock] = {}
_thread_locks_guard = threading.Lock()


def _thread_lock_for(lock_path: Path) -> threading.RLock:
    """One reentrant lock per lock path, shared by this process's threads."""
    key = str(lock_path)
    with _thread_locks_guard:
        lock = _thread_locks.get(key)
        if lock is None:
            lock = threading.RLock()
            _thread_locks[key] = lock
        return lock


@contextmanager
def _file_lock(path: Path):
    """Interprocess lock for one local file, on Windows and POSIX.

    Keep the separate lock file: deleting it on release would let another
    process lock a different inode and defeat mutual exclusion. Works when
    cooperating agents share a local filesystem; git pushes require their
    own branch/merge coordination.
    """
    lock_path = path.with_name(path.name + ".athena.lock")
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    # Serialize in-process threads (the OS byte-range lock below cannot do
    # this on Windows), then keep the OS lock for cross-process exclusion.
    thread_lock = _thread_lock_for(lock_path)
    thread_lock.acquire()
    try:
        with lock_path.open("a+b") as handle:
            # Windows byte-range locking requires a real first byte.
            handle.seek(0, os.SEEK_END)
            if handle.tell() == 0:
                handle.write(b"\0")
                handle.flush()
            handle.seek(0)
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(handle.fileno(), msvcrt.LK_LOCK, 1)
                try:
                    yield
                finally:
                    handle.seek(0)
                    msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
            else:
                import fcntl
                fcntl.flock(handle.fileno(), fcntl.LOCK_EX)
                try:
                    yield
                finally:
                    fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
    finally:
        thread_lock.release()

