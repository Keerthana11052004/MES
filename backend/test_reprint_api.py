import requests
import json

# Test getting reprint requests
def test_get_reprint_requests():
    url = "http://localhost:5000/api/reprint-requests"
    
    try:
        response = requests.get(url)
        print(f"Status Code: {response.status_code}")
        print(f"Response: {json.dumps(response.json(), indent=2)}")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    test_get_reprint_requests()