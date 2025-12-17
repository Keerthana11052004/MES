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
        # Check all records
        cursor.execute("SELECT * FROM label_specification")
        records = cursor.fetchall()
        for record in records:
            print(f"Record ID: {record['id']}")
            # Parse elements properly
            if isinstance(record['elements'], str):
                elements = json.loads(record['elements'])
            else:
                elements = record['elements']
                
            print(f"Elements type: {type(elements)}")
            print(f"Elements: {elements}")
            
            # Check if elements is a list
            if isinstance(elements, list):
                for i, element in enumerate(elements):
                    print(f"Element {i} type: {type(element)}")
                    if isinstance(element, dict):
                        print(f"Element {i} content: {element}")
                        if element.get('type') == 'sequenceNumber':
                            print('Found sequenceNumber element in record ID:', record['id'])
                            print('Element:', element)
                            print('Font size:', element.get('fontSize', 'not set'))
                            print('Font color:', element.get('fontColor', 'not set'))
                            print('---')
                    else:
                        print(f"Element {i} is not a dict: {element}")
            else:
                print("Elements is not a list")
            print("====================")
            
except Exception as e:
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
finally:
    if 'connection' in locals():
        connection.close()