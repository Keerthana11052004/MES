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
        cursor.execute("UPDATE counters SET last_reset_date = '2025-11-01' WHERE sequence_id = 12")
        connection.commit()
        print("Updated counter reset date to November 2025")
    connection.close()
    
    # Now generate a new serial number to test reset
    import requests
    response = requests.get("http://localhost:5000/api/generate-serial-number/12?part_number=12345")
    data = response.json()
    print(f"Generated serial number: {data['serial_number']}")
    print(f"Expected to reset to starting number (5) if monthly trigger works correctly")
except Exception as e:
    print(f"Error: {e}")