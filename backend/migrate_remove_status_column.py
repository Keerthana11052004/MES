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

def get_db_connection():
    """Create a database connection"""
    return pymysql.connect(**db_config)

def migrate_database():
    """Remove the status column from lot_individuals table"""
    print("Starting database migration to remove status column from lot_individuals table...")
    
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check if the status column exists
            cursor.execute("""
                SELECT COLUMN_NAME 
                FROM INFORMATION_SCHEMA.COLUMNS 
                WHERE TABLE_SCHEMA = %s 
                AND TABLE_NAME = 'lot_individuals' 
                AND COLUMN_NAME = 'status'
            """, (db_config['database'],))
            
            result = cursor.fetchone()
            if result:
                print("Status column found. Removing it...")
                # Remove the status column
                cursor.execute("ALTER TABLE lot_individuals DROP COLUMN status")
                print("Status column removed successfully!")
            else:
                print("Status column not found. Nothing to do.")
            
        connection.commit()
        print("Database migration completed successfully!")
        
    except Exception as e:
        print(f"Error during migration: {e}")
        if connection:
            connection.rollback()
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    migrate_database()