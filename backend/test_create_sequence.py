import requests
import json

# Test creating a sequence
url = "http://localhost:5000/api/sequences"
data = {
    "starting_number": 100,
    "continuous": True,
    "monthly": False,
    "weekly": False,
    "name": "Test Sequence"
}

try:
    response = requests.post(url, json=data)
    print(f"Status Code: {response.status_code}")
    print(f"Response: {response.text}")
except Exception as e:
    print(f"Error: {e}")