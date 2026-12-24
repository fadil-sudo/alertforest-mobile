"""Logger loguru sesuai template wahyudesu."""
import sys

from loguru import logger

logger.remove()
logger.add(sys.stdout, format='{time:YYYY-MM-DD HH:mm:ss} | {level} | {message}')
