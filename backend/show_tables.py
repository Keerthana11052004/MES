import pymysql
from dotenv import load_dotenv
import os

# Load environment variables
load_dotenv()

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4'
}

try:
    # Connect to database
    connection = pymysql.connect(**db_config)
    
    with connection.cursor() as cursor:
        # Show all tables
        cursor.execute('SHOW TABLES')
        tables = cursor.fetchall()
        print('Tables in database:')
        for table in tables:
            print(f'  - {table[0]}')
        
        # Describe pre_printing table
        cursor.execute('DESCRIBE pre_printing')
        columns = cursor.fetchall()
        print('\npre_printing table structure:')
        for col in columns:
            print(f'  - {col[0]}: {col[1]} {col[2] if col[2] else ""} {"PRIMARY KEY" if col[3] == "PRI" else ""} {"AUTO_INCREMENT" if col[5] == "auto_increment" else ""}')
            
except Exception as e:
    print(f"Error: {e}")
finally:
    if 'connection' in locals():
        connection.close()