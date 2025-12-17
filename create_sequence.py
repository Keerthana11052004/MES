import requests
import json

url = "http://localhost:5000/api/sequences/part-specific"
data = {
    "starting_number": 1000,
    "part_number": "12345"
}

response = requests.post(url, json=data)
print(f"Status Code: {response.status_code}")
print(f"Response: {response.text}")