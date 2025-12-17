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
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

try:
    connection = pymysql.connect(**db_config)
    with connection.cursor() as cursor:
        # First, clear any tables that reference sequences
        # Clear label_specification table first (due to foreign key constraint)
        cursor.execute('DELETE FROM label_specification')
        label_spec_count = cursor.rowcount
        print(f"Deleted {label_spec_count} rows from label_specification table")
        
        # Clear serial_design table (may also reference sequences)
        cursor.execute('DELETE FROM serial_design')
        serial_design_count = cursor.rowcount
        print(f"Deleted {serial_design_count} rows from serial_design table")
        
        # Clear pre_printing table
        cursor.execute('DELETE FROM pre_printing')
        pre_printing_count = cursor.rowcount
        print(f"Deleted {pre_printing_count} rows from pre_printing table")
        
        # Clear approvals table
        cursor.execute('DELETE FROM approvals')
        approvals_count = cursor.rowcount
        print(f"Deleted {approvals_count} rows from approvals table")
        
        # Now we can safely clear sequences table
        cursor.execute('DELETE FROM sequences')
        sequences_count = cursor.rowcount
        print(f"Deleted {sequences_count} rows from sequences table")
        
        connection.commit()
        print("All sequence-related data cleared successfully!")
    connection.close()
    print("Database connection closed")
except Exception as e:
    print(f"Error: {e}")