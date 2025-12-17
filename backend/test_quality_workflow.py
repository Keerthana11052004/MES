import requests
import json

# Test the complete quality approval workflow
def test_quality_workflow():
    base_url = "http://localhost:5000/api"
    
    # Test 1: Login as quality user
    print("Test 1: Login as quality user")
    login_data = {
        "username": "quality",
        "password": "password"  # This is the plaintext of the hashed password we used
    }
    
    response = requests.post(f"{base_url}/login", json=login_data)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 200:
        print(f"Login successful: {response.json()}")
        session_cookie = response.cookies
    else:
        print(f"Login failed: {response.json()}")
        return
    
    # Test 2: Check if user is quality user
    print("\nTest 2: Check if user is quality user")
    response = requests.get(f"{base_url}/user/is-quality", cookies=session_cookie)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.json()}")
    
    # Test 3: Try to get approvals (should work for quality user)
    print("\nTest 3: Get approvals (quality user)")
    response = requests.get(f"{base_url}/approvals", cookies=session_cookie)
    print(f"Status Code: {response.status_code}")
    if response.status_code == 200:
        print(f"Approvals retrieved successfully: {len(response.json())} items")
    else:
        print(f"Failed to get approvals: {response.json()}")
    
    # Test 4: Create a new approval
    print("\nTest 4: Create a new approval")
    approval_data = {
        'part_number': 'TEST123',
        'product_name': 'Test Product',
        'label_text': 'Test Label Design',
        'production_order': 'PO-2025-001',
        'quantity': '200',
        'starting_number': '001',
        'ending_number': '200'
    }
    
    # For file upload, we need to use requests.post with files parameter
    # But for simplicity, we'll just test the endpoint
    print("Approval creation would be tested here with file upload")

if __name__ == "__main__":
    test_quality_workflow()