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
    'database': os.getenv('DB_NAME', 'mes')
}

try:
    # Connect to MySQL server (without specifying database first)
    connection = pymysql.connect(
        host=db_config['host'],
        user=db_config['user'],
        password=db_config['password']
    )
    
    with connection.cursor(pymysql.cursors.DictCursor) as cursor:
        # Check if database exists
        cursor.execute("SHOW DATABASES LIKE %s", (db_config['database'],))
        db_exists = cursor.fetchone()
        
        if not db_exists:
            print(f"Database '{db_config['database']}' does not exist")
        else:
            print(f"Database '{db_config['database']}' exists")
            
            # Use the database
            cursor.execute(f"USE {db_config['database']}")
            
            # Check if sequences table exists
            cursor.execute("SHOW TABLES LIKE 'sequences'")
            table_exists = cursor.fetchone()
            
            if not table_exists:
                print("Sequences table does not exist")
            else:
                print("Sequences table exists")
                
                # Show table structure
                cursor.execute("DESCRIBE sequences")
                columns = cursor.fetchall()
                print("\nTable structure:")
                for column in columns:
                    print(f"  {column['Field']}: {column['Type']}")
                
                # Count existing records
                cursor.execute("SELECT COUNT(*) as count FROM sequences")
                count = cursor.fetchone()
                print(f"\nNumber of sequences in table: {count['count']}")
                
    connection.close()
except Exception as e:
    print(f"Error: {e}")