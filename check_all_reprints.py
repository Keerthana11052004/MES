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
        # Check all reprint requests for part number 3254455
        cursor.execute("SELECT * FROM reprint_requests WHERE part_number = '3254455'")
        results = cursor.fetchall()
        print("All reprint requests for part 3254455:")
        for row in results:
            print(row)
            
        # Check reprint individuals
        cursor.execute("SELECT * FROM reprint_individuals")
        individuals = cursor.fetchall()
        print("\nAll reprint individuals:")
        for row in individuals:
            print(row)
            
    connection.close()
except Exception as e:
    print(f"Error: {e}")