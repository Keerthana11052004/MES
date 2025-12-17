import requests
import json

# Test the barcode generation endpoint
url = "http://localhost:5000/api/generate-barcode"
data = {"content": "TATA2511P10001"}
headers = {"Content-Type": "application/json"}

response = requests.post(url, data=json.dumps(data), headers=headers)
print("Status Code:", response.status_code)
if response.status_code == 200:
    print("Barcode Response:", response.json())
else:
    print("Error:", response.text)

# Test the QR code generation endpoint
url = "http://localhost:5000/api/generate-qrcode"
data = {"content": "TATA2511P10001"}
headers = {"Content-Type": "application/json"}

response = requests.post(url, data=json.dumps(data), headers=headers)
print("QR Code Status Code:", response.status_code)
print("QR Code Response:", response.json())

# Test the combined codes generation endpoint
url = "http://localhost:5000/api/generate-codes"
data = {"content": "TATA2511P10001", "barcode_type": "code128"}
headers = {"Content-Type": "application/json"}

response = requests.post(url, data=json.dumps(data), headers=headers)
print("\nCombined Codes Status Code:", response.status_code)
if response.status_code == 200:
    print("Combined Codes Response:", response.json())
else:
    print("Combined Codes Error:", response.text)