import logging
import sys
import os
from logging.handlers import RotatingFileHandler

# Create logs directory if it doesn't exist
log_dir = "logs"
if not os.path.exists(log_dir):
    os.makedirs(log_dir)

log_format = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"

logging.basicConfig(
    level=logging.INFO,
    format=log_format,
    handlers=[
        logging.StreamHandler(sys.stdout),
        RotatingFileHandler(os.path.join(log_dir, "fraud_platform.log"), maxBytes=10485760, backupCount=5)
    ]
)

logger = logging.getLogger("fraud_platform")
logger.setLevel(logging.INFO)
