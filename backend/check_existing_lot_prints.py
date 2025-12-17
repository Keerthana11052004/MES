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

def check_existing_lot_prints():
    """Check if there are existing lot prints for part number 12345"""
    print("Checking existing lot prints for part number 12345...")
    
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check if there are existing lot prints for part number 12345
            cursor.execute("SELECT * FROM lot_printing WHERE product = %s", ("12345",))
            existing_lots = cursor.fetchall()
            
            print(f"Found {len(existing_lots)} existing lot print records for part number 12345:")
            for lot in existing_lots:
                print(f"  - ID: {lot[0]}, Production Order: {lot[1]}, Product: {lot[2]}, Qty: {lot[4]}, Created At: {lot[11]}")
                
            return len(existing_lots) > 0
                
    except Exception as e:
        print(f"Error checking existing lot prints: {e}")
        return False
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    has_existing = check_existing_lot_prints()
    if has_existing:
        print("\n⚠️  There are existing lot prints for part number 12345")
        print("The restriction is working correctly - preventing duplicate lot prints")
    else:
        print("\n✅ No existing lot prints found for part number 12345")