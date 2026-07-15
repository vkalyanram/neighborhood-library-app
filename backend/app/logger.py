"""
Centralised logging configuration for the Neighborhood Library API.

Usage:
    from app.logger import get_logger
    logger = get_logger(__name__)
    logger.info("something happened")
"""

import logging
import sys


def configure_logging(level: str = "INFO") -> None:
    """Call once at application startup (from main.py lifespan)."""
    log_format = "%(asctime)s | %(levelname)-8s | %(name)s | %(message)s"
    date_format = "%Y-%m-%d %H:%M:%S"

    logging.basicConfig(
        level=getattr(logging, level.upper(), logging.INFO),
        format=log_format,
        datefmt=date_format,
        stream=sys.stdout,
        force=True,
    )

    # Silence noisy third-party loggers
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)


def get_logger(name: str) -> logging.Logger:
    """Return a named logger. Pass __name__ from each module."""
    return logging.getLogger(name)
