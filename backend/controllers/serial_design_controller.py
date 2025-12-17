import pymysql
import os
import datetime
import requests
import urllib.parse
import warnings
from flask import Blueprint, request, jsonify
from dotenv import load_dotenv
from requests.auth import HTTPBasicAuth
from requests.packages.urllib3.exceptions import InsecureRequestWarning

# Suppress SSL warnings
warnings.simplefilter('ignore', InsecureRequestWarning)

# Load environment variables
load_dotenv()

serial_design_bp = Blueprint('serial_design', __name__)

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

@serial_design_bp.route('/serial-design', methods=['GET'])
def get_serial_designs():
    """Get all serial designs"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM serial_design ORDER BY id DESC")
            serial_designs = cursor.fetchall()
        connection.close()
        return jsonify(serial_designs)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@serial_design_bp.route('/serial-design/by-part-number/<part_number>', methods=['GET'])
def get_serial_design_by_part_number(part_number):
    """Get serial design by part number"""
    try:
        # Trim part number to remove leading/trailing spaces
        trimmed_part_number = part_number.strip()
        
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM serial_design WHERE part_number = %s", (trimmed_part_number,))
            serial_design = cursor.fetchone()
        connection.close()
        
        if serial_design:
            return jsonify(serial_design)
        else:
            return jsonify({'error': 'Serial design not found for this part number'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@serial_design_bp.route('/serial-design', methods=['POST'])
def create_serial_design():
    """Create a new serial design"""
    try:
        data = request.get_json()
        print(f"Received data: {data}")
        
        # Validate required fields
        if 'product' not in data or ('label_format' not in data and 'labelFormat' not in data):
            return jsonify({'error': 'product and label_format are required'}), 400
            
        # Get label format (handle both snake_case and camelCase)
        label_format = data.get('label_format') or data.get('labelFormat')
        if not label_format:
            return jsonify({'error': 'label_format is required'}), 400
        
        # Get part_number and serial_design_text (trim part_number to remove spaces)
        part_number = data.get('part_number', '').strip()
        serial_design_text = data.get('serial_design_text', '')
        
        # Convert sequence_id to integer (handle both snake_case and camelCase)
        sequence_id = None
        raw_sequence_id = data.get('sequence_id') or data.get('sequenceId')
        if raw_sequence_id and str(raw_sequence_id).strip() != '':
            try:
                sequence_id = int(raw_sequence_id)
                print(f"Converted sequence_id: {sequence_id}")
            except (ValueError, TypeError) as e:
                print(f"Error converting sequence_id: {e}")
                return jsonify({'error': 'Invalid sequence_id format'}), 400
        print(f"Final sequence_id: {sequence_id}")
        
        print(f"Attempting to insert: product={data['product']}, part_number={part_number}, serial_design_text={serial_design_text}, label_format={label_format}, sequence_id={sequence_id}")
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("""
                INSERT INTO serial_design (product, part_number, serial_design_text, label_format, sequence_id)
                VALUES (%s, %s, %s, %s, %s)
            """, (
                data['product'],
                part_number,
                serial_design_text,
                label_format,
                sequence_id
            ))
            
            serial_design_id = cursor.lastrowid
            print(f"Insert successful, new ID: {serial_design_id}")
            
        connection.commit()
        connection.close()
        
        return jsonify({
            'id': serial_design_id,
            'product': data['product'],
            'part_number': part_number,
            'serial_design_text': serial_design_text,
            'label_format': label_format,
            'sequence_id': sequence_id
        }), 201
    except Exception as e:
        print(f"Error creating serial design: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@serial_design_bp.route('/serial-design/<int:design_id>', methods=['PUT'])
def update_serial_design(design_id):
    """Update a serial design"""
    try:
        data = request.get_json()
        
        # Get label format (handle both snake_case and camelCase)
        label_format = data.get('label_format') or data.get('labelFormat')
        if not label_format:
            return jsonify({'error': 'label_format is required'}), 400
        
        # Get part_number and serial_design_text (trim part_number to remove spaces)
        part_number = data.get('part_number', '').strip()
        serial_design_text = data.get('serial_design_text', '')
        
        # Convert sequence_id to integer (handle both snake_case and camelCase)
        sequence_id = None
        raw_sequence_id = data.get('sequence_id') or data.get('sequenceId')
        if raw_sequence_id and str(raw_sequence_id).strip() != '':
            try:
                sequence_id = int(raw_sequence_id)
            except (ValueError, TypeError):
                return jsonify({'error': 'Invalid sequence_id format'}), 400
        
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("""
                UPDATE serial_design 
                SET product = %s, part_number = %s, serial_design_text = %s, label_format = %s, sequence_id = %s
                WHERE id = %s
            """, (
                data.get('product'),
                part_number,
                serial_design_text,
                label_format,
                sequence_id,
                design_id
            ))
            
        connection.commit()
        connection.close()
        
        return jsonify({
            'id': design_id,
            'product': data.get('product'),
            'part_number': part_number,
            'serial_design_text': serial_design_text,
            'label_format': label_format,
            'sequence_id': sequence_id
        }), 200
    except Exception as e:
        print(f"Error updating serial design: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@serial_design_bp.route('/serial-design/<int:design_id>', methods=['DELETE'])
def delete_serial_design(design_id):
    """Delete a serial design"""
    try:
        connection = get_db_connection()
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM serial_design WHERE id = %s", (design_id,))
            
        connection.commit()
        connection.close()
        
        return jsonify({'message': 'Serial design deleted successfully'})
    except Exception as e:
        print(f"Error deleting serial design: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@serial_design_bp.route('/generate-serial-number/<int:sequence_id>', methods=['GET'])
def generate_serial_number(sequence_id):
    """Generate a serial number based on sequence and serial design"""
    try:
        # Get part_number, sample_print, and counter_override from query parameters
        part_number = request.args.get('part_number', '').strip()  # Trim part number to remove spaces
        sample_print = request.args.get('sample_print', '').lower() == 'true'
        counter_override = request.args.get('counter_override', None)
        
        connection = get_db_connection()
        
        # If part_number is provided, check if there's a part-specific sequence
        if part_number:
            with connection.cursor(pymysql.cursors.DictCursor) as cursor:
                # Look for a sequence specifically created for this part number
                cursor.execute("""
                    SELECT * FROM sequences 
                    WHERE name LIKE %s 
                    ORDER BY created_at DESC 
                    LIMIT 1
                """, (f"{part_number}_sequence_%",))
                part_sequence = cursor.fetchone()
                
                if part_sequence:
                    # Use the part-specific sequence
                    sequence_id = part_sequence['id']
                    sequence = part_sequence
                else:
                    # Fall back to the original sequence
                    cursor.execute("SELECT * FROM sequences WHERE id = %s", (sequence_id,))
                    sequence = cursor.fetchone()
        else:
            # Get sequence details
            with connection.cursor(pymysql.cursors.DictCursor) as cursor:
                cursor.execute("SELECT * FROM sequences WHERE id = %s", (sequence_id,))
                sequence = cursor.fetchone()
        
        if not sequence:
            return jsonify({'error': 'Sequence not found'}), 404
            
        # Get serial design for this sequence
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            if part_number:
                # First try to get serial design for the specific part number
                cursor.execute("SELECT * FROM serial_design WHERE sequence_id = %s AND part_number = %s", (sequence_id, part_number))
                serial_design = cursor.fetchone()
                
                # If not found, fall back to any serial design for this sequence
                if not serial_design:
                    cursor.execute("SELECT * FROM serial_design WHERE sequence_id = %s", (sequence_id,))
                    serial_design = cursor.fetchone()
            else:
                # Get any serial design for this sequence
                cursor.execute("SELECT * FROM serial_design WHERE sequence_id = %s", (sequence_id,))
                serial_design = cursor.fetchone()
            
        if not serial_design:
            return jsonify({'error': 'Serial design not found for this sequence'}), 404
            
        # Initialize now variable
        now = datetime.datetime.now()
            
        # Handle sample printing differently - don't increment counter
        if sample_print:
            # For sample printing, use the starting number without incrementing the counter
            counter_value = sequence['starting_number']
        elif counter_override is not None:
            # Use the provided counter override value
            try:
                counter_value = int(counter_override)
            except (ValueError, TypeError):
                counter_value = sequence['starting_number']
        else:
            # For lot printing, use the starting number as the base and increment based on quantity
            # This will be handled in the frontend by generating the serial numbers
            counter_value = sequence['starting_number']
        
        connection.commit()
        connection.close()
        
        # Generate serial number based on sequence type and label format
        year = now.strftime("%y")
        full_year = now.strftime("%Y")
        month = now.strftime("%m")
        day = now.strftime("%d")
        
        # Get week number
        week_number = now.isocalendar()[1]
        week = str(week_number).zfill(2)
        
        # Use the actual counter value
        counter_str = str(counter_value)
        
        # Generate serial number based on sequence type and label format
        label_format = serial_design['label_format']
        
        # Replace placeholders in the label format
        # Handle different placeholder formats (case insensitive)
        serial_number = label_format
        serial_number = serial_number.replace('{{yy}}', year).replace('{{mm}}', month).replace('{{dd}}', day).replace('{{wk}}', week).replace('{{yyyy}}', full_year)
        serial_number = serial_number.replace('{{YY}}', year).replace('{{MM}}', month).replace('{{DD}}', day).replace('{{WW}}', week).replace('{{YYYY}}', full_year)
        serial_number = serial_number.replace('{yy}', year).replace('{mm}', month).replace('{dd}', day).replace('{wk}', week).replace('{yyyy}', full_year)
        serial_number = serial_number.replace('{YY}', year).replace('{MM}', month).replace('{DD}', day).replace('{WW}', week).replace('{YYYY}', full_year)
        
        # Handle nnn... patterns (various lengths)
        # For {{nnnnn}} format
        import re
        # Find all n-patterns and replace with appropriately padded counter
        def replace_n_pattern(match):
            pattern = match.group()
            if pattern.startswith('{{') and pattern.endswith('}}'):
                # {{nnn}} format
                n_count = len(pattern) - 4  # Remove {{ and }}
            else:
                # {nn} format
                n_count = len(pattern) - 2  # Remove { and }
            return counter_str.zfill(n_count)
        
        serial_number = re.sub(r'\{\{n+\}\}', replace_n_pattern, serial_number)
        serial_number = re.sub(r'\{n+\}', replace_n_pattern, serial_number)
        
        return jsonify({
            'serial_number': serial_number,
            'sequence': sequence,
            'serial_design': serial_design
        })
    except Exception as e:
        print(f"Error generating serial number: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@serial_design_bp.route('/serial-design/by-sequence/<int:sequence_id>', methods=['GET'])
def get_serial_design_by_sequence(sequence_id):
    """Get serial design by sequence ID"""
    try:
        connection = get_db_connection()
        with connection.cursor(pymysql.cursors.DictCursor) as cursor:
            cursor.execute("SELECT * FROM serial_design WHERE sequence_id = %s", (sequence_id,))
            serial_design = cursor.fetchone()
        connection.close()
        
        if serial_design:
            return jsonify(serial_design)
        else:
            return jsonify({'error': 'Serial design not found for this sequence'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@serial_design_bp.route('/sap/product-description/<part_number>', methods=['GET'])
def get_sap_product_description(part_number):
    """Get product description from SAP by part number"""
    try:
        # Get SAP credentials from environment variables
        sap_url = os.getenv('SAP_API_URL')
        sap_username = os.getenv('SAP_USERNAME')
        sap_password = os.getenv('SAP_PASSWORD')
        
        if not sap_url or not sap_username or not sap_password:
            return jsonify({'error': 'SAP configuration is missing'}), 500
        
        # Properly URL encode the part number
        encoded_part_number = urllib.parse.quote(part_number)
        # Replace the part number placeholder in the URL
        sap_url = sap_url.replace('<<PART_NUMBER>>', encoded_part_number)
        
        print(f"Making SAP request to: {sap_url}")
        print(f"Using username: {sap_username}")
        
        # Make the request to SAP API
        response = requests.get(
            sap_url,
            auth=HTTPBasicAuth(sap_username, sap_password),
            timeout=30,
            verify=False  # Disable SSL verification for now - should be True in production
        )
        
        print(f"SAP response status: {response.status_code}")
        print(f"SAP response headers: {response.headers}")
        
        # Check if request was successful
        if response.status_code == 200:
            # Parse JSON response
            sap_data = response.json()
            
            print(f"SAP response data: {sap_data}")
            
            # Extract product description from SAP response
            # The response structure may vary, so we'll look for common fields
            product_description = None
            
            # Check if response has d.results (OData format)
            if 'd' in sap_data and 'results' in sap_data['d'] and len(sap_data['d']['results']) > 0:
                # Get the first result
                product_data = sap_data['d']['results'][0]
                # Look for common description fields
                product_description = (
                    product_data.get('ProductDescription') or 
                    product_data.get('Description') or 
                    product_data.get('ProductName') or
                    product_data.get('Name')
                )
            # Check if response is directly a list or object
            elif isinstance(sap_data, list) and len(sap_data) > 0:
                product_data = sap_data[0]
                product_description = (
                    product_data.get('ProductDescription') or 
                    product_data.get('Description') or 
                    product_data.get('ProductName') or
                    product_data.get('Name')
                )
            elif isinstance(sap_data, dict):
                # Handle the case where the response is directly the product data (not in results array)
                product_description = (
                    sap_data.get('ProductDescription') or 
                    sap_data.get('Description') or 
                    sap_data.get('ProductName') or
                    sap_data.get('Name')
                )
                # If we didn't find it in the top level, check if it's the OData format with a single result
                if not product_description and 'd' in sap_data:
                    product_description = (
                        sap_data['d'].get('ProductDescription') or
                        sap_data['d'].get('Description') or
                        sap_data['d'].get('ProductName') or
                        sap_data['d'].get('Name')
                    )
            
            if product_description:
                return jsonify({'productDescription': product_description})
            else:
                return jsonify({'error': 'Product description not found in SAP response'}), 404
        else:
            # Try to get error message from response
            try:
                error_text = response.text
            except:
                error_text = 'Unknown error'
            return jsonify({'error': f'SAP API request failed with status {response.status_code}: {error_text}'}), response.status_code
            
    except requests.exceptions.RequestException as e:
        return jsonify({'error': f'Error connecting to SAP: {str(e)}'}), 500
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Unexpected error: {str(e)}'}), 500


@serial_design_bp.route('/sap/production-order/<order_number>', methods=['GET'])
def get_sap_production_order(order_number):
    """Get production order details from SAP by order number"""
    try:
        # Get SAP credentials and production order API URL from environment variables
        sap_url = os.getenv('SAP_PRODUCTION_ORDER_API_URL')
        sap_username = os.getenv('SAP_USERNAME')
        sap_password = os.getenv('SAP_PASSWORD')
        
        if not sap_url or not sap_username or not sap_password:
            return jsonify({'error': 'SAP configuration is missing'}), 500
        
        # Properly URL encode the order number
        encoded_order_number = urllib.parse.quote(order_number)
        # Replace the order number placeholder in the URL
        sap_url = sap_url.replace('<<ORDER_NUMBER>>', encoded_order_number)
        
        print(f"Making SAP production order request to: {sap_url}")
        print(f"Using username: {sap_username}")
        
        # Make the request to SAP API
        response = requests.get(
            sap_url,
            auth=HTTPBasicAuth(sap_username, sap_password),
            timeout=30,
            verify=False  # Disable SSL verification for now - should be True in production
        )
        
        print(f"SAP production order response status: {response.status_code}")
        print(f"SAP production order response headers: {response.headers}")
        
        # Check if request was successful
        if response.status_code == 200:
            # Parse JSON response
            sap_data = response.json()
            
            print(f"SAP production order response data: {sap_data}")
            
            # Extract production order details from SAP response
            material = None
            material_name = None
            total_quantity = None
            
            # Check if response has d.results (OData format)
            if 'd' in sap_data and 'results' in sap_data['d'] and len(sap_data['d']['results']) > 0:
                # Get the first result
                order_data = sap_data['d']['results'][0]
                # Extract the required fields
                material = order_data.get('Material')
                material_name = order_data.get('MaterialName')
                total_quantity = order_data.get('TotalQuantity')
            # Check if response is directly a list or object
            elif isinstance(sap_data, list) and len(sap_data) > 0:
                order_data = sap_data[0]
                material = order_data.get('Material')
                material_name = order_data.get('MaterialName')
                total_quantity = order_data.get('TotalQuantity')
            elif isinstance(sap_data, dict):
                # Handle the case where the response is directly the order data (not in results array)
                material = sap_data.get('Material')
                material_name = sap_data.get('MaterialName')
                total_quantity = sap_data.get('TotalQuantity')
                # If we didn't find it in the top level, check if it's the OData format with a single result
                if not material and 'd' in sap_data:
                    material = sap_data['d'].get('Material')
                    material_name = sap_data['d'].get('MaterialName')
                    total_quantity = sap_data['d'].get('TotalQuantity')
            
            if material and material_name and total_quantity:
                return jsonify({
                    'material': material,
                    'materialName': material_name,
                    'totalQuantity': total_quantity
                })
            else:
                return jsonify({'error': 'Required fields not found in SAP production order response'}), 404
        else:
            # Try to get error message from response
            try:
                error_text = response.text
            except:
                error_text = 'Unknown error'
            return jsonify({'error': f'SAP API request failed with status {response.status_code}: {error_text}'}), response.status_code
            
    except requests.exceptions.RequestException as e:
        return jsonify({'error': f'Error connecting to SAP: {str(e)}'}), 500
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': f'Unexpected error: {str(e)}'}), 500
