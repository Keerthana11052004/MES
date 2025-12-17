import re

serial = 'TSL2512P10005'
match = re.search(r'(\d+)$', serial)
print('Match:', match)
print('Groups:', match.groups() if match else None)
if match:
    print('Numeric part:', match.group(1))
    
# Test what we want to extract
# From TSL2512P10005 we want to extract 00005 (last 5 digits)
# But our current regex extracts 10005 (all trailing digits)