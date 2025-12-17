import os
from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS
import pymysql.cursors
from controllers.labels_controller import init_labels_routes
from controllers.users_controller import init_users_routes
from controllers.sequences_controller import sequences_bp

# Load environment variables
load_dotenv()

# Create Flask app
app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'your-secret-key-here')
CORS(app, supports_credentials=True)

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes')
}

def get_db_connection():
    """Create and return a database connection"""
    return pymysql.connect(
        host=db_config['host'],
        user=db_config['user'],
        password=db_config['password'] or '',
        database=db_config['database'],
        cursorclass=pymysql.cursors.DictCursor
    )

# Initialize routes
init_labels_routes(app, get_db_connection)
init_users_routes(app, get_db_connection)
app.register_blueprint(sequences_bp, url_prefix='/api')

# List all registered routes
for rule in app.url_map.iter_rules():
    print(f"{rule.endpoint}: {rule.rule}")