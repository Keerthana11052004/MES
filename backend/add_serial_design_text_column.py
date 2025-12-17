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
    'charset': 'utf8mb4'
}

def add_serial_design_text_column():
    """Add serial_design_text column to serial_design table"""
    try:
        # Connect to the database
        connection = pymysql.connect(*db_config)
        
        with connection.cursor() as cursor:
            # Check if the column already exists
            cursor.execute("""
                SELECT COUNT(*) AS column_exists
                FROM INFORMATION_SCHEMA.COLUMNS 
                WHERE TABLE_SCHEMA = %s 
                AND TABLE_NAME = 'serial_design' 
                AND COLUMN_NAME = 'serial_design_text'
            """, (db_config['database'],))
            
            result = cursor.fetchone()
            column_exists = result[0] if result else 0
            
            if column_exists:
                print("Column 'serial_design_text' already exists in serial_design table")
                return True
            
            # Add the serial_design_text column
            cursor.execute("""
                ALTER TABLE serial_design 
                ADD COLUMN serial_design_text TEXT AFTER part_number
            """)
            
            print("Column 'serial_design_text' added successfully to serial_design table")
            
        connection.commit()
        connection.close()
        return True
    except Exception as e:
        print(f"Error adding serial_design_text column: {e}")
        return False

if __name__ == '__main__':
    if add_serial_design_text_column():
        print("Migration completed successfully")
    else:
        print("Migration failed")