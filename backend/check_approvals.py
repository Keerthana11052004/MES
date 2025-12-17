import pymysql
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

try:
    connection = pymysql.connect(**db_config)
    with connection.cursor() as cursor:
        cursor.execute('SELECT id, part_number, image_path FROM approvals')
        results = cursor.fetchall()
        print("Approvals in database:")
        for row in results:
            print(f"ID: {row['id']}, Part: {row['part_number']}, Image Path: {row['image_path']}")
    connection.close()
except Exception as e:
    print(f"Error: {e}")