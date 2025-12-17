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

def migrate_approvals_table():
    """Migrate the approvals table to add rejection_reason column"""
    connection = None
    try:
        # Connect to the database
        connection = pymysql.connect(**db_config)
        with connection.cursor() as cursor:
            # Add rejection_reason column to approvals table if it doesn't exist
            try:
                cursor.execute("ALTER TABLE approvals ADD COLUMN rejection_reason TEXT")
                print("Added rejection_reason column to approvals table")
            except Exception as e:
                if "Duplicate column name" in str(e):
                    print("Rejection_reason column already exists in approvals table")
                else:
                    print(f"Error adding rejection_reason column: {e}")
            
        connection.commit()
        print("Approvals table migration completed successfully!")
        
    except Exception as e:
        print(f"Error migrating approvals table: {e}")
        if connection:
            connection.rollback()
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    migrate_approvals_table()