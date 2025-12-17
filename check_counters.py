import pymysql
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', 'Violin@12'),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

try:
    connection = pymysql.connect(**db_config)
    with connection.cursor() as cursor:
        cursor.execute("SELECT * FROM counters")
        counters = cursor.fetchall()
        print("Current counters:")
        for counter in counters:
            print(f"  Sequence ID: {counter['sequence_id']}, Counter Value: {counter['counter_value']}, Last Reset: {counter['last_reset_date']}")
    connection.close()
except Exception as e:
    print(f"Error: {e}")