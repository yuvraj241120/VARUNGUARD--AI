"""Start VARUNGUARD AI and open it in Google Chrome automatically.
Usage:  py run.py"""
import os
import threading
import webbrowser

import uvicorn

URL = "http://127.0.0.1:8000"
CHROME_PATHS = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
]


def open_chrome():
    for p in CHROME_PATHS:
        if os.path.exists(p):
            webbrowser.register("chrome", None, webbrowser.BackgroundBrowser(p))
            webbrowser.get("chrome").open(URL)
            return
    webbrowser.open(URL)  # Chrome not found -> default browser


if __name__ == "__main__":
    threading.Timer(3, open_chrome).start()   # wait for the server/model to start
    print(f"\n  VARUNGUARD AI  ->  {URL}\n")
    uvicorn.run("backend.main:app", host="127.0.0.1", port=8000, reload=True)
