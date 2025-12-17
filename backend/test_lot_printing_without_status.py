import requests
import json

# Test the lot printing functionality without status column
def test_lot_printing_without_status():
    base_url = "http://localhost:5000/api"
    
    print("Testing lot printing functionality without status column...")
    print("=" * 60)
    
    # Test data for lot printing
    lot_printing_data = {
        "production_order": "PO-TEST-WITHOUT-STATUS",
        "product": "12345",
        "product_name": "Test Product Without Status",
        "qty": 3,
        "label_name": "Test Label Without Status",
        "sequence_id": 12
    }
    
    print("Step 1: Creating lot printing record")
    print(f"Sending data: {json.dumps(lot_printing_data, indent=2)}")
    
    try:
        # Create lot printing record
        response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data)
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 201:
            lot_data = response.json()
            print(f"✅ Lot printing record created successfully!")
            print(f"Response: {json.dumps(lot_data, indent=2)}")
            
            lot_printing_id = lot_data['id']
            starting_number = lot_data['starting_number']
            ending_number = lot_data['ending_number']
            
            # Test creating individual records without status
            print("\nStep 2: Creating individual records without status")
            serial_numbers = [f"TEST-{i:05d}" for i in range(starting_number, ending_number + 1)]
            individuals_data = {
                "lot_printing_id": lot_printing_id,
                "serial_numbers": serial_numbers
            }
            
            print(f"Sending individuals data: {json.dumps(individuals_data, indent=2)}")
            individuals_response = requests.post(f"{base_url}/lot-individuals", json=individuals_data)
            print(f"Status Code: {individuals_response.status_code}")
            
            if individuals_response.status_code == 201:
                individuals_result = individuals_response.json()
                print(f"✅ Individuals records created successfully!")
                print(f"Response: {json.dumps(individuals_result, indent=2)}")
                
                # Test fetching individual records
                print("\nStep 3: Fetching individual records")
                fetch_response = requests.get(f"{base_url}/lot-individuals/lot/{lot_printing_id}")
                print(f"Status Code: {fetch_response.status_code}")
                
                if fetch_response.status_code == 200:
                    fetched_records = fetch_response.json()
                    print(f"✅ Fetched {len(fetched_records)} individual records successfully!")
                    print("First 3 records:")
                    for record in fetched_records[:3]:
                        print(f"  - ID: {record['id']}, Serial: {record['serial_number']}")
                        
                    # Verify that there's no status field in the records
                    if 'status' in fetched_records[0]:
                        print("❌ Error: Status field still present in records")
                    else:
                        print("✅ Verified: No status field in records")
                else:
                    print(f"❌ Error fetching individual records: {fetch_response.text}")
            else:
                print(f"❌ Error creating individuals: {individuals_response.text}")
        else:
            print(f"❌ Error creating lot printing record: {response.text}")
            
    except Exception as e:
        print(f"❌ Error during testing: {e}")

if __name__ == "__main__":
    test_lot_printing_without_status()