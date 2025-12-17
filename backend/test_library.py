import sys
sys.path.append(r'C:\Users\VTGS_LAP_01\AppData\Local\Packages\PythonSoftwareFoundation.Python.3.13_qbz5n2kfra8p0\LocalCache\local-packages\Python313\site-packages')
import barcode
from barcode.writer import ImageWriter
import io
import base64

# Test generating a barcode with the library
code128 = barcode.get_barcode_class('code128')
barcode_instance = code128('TEST123', writer=ImageWriter())
buffer = io.BytesIO()
barcode_instance.write(buffer)
print('Success! Barcode generated with library')