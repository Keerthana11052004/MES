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
        # Check if label_specification table exists
        cursor.execute("SHOW TABLES LIKE 'label_specification'")
        table_exists = cursor.fetchone()
        
        if table_exists:
            # Check existing label specifications
            cursor.execute("SELECT * FROM label_specification")
            label_specs = cursor.fetchall()
            print("Existing label specifications:")
            for spec in label_specs:
                print(f"  ID: {spec['id']}, Sequence ID: {spec['sequence_id']}, Width: {spec['label_width']}, Height: {spec['label_height']}")
            
            if not label_specs:
                print("No label specifications found in the database.")
        else:
            print("Label specification table does not exist.")
    
    connection.close()
    
except Exception as e:
    print(f"Error: {e}")