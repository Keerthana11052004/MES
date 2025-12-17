import requests
import json

# Check the approval status for part number 12345
def check_approval_status():
    base_url = "http://localhost:5000/api"
    
    part_number = "12345"
    
    print(f"Checking approval status for part number: {part_number}")
    
    try:
        # Check the approval status
        response = requests.get(f"{base_url}/approvals/status/{part_number}")
        print(f"Status Code: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"Response: {json.dumps(data, indent=2)}")
            
            if data:
                status = data.get('status', 'unknown')
                print(f"\nCurrent approval status: {status}")
                
                if status == 'approved':
                    print("✅ Lot printing should be enabled")
                elif status == 'pending':
                    print("⚠️  Lot printing is disabled (sample print is pending approval)")
                elif status == 'rejected':
                    print("❌ Lot printing is disabled (sample print was rejected)")
                else:
                    print(f"❓ Lot printing status unknown (status: {status})")
            else:
                print("No approval record found for this part number")
                print("Lot printing will be disabled until a sample print is approved")
        else:
            print(f"Error checking approval status: {response.text}")
            
    except Exception as e:
        print(f"Error checking approval status: {e}")

if __name__ == "__main__":
    check_approval_status()