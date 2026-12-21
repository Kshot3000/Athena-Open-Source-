"""Check the current Windows session for the self-improvement start condition.

Exit 0 when idle for ten minutes, 1 when active, or 2 when the check is
unavailable. Only exit 0 allows the caller to start a scheduled cycle.
"""
from __future__ import annotations

import ctypes
from ctypes import wintypes
import os
import sys

MINIMUM_IDLE_MS = 10 * 60 * 1000
TICK_PERIOD = 1 << 32


class LastInputInfo(ctypes.Structure):
    _fields_ = [("cbSize", wintypes.UINT), ("dwTime", wintypes.DWORD)]


def idle_milliseconds(now: int, last_input: int) -> int:
    # Windows records the last input as a 32-bit tick, even with 64-bit uptime.
    elapsed = (now - last_input) % TICK_PERIOD
    if elapsed >= TICK_PERIOD // 2:
        raise ValueError("Windows returned an ambiguous input timestamp")
    return elapsed


def session_idle_milliseconds() -> int:
    if sys.platform != "win32":
        raise OSError("Windows desktop session required")
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    session_id = wintypes.DWORD()
    kernel.ProcessIdToSessionId.argtypes = (wintypes.DWORD, ctypes.POINTER(wintypes.DWORD))
    kernel.ProcessIdToSessionId.restype = wintypes.BOOL
    if not kernel.ProcessIdToSessionId(os.getpid(), ctypes.byref(session_id)) or session_id.value == 0:
        raise OSError("Interactive Windows session required")

    user = ctypes.WinDLL("user32", use_last_error=True)
    user.GetLastInputInfo.argtypes = (ctypes.POINTER(LastInputInfo),)
    user.GetLastInputInfo.restype = wintypes.BOOL
    last_input = LastInputInfo(ctypes.sizeof(LastInputInfo))
    if not user.GetLastInputInfo(ctypes.byref(last_input)):
        raise OSError("Windows could not read the last input time")
    kernel.GetTickCount64.argtypes = ()
    kernel.GetTickCount64.restype = ctypes.c_ulonglong
    return idle_milliseconds(kernel.GetTickCount64(), last_input.dwTime)


def main() -> int:
    try:
        elapsed = session_idle_milliseconds()
    except (OSError, ValueError) as exc:
        print(f"Idle check unavailable: {exc}", file=sys.stderr)
        return 2
    return 0 if elapsed >= MINIMUM_IDLE_MS else 1


if __name__ == "__main__":
    raise SystemExit(main())
