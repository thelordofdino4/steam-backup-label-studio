"""Observe only the identified hosted app, its WebView children and its main window."""
import ctypes
from ctypes import wintypes
import json, os, pathlib, sys, threading, time
import psutil

pid, window, executable, output = sys.argv[1:]
app = psutil.Process(int(pid))
assert os.path.samefile(app.exe(), executable)
hwnd = int(window, 0)
owner = wintypes.DWORD()
user = ctypes.WinDLL('user32', use_last_error=True)
user.GetWindowThreadProcessId(wintypes.HWND(hwnd), ctypes.byref(owner))
assert owner.value == app.pid
probe = user.SendMessageTimeoutW
probe.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM, wintypes.UINT, wintypes.UINT, ctypes.POINTER(ctypes.c_size_t)]
probe.restype = wintypes.LPARAM
clock = lambda: time.time_ns()/1e6
root = pathlib.Path(output)
stop = threading.Event()
def pings():
    with (root/'ping.jsonl').open('x', buffering=1) as file:
        while not stop.is_set():
            start = clock()
            reply = ctypes.c_size_t()
            ok = probe(hwnd, 0, 0, 0, 2, 3000, ctypes.byref(reply))
            file.write(json.dumps([start, clock(), bool(ok)])+'\n')
            stop.wait(0.012)
thread = threading.Thread(target=pings)
thread.start()
try:
    with (root/'memory.jsonl').open('x', buffering=1) as file:
        while not (root/'stop').exists() and app.is_running():
            family = [app]+[p for p in app.children(recursive=True) if p.name().lower()=='msedgewebview2.exe']
            if len(family) >= 2:
                try:
                    sizes=[p.memory_info().private for p in family]
                    file.write(json.dumps([clock(),len(family),sum(sizes)])+'\n')
                except (psutil.NoSuchProcess,psutil.AccessDenied): pass
            time.sleep(0.035)
finally:
    stop.set()
    thread.join()
