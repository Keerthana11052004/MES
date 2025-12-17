import os

# Get the current directory
current_dir = os.getcwd()
print(f"Current directory: {current_dir}")

# Define upload folder path
UPLOAD_FOLDER = os.path.join(current_dir, 'uploads')
print(f"Upload folder path: {UPLOAD_FOLDER}")
print(f"Upload folder exists: {os.path.exists(UPLOAD_FOLDER)}")

# List files in upload folder
if os.path.exists(UPLOAD_FOLDER):
    files = os.listdir(UPLOAD_FOLDER)
    print(f"Files in upload folder: {files}")
    
    # Check specific file
    test_file = "12345_432545_logo.png"
    file_path = os.path.join(UPLOAD_FOLDER, test_file)
    print(f"Test file path: {file_path}")
    print(f"Test file exists: {os.path.exists(file_path)}")