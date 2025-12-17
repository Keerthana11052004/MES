import pymysql
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Database configuration
db_config = {
    'host': os.getenv('DB_HOST', 'localhost'),
    'user': os.getenv('DB_USER', 'root'),
    'password': os.getenv('DB_PASSWORD', ''),
    'database': os.getenv('DB_NAME', 'mes'),
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

def get_db_connection():
    """Create a database connection"""
    import pymysql.cursors
    config = db_config.copy()
    # Remove cursorclass from config as it's passed separately
    cursorclass = config.pop('cursorclass', pymysql.cursors.DictCursor)
    return pymysql.connect(cursorclass=cursorclass, **config)

def verify_lot_printing():
    """Verify that the lot printing functionality works correctly"""
    print("Verifying lot printing functionality...")
    
    connection = get_db_connection()
    try:
        with connection.cursor() as cursor:
            # Check if we have sequences
            cursor.execute("SELECT * FROM sequences")
            sequences = cursor.fetchall()
            print(f"Found {len(sequences)} sequences:")
            for seq in sequences:
                print(f"  - ID: {seq['id']}, Name: {seq['name']}, Starting: {seq['starting_number']}, "
                      f"Continuous: {seq['continuous']}, Monthly: {seq['monthly']}, Weekly: {seq['weekly']}")
            
            # Check if we have lot printing records
            cursor.execute("SELECT * FROM lot_printing ORDER BY created_at DESC LIMIT 5")
            lot_records = cursor.fetchall()
            print(f"\nFound {len(lot_records)} recent lot printing records:")
            for record in lot_records:
                print(f"  - ID: {record['id']}, Prod Order: {record['production_order']}, "
                      f"Seq ID: {record['sequence_id']}, Qty: {record['qty']}, "
                      f"Start: {record['starting_number']}, End: {record['ending_number']}, "
                      f"Week Code: {record['week_code']}, Month Code: {record['month_code']}")
            
            # Check if we have lot individual records
            if lot_records:
                first_lot_id = lot_records[0]['id']
                cursor.execute("SELECT * FROM lot_individuals WHERE lot_printing_id = %s", (first_lot_id,))
                individual_records = cursor.fetchall()
                print(f"\nFound {len(individual_records)} individual records for lot {first_lot_id}:")
                for record in individual_records[:5]:  # Show first 5
                    print(f"  - ID: {record['id']}, Serial: {record['serial_number']}, Status: {record['status']}")
            
            # Test the sequence-based numbering logic
            print("\n=== Testing sequence-based numbering logic ===")
            if sequences:
                test_sequence = sequences[0]  # Use the first sequence for testing
                sequence_id = test_sequence['id']
                print(f"Testing with sequence ID {sequence_id}")
                
                # Check if there are previous lot prints for this sequence
                cursor.execute("""
                    SELECT ending_number 
                    FROM lot_printing 
                    WHERE sequence_id = %s 
                    ORDER BY created_at DESC 
                    LIMIT 1
                """, (sequence_id,))
                
                previous_lot = cursor.fetchone()
                if previous_lot:
                    print(f"Previous lot ending number: {previous_lot['ending_number']}")
                    expected_start = previous_lot['ending_number'] + 1
                    print(f"Expected starting number for next lot: {expected_start}")
                else:
                    expected_start = test_sequence['starting_number']
                    print(f"No previous lots, expected starting number: {expected_start}")
                
                # Check week_code and month_code logic
                week_code = '1' if test_sequence['weekly'] else '0'
                month_code = '1' if test_sequence['monthly'] else '0'
                print(f"Sequence type: {'Weekly' if test_sequence['weekly'] else 'Monthly' if test_sequence['monthly'] else 'Continuous'}")
                print(f"Expected week_code: {week_code}")
                print(f"Expected month_code: {month_code}")
                
    except Exception as e:
        print(f"Error during verification: {e}")
    finally:
        connection.close()

if __name__ == "__main__":
    verify_lot_printing()