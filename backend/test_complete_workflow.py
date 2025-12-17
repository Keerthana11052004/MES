import requests
import json

# Test the complete workflow from part number to approval
def test_complete_workflow():
    base_url = "http://localhost:5000/api"
    
    # Step 1: Check if sequences exist for a part number
    print("Step 1: Check sequences for part number TEST123")
    response = requests.get(f"{base_url}/sequences/by-part-number/TEST123")
    print(f"Status Code: {response.status_code}")
    sequences = response.json()
    print(f"Found {len(sequences)} sequences")
    
    if len(sequences) == 0:
        print("No sequences found, creating a new one...")
        # Create a sequence
        sequence_data = {
            "starting_number": 100,
            "continuous": True,
            "monthly": False,
            "weekly": False,
            "name": "Test Sequence for TEST123"
        }
        response = requests.post(f"{base_url}/sequences", json=sequence_data)
        if response.status_code == 201:
            sequence = response.json()
            print(f"Created sequence: {sequence}")
            sequence_id = sequence['id']
            
            # Create a serial design for this sequence
            serial_design_data = {
                "product": "Test Product",
                "part_number": "TEST123",
                "serial_design_text": "Test Label Design",
                "label_format": "TEST-{{yy}}{{mm}}{{nnn}}",
                "sequence_id": sequence_id
            }
            response = requests.post(f"{base_url}/serial-design", json=serial_design_data)
            if response.status_code == 201:
                serial_design = response.json()
                print(f"Created serial design: {serial_design}")
            else:
                print(f"Failed to create serial design: {response.text}")
        else:
            print(f"Failed to create sequence: {response.text}")
    
    # Step 2: Check sequences again (should now have results)
    print("\nStep 2: Check sequences for part number TEST123 (after creation)")
    response = requests.get(f"{base_url}/sequences/by-part-number/TEST123")
    print(f"Status Code: {response.status_code}")
    sequences = response.json()
    print(f"Found {len(sequences)} sequences")
    for seq in sequences:
        print(f"  - ID: {seq['id']}, Name: {seq['name']}")
    
    # Step 3: Submit sample print for approval
    print("\nStep 3: Submit sample print for approval")
    approval_data = {
        "part_number": "TEST123",
        "product_name": "Test Product",
        "label_text": "Test Label Design",
        "production_order": "PO-2025-001",
        "quantity": 200,
        "starting_number": "001",
        "ending_number": "200",
        "image_path": "/uploads/sample_print_001.jpg"
    }
    
    response = requests.post(f"{base_url}/approvals", json=approval_data)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 201:
        approval = response.json()
        print(f"Created approval: {approval}")
        approval_id = approval['id']
        
        # Step 4: Approve the sample print
        print("\nStep 4: Approve the sample print")
        approve_data = {
            "approved_by": "Quality Inspector"
        }
        response = requests.post(f"{base_url}/approvals/{approval_id}/approve", json=approve_data)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            result = response.json()
            print(f"Approval result: {result}")
            
            # Step 5: Verify the approval status
            print("\nStep 5: Verify approval status")
            response = requests.get(f"{base_url}/approvals")
            if response.status_code == 200:
                approvals = response.json()
                for app in approvals:
                    if app['id'] == approval_id:
                        print(f"Approval ID {approval_id} status: {app['status']}")
                        break
    else:
        print(f"Failed to create approval: {response.text}")

if __name__ == "__main__":
    test_complete_workflow()