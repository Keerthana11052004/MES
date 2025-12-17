import requests
import json

# Test data for updating individual record status
data = {
    "status": "printed"
}

try:
    # Make the request to update individual record status
    response = requests.put('http://localhost:5000/api/lot-individuals/1', json=data)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
except Exception as e:
    print(f"Error: {e}")

# Test fetching the updated record
try:
    response = requests.get('http://localhost:5000/api/lot-individuals/lot/24')
    print(f"\nFetch Status Code: {response.status_code}")
    if response.status_code == 200:
        records = response.json()
        print("First record after update:")
        record = records[0]
        print(f"  - ID: {record['id']}, Serial: {record['serial_number']}, Status: {record['status']}")
except Exception as e:
    print(f"Error fetching records: {e}")