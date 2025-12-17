import pymysql
from dotenv import load_dotenv
import os
import json

# Load environment variables
load_dotenv()

try:
    # Create database connection
    connection = pymysql.connect(
        host=os.getenv('DB_HOST', 'localhost'),
        user=os.getenv('DB_USER', 'root'),
        password='Violin@12',
        database=os.getenv('DB_NAME', 'mes'),
        charset='utf8mb4',
        cursorclass=pymysql.cursors.DictCursor
    )
    
    with connection.cursor() as cursor:
        # Check table structure
        cursor.execute("DESCRIBE label_specification")
        result = cursor.fetchall()
        print("label_specification table structure:")
        for row in result:
            print(row)
        
        # Check a sample record
        cursor.execute("SELECT id, elements FROM label_specification LIMIT 1")
        record = cursor.fetchone()
        if record:
            print("\nSample record elements:")
            print("ID:", record['id'])
            if isinstance(record['elements'], str):
                elements = json.loads(record['elements'])
                print("Elements:", elements)
            else:
                print("Elements:", record['elements'])
        else:
            print("\nNo records found")
            
except Exception as e:
    print(f"Error: {e}")
finally:
    if 'connection' in locals():
        connection.close()