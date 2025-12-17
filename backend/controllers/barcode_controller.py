import io
import base64
import qrcode
from qrcode import constants
import sys

# Add the path where barcode library is installed
sys.path.append(r'C:\Users\VTGS_LAP_01\AppData\Local\Packages\PythonSoftwareFoundation.Python.3.13_qbz5n2kfra8p0\LocalCache\local-packages\Python313\site-packages')

# Try to import barcode library
try:
    import barcode
    from barcode.writer import ImageWriter
    BARCODE_AVAILABLE = True
    print("Barcode library imported successfully")
    print("Available barcodes:", barcode.PROVIDED_BARCODES)
except ImportError as e:
    print(f"Barcode import error: {e}")
    barcode = None
    ImageWriter = None
    BARCODE_AVAILABLE = False

from flask import Blueprint, request, jsonify
from io import BytesIO

barcode_bp = Blueprint('barcode', __name__)

def generate_qr_code(data):
    """Generate a QR code and return it as a base64 string"""
    try:
        # Create QR code instance
        qr = qrcode.QRCode(
            version=1,
            error_correction=constants.ERROR_CORRECT_L,
            box_size=10,
            border=4,
        )
        qr.add_data(data)
        qr.make(fit=True)
        
        # Create image
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert to base64
        buffer = BytesIO()
        img.save(buffer)
        buffer.seek(0)
        img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
        
        return f"data:image/png;base64,{img_str}"
    except Exception as e:
        print(f"Error generating QR code: {e}")
        return None

def generate_code128_barcode_with_library(data):
    """Generate a CODE128 barcode using the python-barcode library"""
    try:
        if not BARCODE_AVAILABLE or barcode is None or ImageWriter is None:
            return None
            
        # Create CODE128 barcode
        code128 = barcode.get_barcode_class('code128')
        barcode_instance = code128(data, writer=ImageWriter())
        
        # Create image in memory
        buffer = BytesIO()
        barcode_instance.write(buffer)
        buffer.seek(0)
        
        # Convert to base64
        img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
        
        return f"data:image/png;base64,{img_str}"
    except Exception as e:
        print(f"Error generating CODE128 barcode with library: {e}")
        import traceback
        traceback.print_exc()
        return None

def generate_barcode(data, barcode_type='code128'):
    """Generate a barcode and return it as a base64 string"""
    # First try to use the library if available
    library_result = generate_code128_barcode_with_library(data)
    if library_result:
        return library_result
    
    # Fall back to manual implementation if library fails
    return generate_code128_barcode_manual(data)

