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

def clear_lot_data():
    """Clear all data from lot_printing and lot_individuals tables"""
    print("Clearing all data from lot_printing and lot_individuals tables...")
    
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # First, delete all records from lot_individuals (due to foreign key constraint)
            print("Deleting all records from lot_individuals table...")
            cursor.execute("DELETE FROM lot_individuals")
            print(f"Deleted {cursor.rowcount} records from lot_individuals table")
            
            # Then, delete all records from lot_printing
            print("Deleting all records from lot_printing table...")
            cursor.execute("DELETE FROM lot_printing")
            print(f"Deleted {cursor.rowcount} records from lot_printing table")
            
        connection.commit()
        print("All lot data cleared successfully!")
        
    except Exception as e:
        print(f"Error clearing lot data: {e}")
        if connection:
            connection.rollback()
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    clear_lot_data()