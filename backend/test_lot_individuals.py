import requests
import json

# Generate serial numbers for testing
serial_numbers = []
for i in range(1, 101):  # Generate 100 serial numbers
    serial_numbers.append(f"VT2549{i:05d}")

# Test data for creating individual records
data = {
    "lot_printing_id": 24,
    "serial_numbers": serial_numbers
}

try:
    # Make the request to create individual records
    response = requests.post('http://localhost:5000/api/lot-individuals', json=data)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")

# Test fetching individual records for the lot
try:
    response = requests.get('http://localhost:5000/api/lot-individuals/lot/24')
    print(f"\nFetch Status Code: {response.status_code}")
    if response.status_code == 200:
        records = response.json()
        print(f"Number of individual records: {len(records)}")
        print("First 5 records:")
        for record in records[:5]:
            print(f"  - ID: {record['id']}, Serial: {record['serial_number']}")
except Exception as e:
    print(f"Error fetching records: {e}")