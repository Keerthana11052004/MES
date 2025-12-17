import requests
import json

# Test the lot printing restriction
def test_lot_print_restriction():
    base_url = "http://localhost:5000/api"
    
    print("Testing lot printing restriction...")
    print("=" * 50)
    
    # First, create a lot printing record
    lot_printing_data = {
        "production_order": "PO-TEST-RESTRICTION",
        "product": "12345",  # Same part number as in the user's query
        "product_name": "Test Product Restriction",
        "qty": 5,  # Same quantity as in the user's query
        "label_name": "Test Label Restriction",
        "sequence_id": 12
    }
    
    print("Step 1: Creating first lot printing record")
    print(f"Sending data: {json.dumps(lot_printing_data, indent=2)}")
    
    try:
        # Create first lot printing record
        response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
        
        if response.status_code == 201:
            print("✅ First lot printing record created successfully")
            
            # Try to create another lot printing record with the same part number
            print("\nStep 2: Trying to create second lot printing record with same part number")
            second_response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data)
            print(f"Status Code: {second_response.status_code}")
            print(f"Response: {json.dumps(second_response.json(), indent=2)}")
            
            if second_response.status_code == 400:
                print("✅ Restriction working: Second attempt was blocked")
                print("✅ Lot printing is now restricted to one time per part number")
            else:
                print("❌ Restriction not working: Second attempt was allowed")
        else:
            print("❌ Failed to create first lot printing record")
            
    except Exception as e:
        print(f"❌ Error during testing: {e}")

if __name__ == "__main__":
    test_lot_print_restriction()