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
        # Check lot printing record
        cursor.execute("SELECT * FROM lot_printing WHERE id = 15")
        lot_result = cursor.fetchone()
        print("Lot printing record:", lot_result)
        
        # Check lot individuals
        cursor.execute("SELECT * FROM lot_individuals WHERE lot_printing_id = 15")
        results = cursor.fetchall()
        print("\nLot individuals:")
        for row in results:
            print(row)
            
    connection.close()
except Exception as e:
    print(f"Error: {e}")