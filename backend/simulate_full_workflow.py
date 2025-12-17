import requests
import json

# Simulate the full workflow for part number 12345
def simulate_full_workflow():
    base_url = "http://localhost:5000/api"
    part_number = "12345"
    
    print(f"Simulating full workflow for part number: {part_number}")
    print("=" * 50)
    
    # Step 1: Get serial design by part number
    print("Step 1: Get serial design by part number")
    response = requests.get(f"{base_url}/serial-design/by-part-number/{part_number}")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        serial_design = response.json()
        print(f"Serial design: {json.dumps(serial_design, indent=2)}")
        product_name = serial_design.get('product', 'Unknown')
        sequence_id = serial_design.get('sequence_id')
    else:
        print(f"Error: {response.text}")
        return
    
    print("\n" + "-" * 30)
    
    # Step 2: Get approval status
    print("Step 2: Get approval status")
    response = requests.get(f"{base_url}/approvals/status/{part_number}")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        approval_status = response.json()
        print(f"Approval status: {json.dumps(approval_status, indent=2)}")
        status = approval_status.get('status', 'unknown')
        if status != 'approved':
            print(f"⚠️  Warning: Sample print is not approved (status: {status})")
    else:
        print(f"Error: {response.text}")
    
    print("\n" + "-" * 30)
    
    # Step 3: Get sequences by part number
    print("Step 3: Get sequences by part number")
    response = requests.get(f"{base_url}/sequences/by-part-number/{part_number}")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        sequences = response.json()
        print(f"Sequences: {json.dumps(sequences, indent=2)}")
        if sequences:
            sequence_id = sequences[0].get('id') if not sequence_id else sequence_id
    else:
        print(f"Error: {response.text}")
        return
    
    print("\n" + "-" * 30)
    
    # Step 4: Get label specifications by sequence
    print("Step 4: Get label specifications by sequence")
    if sequence_id:
        response = requests.get(f"{base_url}/label-specifications/by-sequence/{sequence_id}")
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            label_specs = response.json()
            print(f"Label specifications: {json.dumps(label_specs, indent=2)}")
        else:
            print(f"Error: {response.text}")
    else:
        print("No sequence ID available")
        return
    
    print("\n" + "-" * 30)
    
    # Step 5: Generate serial number
    print("Step 5: Generate serial number")
    response = requests.get(f"{base_url}/generate-serial-number/{sequence_id}?part_number={part_number}")
    print(f"Status: {response.status_code}")
    if response.status_code == 200:
        serial_data = response.json()
        print(f"Serial number: {json.dumps(serial_data, indent=2)}")
        generated_serial = serial_data.get('serial_number', 'SN0001')
    else:
        print(f"Error: {response.text}")
        return
    
    print("\n" + "-" * 30)
    
    # Step 6: Lot printing (this is what should save to the database)
    print("Step 6: Lot printing")
    lot_printing_data = {
        "production_order": "PO-2025-001",  # This would come from the UI
        "product": part_number,
        "product_name": product_name,
        "qty": 5,  # This would come from the UI
        "label_name": "Test Label",  # This would come from the UI
        "sequence_id": sequence_id
    }
    
    print(f"Sending lot printing data: {json.dumps(lot_printing_data, indent=2)}")
    response = requests.post(f"{base_url}/lot-printing", json=lot_printing_data)
    print(f"Status: {response.status_code}")
    if response.status_code == 201:
        lot_data = response.json()
        print(f"Lot printing result: {json.dumps(lot_data, indent=2)}")
        lot_printing_id = lot_data.get('id')
        starting_number = lot_data.get('starting_number')
        ending_number = lot_data.get('ending_number')
        
        # Step 7: Create individual records
        print("\nStep 7: Create individual records")
        # Generate serial numbers in the range
        serial_numbers = []
        base_prefix = generated_serial.rstrip('0123456789')  # Get the prefix part
        if base_prefix != generated_serial:  # If there's a numeric part
            base_number = int(generated_serial[len(base_prefix):])
            for i in range(starting_number, ending_number + 1):
                current_num = base_number + (i - starting_number)
                serial_numbers.append(f"{base_prefix}{current_num:0{len(generated_serial[len(base_prefix):])}d}")
        else:
            # Fallback if no numeric part found
            serial_numbers = [f"{generated_serial}-{i}" for i in range(starting_number, ending_number + 1)]
        
        individuals_data = {
            "lot_printing_id": lot_printing_id,
            "serial_numbers": serial_numbers
        }
        
        print(f"Sending individuals data: {json.dumps(individuals_data, indent=2)}")
        response = requests.post(f"{base_url}/lot-individuals", json=individuals_data)
        print(f"Status: {response.status_code}")
        if response.status_code == 201:
            individuals_result = response.json()
            print(f"Individuals result: {json.dumps(individuals_result, indent=2)}")
        else:
            print(f"Error creating individuals: {response.text}")
    else:
        print(f"Error in lot printing: {response.text}")

if __name__ == "__main__":
    simulate_full_workflow()