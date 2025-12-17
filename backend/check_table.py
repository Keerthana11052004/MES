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
        cursor.execute('DESCRIBE pre_printing')
        columns = cursor.fetchall()
        print("Current pre_printing table structure:")
        for column in columns:
            print(f"  {column['Field']}: {column['Type']}")
    
    connection.close()
    
except Exception as e:
    print(f"Error: {e}")