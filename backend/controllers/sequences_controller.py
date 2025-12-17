import pymysql
import os
import datetime
from flask import Blueprint, request, jsonify
from dotenv import load_dotenv
from models.sequence import Sequence

# Load environment variables
load_dotenv()

sequences_bp = Blueprint('sequences', __name__)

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

@sequences_bp.route('/sequences', methods=['GET'])
def get_sequences():
    """Get all sequences with usage information"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            # Get all sequences with information about whether they are used
            cursor.execute("""
                SELECT 
                    s.*,
                    CASE 
                        WHEN sd.sequence_id IS NOT NULL OR ls.sequence_id IS NOT NULL 
                        THEN 1 
                        ELSE 0 
                    END as is_used
                FROM sequences s 
                LEFT JOIN serial_design sd ON s.id = sd.sequence_id 
                LEFT JOIN label_specification ls ON s.id = ls.sequence_id 
                GROUP BY s.id, s.starting_number, s.continuous, s.monthly, s.weekly, s.name, s.created_at
                ORDER BY s.created_at DESC
            """)
            sequences_data = cursor.fetchall()
            
            sequences = []
            for seq_data in sequences_data:
                sequence = Sequence.from_dict(seq_data)
                # Add is_used flag to the sequence object
                sequence_dict = sequence.to_dict()
                sequence_dict['is_used'] = bool(seq_data['is_used'])
                sequences.append(sequence_dict)
                
        connection.close()
        return jsonify(sequences)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences/all', methods=['GET'])
def get_all_sequences():
    """Get all sequences (for testing purposes)"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM sequences ORDER BY created_at DESC")
            sequences_data = cursor.fetchall()
            
            sequences = []
            for seq_data in sequences_data:
                sequence = Sequence.from_dict(seq_data)
                sequences.append(sequence.to_dict())
                
        connection.close()
        return jsonify(sequences)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences', methods=['POST'])
def create_sequence():
    """Create a new sequence"""
    try:
        data = request.get_json()
        
        # Validate required fields
        if 'starting_number' not in data or 'name' not in data:
            return jsonify({'error': 'starting_number and name are required'}), 400
            
        # Check if sequence name is unique
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) as count FROM sequences WHERE name = %s", (data['name'],))
            result = cursor.fetchone()
            if result['count'] > 0:
                connection.close()
                return jsonify({'error': 'Sequence name must be unique. A sequence with this name already exists.'}), 400
        
        sequence = Sequence(
            starting_number=data['starting_number'],
            continuous=data.get('continuous', False),
            monthly=data.get('monthly', False),
            weekly=data.get('weekly', False),
            name=data['name']
        )
        
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO sequences (starting_number, continuous, monthly, weekly, name)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                sequence.starting_number,
                sequence.continuous,
                sequence.monthly,
                sequence.weekly,
                sequence.name
            ))
            
            sequence.id = cursor.lastrowid
            
        connection.commit()
        connection.close()
        
        return jsonify(sequence.to_dict()), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences/part-specific', methods=['POST'])
def create_part_specific_sequence():
    """Create a new part-specific sequence"""
    try:
        data = request.get_json()
        
        # Validate required fields
        if 'starting_number' not in data or 'part_number' not in data:
            return jsonify({'error': 'starting_number and part_number are required'}), 400
            
        # Trim part number to remove leading/trailing spaces
        trimmed_part_number = data['part_number'].strip()
        
        # Generate a unique name for the part-specific sequence
        sequence_name = f"{trimmed_part_number}_sequence_{int(datetime.datetime.now().timestamp())}"
        
        sequence = Sequence(
            starting_number=data['starting_number'],
            continuous=True,  # Default to continuous for part-specific sequences
            monthly=False,
            weekly=False,
            name=sequence_name
        )
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO sequences (starting_number, continuous, monthly, weekly, name)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                sequence.starting_number,
                sequence.continuous,
                sequence.monthly,
                sequence.weekly,
                sequence.name
            ))
            
            sequence.id = cursor.lastrowid
            
        connection.commit()
        connection.close()
        
        return jsonify(sequence.to_dict()), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences/by-part-number/<part_number>', methods=['GET'])
def get_sequences_by_part_number(part_number):
    """Get all sequences associated with a specific part number"""
    try:
        # Trim part number to remove leading/trailing spaces
        trimmed_part_number = part_number.strip()
        
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            # Get all sequences that are linked to this part number through serial_design table
            cursor.execute("""
                SELECT DISTINCT 
                    s.*,
                    CASE 
                        WHEN sd.sequence_id IS NOT NULL OR ls.sequence_id IS NOT NULL 
                        THEN 1 
                        ELSE 0 
                    END as is_used
                FROM sequences s
                INNER JOIN serial_design sd ON s.id = sd.sequence_id
                LEFT JOIN label_specification ls ON s.id = ls.sequence_id
                WHERE sd.part_number = %s
                GROUP BY s.id, s.starting_number, s.continuous, s.monthly, s.weekly, s.name, s.created_at
                ORDER BY s.created_at DESC
            """, (trimmed_part_number,))
            sequences_data = cursor.fetchall()
            
            sequences = []
            for seq_data in sequences_data:
                sequence = Sequence.from_dict(seq_data)
                # Add is_used flag to the sequence object
                sequence_dict = sequence.to_dict()
                sequence_dict['is_used'] = bool(seq_data['is_used'])
                sequences.append(sequence_dict)
                
        connection.close()
        return jsonify(sequences)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences/<int:sequence_id>', methods=['PUT'])
def update_sequence(sequence_id):
    """Update a sequence"""
    try:
        data = request.get_json()
        
        # Check if sequence name is unique (excluding the current sequence being updated)
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) as count FROM sequences WHERE name = %s AND id != %s", (data.get('name'), sequence_id))
            result = cursor.fetchone()
            if result['count'] > 0:
                connection.close()
                return jsonify({'error': 'Sequence name must be unique. A sequence with this name already exists.'}), 400
        
        with connection.cursor() as cursor:
            cursor.execute("""
                UPDATE sequences 
                SET starting_number = %s, continuous = %s, monthly = %s, weekly = %s, name = %s
                WHERE id = %s
            """, (
                data.get('starting_number'),
                data.get('continuous', False),
                data.get('monthly', False),
                data.get('weekly', False),
                data.get('name'),
                sequence_id
            ))
            
        connection.commit()
        connection.close()
        
        # Fetch updated sequence
        sequence = get_sequence_by_id(sequence_id)
        if sequence is None:
            return jsonify({'error': 'Sequence not found'}), 404
        return jsonify(sequence.to_dict()), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences/<int:sequence_id>', methods=['DELETE'])
def delete_sequence(sequence_id):
    """Delete a sequence"""
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM sequences WHERE id = %s", (sequence_id,))
            
        connection.commit()
        connection.close()
        
        return jsonify({'message': 'Sequence deleted successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@sequences_bp.route('/sequences/next-id', methods=['GET'])
def get_next_sequence_id():
    """Get the next available sequence ID"""
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("SELECT MAX(id) as max_id FROM sequences")
            result = cursor.fetchone()
            next_id = (result['max_id'] or 0) + 1
        connection.close()
        return jsonify({'next_id': next_id})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def get_sequence_by_id(sequence_id):
    """Helper function to get a sequence by ID"""
    connection = None
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM sequences WHERE id = %s", (sequence_id,))
            sequence_data = cursor.fetchone()
            
            if not sequence_data:
                return None
                
            sequence = Sequence.from_dict(sequence_data)
            return sequence
    except Exception as e:
        raise e
    finally:
        if connection:
            connection.close()