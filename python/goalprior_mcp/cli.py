"""Backward-compatible CLI entrypoint forwarding to ``goalprior.cli:main``."""

from __future__ import annotations

from goalprior.cli import main

__all__ = ["main"]

if __name__ == "__main__":
    main()
