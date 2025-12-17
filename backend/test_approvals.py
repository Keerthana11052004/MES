import requests
import json

# Test the approvals API
def test_approvals_api():
    base_url = "http://localhost:5000/api"
    
    # Test 1: Create a new approval
    print("Test 1: Create a new approval")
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
        
        # Test 2: Get all approvals
        print("\nTest 2: Get all approvals")
        response = requests.get(f"{base_url}/approvals")
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            approvals = response.json()
            print(f"Found {len(approvals)} approvals")
            for app in approvals[:3]:  # Show first 3
                print(f"  - ID: {app['id']}, Part: {app['part_number']}, Status: {app['status']}")
        
        # Test 3: Approve the sample print
        print("\nTest 3: Approve the sample print")
        approve_data = {
            "approved_by": "Quality Inspector"
        }
        response = requests.post(f"{base_url}/approvals/{approval_id}/approve", json=approve_data)
        print(f"Status Code: {response.status_code}")
        if response.status_code == 200:
            result = response.json()
            print(f"Approval result: {result}")
            
            # Verify the approval status
            print("\nTest 4: Verify approval status")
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
    test_approvals_api()