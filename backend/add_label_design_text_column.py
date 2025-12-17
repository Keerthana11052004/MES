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

def add_label_design_text_column():
    """Add label_design_text column to label_specification table"""
    try:
        # Connect to the database
        connection = pymysql.connect(*db_config)
        
        with connection.cursor() as cursor:
            # Check if the column already exists
            cursor.execute("""
                SELECT COUNT(*) AS column_exists
                FROM INFORMATION_SCHEMA.COLUMNS 
                WHERE TABLE_SCHEMA = %s 
                AND TABLE_NAME = 'label_specification' 
                AND COLUMN_NAME = 'label_design_text'
            """, (db_config['database'],))
            
            result = cursor.fetchone()
            column_exists = result[0] if result else 0
            
            if column_exists:
                print("Column 'label_design_text' already exists in label_specification table")
                return True
            
            # Add the label_design_text column
            cursor.execute("""
                ALTER TABLE label_specification 
                ADD COLUMN label_design_text VARCHAR(255) AFTER sequence_id
            """)
            
            print("Column 'label_design_text' added successfully to label_specification table")
            
        connection.commit()
        connection.close()
        return True
    except Exception as e:
        print(f"Error adding label_design_text column: {e}")
        return False

if __name__ == '__main__':
    if add_label_design_text_column():
        print("Migration completed successfully")
    else:
        print("Migration failed")