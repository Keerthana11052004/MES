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
        # Check sequences
        cursor.execute('SELECT * FROM sequences')
        sequences = cursor.fetchall()
        print('Sequences:')
        for seq in sequences:
            print(f'  - {seq}')
            
        # Check if lot_printing table exists
        cursor.execute('DESCRIBE lot_printing')
        columns = cursor.fetchall()
        print('\nlot_printing table structure:')
        for col in columns:
            print(f'  - {col[0]}: {col[1]} {col[2] if col[2] else ""} {"PRIMARY KEY" if col[3] == "PRI" else ""} {"AUTO_INCREMENT" if col[5] == "auto_increment" else ""}')
            
except Exception as e:
    print(f"Error: {e}")
finally:
    if 'connection' in locals():
        connection.close()