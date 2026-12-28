"""Tests for cross-platform file locking and Windows-standard default paths."""

from __future__ import annotations

from pathlib import Path

import pytest

from chavanni.core.config import _default_config_dir, _default_data_dir
from chavanni.core.file_lock import lock_file, unlock_file


def test_exclusive_lock_blocks_second_handle(tmp_path: Path) -> None:
    lock_path = tmp_path / "test.lock"
    with lock_path.open("a+b") as fh1, lock_path.open("a+b") as fh2:
        lock_file(fh1.fileno(), exclusive=True, blocking=False)
        with pytest.raises(BlockingIOError):
            lock_file(fh2.fileno(), exclusive=True, blocking=False)
        unlock_file(fh1.fileno())
        lock_file(fh2.fileno(), exclusive=True, blocking=False)
        unlock_file(fh2.fileno())


def test_shared_locks_allow_multiple_readers(tmp_path: Path) -> None:
    lock_path = tmp_path / "shared.lock"
    with lock_path.open("a+b") as fh1, lock_path.open("a+b") as fh2:
        lock_file(fh1.fileno(), exclusive=False, blocking=False)
        lock_file(fh2.fileno(), exclusive=False, blocking=False)
        unlock_file(fh1.fileno())
        unlock_file(fh2.fileno())


def test_windows_default_dirs(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    local = tmp_path / "Local"
    roaming = tmp_path / "Roaming"
    monkeypatch.setenv("LOCALAPPDATA", str(local))
    monkeypatch.setenv("APPDATA", str(roaming))

    assert _default_data_dir(windows=True) == local / "Chavanni"
    assert _default_config_dir(windows=True) == roaming / "Chavanni"
