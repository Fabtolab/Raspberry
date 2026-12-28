import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-key")

    SCHEDULE_HOUR = 6
    SCHEDULE_MINUTE = 0

    ROTATION_SECONDS = 5
    LOW_STOCK_LIMIT = 5

    USE_SAMPLE_DATA = True