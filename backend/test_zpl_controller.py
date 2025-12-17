import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), 'controllers'))

from zpl_controller import json_to_zpl

# Test data
test_label_spec = {
    'label_width': 4,
    'label_height': 2,
    'barcode_format': 'code128',
    'elements': [
        {
            'type': 'productName',
            'x': 50,
            'y': 20,
            'content': 'Test Product',
            'fontSize': 16
        },
        {
            'type': 'partNumber',
            'x': 50,
            'y': 60,
            'content': 'PN-12345',
            'fontSize': 14
        },
        {
            'type': 'sequenceNumber',
            'x': 50,
            'y': 100,
            'content': 'SN-0001',
            'fontSize': 12
        },
        {
            'type': 'barcode',
            'x': 50,
            'y': 140,
            'width': 200,
            'height': 50,
            'content': 'SN-0001'
        }
    ]
}

# Convert to ZPL
zpl_output = json_to_zpl(test_label_spec)
print("Generated ZPL:")
print(zpl_output)