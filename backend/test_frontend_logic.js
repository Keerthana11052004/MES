// Simulate the frontend logic to test the lot print restriction
const simulateFrontendLogic = async () => {
    console.log("Simulating frontend logic for lot print restriction...");
    
    // Test with part number that already has a lot print (12345)
    console.log("\n--- Testing with part number 12345 (should be disabled) ---");
    try {
        const response1 = await fetch('http://localhost:5000/api/lot-printing/exists/12345');
        const data1 = await response1.json();
        console.log("API Response:", data1);
        
        if (data1.exists) {
            console.log("✅ Lot print exists for part number 12345");
            console.log("✅ Lot printing button should be DISABLED");
        } else {
            console.log("❌ No lot print found for part number 12345");
            console.log("❌ Lot printing button should be ENABLED");
        }
    } catch (error) {
        console.error("Error checking lot print status for 12345:", error);
    }
    
    // Test with part number that doesn't have a lot print (99999)
    console.log("\n--- Testing with part number 99999 (should be enabled) ---");
    try {
        const response2 = await fetch('http://localhost:5000/api/lot-printing/exists/99999');
        const data2 = await response2.json();
        console.log("API Response:", data2);
        
        if (data2.exists) {
            console.log("❌ Lot print exists for part number 99999");
            console.log("❌ Lot printing button should be DISABLED");
        } else {
            console.log("✅ No lot print found for part number 99999");
            console.log("✅ Lot printing button should be ENABLED");
        }
    } catch (error) {
        console.error("Error checking lot print status for 99999:", error);
    }
};

simulateFrontendLogic();