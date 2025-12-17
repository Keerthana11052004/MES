import pymysql
from dotenv import load_dotenv
import os
import json
import sys
sys.path.append('backend/controllers')
from zpl_controller import json_to_zpl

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
        # Check a sample record with objects format
        cursor.execute("SELECT * FROM label_specification WHERE id = 18")
        record = cursor.fetchone()
        if record:
            print("Sample record with objects format:")
            print("ID:", record['id'])
            print("Label width:", record['label_width'])
            print("Label height:", record['label_height'])
            
            # Parse elements properly
            if isinstance(record['elements'], str):
                record['elements'] = json.loads(record['elements'])
                
            print("\nElements type:", type(record['elements']))
            print("Elements content:", record['elements'])
            
            # Test ZPL conversion
            print("\nTesting ZPL conversion...")
            zpl_output = json_to_zpl(record)
            print("Generated ZPL:")
            print(zpl_output)
        else:
            print("\nNo record with ID 18 found")
            
except Exception as e:
    print(f"Error: {e}")
    import traceback
    traceback.print_exc()
finally:
    if 'connection' in locals():
        connection.close()