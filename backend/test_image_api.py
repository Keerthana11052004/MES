import requests

# Test accessing the image through the correct API endpoint
try:
    response = requests.get('http://localhost:5000/api/uploads/12345_432545_logo.png')
    print(f"Status Code: {response.status_code}")
    print(f"Content Type: {response.headers.get('content-type')}")
    print(f"Content Length: {len(response.content)} bytes")
    
    if response.status_code == 200:
        print("Image is accessible through API!")
    else:
        print("Image is not accessible through API")
        
except Exception as e:
    print(f"Error accessing image: {e}")