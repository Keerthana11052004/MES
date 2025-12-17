from flask import Flask, jsonify, request, session
from flask_cors import CORS
import pymysql
import os
from dotenv import load_dotenv
from controllers.labels_controller import init_labels_routes
from controllers.users_controller import init_users_routes
from controllers.sequences_controller import sequences_bp
from controllers.serial_design_controller import serial_design_bp
from controllers.label_specification_controller import label_specification_bp
from controllers.barcode_controller import barcode_bp
from controllers.lot_printing_controller import init_app as init_lot_printing_routes
from controllers.approvals_controller import approvals_bp
from controllers.zpl_controller import zpl_bp
# Load environment variables
load_dotenv()

# Create Flask app
app = Flask(__name__)
app.secret_key = os.getenv('SECRET_KEY', 'your-secret-key-here')  # Required for sessions
CORS(app, supports_credentials=True)  # Enable CORS for all routes with credentials support

# Get configuration from environment variables
FRONTEND_PORT = os.getenv('FRONTEND_PORT', '3000')
BACKEND_PORT = os.getenv('BACKEND_PORT', '5000')
APP_PREFIX = os.getenv('APP_PREFIX', '')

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

def init_database():
    """Initialize the database with required tables"""
    try:
        # Import and run the database initialization
        from init_db import init_database as init_db_tables
        init_db_tables()
        return True
    except Exception as e:
        print(f"Error initializing database: {e}")
        return False

# Initialize routes with the app prefix
if APP_PREFIX:
    # For prefixed routes, we need to modify how we register routes
    # We'll create a custom prefix for direct route registrations
    route_prefix = APP_PREFIX
    
    # Initialize routes with the prefix
    init_labels_routes(app, get_db_connection, route_prefix)
    init_users_routes(app, get_db_connection, route_prefix)
    init_lot_printing_routes(app, route_prefix)
    
    # For blueprints, we need to create a wrapper blueprint
    from flask import Blueprint
    prefix_bp = Blueprint('prefix', __name__, url_prefix=APP_PREFIX)
    
    # Register all blueprints under the prefix
    prefix_bp.register_blueprint(sequences_bp, url_prefix='/api')
    prefix_bp.register_blueprint(serial_design_bp, url_prefix='/api')
    prefix_bp.register_blueprint(label_specification_bp, url_prefix='/api')
    prefix_bp.register_blueprint(barcode_bp, url_prefix='/api')
    prefix_bp.register_blueprint(approvals_bp, url_prefix='/api')
    prefix_bp.register_blueprint(zpl_bp, url_prefix='/api')
    
    # Register the prefixed blueprint
    app.register_blueprint(prefix_bp)
    
    # Health check endpoint (available at /mes/api/health when prefixed)
    @app.route(f'{route_prefix}/api/health', methods=['GET'])
    def health_check():
        """Health check endpoint"""
        return jsonify({'status': 'OK', 'message': 'MES Backend is running'})

    # Test database connection endpoint (available at /mes/api/test-db when prefixed)
    @app.route(f'{route_prefix}/api/test-db', methods=['GET'])
    def test_db_connection():
        """Test database connection"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1 as connected")
                result = cursor.fetchone()
            connection.close()
            return jsonify({'status': 'success', 'connected': True})
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500
else:
    # Initialize routes without prefix (original behavior)
    init_labels_routes(app, get_db_connection)
    init_users_routes(app, get_db_connection)
    init_lot_printing_routes(app)
    
    # Register blueprints without prefix
    app.register_blueprint(sequences_bp, url_prefix='/api')
    app.register_blueprint(serial_design_bp, url_prefix='/api')
    app.register_blueprint(label_specification_bp, url_prefix='/api')
    app.register_blueprint(barcode_bp, url_prefix='/api')
    app.register_blueprint(approvals_bp, url_prefix='/api')
    app.register_blueprint(zpl_bp, url_prefix='/api')
    
    # Health check endpoint (always available at /api/health)
    @app.route('/api/health', methods=['GET'])
    def health_check():
        """Health check endpoint"""
        return jsonify({'status': 'OK', 'message': 'MES Backend is running'})

    # Test database connection endpoint (always available at /api/test-db)
    @app.route('/api/test-db', methods=['GET'])
    def test_db_connection():
        """Test database connection"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1 as connected")
                result = cursor.fetchone()
            connection.close()
            return jsonify({'status': 'success', 'connected': True})
        except Exception as e:
            return jsonify({'status': 'error', 'message': str(e)}), 500

if __name__ == '__main__':
    # Initialize database
    init_database()
    app.run(debug=False, host='0.0.0.0', port=int(BACKEND_PORT))  