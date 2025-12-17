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

def init_database():
    """Initialize the database with all required tables"""
    connection = None
    try:
        # Connect without specifying database first
        config_without_db = db_config.copy()
        db_name = config_without_db.pop('database')
        
        connection = pymysql.connect(**config_without_db)
        with connection.cursor() as cursor:
            # Create database if it doesn't exist
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS {db_name}")
            cursor.execute(f"USE {db_name}")
            
            # Create users table with role column
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    username VARCHAR(50) UNIQUE NOT NULL,
                    password VARCHAR(255) NOT NULL,
                    email VARCHAR(100),
                    role ENUM('admin', 'quality', 'user') DEFAULT 'user',
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Create a default quality user if it doesn't exist
            cursor.execute("""
                INSERT IGNORE INTO users (username, password, email, role) 
                VALUES ('quality', '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8', 'quality@example.com', 'quality')
            """)
            
            # Create sequences table for storing sequence definitions
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS sequences (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    starting_number INT NOT NULL,
                    continuous BOOLEAN NOT NULL DEFAULT FALSE,
                    monthly BOOLEAN NOT NULL DEFAULT FALSE,
                    weekly BOOLEAN NOT NULL DEFAULT FALSE,
                    name VARCHAR(100) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            # Create serial_design table for linking part numbers to sequences
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS serial_design (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    product VARCHAR(100),
                    part_number VARCHAR(50) NOT NULL,
                    serial_design_text VARCHAR(255),
                    label_format VARCHAR(50) NOT NULL,
                    sequence_id INT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (sequence_id) REFERENCES sequences(id)
                )
            """)
            
            # Create label_specification table for storing label designs
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS label_specification (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    sequence_id INT NOT NULL,
                    label_design_text VARCHAR(255),
                    label_width DECIMAL(5,2) NOT NULL,
                    label_height DECIMAL(5,2) NOT NULL,
                    barcode_format VARCHAR(50) NOT NULL,
                    elements JSON NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (sequence_id) REFERENCES sequences(id)
                )
            """)

            # Create approvals table for storing sample print approvals
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS approvals (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    part_number VARCHAR(50) NOT NULL,
                    product_name VARCHAR(100) NOT NULL,
                    label_text VARCHAR(255),
                    production_order VARCHAR(50),
                    quantity INT NOT NULL,
                    starting_number VARCHAR(50),
                    ending_number VARCHAR(50),
                    image_path VARCHAR(255),
                    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
                    rejection_reason TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    approved_at TIMESTAMP NULL,
                    approved_by VARCHAR(50) NULL
                )
            """)
            
            # Rename pre_printing table to lot_printing and create lot_individuals table
            # First check if pre_printing table exists
            cursor.execute("""
                SELECT COUNT(*) 
                FROM information_schema.tables 
                WHERE table_schema = %s AND table_name = 'pre_printing'
            """, (db_name,))
            
            result = cursor.fetchone()
            pre_printing_exists = result[0] > 0
            
            if pre_printing_exists:
                # Check if lot_printing table exists
                cursor.execute("""
                    SELECT COUNT(*) 
                    FROM information_schema.tables 
                    WHERE table_schema = %s AND table_name = 'lot_printing'
                """, (db_name,))
                
                result = cursor.fetchone()
                lot_printing_exists = result[0] > 0
                
                # If lot_printing doesn't exist, rename pre_printing to lot_printing
                if not lot_printing_exists:
                    cursor.execute("RENAME TABLE pre_printing TO lot_printing")
                    
                    # Add the new columns to the renamed table
                    try:
                        cursor.execute("ALTER TABLE lot_printing ADD COLUMN week_code VARCHAR(10)")
                    except:
                        pass  # Column might already exist
                    
                    try:
                        cursor.execute("ALTER TABLE lot_printing ADD COLUMN month_code VARCHAR(10)")
                    except:
                        pass  # Column might already exist
                        
                    try:
                        cursor.execute("ALTER TABLE lot_printing ADD COLUMN starting_number INT")
                    except:
                        pass  # Column might already exist
                        
                    try:
                        cursor.execute("ALTER TABLE lot_printing ADD COLUMN ending_number INT")
                    except:
                        pass  # Column might already exist
                        
                    try:
                        cursor.execute("ALTER TABLE lot_printing ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP")
                    except:
                        pass  # Column might already exist
            
            # Create lot_printing table if it doesn't exist
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS lot_printing (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    production_order VARCHAR(50) NOT NULL,
                    product VARCHAR(100) NOT NULL,
                    product_name VARCHAR(100) NOT NULL,
                    qty INT NOT NULL,
                    label_name VARCHAR(255),
                    sequence_id INT NOT NULL,
                    week_code VARCHAR(10),
                    month_code VARCHAR(10),
                    starting_number INT,
                    ending_number INT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    FOREIGN KEY (sequence_id) REFERENCES sequences(id)
                )
            """)
            
            # Create lot_individuals table for storing individual label data
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS lot_individuals (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    lot_printing_id INT NOT NULL,
                    serial_number VARCHAR(100) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    printed_at TIMESTAMP NULL,
                    FOREIGN KEY (lot_printing_id) REFERENCES lot_printing(id) ON DELETE CASCADE
                )
            """)
            
            # Create reprint_requests table for storing reprint requests
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS reprint_requests (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    part_number VARCHAR(50) NOT NULL,
                    product_name VARCHAR(100) NOT NULL,
                    reason TEXT NOT NULL,
                    selected_labels JSON NOT NULL,
                    status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
                    rejection_reason TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    approved_at TIMESTAMP NULL,
                    approved_by VARCHAR(50) NULL
                )
            """)

            # Create reprint_individuals table for storing individual reprint label data
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS reprint_individuals (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    reprint_request_id INT NOT NULL,
                    serial_number VARCHAR(100) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    printed_at TIMESTAMP NULL,
                    FOREIGN KEY (reprint_request_id) REFERENCES reprint_requests(id) ON DELETE CASCADE
                )
            """)

            # Drop the part_number_counters table since we're using the sequences table instead
            cursor.execute("DROP TABLE IF EXISTS part_number_counters")
            
            # Drop the counters table as it's not needed
            cursor.execute("DROP TABLE IF EXISTS counters")
            
            # Insert some test sequences if the table is empty
            cursor.execute("SELECT COUNT(*) as count FROM sequences")
            result = cursor.fetchone()
            if result[0] == 0:
                # Insert test sequences
                test_sequences = [
                    (1, 1000, True, False, False, 'Default Continuous Sequence'),
                    (2, 2000, False, True, False, 'Default Monthly Sequence'),
                    (3, 3000, False, False, True, 'Default Weekly Sequence')
                ]
                
                cursor.executemany("""
                    INSERT INTO sequences (id, starting_number, continuous, monthly, weekly, name)
                    VALUES (%s, %s, %s, %s, %s, %s)
                """, test_sequences)
                
                print("Inserted test sequences")

        connection.commit()
        print("Database initialized successfully!")
        
    except Exception as e:
        print(f"Error initializing database: {e}")
        if connection:
            connection.rollback()
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    init_database()