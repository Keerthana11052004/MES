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
        # Clear all data from sequences table
        cursor.execute('DELETE FROM sequences')
        connection.commit()
        print(f"Successfully cleared {cursor.rowcount} rows from sequences table")
    connection.close()
    print("Database connection closed")
except Exception as e:
    print(f"Error: {e}")