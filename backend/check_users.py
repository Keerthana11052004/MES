import pymysql
import os
from dotenv import load_dotenv
import hashlib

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
    
    with connection.cursor() as cursor:
        # Check if users table exists
        cursor.execute("SHOW TABLES LIKE 'users'")
        table_exists = cursor.fetchone()
        
        if table_exists:
            # Check existing users
            cursor.execute("SELECT * FROM users")
            users = cursor.fetchall()
            print("Existing users:")
            for user in users:
                print(f"  ID: {user['id']}, Username: {user['username']}, Email: {user['email']}")
            
            # Check if default admin user exists
            cursor.execute("SELECT * FROM users WHERE username = 'admin'")
            admin_user = cursor.fetchone()
            
            if not admin_user:
                print("Default admin user not found. Creating...")
                # Create default admin user
                password_hash = hashlib.sha256('admin123'.encode()).hexdigest()
                cursor.execute(
                    "INSERT INTO users (username, password, email) VALUES (%s, %s, %s)",
                    ('admin', password_hash, 'admin@example.com')
                )
                connection.commit()
                print("Default admin user created successfully!")
            else:
                print("Default admin user already exists.")
        else:
            print("Users table does not exist.")
    
    connection.close()
    
except Exception as e:
    print(f"Error: {e}")