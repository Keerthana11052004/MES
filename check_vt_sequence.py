import pymysql

# Database configuration
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': 'Violin@12',
    'database': 'mes',
    'charset': 'utf8mb4'
}

try:
    connection = pymysql.connect(**db_config)
    print("Connected successfully")
    
    with connection.cursor() as cursor:
        # Check VT sequence
        cursor.execute("SELECT * FROM sequences WHERE name = 'VT'")
        vt_sequence = cursor.fetchone()
        print("VT Sequence:", vt_sequence)
        
        # Check serial designs for VT sequence
        if vt_sequence:
            sequence_id = vt_sequence[0]
            cursor.execute("SELECT * FROM serial_design WHERE sequence_id = %s", (sequence_id,))
            vt_designs = cursor.fetchall()
            print("VT Serial Designs:")
            for design in vt_designs:
                print(design)
            
    connection.close()
except Exception as e:
    print(f"Error: {e}")