import pymysql
import os
import json
from flask import Flask, request, jsonify
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def get_db_connection():
    """Create and return a database connection"""
    db_config = {
        'host': os.getenv('DB_HOST', 'localhost'),
        'user': os.getenv('DB_USER', 'root'),
        'password': os.getenv('DB_PASSWORD', ''),
        'database': os.getenv('DB_NAME', 'mes'),
        'charset': 'utf8mb4'
    }
    
    return pymysql.connect(
        host=db_config['host'],
        user=db_config['user'],
        password=db_config['password'],
        database=db_config['database'],
        charset=db_config['charset'],
        cursorclass=pymysql.cursors.DictCursor
    )

def init_app(app, app_prefix=''):
    """Initialize the lot_printing controller with the Flask app"""
    # If app_prefix is provided, prepend it to all routes
    api_prefix = f"{app_prefix}/api" if app_prefix else "/api"
    
    @app.route(f'{api_prefix}/lot-printing', methods=['POST'])
    def create_lot_printing_record():
        """Create a new lot_printing record"""
        try:
            data = request.get_json()
            
            # Validate required fields
            required_fields = ['part_number', 'product_name', 'label_text', 'production_order', 'quantity', 'starting_number', 'ending_number']
            for field in required_fields:
                if field not in data:
                    return jsonify({'error': f'Missing required field: {field}'}), 400
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute(
                    """INSERT INTO lot_printing 
                       (part_number, product_name, label_text, production_order, quantity, starting_number, ending_number, created_at) 
                       VALUES (%s, %s, %s, %s, %s, %s, %s, NOW())""",
                    (data['part_number'], data['product_name'], data['label_text'], 
                     data['production_order'], data['quantity'], data['starting_number'], data['ending_number'])
                )
                record_id = cursor.lastrowid
                connection.commit()
            connection.close()
            
            return jsonify({'id': record_id, 'message': 'Lot printing record created successfully'}), 201
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/lot-printing', methods=['GET'])
    def get_lot_printing_records():
        """Get all lot_printing records"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT * FROM lot_printing ORDER BY created_at DESC")
                records = cursor.fetchall()
            connection.close()
            
            return jsonify(records)
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/lot-printing/<int:record_id>', methods=['GET'])
    def get_lot_printing_record(record_id):
        """Get a specific lot_printing record by ID"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                cursor.execute("SELECT * FROM lot_printing WHERE id = %s", (record_id,))
                record = cursor.fetchone()
            connection.close()
            
            if not record:
                return jsonify({'error': 'Record not found'}), 404
                
            return jsonify(record)
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/lot-printing/<int:record_id>', methods=['PUT'])
    def update_lot_printing_record(record_id):
        """Update a lot_printing record"""
        try:
            data = request.get_json()
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if record exists
                cursor.execute("SELECT * FROM lot_printing WHERE id = %s", (record_id,))
                existing_record = cursor.fetchone()
                
                if not existing_record:
                    connection.close()
                    return jsonify({'error': 'Record not found'}), 404
                
                # Update the record
                update_fields = []
                update_values = []
                
                for field in ['part_number', 'product_name', 'label_text', 'production_order', 'quantity', 'starting_number', 'ending_number']:
                    if field in data:
                        update_fields.append(f"{field} = %s")
                        update_values.append(data[field])
                
                if not update_fields:
                    connection.close()
                    return jsonify({'error': 'No fields to update'}), 400
                
                update_values.append(record_id)
                query = f"UPDATE lot_printing SET {', '.join(update_fields)}, updated_at = NOW() WHERE id = %s"
                
                cursor.execute(query, update_values)
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'Record updated successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500

    @app.route(f'{api_prefix}/lot-printing/<int:record_id>', methods=['DELETE'])
    def delete_lot_printing_record(record_id):
        """Delete a lot_printing record"""
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if record exists
                cursor.execute("SELECT * FROM lot_printing WHERE id = %s", (record_id,))
                existing_record = cursor.fetchone()
                
                if not existing_record:
                    connection.close()
                    return jsonify({'error': 'Record not found'}), 404
                
                # Delete the record
                cursor.execute("DELETE FROM lot_printing WHERE id = %s", (record_id,))
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'Record deleted successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route(f'{api_prefix}/lot-printing/exists/<product>', methods=['GET'])
    def check_lot_print_exists(product):
        """Check if a lot print already exists for a specific product/part number"""
        try:
            print(f"Checking if lot print exists for product: '{product}'")
            
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT * FROM lot_printing WHERE product = %s", (product,))
                    existing_lot = cursor.fetchone()
                    
                print(f"Lot print existence check result: {existing_lot}")
                
                if existing_lot:
                    return jsonify({'exists': True, 'lot': existing_lot}), 200
                else:
                    return jsonify({'exists': False}), 200
                    
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error checking lot print existence: {e}")
            return jsonify({'error': 'Failed to check lot print existence'}), 500
    
    @app.route(f'{api_prefix}/lot-individuals', methods=['POST'])
    def create_lot_individual_records():
        """Create individual label records for a lot"""
        try:
            data = request.get_json()
            
            # Validate required fields
            if not data.get('lot_printing_id') or not data.get('serial_numbers'):
                return jsonify({'error': 'lot_printing_id and serial_numbers are required'}), 400
            
            lot_printing_id = data['lot_printing_id']
            serial_numbers = data['serial_numbers']  # List of serial numbers
            
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    # Insert individual records for each serial number
                    for serial_number in serial_numbers:
                        sql = """
                        INSERT INTO lot_individuals 
                        (lot_printing_id, serial_number)
                        VALUES (%s, %s)
                        """
                        cursor.execute(sql, (lot_printing_id, serial_number))
                    
                    connection.commit()
                    
                return jsonify({
                    'message': f'Created {len(serial_numbers)} individual records',
                    'count': len(serial_numbers)
                }), 201
                
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error creating lot individual records: {e}")
            return jsonify({'error': 'Failed to create lot individual records'}), 500
    
    @app.route(f'{api_prefix}/lot-individuals/lot/<int:lot_id>', methods=['GET'])
    def get_lot_individuals(lot_id):
        """Get all individual records for a specific lot"""
        try:
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT * FROM lot_individuals WHERE lot_printing_id = %s ORDER BY created_at ASC", (lot_id,))
                    records = cursor.fetchall()
                    
                return jsonify(records), 200
                
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error fetching lot individual records: {e}")
            return jsonify({'error': 'Failed to fetch lot individual records'}), 500
    
    @app.route(f'{api_prefix}/lot-individuals/part/<part_number>', methods=['GET'])
    def get_lot_individuals_by_part(part_number):
        """Get all individual records for a specific part number"""
        try:
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    # First get the lot_printing_id for this part number
                    cursor.execute("SELECT id FROM lot_printing WHERE product = %s", (part_number,))
                    lot_record = cursor.fetchone()
                    
                    if not lot_record:
                        return jsonify([]), 200
                    
                    # Then get all individual records for this lot
                    cursor.execute("SELECT * FROM lot_individuals WHERE lot_printing_id = %s ORDER BY created_at ASC", (lot_record['id'],))
                    records = cursor.fetchall()
                    
                return jsonify(records), 200
                
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error fetching lot individual records by part number: {e}")
            return jsonify({'error': 'Failed to fetch lot individual records'}), 500

    @app.route(f'{api_prefix}/reprint-requests', methods=['POST'])
    def create_reprint_request():
        """Create a new reprint request"""
        try:
            data = request.get_json()
            
            # Validate required fields
            required_fields = ['part_number', 'product_name', 'reason', 'selected_labels']
            for field in required_fields:
                if not data.get(field):
                    return jsonify({'error': f'{field} is required'}), 400
            
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    # Insert the reprint request
                    sql = """
                    INSERT INTO reprint_requests 
                    (part_number, product_name, reason, selected_labels)
                    VALUES (%s, %s, %s, %s)
                    """
                    cursor.execute(sql, (
                        data['part_number'],
                        data['product_name'],
                        data['reason'],
                        json.dumps(data['selected_labels'])
                    ))
                    
                    connection.commit()
                    
                    # Get the inserted record ID
                    request_id = cursor.lastrowid
                    
                    # Fetch the created request
                    cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                    reprint_request = cursor.fetchone()
                    
                return jsonify(reprint_request), 201
                
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error creating reprint request: {e}")
            return jsonify({'error': 'Failed to create reprint request'}), 500
    
    @app.route(f'{api_prefix}/reprint-requests', methods=['GET'])
    def get_reprint_requests():
        """Get all reprint requests - only quality users can see all requests"""
        # For simplicity, we're not implementing role-based access here
        # In a production environment, you would check if the user is a quality user
        
        try:
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    cursor.execute("""
                        SELECT * FROM reprint_requests 
                        ORDER BY created_at DESC
                    """)
                    requests = cursor.fetchall()
                connection.close()
                
                # Parse JSON fields
                for request in requests:
                    if isinstance(request['selected_labels'], str):
                        try:
                            request['selected_labels'] = json.loads(request['selected_labels'])
                        except:
                            request['selected_labels'] = []
                
                return jsonify(requests)
            except Exception as e:
                return jsonify({'error': str(e)}), 500
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route(f'{api_prefix}/reprint-requests/<int:request_id>/approve', methods=['POST'])
    def approve_reprint_request(request_id):
        """Approve a reprint request - only quality users can approve"""
        # For simplicity, we're not implementing role-based access here
        # In a production environment, you would check if the user is a quality user
        
        try:
            data = request.get_json()
            approved_by = data.get('approved_by', 'Unknown')
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if request exists and is pending
                cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                reprint_request = cursor.fetchone()
                
                if not reprint_request:
                    return jsonify({'error': 'Reprint request not found'}), 404
                
                if reprint_request['status'] != 'pending':
                    return jsonify({'error': f'Request is already {reprint_request["status"]}'}), 400
                
                # Update request status
                cursor.execute("""
                    UPDATE reprint_requests 
                    SET status = 'approved', approved_at = NOW(), approved_by = %s 
                    WHERE id = %s
                """, (approved_by, request_id))
                
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'Reprint request approved successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route(f'{api_prefix}/reprint-requests/<int:request_id>/reject', methods=['POST'])
    def reject_reprint_request(request_id):
        """Reject a reprint request - only quality users can reject"""
        # For simplicity, we're not implementing role-based access here
        # In a production environment, you would check if the user is a quality user
        
        try:
            data = request.get_json()
            rejection_reason = data.get('rejection_reason', '')
            approved_by = data.get('approved_by', 'Unknown')
            
            if not rejection_reason:
                return jsonify({'error': 'Rejection reason is required'}), 400
            
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if request exists and is pending
                cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                reprint_request = cursor.fetchone()
                
                if not reprint_request:
                    return jsonify({'error': 'Reprint request not found'}), 404
                
                if reprint_request['status'] != 'pending':
                    return jsonify({'error': f'Request is already {reprint_request["status"]}'}), 400
                
                # Update request status
                cursor.execute("""
                    UPDATE reprint_requests 
                    SET status = 'rejected', approved_at = NOW(), approved_by = %s, rejection_reason = %s
                    WHERE id = %s
                """, (approved_by, rejection_reason, request_id))
                
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'Reprint request rejected successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    @app.route(f'{api_prefix}/reprint-requests/<int:request_id>/mark-as-printed', methods=['POST'])
    def mark_reprint_as_printed(request_id):
        """Mark a reprint request as printed and create entries in reprint_individuals table"""
        try:
            data = request.get_json()
            serial_numbers = data.get('serial_numbers', [])
            
            if not serial_numbers:
                return jsonify({'error': 'Serial numbers are required'}), 400
            
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    # Check if request exists and is approved
                    cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                    reprint_request = cursor.fetchone()
                    
                    if not reprint_request:
                        return jsonify({'error': 'Reprint request not found'}), 404
                    
                    if reprint_request['status'] != 'approved':
                        return jsonify({'error': 'Only approved reprint requests can be marked as printed'}), 400
                    
                    # Create entries in reprint_individuals table
                    for serial_number in serial_numbers:
                        cursor.execute("""
                            INSERT INTO reprint_individuals 
                            (reprint_request_id, serial_number, printed_at)
                            VALUES (%s, %s, NOW())
                        """, (request_id, serial_number))
                    
                    connection.commit()
                    
                return jsonify({'message': f'Successfully marked {len(serial_numbers)} labels as printed'})
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error marking reprint as printed: {e}")
            return jsonify({'error': 'Failed to mark reprint as printed'}), 500
    
    @app.route(f'{api_prefix}/reprint-requests/<int:request_id>/printed-status', methods=['GET'])
    def get_reprint_printed_status(request_id):
        """Check if a reprint request has been printed"""
        try:
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    # Check if request exists
                    cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                    reprint_request = cursor.fetchone()
                    
                    if not reprint_request:
                        return jsonify({'error': 'Reprint request not found'}), 404
                    
                    # Check if there are any entries in reprint_individuals for this request
                    cursor.execute("""
                        SELECT COUNT(*) as printed_count 
                        FROM reprint_individuals 
                        WHERE reprint_request_id = %s
                    """, (request_id,))
                    
                    result = cursor.fetchone()
                    is_printed = result['printed_count'] > 0
                    
                return jsonify({
                    'is_printed': is_printed,
                    'printed_count': result['printed_count'],
                    'status': reprint_request['status']
                })
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error checking reprint printed status: {e}")
            return jsonify({'error': 'Failed to check reprint printed status'}), 500
    
    @app.route(f'{api_prefix}/reprint-requests/<int:request_id>/printed-serials', methods=['GET'])
    def get_reprint_printed_serials(request_id):
        """Get the serial numbers that have been printed for a reprint request"""
        try:
            connection = get_db_connection()
            try:
                with connection.cursor() as cursor:
                    # Check if request exists
                    cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                    reprint_request = cursor.fetchone()
                    
                    if not reprint_request:
                        return jsonify({'error': 'Reprint request not found'}), 404
                    
                    # Get all printed serial numbers for this request
                    cursor.execute("""
                        SELECT serial_number 
                        FROM reprint_individuals 
                        WHERE reprint_request_id = %s
                    """, (request_id,))
                    
                    results = cursor.fetchall()
                    printed_serials = [row['serial_number'] for row in results]
                    
                return jsonify({
                    'printed_serials': printed_serials,
                    'count': len(printed_serials)
                })
            finally:
                connection.close()
                
        except Exception as e:
            print(f"Error getting reprint printed serials: {e}")
            return jsonify({'error': 'Failed to get reprint printed serials'}), 500
    
    @app.route(f'{api_prefix}/reprint-requests/<int:request_id>', methods=['DELETE'])
    def delete_reprint_request(request_id):
        """Delete a reprint request - only quality users can delete"""
        # For simplicity, we're not implementing role-based access here
        # In a production environment, you would check if the user is a quality user
        
        try:
            connection = get_db_connection()
            with connection.cursor() as cursor:
                # Check if request exists
                cursor.execute("SELECT * FROM reprint_requests WHERE id = %s", (request_id,))
                reprint_request = cursor.fetchone()
                
                if not reprint_request:
                    return jsonify({'error': 'Reprint request not found'}), 404
                
                # Delete the request
                cursor.execute("DELETE FROM reprint_requests WHERE id = %s", (request_id,))
                
                connection.commit()
            connection.close()
            
            return jsonify({'message': 'Reprint request deleted successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