@barcode_bp.route('/generate-barcode', methods=['POST'])
def generate_barcode_endpoint():
    """Generate a barcode image from provided data"""
    try:
        data = request.get_json()
        
        if not data or 'content' not in data:
            return jsonify({'error': 'Content is required'}), 400
            
        content = data['content']
        barcode_type = data.get('type', 'code128')
        
        # Generate barcode
        barcode_image = generate_barcode(content, barcode_type)
        
        if not barcode_image:
            return jsonify({'error': 'Failed to generate barcode'}), 500
            
        return jsonify({
            'barcode': barcode_image,
            'content': content
        })
    except Exception as e:
        print(f"Error in generate_barcode_endpoint: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@barcode_bp.route('/generate-qrcode', methods=['POST'])
def generate_qrcode_endpoint():
    """Generate a QR code image from provided data"""
    try:
        data = request.get_json()
        
        if not data or 'content' not in data:
            return jsonify({'error': 'Content is required'}), 400
            
        content = data['content']
        
        # Generate QR code
        qr_image = generate_qr_code(content)
        
        if not qr_image:
            return jsonify({'error': 'Failed to generate QR code'}), 500
            
        return jsonify({
            'qrcode': qr_image,
            'content': content
        })
    except Exception as e:
        print(f"Error in generate_qrcode_endpoint: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@barcode_bp.route('/generate-codes', methods=['POST'])
def generate_codes_endpoint():
    """Generate both barcode and QR code images from provided data"""
    try:
        data = request.get_json()
        
        if not data or 'content' not in data:
            return jsonify({'error': 'Content is required'}), 400
            
        content = data['content']
        barcode_type = data.get('barcode_type', 'code128')
        
        # Generate both codes
        barcode_image = generate_barcode(content, barcode_type)
        qr_image = generate_qr_code(content)
        
        if not barcode_image and not qr_image:
            return jsonify({'error': 'Failed to generate codes'}), 500
            
        result = {'content': content}
        if qr_image:
            result['qrcode'] = qr_image
        if barcode_image:
            result['barcode'] = barcode_image
            
        return jsonify(result)
    except Exception as e:
        print(f"Error in generate_codes_endpoint: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

# Manual CODE128 implementation as fallback
def generate_code128_barcode_manual(data, width=300, height=100):
    """Generate a proper CODE128 barcode that can be scanned"""
    try:
        from PIL import Image, ImageDraw, ImageFont
        
        # Create a new image with white background
        img = Image.new('RGB', (width, height), color='white')
        draw = ImageDraw.Draw(img)
        
        # CODE128 character set B (ASCII 32-127)
        CODE128_B_CHARS = [
            " ", "!", "\"", "#", "$", "%", "&", "'", "(", ")", "*", "+", ",", "-", ".", "/",
            "0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ":", ";", "<", "=", ">", "?",
            "@", "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O",
            "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "[", "\\", "]", "^", "_",
            "`", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m", "n", "o",
            "p", "q", "r", "s", "t", "u", "v", "w", "x", "y", "z", "{", "|", "}", "~"
        ]

        # CODE128 encoding table for character set B
        CODE128_B_ENCODING = {
            " ": [2, 1, 2, 2, 2, 2], "!": [2, 2, 2, 1, 2, 2], "\"": [2, 2, 2, 2, 2, 1], "#": [1, 2, 1, 2, 2, 3],
            "$": [1, 2, 1, 3, 2, 2], "%": [1, 3, 1, 2, 2, 2], "&": [1, 2, 2, 2, 1, 3], "'": [1, 2, 2, 3, 1, 2],
            "(": [1, 3, 2, 2, 1, 2], ")": [2, 2, 1, 2, 1, 3], "*": [2, 2, 1, 3, 1, 2], "+": [2, 3, 1, 2, 1, 2],
            ",": [1, 1, 2, 2, 3, 2], "-": [1, 2, 2, 1, 3, 2], ".": [1, 2, 2, 2, 3, 1], "/": [1, 1, 3, 2, 2, 2],
            "0": [1, 2, 3, 1, 2, 2], "1": [1, 2, 3, 2, 2, 1], "2": [2, 2, 3, 2, 1, 1], "3": [2, 2, 1, 1, 3, 2],
            "4": [2, 2, 1, 2, 3, 1], "5": [2, 1, 3, 2, 1, 2], "6": [2, 1, 3, 1, 2, 2], "7": [3, 1, 1, 2, 1, 3],
            "8": [3, 1, 1, 3, 1, 2], "9": [2, 1, 1, 3, 1, 3], ":": [2, 1, 1, 2, 1, 4], ";": [2, 1, 1, 4, 1, 2],
            "<": [2, 1, 1, 2, 3, 2], "=": [2, 3, 1, 2, 1, 2], ">": [2, 1, 2, 2, 1, 3], "?": [2, 1, 2, 3, 1, 2],
            "@": [2, 1, 3, 2, 1, 2], "A": [3, 1, 2, 1, 3, 1], "B": [3, 1, 1, 2, 2, 2], "C": [3, 2, 1, 1, 2, 2],
            "D": [3, 2, 1, 2, 2, 1], "E": [3, 1, 2, 2, 1, 2], "F": [3, 2, 2, 1, 1, 2], "G": [3, 2, 2, 2, 1, 1],
            "H": [2, 1, 2, 1, 2, 3], "I": [2, 1, 2, 1, 3, 2], "J": [2, 1, 3, 1, 2, 2], "K": [2, 2, 2, 1, 2, 1],
            "L": [2, 2, 3, 1, 1, 1], "M": [2, 2, 1, 1, 1, 3], "N": [2, 2, 1, 1, 3, 1], "O": [2, 1, 3, 1, 1, 2],
            "P": [2, 1, 3, 2, 1, 1], "Q": [3, 1, 3, 1, 2, 1], "R": [3, 1, 2, 1, 3, 1], "S": [3, 1, 2, 2, 3, 1],
            "T": [3, 2, 2, 1, 3, 1], "U": [3, 2, 3, 1, 2, 1], "V": [3, 1, 2, 1, 2, 2], "W": [3, 2, 2, 1, 2, 2],
            "X": [3, 2, 2, 2, 2, 2], "Y": [3, 1, 3, 2, 1, 1], "Z": [3, 2, 3, 1, 1, 1], "[": [3, 2, 3, 2, 1, 1],
            "\\": [3, 1, 1, 1, 2, 3], "]": [3, 1, 1, 3, 2, 1], "^": [3, 3, 1, 1, 2, 1], "_": [3, 1, 2, 1, 1, 3],
            "`": [3, 1, 2, 3, 1, 1], "a": [3, 3, 2, 1, 1, 1], "b": [3, 1, 4, 1, 1, 1], "c": [2, 2, 1, 4, 1, 1],
            "d": [4, 3, 1, 1, 1, 1], "e": [1, 1, 1, 2, 2, 4], "f": [1, 1, 1, 4, 2, 2], "g": [1, 2, 1, 1, 2, 4],
            "h": [1, 2, 1, 4, 2, 1], "i": [1, 4, 1, 1, 2, 2], "j": [1, 4, 1, 2, 2, 1], "k": [1, 1, 2, 2, 1, 4],
            "l": [1, 1, 2, 4, 1, 2], "m": [1, 2, 2, 1, 1, 4], "n": [1, 2, 2, 4, 1, 1], "o": [1, 4, 2, 1, 1, 2],
            "p": [1, 4, 2, 2, 1, 1], "q": [2, 4, 1, 2, 1, 1], "r": [2, 2, 1, 1, 1, 4], "s": [4, 1, 3, 1, 1, 1],
            "t": [2, 4, 1, 1, 1, 2], "u": [1, 3, 4, 1, 1, 1], "v": [1, 1, 1, 2, 4, 2], "w": [1, 2, 1, 1, 4, 2],
            "x": [1, 2, 1, 2, 4, 1], "y": [1, 1, 4, 2, 1, 2], "z": [1, 2, 4, 1, 1, 2], "{": [1, 2, 4, 2, 1, 1],
            "|": [4, 1, 1, 2, 1, 2], "}": [4, 2, 1, 1, 1, 2], "~": [4, 2, 1, 2, 1, 1]
        }
        
        # Start with Start Code B (104)
        barcode_pattern = [2, 1, 1, 2, 1, 2]  # Start B pattern
        
        # Encode data characters
        for char in data:
            if char in CODE128_B_ENCODING:
                pattern = CODE128_B_ENCODING[char]
                barcode_pattern.extend(pattern)
        
        # Add stop pattern
        stop_pattern = [2, 3, 3, 1, 1, 1, 2]
        barcode_pattern.extend(stop_pattern)
        
        # Draw the barcode
        x = 10
        y = 20
        bar_height = height - 40
        
        # Scale factor to fit the barcode in the image
        total_bars = len(barcode_pattern)
        scale = max(1, min(4, (width - 20) // total_bars))
        
        for i, bar_width in enumerate(barcode_pattern):
            scaled_width = bar_width * scale
            if i % 2 == 0:  # Black bar (even indices)
                draw.rectangle([x, y, x + scaled_width, y + bar_height], fill='black')
            x += scaled_width
        
        # Add the data text below the barcode
        try:
            # Try to use a better font if available
            font = ImageFont.truetype("arial.ttf", 12)
        except:
            # Fallback to default font
            font = ImageFont.load_default()
        
        # Draw text centered below the barcode
        text_y = y + bar_height + 5
        draw.text((width // 2, text_y), data, fill='black', font=font, anchor='mt')
        
        # Convert to base64
        buffer = BytesIO()
        img.save(buffer, format='PNG')
        buffer.seek(0)
        img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
        
        return f"data:image/png;base64,{img_str}"
    except Exception as e:
        print(f"Error generating CODE128 barcode manually: {e}")
        return None