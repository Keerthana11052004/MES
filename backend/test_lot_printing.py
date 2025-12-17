import requests
import json

# Test data
data = {
    "production_order": "PO-2025-001",
    "product": "Test Product",
    "product_name": "Test Product Name",
    "qty": 100,
    "label_name": "Test Label",
    "sequence_id": 12,
    "week_code": "49",
    "month_code": "12",
    "starting_number": 1,
    "ending_number": 100
}

try:
    # Make the request
    response = requests.post('http://localhost:5000/api/lot-printing', json=data)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")