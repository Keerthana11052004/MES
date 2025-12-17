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

def verify_empty_tables():
    """Verify that lot_printing and lot_individuals tables are empty"""
    print("Verifying that lot_printing and lot_individuals tables are empty...")
    
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check lot_printing table
            cursor.execute("SELECT COUNT(*) as count FROM lot_printing")
            lot_printing_count = cursor.fetchone()[0]
            print(f"Records in lot_printing table: {lot_printing_count}")
            
            # Check lot_individuals table
            cursor.execute("SELECT COUNT(*) as count FROM lot_individuals")
            lot_individuals_count = cursor.fetchone()[0]
            print(f"Records in lot_individuals table: {lot_individuals_count}")
            
            if lot_printing_count == 0 and lot_individuals_count == 0:
                print("✅ Both tables are empty as expected!")
                return True
            else:
                print("❌ Tables still contain data!")
                return False
                
    except Exception as e:
        print(f"Error verifying tables: {e}")
        return False
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    verify_empty_tables()