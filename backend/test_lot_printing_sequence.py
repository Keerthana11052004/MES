import requests
import json

# Test the lot printing functionality with sequence-based numbering
def test_lot_printing_with_sequences():
    base_url = "http://localhost:5000/api"
    
    # First, create a sequence
    print("Creating a test sequence...")
    sequence_data = {
        "starting_number": 100,
        "continuous": True,
        "monthly": False,
        "weekly": False,
        "name": "Test Sequence for Lot Printing"
    }
    
    response = requests.post(f"{base_url}/sequences", json=sequence_data)
    print(f"Create sequence status: {response.status_code}")
    
    if response.status_code != 201:
        print(f"Failed to create sequence: {response.json()}")
        return
    
    sequence = response.json()
    sequence_id = sequence['id']
    print(f"Created sequence with ID: {sequence_id}")
    
    # Create a serial design for this sequence
    print("\nCreating serial design...")
    serial_design_data = {
        "product": "Test Product",
        "part_number": "TEST123",
        "serial_design_text": "Test Label Design",
        "label_format": "TEST-{{yy}}{{mm}}{{nnn}}",
        "sequence_id": sequence_id
    }
    
    response = requests.post(f"{base_url}/serial-design", json=serial_design_data)
    print(f"Create serial design status: {response.status_code}")
    
    if response.status_code != 201:
        print(f"Failed to create serial design: {response.json()}")
        return
    
    print("Serial design created successfully")
    
    # Test 1: First lot print
    print("\n=== Test 1: First lot print ===")
    lot_printing_data_1 = {
        "production_order": "PO-2025-001",
        "product": "TEST123",
        "product_name": "Test Product",
        "qty": 5,
        "label_name": "Test Label Design",
        "sequence_id": sequence_id
    }
    
    response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data_1)
    print(f"First lot print status: {response.status_code}")
    
    if response.status_code == 201:
        result = response.json()
        print(f"First lot print created successfully")
        print(f"  ID: {result['id']}")
        print(f"  Starting number: {result['starting_number']}")
        print(f"  Ending number: {result['ending_number']}")
        
        # Create individual records for this lot
        individuals_data_1 = {
            "lot_printing_id": result['id'],
            "serial_numbers": [f"TEST-2512{i:03d}" for i in range(100, 105)]
        }
        
        response = requests.post(f"{base_url}/lot-individuals", json=individuals_data_1)
        print(f"Created individuals for first lot: {response.status_code}")
    else:
        print(f"Failed to create first lot print: {response.json()}")
    
    # Test 2: Second lot print (should continue from previous ending number)
    print("\n=== Test 2: Second lot print ===")
    lot_printing_data_2 = {
        "production_order": "PO-2025-002",
        "product": "TEST123",
        "product_name": "Test Product",
        "qty": 3,
        "label_name": "Test Label Design",
        "sequence_id": sequence_id
    }
    
    response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data_2)
    print(f"Second lot print status: {response.status_code}")
    
    if response.status_code == 201:
        result = response.json()
        print(f"Second lot print created successfully")
        print(f"  ID: {result['id']}")
        print(f"  Starting number: {result['starting_number']}")
        print(f"  Ending number: {result['ending_number']}")
        
        # Create individual records for this lot
        individuals_data_2 = {
            "lot_printing_id": result['id'],
            "serial_numbers": [f"TEST-2512{i:03d}" for i in range(105, 108)]
        }
        
        response = requests.post(f"{base_url}/lot-individuals", json=individuals_data_2)
        print(f"Created individuals for second lot: {response.status_code}")
    else:
        print(f"Failed to create second lot print: {response.json()}")
    
    # Test 3: Create a weekly sequence and test it
    print("\n=== Test 3: Weekly sequence ===")
    weekly_sequence_data = {
        "starting_number": 500,
        "continuous": False,
        "monthly": False,
        "weekly": True,
        "name": "Weekly Test Sequence"
    }
    
    response = requests.post(f"{base_url}/sequences", json=weekly_sequence_data)
    print(f"Create weekly sequence status: {response.status_code}")
    
    if response.status_code == 201:
        weekly_sequence = response.json()
        weekly_sequence_id = weekly_sequence['id']
        print(f"Created weekly sequence with ID: {weekly_sequence_id}")
        
        # Create a serial design for this weekly sequence
        weekly_serial_design_data = {
            "product": "Weekly Test Product",
            "part_number": "WEEKLY123",
            "serial_design_text": "Weekly Label Design",
            "label_format": "WEEK-{{yy}}{{mm}}{{nnn}}",
            "sequence_id": weekly_sequence_id
        }
        
        response = requests.post(f"{base_url}/serial-design", json=weekly_serial_design_data)
        print(f"Create weekly serial design status: {response.status_code}")
        
        if response.status_code == 201:
            # Test lot print with weekly sequence
            weekly_lot_printing_data = {
                "production_order": "PO-2025-W01",
                "product": "WEEKLY123",
                "product_name": "Weekly Test Product",
                "qty": 2,
                "label_name": "Weekly Label Design",
                "sequence_id": weekly_sequence_id
            }
            
            response = requests.post(f"{base_url}/lot-printing", json=weekly_lot_printing_data)
            print(f"Weekly lot print status: {response.status_code}")
            
            if response.status_code == 201:
                result = response.json()
                print(f"Weekly lot print created successfully")
                print(f"  ID: {result['id']}")
                print(f"  Starting number: {result['starting_number']}")
                print(f"  Ending number: {result['ending_number']}")
                print(f"  Week code should be '1': Check database")
                print(f"  Month code should be '0': Check database")
            else:
                print(f"Failed to create weekly lot print: {response.json()}")
    
    print("\n=== Test completed ===")

if __name__ == "__main__":
    test_lot_printing_with_sequences()