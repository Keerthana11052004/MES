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
        # Check sequences for part number 3254455
        cursor.execute("SELECT * FROM sequences WHERE name LIKE %s", ('%3254455%',))
        sequences = cursor.fetchall()
        print("Sequences for part number 3254455:", sequences)
        
        # Check all sequences
        cursor.execute("SELECT * FROM sequences")
        all_sequences = cursor.fetchall()
        print("All sequences:")
        for seq in all_sequences:
            print(seq)
            
        # Check all serial designs
        cursor.execute("SELECT * FROM serial_design")
        all_designs = cursor.fetchall()
        print("\nAll serial designs:")
        for design in all_designs:
            print(design)
            
    connection.close()
except Exception as e:
    print(f"Error: {e}")