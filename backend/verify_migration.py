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

def verify_migration():
    """Verify that the status column has been removed from lot_individuals table"""
    print("Verifying database migration...")
    
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Describe the lot_individuals table to see its structure
            cursor.execute("DESCRIBE lot_individuals")
            columns = cursor.fetchall()
            
            print("Current structure of lot_individuals table:")
            for column in columns:
                field = column[0]  # Field name
                type_ = column[1]  # Field type
                null_ = column[2]  # Nullability
                print(f"  - {field}: {type_} {null_ if null_ == 'YES' else 'NOT NULL'}")
            
            # Check if status column exists
            status_column = None
            for column in columns:
                if column[0] == 'status':  # Field name is the first element
                    status_column = column
                    break
            
            if status_column:
                print("\n❌ Migration failed: Status column still exists")
                return False
            else:
                print("\n✅ Migration successful: Status column has been removed")
                
            # Check some sample data
            cursor.execute("SELECT * FROM lot_individuals LIMIT 5")
            sample_data = cursor.fetchall()
            print(f"\nSample data from lot_individuals table ({len(sample_data)} records):")
            for record in sample_data:
                print(f"  - ID: {record[0]}, Lot Printing ID: {record[1]}, Serial: {record[2]}")
                
        return True
        
    except Exception as e:
        print(f"Error during verification: {e}")
        return False
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    verify_migration()