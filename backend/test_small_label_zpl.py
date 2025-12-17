import sys
import os
sys.path.append(os.path.join(os.path.dirname(__file__), 'controllers'))

from zpl_controller import json_to_zpl

# Test data for small labels
test_cases = [
    # Maximum size label: 0.99" × 0.395"
    {
        'name': 'Maximum Size Label',
        'label_width': 0.99,
        'label_height': 0.395,
        'elements': [
            {
                'type': 'productName',
                'x': 10,
                'y': 5,
                'content': 'MAX PROD',
                'fontSize': 12
            },
            {
                'type': 'partNumber',
                'x': 10,
                'y': 25,
                'content': 'PN-MAX',
                'fontSize': 10
            },
            {
                'type': 'barcode',
                'x': 10,
                'y': 45,
                'width': 80,
                'height': 25,
                'content': 'SN-MAX001'
            }
        ]
    },
    # Minimum size label: 0.262" × 0.265"
    {
        'name': 'Minimum Size Label',
        'label_width': 0.262,
        'label_height': 0.265,
        'elements': [
            {
                'type': 'productName',
                'x': 5,
                'y': 5,
                'content': 'MIN',
                'fontSize': 8
            },
            {
                'type': 'barcode',
                'x': 5,
                'y': 20,
                'width': 20,
                'height': 15,
                'content': 'MIN001'
            }
        ]
    },
    # Moderate size label: 0.7" × 0.395"
    {
        'name': 'Moderate Size Label',
        'label_width': 0.7,
        'label_height': 0.395,
        'elements': [
            {
                'type': 'productName',
                'x': 10,
                'y': 5,
                'content': 'MOD PROD',
                'fontSize': 12
            },
            {
                'type': 'partNumber',
                'x': 10,
                'y': 25,
                'content': 'PN-MOD',
                'fontSize': 10
            },
            {
                'type': 'barcode',
                'x': 10,
                'y': 45,
                'width': 60,
                'height': 25,
                'content': 'SN-MOD001'
            }
        ]
    }
]

print("Testing ZPL conversion for small labels...")
print("=" * 50)

for i, test_case in enumerate(test_cases):
    print(f"\n{i+1}. {test_case['name']}: {test_case['label_width']:.3f}\" × {test_case['label_height']:.3f}\"")
    print("-" * 30)
    
    # Convert to ZPL
    zpl_output = json_to_zpl(test_case)
    print(zpl_output)
    
    # Also print the DPI used
    from zpl_controller import determine_optimal_dpi
    dpi = determine_optimal_dpi(test_case['label_width'], test_case['label_height'])
    print(f"\nOptimal DPI: {dpi}")

print("\n" + "=" * 50)
print("Test completed.")