import pymysql
import os
import json
from flask import Blueprint, request, jsonify
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

label_specification_bp = Blueprint('label_specification', __name__)

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

def get_db_connection():
    """Create a database connection"""
    config = db_config.copy()
    # Remove cursorclass from config as it's passed separately
    cursorclass = config.pop('cursorclass', pymysql.cursors.DictCursor)
    return pymysql.connect(cursorclass=cursorclass, **config)

@label_specification_bp.route('/label-specification', methods=['POST'])
def create_label_specification():
    """Create a new label specification"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['sequence_id', 'label_width', 'label_height', 'barcode_format', 'elements']
        for field in required_fields:
            if field not in data:
                return jsonify({'error': f'{field} is required'}), 400
        
        # Get label_design_text (optional field)
        label_design_text = data.get('label_design_text', '')
        
        # Convert elements to JSON string
        elements_json = json.dumps(data['elements'])
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO label_specification (sequence_id, label_design_text, label_width, label_height, barcode_format, elements)
                VALUES (%s, %s, %s, %s, %s, %s)
            """, (
                data['sequence_id'],
                label_design_text,
                data['label_width'],
                data['label_height'],
                data['barcode_format'],
                elements_json
            ))
            
            label_spec_id = cursor.lastrowid
            
        connection.commit()
        connection.close()
        
        return jsonify({
            'id': label_spec_id,
            'sequence_id': data['sequence_id'],
            'label_design_text': label_design_text,
            'label_width': data['label_width'],
            'label_height': data['label_height'],
            'barcode_format': data['barcode_format'],
            'elements': data['elements']
        }), 201
    except Exception as e:
        print(f"Error creating label specification: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@label_specification_bp.route('/label-specifications', methods=['GET'])
def get_all_label_specifications():
    """Get all label specifications"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("""
                SELECT id, sequence_id, label_width, label_height, barcode_format, elements, created_at
                FROM label_specification 
                ORDER BY created_at DESC
            """)
            label_specs = cursor.fetchall()
            
            # Parse JSON elements for each spec
            for label_spec in label_specs:
                if isinstance(label_spec['elements'], str):
                    label_spec['elements'] = json.loads(label_spec['elements'])
                
        connection.close()
        return jsonify(label_specs)
    except Exception as e:
        print(f"Error getting all label specifications: {str(e)}")
        return jsonify({'error': str(e)}), 500

@label_specification_bp.route('/label-specification/<int:spec_id>', methods=['GET'])
def get_label_specification(spec_id):
    """Get a label specification by ID"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("""
                SELECT id, sequence_id, label_design_text, label_width, label_height, barcode_format, elements, created_at
                FROM label_specification 
                WHERE id = %s
            """, (spec_id,))
            label_spec = cursor.fetchone()
            
            if not label_spec:
                return jsonify({'error': 'Label specification not found'}), 404
                
            # Parse JSON elements
            if isinstance(label_spec['elements'], str):
                label_spec['elements'] = json.loads(label_spec['elements'])
                
        connection.close()
        return jsonify(label_spec)
    except Exception as e:
        print(f"Error getting label specification: {str(e)}")
        return jsonify({'error': str(e)}), 500

@label_specification_bp.route('/label-specification/by-sequence/<int:sequence_id>', methods=['GET'])
def get_label_specification_by_sequence(sequence_id):
    """Get label specification by sequence ID"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("""
                SELECT id, sequence_id, label_design_text, label_width, label_height, barcode_format, elements, created_at
                FROM label_specification 
                WHERE sequence_id = %s
                ORDER BY created_at DESC
                LIMIT 1
            """, (sequence_id,))
            label_spec = cursor.fetchone()
            
            if not label_spec:
                return jsonify({'error': 'Label specification not found for this sequence'}), 404
                
            # Parse JSON elements
            if isinstance(label_spec['elements'], str):
                label_spec['elements'] = json.loads(label_spec['elements'])
                
        connection.close()
        return jsonify(label_spec)
    except Exception as e:
        print(f"Error getting label specification by sequence: {str(e)}")
        return jsonify({'error': str(e)}), 500

@label_specification_bp.route('/label-specifications/by-sequence/<int:sequence_id>', methods=['GET'])
def get_all_label_specifications_by_sequence(sequence_id):
    """Get all label specifications by sequence ID"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("""
                SELECT id, sequence_id, label_design_text, label_width, label_height, barcode_format, elements, created_at
                FROM label_specification 
                WHERE sequence_id = %s
                ORDER BY created_at DESC
            """, (sequence_id,))
            label_specs = cursor.fetchall()
            
            # Parse JSON elements for each spec
            for label_spec in label_specs:
                if isinstance(label_spec['elements'], str):
                    label_spec['elements'] = json.loads(label_spec['elements'])
                
        connection.close()
        return jsonify(label_specs)
    except Exception as e:
        print(f"Error getting label specifications by sequence: {str(e)}")
        return jsonify({'error': str(e)}), 500

@label_specification_bp.route('/label-specification/<int:spec_id>', methods=['PUT'])
def update_label_specification(spec_id):
    """Update a label specification"""
    try:
        data = request.get_json()
        
        # Convert elements to JSON string if present
        elements_json = None
        if 'elements' in data:
            elements_json = json.dumps(data['elements'])
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            # Build dynamic update query
            update_fields = []
            update_values = []
            
            if 'sequence_id' in data:
                update_fields.append("sequence_id = %s")
                update_values.append(data['sequence_id'])
                
            if 'label_design_text' in data:
                update_fields.append("label_design_text = %s")
                update_values.append(data['label_design_text'])
                
            if 'label_width' in data:
                update_fields.append("label_width = %s")
                update_values.append(data['label_width'])
                
            if 'label_height' in data:
                update_fields.append("label_height = %s")
                update_values.append(data['label_height'])
                
            if 'barcode_format' in data:
                update_fields.append("barcode_format = %s")
                update_values.append(data['barcode_format'])
                
            if elements_json is not None:
                update_fields.append("elements = %s")
                update_values.append(elements_json)
                
            if not update_fields:
                return jsonify({'error': 'No fields to update'}), 400
                
            update_values.append(spec_id)
            
            query = f"UPDATE label_specification SET {', '.join(update_fields)} WHERE id = %s"
            cursor.execute(query, update_values)
            
        connection.commit()
        connection.close()
        
        # Return updated record
        return get_label_specification(spec_id)
    except Exception as e:
        print(f"Error updating label specification: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@label_specification_bp.route('/label-specification/<int:spec_id>', methods=['DELETE'])
def delete_label_specification(spec_id):
    """Delete a label specification"""
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM label_specification WHERE id = %s", (spec_id,))
            
        connection.commit()
        connection.close()
        
        return jsonify({'message': 'Label specification deleted successfully'})
    except Exception as e:
        print(f"Error deleting label specification: {str(e)}")
        return jsonify({'error': str(e)}), 500