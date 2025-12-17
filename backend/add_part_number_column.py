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

def add_part_number_column():
    """Add part_number column to serial_design table"""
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
                AND COLUMN_NAME = 'part_number'
            """, (db_config['database'],))
            
            result = cursor.fetchone()
            column_exists = result[0] if result else 0
            
            if column_exists:
                # If column exists, first update any NULL values to empty strings
                cursor.execute("""
                    UPDATE serial_design 
                    SET part_number = '' 
                    WHERE part_number IS NULL
                """)
                print("Updated existing NULL values to empty strings")
                
                # Then modify the column to be NOT NULL
                cursor.execute("""
                    ALTER TABLE serial_design 
                    MODIFY COLUMN part_number VARCHAR(255) NOT NULL
                """)
                print("Column 'part_number' updated to NOT NULL")
            else:
                # Add the part_number column as NOT NULL with default value
                cursor.execute("""
                    ALTER TABLE serial_design 
                    ADD COLUMN part_number VARCHAR(255) NOT NULL DEFAULT '' AFTER product
                """)
                print("Column 'part_number' added successfully as NOT NULL with default value")
            
        connection.commit()
        connection.close()
        return True
    except Exception as e:
        print(f"Error adding part_number column: {e}")
        return False

if __name__ == '__main__':
    if add_part_number_column():
        print("Migration completed successfully")
    else:
        print("Migration failed")