import pymysql
import os
import json
from flask import Blueprint, request, jsonify, send_file, make_response
from dotenv import load_dotenv
import io
import win32print
import win32ui
from PIL import Image
import tempfile
import base64
from io import BytesIO

# Load environment variables
load_dotenv()

zpl_bp = Blueprint('zpl', __name__)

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

def determine_optimal_dpi(label_width, label_height):
    """
    Determine the optimal DPI for label printing based on label size.
    
    For small labels (< 1.5 inch in either dimension), use 300 DPI for better quality.
    For larger labels, use 203 DPI (standard Zebra density).
    
    Args:
        label_width (float): Label width in inches
        label_height (float): Label height in inches
        
    Returns:
        int: Optimal DPI (203 or 300)
    """
    # For labels with either dimension less than 1.5 inch, use 300 DPI for better clarity
    if label_width < 1.5 or label_height < 1.5:
        return 300
    else:
        return 203
def json_to_zpl(label_spec):
    """
    Convert label specification JSON to ZPL format with improved quality for small labels
    
    Args:
        label_spec (dict): Label specification containing elements, dimensions, etc.
        
    Returns:
        str: ZPL formatted string
    """
    # Extract label dimensions
    label_width = float(label_spec.get('label_width', 4))
    label_height = float(label_spec.get('label_height', 2))
    
    # Handle different element formats
    elements_data = label_spec.get('elements', [])
    
    # Normalize elements to a list format
    if isinstance(elements_data, dict):
        # Handle case where elements is a dict with 'objects' key
        if 'objects' in elements_data:
            elements = elements_data['objects']
        else:
            # Handle other dict formats
            elements = [elements_data]
    elif isinstance(elements_data, list):
        # Already in correct format
        elements = elements_data
    else:
        # Handle unexpected format
        elements = []
    
    # Determine optimal DPI based on label size
    dpi = determine_optimal_dpi(label_width, label_height)
    
    # Calculate label length in dots
    # 1 inch = dpi dots
    label_length_dots = int(label_height * dpi)
    label_width_dots = int(label_width * dpi)
    
    # Start ZPL command
    zpl_commands = []
    zpl_commands.append("^XA")  # Start format
    zpl_commands.append(f"^LL{label_length_dots}")  # Label length
    zpl_commands.append(f"^PW{label_width_dots}")   # Label width
    zpl_commands.append("^LH0,0")  # Label home position
    
    # Process each element
    for element in elements:
        element_type = element.get('type', '')
        x = int(element.get('x', 0))
        y = int(element.get('y', 0))
        width = int(element.get('width', 100))
        height = int(element.get('height', 50))
        content = element.get('content', '')
        
        # Convert coordinates from pixels (96 DPI screen) to dots (printer DPI)
        x_dots = int(x * (dpi / 96))
        y_dots = int(y * (dpi / 96))
        width_dots = int(width * (dpi / 96))
        height_dots = int(height * (dpi / 96))
        
        if element_type == 'text' or element_type == 'productName' or element_type == 'partNumber' or element_type == 'sequenceNumber':
            # Add text field with appropriate sizing for small labels
            font_size = element.get('fontSize', 12)
            font_color = element.get('fontColor', '#000000')
            
            # Convert font size from pixels (frontend) to dots (ZPL) using adjusted scaling
            # The frontend uses a different scaling reference, so we adjust the conversion factor
            # to better match visual appearance between preview and printed output
            font_height_dots = int(font_size * (dpi / 150))  # Adjusted scaling factor
            font_width_dots = int(font_size * (dpi / 150) * 0.6)  # Width typically narrower than height for readable text
            
            # Ensure minimum readable sizes
            font_height_dots = max(font_height_dots, 15)
            font_width_dots = max(font_width_dots, 8)
            
            font = '0'  # Font 0
            
            # Add font color support (black is default, no need for color command)
            # ZPL uses ^FR for reverse printing (white text on black background)
            # For better visibility, we'll enhance contrast
            if font_color.lower() == '#ffffff' or font_color.lower() == 'white':
                # White text (reverse printing) with enhanced darkness
                zpl_commands.append(f"^FO{x_dots},{y_dots}^FR^A{font},N,{font_height_dots},{font_width_dots}^FD{content}^FS")
            else:
                # Default to black text with enhanced darkness
                zpl_commands.append(f"^FO{x_dots},{y_dots}^A{font},N,{font_height_dots},{font_width_dots}^FD{content}^FS")
        elif element_type == 'barcode':
            # Add barcode with improved quality settings
            barcode_format = label_spec.get('barcode_format', 'code128')
            if barcode_format.lower() == 'qrcode':
                # QR Code - adjust size based on DPI for better readability
                if dpi == 300:
                    # Larger QR code for 300 DPI
                    zpl_commands.append(f"^FO{x_dots},{y_dots}^BQN,2,15^FDLA,{content}^FS")
                else:
                    # Standard QR code for 203 DPI
                    zpl_commands.append(f"^FO{x_dots},{y_dots}^BQN,2,10^FDLA,{content}^FS")
            else:
                # Code128 Barcode with human readable text and appropriate height
                # Ensure minimum height for scannability and add quiet zones
                if dpi == 300:
                    # Adjust barcode height for 300 DPI with improved scannability
                    barcode_height = max(height_dots, 80)  # Increased minimum height for better readability
                    # Add quiet zones (N,M,Y parameters) and ensure human readable text
                    zpl_commands.append(f"^FO{x_dots},{y_dots}^BCN,{barcode_height},Y,N,Y^FD{content}^FS")
                else:
                    # Standard barcode height for 203 DPI with improved scannability
                    barcode_height = max(height_dots, 60)  # Increased minimum height for better readability
                    # Add quiet zones (N,M,Y parameters) and ensure human readable text
                    zpl_commands.append(f"^FO{x_dots},{y_dots}^BCN,{barcode_height},Y,N,Y^FD{content}^FS")
                
        elif element_type == 'image' and element.get('imageUrl'):
            # Handle image elements with improved quality
            # For small labels, ensure images are clear and scannable
            # Note: Actual image conversion to ZPL graphics would require more complex processing
            # For now, we'll improve the placeholder with better visibility
            if dpi == 300:
                # Thicker border for 300 DPI with better visibility
                zpl_commands.append(f"^FO{x_dots},{y_dots}^GB{width_dots},{height_dots},8,B^FS")
                zpl_commands.append(f"^FO{x_dots + 20},{y_dots + (height_dots // 2) - 20}^A0,N,40,40^FD[IMAGE]^FS")
            else:
                # Standard border for 203 DPI with better visibility
                zpl_commands.append(f"^FO{x_dots},{y_dots}^GB{width_dots},{height_dots},5,B^FS")
                zpl_commands.append(f"^FO{x_dots + 15},{y_dots + (height_dots // 2) - 15}^A0,N,30,30^FD[IMAGE]^FS")
    
    # End ZPL command
    zpl_commands.append("^XZ")
    
    return '\n'.join(zpl_commands)

