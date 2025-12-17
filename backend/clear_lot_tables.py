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
        # Clear lot_individuals table first (due to foreign key constraint)
        cursor.execute('DELETE FROM lot_individuals')
        print(f'Deleted {cursor.rowcount} records from lot_individuals table')
        
        # Clear lot_printing table
        cursor.execute('DELETE FROM lot_printing')
        print(f'Deleted {cursor.rowcount} records from lot_printing table')
        
        # Reset auto increment counters
        cursor.execute('ALTER TABLE lot_individuals AUTO_INCREMENT = 1')
        cursor.execute('ALTER TABLE lot_printing AUTO_INCREMENT = 1')
        
        connection.commit()
        print('Successfully cleared all sample data from lot printing tables')
        
except Exception as e:
    print(f"Error: {e}")
    if 'connection' in locals():
        connection.rollback()
finally:
    if 'connection' in locals():
        connection.close()