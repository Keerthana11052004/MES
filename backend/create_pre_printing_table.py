import pymysql
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', 'Violin@12'),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

try:
    connection = pymysql.connect(**db_config)
    
    # Show existing tables
    with connection.cursor() as cursor:
        cursor.execute('SHOW TABLES')
        tables = cursor.fetchall()
        print("Existing tables:")
        for table in tables:
            print(f"  {list(table.values())[0]}")
    
    # Create the pre_printing table
    create_table_sql = """
    CREATE TABLE IF NOT EXISTS pre_printing (
        id INT AUTO_INCREMENT PRIMARY KEY,
        production_order VARCHAR(255) NOT NULL,
        product VARCHAR(255),
        product_name VARCHAR(255),
        qty INT,
        label_name VARCHAR(255),
        sequence_id INT,
        week_code VARCHAR(10),
        month_code VARCHAR(10),
        starting_number INT,
        ending_number INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
    """
    
    with connection.cursor() as cursor:
        cursor.execute(create_table_sql)
        print("\nTable 'pre_printing' created successfully!")
        
        # Describe the table to verify its structure
        cursor.execute('DESCRIBE pre_printing')
        columns = cursor.fetchall()
        print("\nTable structure:")
        for column in columns:
            print(f"  {column['Field']}: {column['Type']} ({'NULL' if column['Null'] == 'YES' else 'NOT NULL'})")
    
    connection.commit()
    connection.close()
    
except Exception as e:
    print(f"Error: {e}")