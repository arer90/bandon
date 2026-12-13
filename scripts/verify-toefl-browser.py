"""Compatibility entry point for the current TOEFL Studio browser checks."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name('verify-studio-v3-browser.py')), run_name='__main__')
