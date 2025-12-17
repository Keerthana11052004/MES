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
        # Check first few lot individuals
        cursor.execute("SELECT * FROM lot_individuals WHERE lot_printing_id = 15 ORDER BY id LIMIT 3")
        results = cursor.fetchall()
        print("First 3 lot individuals:")
        for row in results:
            print(row)
            
        # Check the sequence
        cursor.execute("SELECT * FROM sequences WHERE id = 15")
        sequence = cursor.fetchone()
        print("Sequence:", sequence)
        
        # Check the lot printing record
        cursor.execute("SELECT * FROM lot_printing WHERE id = 15")
        lot_printing = cursor.fetchone()
        print("Lot printing:", lot_printing)
            
    connection.close()
except Exception as e:
    print(f"Error: {e}")