import pymysql
import os
from dotenv import load_dotenv
import hashlib
from datetime import datetime

# Load environment variables
load_dotenv()

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes')
}

def create_default_user():
    """Create a default user for testing"""
    try:
        # Connect to MySQL server
        connection = pymysql.connect(
            host=db_config['host'],
            user=db_config['user'],
            password=db_config['password'] or ''
        )
        
        with connection.cursor() as cursor:
            # Use the database
            cursor.execute(f"USE {db_config['database']}")
            
            # Check if default user already exists
            cursor.execute("SELECT * FROM users WHERE username = %s", ('admin',))
            existing_user = cursor.fetchone()
            
            if existing_user:
                print("Default user 'admin' already exists")
                connection.close()
                return
            
            # Hash the default password
            default_password = 'admin123'
            hashed_password = hashlib.sha256(default_password.encode()).hexdigest()
            
            # Create default user
            cursor.execute(
                "INSERT INTO users (username, password, email, created_at) VALUES (%s, %s, %s, %s)",
                ('admin', hashed_password, 'admin@example.com', datetime.now())
            )
            connection.commit()
            
            print("Default user 'admin' created successfully!")
            print("Username: admin")
            print("Password: admin123")
            
        connection.close()
        return True
    except Exception as e:
        print(f"Error creating default user: {e}")
        return False

if __name__ == '__main__':
    create_default_user()