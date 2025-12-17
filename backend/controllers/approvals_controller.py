import pymysql
import os
import json
from flask import Blueprint, request, jsonify, session, send_from_directory
from werkzeug.utils import secure_filename
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

approvals_bp = Blueprint('approvals', __name__)

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

# Define upload folder
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'uploads')
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

# Create upload folder if it doesn't exist
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def get_db_connection():
    """Create a database connection"""
    config = db_config.copy()
    # Remove cursorclass from config as it's passed separately
    cursorclass = config.pop('cursorclass', pymysql.cursors.DictCursor)
    return pymysql.connect(cursorclass=cursorclass, **config)

def require_quality_user():
    """Check if current user is a quality user"""
    if 'user_id' not in session:
        return False, {'error': 'Not authenticated'}, 401
    
    if session.get('role') != 'quality':
        return False, {'error': 'Access denied. Quality user required.'}, 403
    
    return True, None, None

@approvals_bp.route('/approvals', methods=['GET'])
def get_approvals():
    """Get all approvals - only quality users can see all approvals"""
    is_authorized, error_response, status_code = require_quality_user()
    if not is_authorized:
        return jsonify(error_response), status_code
    
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT * FROM approvals 
                ORDER BY created_at DESC
            """)
            approvals = cursor.fetchall()
        connection.close()
        
        return jsonify(approvals)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@approvals_bp.route('/approvals', methods=['POST'])
def create_approval():
    """Create a new approval request"""
    try:
        # Get form data
        part_number = request.form.get('part_number', '').strip()  # Trim part number to remove spaces
        product_name = request.form.get('product_name')
        label_text = request.form.get('label_text')
        production_order = request.form.get('production_order')
        quantity = request.form.get('quantity')
        starting_number = request.form.get('starting_number')
        ending_number = request.form.get('ending_number')
        
        # Validate required fields
        if not part_number or not product_name or not production_order:
            return jsonify({'error': 'Missing required fields'}), 400
        
        # Handle file upload
        image_filename = None
        if 'image' in request.files:
            image_file = request.files['image']
            if image_file and image_file.filename and allowed_file(image_file.filename):
                # Generate unique filename
                filename = secure_filename(f"{part_number}_{production_order}_{image_file.filename}")
                image_path = os.path.join(UPLOAD_FOLDER, filename)
                image_file.save(image_path)
                image_filename = filename  # Store only the filename, not the full path
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO approvals 
                (part_number, product_name, label_text, production_order, quantity, starting_number, ending_number, image_path)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """, (part_number, product_name, label_text, production_order, quantity, starting_number, ending_number, image_filename))
            
            connection.commit()
            approval_id = cursor.lastrowid
            
            # Fetch the created approval
            cursor.execute("SELECT * FROM approvals WHERE id = %s", (approval_id,))
            approval = cursor.fetchone()
        connection.close()
        
        return jsonify(approval), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# This route will be accessible at /api/uploads/<filename> because the blueprint is registered with /api prefix
@approvals_bp.route('/uploads/<filename>')
def uploaded_file(filename):
    """Serve uploaded files"""
    response = send_from_directory(UPLOAD_FOLDER, filename)
    # Add CORS headers to allow access from frontend
    response.headers.add('Access-Control-Allow-Origin', 'http://localhost:3000')
    response.headers.add('Access-Control-Allow-Credentials', 'true')
    return response

@approvals_bp.route('/approvals/status/<part_number>', methods=['GET'])
def get_approval_status_for_part(part_number):
    """Get the latest approval status for a specific part number"""
    try:
        # Trim part number to remove leading/trailing spaces
        trimmed_part_number = part_number.strip()
        
        print(f"Checking approval status for part number: '{trimmed_part_number}'")
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Get the most recent approval for this part number
            cursor.execute("""
                SELECT * FROM approvals 
                WHERE part_number = %s 
                ORDER BY created_at DESC 
                LIMIT 1
            """, (trimmed_part_number,))
            approval = cursor.fetchone()
        connection.close()
        
        print(f"Approval status result: {approval}")
        
        if approval:
            return jsonify(approval)
        else:
            return jsonify(None)
    except Exception as e:
        print(f"Error checking approval status: {e}")
        return jsonify({'error': str(e)}), 500

@approvals_bp.route('/approvals/<int:approval_id>/approve', methods=['POST'])
def approve_sample_print(approval_id):
    """Approve a sample print - only quality users can approve"""
    is_authorized, error_response, status_code = require_quality_user()
    if not is_authorized:
        return jsonify(error_response), status_code
    
    try:
        data = request.get_json()
        approved_by = data.get('approved_by', session.get('username', 'Unknown'))
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check if approval exists and is pending
            cursor.execute("SELECT * FROM approvals WHERE id = %s", (approval_id,))
            approval = cursor.fetchone()
            
            if not approval:
                return jsonify({'error': 'Approval not found'}), 404
            
            if approval['status'] != 'pending':
                return jsonify({'error': f'Approval is already {approval["status"]}'}), 400
            
            # Update approval status
            cursor.execute("""
                UPDATE approvals 
                SET status = 'approved', approved_at = NOW(), approved_by = %s 
                WHERE id = %s
            """, (approved_by, approval_id))
            
            connection.commit()
        connection.close()
        
        return jsonify({'message': 'Sample print approved successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@approvals_bp.route('/approvals/<int:approval_id>/reject', methods=['POST'])
def reject_sample_print(approval_id):
    """Reject a sample print - only quality users can reject"""
    is_authorized, error_response, status_code = require_quality_user()
    if not is_authorized:
        return jsonify(error_response), status_code
    
    try:
        data = request.get_json()
        approved_by = data.get('approved_by', session.get('username', 'Unknown'))
        rejection_reason = data.get('reason', '')
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check if approval exists and is pending
            cursor.execute("SELECT * FROM approvals WHERE id = %s", (approval_id,))
            approval = cursor.fetchone()
            
            if not approval:
                connection.close()
                return jsonify({'error': 'Approval not found'}), 404
            
            if approval['status'] != 'pending':
                connection.close()
                return jsonify({'error': f'Approval is already {approval["status"]}'}), 400
            
            # Update approval status with rejection reason
            cursor.execute("""
                UPDATE approvals 
                SET status = 'rejected', approved_at = NOW(), approved_by = %s, rejection_reason = %s
                WHERE id = %s
            """, (approved_by, rejection_reason, approval_id))
            
            connection.commit()
        connection.close()
        
        return jsonify({'message': 'Sample print rejected successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@approvals_bp.route('/approvals/<int:approval_id>', methods=['DELETE'])
def delete_approval(approval_id):
    """Delete an approval record - only quality users can delete"""
    is_authorized, error_response, status_code = require_quality_user()
    if not is_authorized:
        return jsonify(error_response), status_code
    
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Check if approval exists
            cursor.execute("SELECT * FROM approvals WHERE id = %s", (approval_id,))
            approval = cursor.fetchone()
            
            if not approval:
                connection.close()
                return jsonify({'error': 'Approval not found'}), 404
            
            # Delete the approval
            cursor.execute("DELETE FROM approvals WHERE id = %s", (approval_id,))
            connection.commit()
        connection.close()
        
        return jsonify({'message': 'Approval deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500
