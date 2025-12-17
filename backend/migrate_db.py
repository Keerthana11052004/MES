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

def migrate_database():
    """Migrate the database schema"""
    connection = None
    try:
        # Connect to the database
        connection = pymysql.connect(**db_config)
        with connection.cursor() as cursor:
            # Add role column to users table if it doesn't exist
            try:
                cursor.execute("ALTER TABLE users ADD COLUMN role ENUM('admin', 'quality', 'user') DEFAULT 'user'")
                print("Added role column to users table")
            except Exception as e:
                if "Duplicate column name" in str(e):
                    print("Role column already exists in users table")
                else:
                    print(f"Error adding role column: {e}")
            
            # Update existing users to have admin role (assuming they were admins)
            try:
                cursor.execute("UPDATE users SET role = 'admin' WHERE role = 'user' OR role IS NULL")
                print("Updated existing users to admin role")
            except Exception as e:
                print(f"Error updating existing users: {e}")
            
            # Create a default quality user if it doesn't exist
            try:
                cursor.execute("""
                    INSERT IGNORE INTO users (username, password, email, role) 
                    VALUES ('quality', '5e884898da28047151d0e56f8dc6292773603d0d6aabbdd62a11ef721d1542d8', 'quality@example.com', 'quality')
                """)
                print("Created default quality user")
            except Exception as e:
                print(f"Error creating quality user: {e}")
            
        connection.commit()
        print("Database migration completed successfully!")
        
    except Exception as e:
        print(f"Error migrating database: {e}")
        if connection:
            connection.rollback()
    finally:
        if connection:
            connection.close()

if __name__ == "__main__":
    migrate_database()