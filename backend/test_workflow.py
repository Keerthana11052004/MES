import requests
import json

# Test the complete workflow
def test_printing_workflow():
    base_url = "http://localhost:5000/api"
    
    # Test 1: Get sequences by part number (should return empty if none exist)
    print("Test 1: Get sequences by part number")
    response = requests.get(f"{base_url}/sequences/by-part-number/TEST123")
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
    
    # Test 2: Create a sequence
    print("\nTest 2: Create a sequence")
    sequence_data = {
        "starting_number": 100,
        "continuous": True,
        "monthly": False,
        "weekly": False,
        "name": "Test Sequence"
    }
    response = requests.post(f"{base_url}/sequences", json=sequence_data)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 201:
        sequence = response.json()
        print(f"Created sequence: {sequence}")
        
        # Test 3: Create a serial design for this sequence
        print("\nTest 3: Create serial design")
        serial_design_data = {
            "product": "Test Product",
            "part_number": "TEST123",
            "serial_design_text": "Test Label Design",
            "label_format": "TEST-{{yy}}{{mm}}{{nnn}}",
            "sequence_id": sequence['id']
        }
        response = requests.post(f"{base_url}/serial-design", json=serial_design_data)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 201:
            serial_design = response.json()
            print(f"Created serial design: {serial_design}")
            
            # Test 4: Get sequences by part number (should now return our sequence)
            print("\nTest 4: Get sequences by part number (after creating serial design)")
            response = requests.get(f"{base_url}/sequences/by-part-number/TEST123")
            print(f"Status Code: {response.status_code}")
            print(f"Response: {response.json()}")
            
            # Test 5: Generate serial number
            print("\nTest 5: Generate serial number")
            response = requests.get(f"{base_url}/generate-serial-number/{sequence['id']}")
            print(f"Status Code: {response.status_code}")
            if response.status_code == 200:
                serial_data = response.json()
                print(f"Generated serial number: {serial_data}")
        else:
            print(f"Failed to create serial design: {response.text}")
    else:
        print(f"Failed to create sequence: {response.text}")

if __name__ == "__main__":
    test_printing_workflow()