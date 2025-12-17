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
        # Check reprint individuals for request 6
        cursor.execute("SELECT * FROM reprint_individuals WHERE reprint_request_id = 6")
        results = cursor.fetchall()
        print("Reprint individuals for request 6:")
        for row in results:
            print(row)
            
        # Check corresponding lot individuals
        cursor.execute("SELECT * FROM lot_individuals WHERE id IN (19, 20, 21)")
        lot_results = cursor.fetchall()
        print("\nCorresponding lot individuals:")
        for row in lot_results:
            print(row)
            
        # Check the reprint request
        cursor.execute("SELECT * FROM reprint_requests WHERE id = 6")
        reprint_request = cursor.fetchone()
        print("\nReprint request 6:")
        print(reprint_request)
            
    connection.close()
except Exception as e:
    print(f"Error: {e}")