@zpl_bp.route('/convert-to-zpl/<int:spec_id>', methods=['GET'])
def convert_label_to_zpl(spec_id):
    """Convert a label specification to ZPL format"""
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
                
            # Parse JSON elements and normalize format
            if isinstance(label_spec['elements'], str):
                label_spec['elements'] = json.loads(label_spec['elements'])
            
            # Normalize elements to a list format
            elements_data = label_spec.get('elements', [])
            if isinstance(elements_data, dict):
                # Handle case where elements is a dict with 'objects' key
                if 'objects' in elements_data:
                    label_spec['elements'] = elements_data['objects']
                else:
                    # Handle other dict formats
                    label_spec['elements'] = [elements_data]
            elif isinstance(elements_data, list):
                # Already in correct format
                label_spec['elements'] = elements_data
            else:
                # Handle unexpected format
                label_spec['elements'] = []
                
        connection.close()
        
        # Convert to ZPL
        zpl_content = json_to_zpl(label_spec)
        
        # Return ZPL content
        return jsonify({
            'zpl_content': zpl_content,
            'label_spec_id': spec_id
        })
        
    except Exception as e:
        print(f"Error converting label to ZPL: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@zpl_bp.route('/generate-zpl-file/<int:spec_id>', methods=['GET'])
def generate_zpl_file(spec_id):
    """Generate a ZPL file for download"""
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
                
            # Parse JSON elements and normalize format
            if isinstance(label_spec['elements'], str):
                label_spec['elements'] = json.loads(label_spec['elements'])
            
            # Normalize elements to a list format
            elements_data = label_spec.get('elements', [])
            if isinstance(elements_data, dict):
                # Handle case where elements is a dict with 'objects' key
                if 'objects' in elements_data:
                    label_spec['elements'] = elements_data['objects']
                else:
                    # Handle other dict formats
                    label_spec['elements'] = [elements_data]
            elif isinstance(elements_data, list):
                # Already in correct format
                label_spec['elements'] = elements_data
            else:
                # Handle unexpected format
                label_spec['elements'] = []
                
        connection.close()
        
        # Convert to ZPL
        zpl_content = json_to_zpl(label_spec)
        
        # Create a temporary file
        temp_file = tempfile.NamedTemporaryFile(mode='w', suffix='.zpl', delete=False)
        temp_file.write(zpl_content)
        temp_file.close()
        
        # Return the file for download
        return send_file(temp_file.name, as_attachment=True, download_name=f'label_{spec_id}.zpl')
        
    except Exception as e:
        print(f"Error generating ZPL file: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@zpl_bp.route('/print-zpl/<int:spec_id>', methods=['POST'])
def print_zpl(spec_id):
    """Send ZPL to printer"""
    try:
        # Get printer name from request
        data = request.get_json()
        printer_name = data.get('printer_name', '')
        
        if not printer_name:
            return jsonify({'error': 'Printer name is required'}), 400
        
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
                
            # Parse JSON elements and normalize format
            if isinstance(label_spec['elements'], str):
                label_spec['elements'] = json.loads(label_spec['elements'])
            
            # Normalize elements to a list format
            elements_data = label_spec.get('elements', [])
            if isinstance(elements_data, dict):
                # Handle case where elements is a dict with 'objects' key
                if 'objects' in elements_data:
                    label_spec['elements'] = elements_data['objects']
                else:
                    # Handle other dict formats
                    label_spec['elements'] = [elements_data]
            elif isinstance(elements_data, list):
                # Already in correct format
                label_spec['elements'] = elements_data
            else:
                # Handle unexpected format
                label_spec['elements'] = []
                
        connection.close()
        
        # Convert to ZPL
        zpl_content = json_to_zpl(label_spec)
        
        # Send to printer
        # Open the printer
        hPrinter = win32print.OpenPrinter(printer_name)
        
        try:
            # Start a print job
            hJob = win32print.StartDocPrinter(hPrinter, 1, ("Label Print Job", None, "RAW"))
            win32print.StartPagePrinter(hPrinter)
            
            # Send the ZPL data
            # ZPL commands are binary data that should be sent as-is
            # Do not encode as UTF-8 to prevent data corruption
            if isinstance(zpl_content, str):
                # Convert string to bytes without UTF-8 encoding to preserve raw ZPL
                zpl_bytes = zpl_content.encode('latin-1')  # Use latin-1 to preserve byte values
            else:
                zpl_bytes = zpl_content
                
            win32print.WritePrinter(hPrinter, zpl_bytes)
            
            # End the print job
            win32print.EndPagePrinter(hPrinter)
            win32print.EndDocPrinter(hPrinter)
            
        finally:
            win32print.ClosePrinter(hPrinter)
        
        return jsonify({
            'message': 'Label sent to printer successfully',
            'label_spec_id': spec_id,
            'printer': printer_name
        })
        
    except Exception as e:
        print(f"Error printing ZPL: {str(e)}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500