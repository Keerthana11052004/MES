import requests
import json

# Test getting sequences by part number
url = "http://localhost:5000/api/sequences/by-part-number/TestPart123"
print(f"Testing URL: {url}")

try:
    response = requests.get(url)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.text}")
    
    if response.status_code == 200:
        data = response.json()
        print("Parsed JSON data:")
        print(json.dumps(data, indent=2))
    else:
        print(f"Error: {response.status_code}")
        
except Exception as e:
    print(f"Error: {e}")