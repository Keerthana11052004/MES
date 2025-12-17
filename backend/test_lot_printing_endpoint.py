import requests
import json

# Test the lot printing endpoint directly
def test_lot_printing_endpoint():
    base_url = "http://localhost:5000/api"
    
    # Test data for lot printing
    lot_printing_data = {
        "production_order": "PO-TEST-001",
        "product": "12345",
        "product_name": "Test Product",
        "qty": 5,
        "label_name": "Test Label",
        "sequence_id": 12  # Using sequence ID 12 as seen in your logs
    }
    
    print("Testing lot printing endpoint...")
    print(f"Sending data: {json.dumps(lot_printing_data, indent=2)}")
    
    try:
        response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 201:
            print("✅ Lot printing record created successfully!")
            lot_data = response.json()
            print(f"Lot Printing ID: {lot_data.get('id')}")
            print(f"Starting Number: {lot_data.get('starting_number')}")
            print(f"Ending Number: {lot_data.get('ending_number')}")
            
            # Test creating individual records
            individuals_data = {
                "lot_printing_id": lot_data['id'],
                "serial_numbers": [f"TEST-{i:05d}" for i in range(lot_data['starting_number'], lot_data['ending_number'] + 1)]
            }
            
            print("\nTesting lot individuals endpoint...")
            individuals_response = requests.post(f"{base_url}/lot-individuals", json=individuals_data)
            print(f"Individuals Status Code: {individuals_response.status_code}")
            print(f"Individuals Response: {json.dumps(individuals_response.json(), indent=2)}")
            
    except Exception as e:
        print(f"❌ Error testing lot printing endpoint: {e}")

if __name__ == "__main__":
    test_lot_printing_endpoint()