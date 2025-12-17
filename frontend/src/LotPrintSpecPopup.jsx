import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration
import './LabelPrinting.css'; // Changed from './SamplePrintPopup.css'

const LotPrintSpecPopup = ({ 
  isOpen, 
  onClose, 
  selectedDesign, 
  partNumber,
  productName,
  labelName,
  productionOrderNumber,
  quantity,
  generatedSerialNumber,
  handleLotPrint,
  approvedReprints, // New prop for approved reprints
  isReprint = false, // New prop to indicate if this is a reprint operation
  sendToZPLPrinter, // New prop for ZPL printing
  downloadZPLFile // New prop for downloading ZPL file
}) => {  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filteredApprovedReprints, setFilteredApprovedReprints] = useState([]); // State to store filtered reprints
  const [printerName, setPrinterName] = useState(''); // State for printer selection
    // Effect to filter out already printed serial numbers
  useEffect(() => {
    const filterPrintedSerials = async () => {
      if (!approvedReprints || approvedReprints.length === 0) {
        setFilteredApprovedReprints([]);
        return;
      }
      
      // For each reprint request, only filter out serial numbers that were printed in THAT specific request
      // Not all previously printed serial numbers across all requests
      const filteredReprints = [];
      
      for (const reprint of approvedReprints) {
        if (reprint.id && reprint.selected_labels && Array.isArray(reprint.selected_labels)) {
          // Get printed serial numbers for this specific reprint request
          let printedSerialsForThisRequest = new Set();
          
          try {
            const response = await api.get(`/api/reprint-requests/${reprint.id}/printed-serials`);
            
            if (response.data && response.data.printed_serials) {
              printedSerialsForThisRequest = new Set(response.data.printed_serials);
            }
          } catch (error) {
            console.error(`Error fetching printed serials for reprint request ${reprint.id}:`, error);
          }
          
          // Filter out only the serial numbers that were printed in this specific request
          const filteredLabels = reprint.selected_labels.filter(label => {
            // Extract serial number from the label object
            let currentSerialNumber;
            if (typeof label === 'string') {
              currentSerialNumber = label;
            } else if (typeof label === 'object' && label !== null) {
              // Use formatted_serial_number if available (this is the correctly formatted serial number)
              if (label.formatted_serial_number) {
                currentSerialNumber = label.formatted_serial_number;
              } else if (label.serial_number) {
                currentSerialNumber = label.serial_number;
              } else if (label.id) {
                currentSerialNumber = label.id.toString();
              } else {
                // Try to find any property that looks like a serial number
                const keys = Object.keys(label);
                const serialKey = keys.find(key => 
                  key.includes('serial') || key.includes('number') || key.includes('sn')
                );
                if (serialKey) {
                  currentSerialNumber = label[serialKey];
                } else {
                  // Fallback to JSON string representation
                  currentSerialNumber = JSON.stringify(label);
                }
              }
            } else {
              currentSerialNumber = String(label);
            }
            
            // Return true if this serial number has NOT been printed in this specific request
            return !printedSerialsForThisRequest.has(currentSerialNumber);
          });
          
          // Add the reprint with filtered labels
          filteredReprints.push({
            ...reprint,
            selected_labels: filteredLabels
          });
        } else {
          // If no ID or no selected_labels, add as is
          filteredReprints.push(reprint);
        }
      }
      
      setFilteredApprovedReprints(filteredReprints);
    };
    
    filterPrintedSerials();
  }, [approvedReprints]);
  
  // Function to extract serial number from label object
  const extractSerialNumber = (label) => {
    if (typeof label === 'string') {
      return label;
    } else if (typeof label === 'object' && label !== null) {
      if (label.serial_number) {
        return label.serial_number;
      } else if (label.id) {
        return label.id.toString();
      } else {
        const keys = Object.keys(label);
        const serialKey = keys.find(key => 
          key.includes('serial') || key.includes('number') || key.includes('sn')
        );
        if (serialKey) {
          return label[serialKey];
        } else {
          return JSON.stringify(label);
        }
      }
    } else {
      return String(label);
    }
  };
  
  // Generate serial numbers for the lot (only for new prints, not reprints)
  const generateSerialNumbers = () => {
    // If this is a reprint operation or there are approved reprints, don't generate new serial numbers
    if (isReprint || (approvedReprints && approvedReprints.length > 0)) {
      return [];
    }
    
    // Even if it's not marked as reprint, if we have approved reprints, don't generate new serial numbers
    if (approvedReprints && approvedReprints.length > 0) {
      return [];
    }
    
    if (!generatedSerialNumber || !quantity) return [];
    
    const serialNumbers = [];
    const baseSerial = generatedSerialNumber;
    
    // Extract numeric part and prefix
    const match = baseSerial.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      const startNumber = parseInt(match[2]);
      
      for (let i = 0; i < quantity; i++) {
        const currentNumber = startNumber + i;
        // Preserve leading zeros
        const paddedNumber = currentNumber.toString().padStart(match[2].length, '0');
        serialNumbers.push(prefix + paddedNumber);
      }
    } else {
      // If no numeric part found, just use the base serial for all
      for (let i = 0; i < quantity; i++) {
        serialNumbers.push(baseSerial);
      }
    }
    
    return serialNumbers;
  };
  
  // Get the serial number range for reprints
  const getReprintSerialRange = () => {
    if (!isReprint || !filteredApprovedReprints || filteredApprovedReprints.length === 0) {
      return null;
    }
    
    const allSerials = [];
    filteredApprovedReprints.forEach(reprint => {
      if (reprint.selected_labels && Array.isArray(reprint.selected_labels)) {
        reprint.selected_labels.forEach(label => {
          const serial = extractSerialNumber(label);
          if (serial) {
            allSerials.push(serial);
          }
        });
      }
    });
    
    if (allSerials.length === 0) return null;
    
    // Sort serial numbers properly by extracting numeric parts
    const sortedSerials = [...allSerials].sort((a, b) => {
      // Extract numeric part from serial numbers (e.g., SAM254900005 -> 254900005)
      const numA = a.match(/\d+$/);
      const numB = b.match(/\d+$/);
      
      if (numA && numB) {
        return parseInt(numA[0]) - parseInt(numB[0]);
      }
      return a.localeCompare(b);
    });
    
    return {
      start: sortedSerials[0],
      end: sortedSerials[sortedSerials.length - 1],
      count: sortedSerials.length
    };
  };

  const serialNumbers = generateSerialNumbers();
  const reprintRange = getReprintSerialRange();

  // Get all serial numbers including approved reprints
  const getAllSerialNumbers = () => {
    const allNumbers = [];
    
    // For reprints, only show the approved reprint serial numbers
    if (isReprint || (filteredApprovedReprints && filteredApprovedReprints.length > 0)) {
      if (filteredApprovedReprints && filteredApprovedReprints.length > 0) {
        filteredApprovedReprints.forEach(reprint => {
          if (reprint.selected_labels && Array.isArray(reprint.selected_labels)) {
            reprint.selected_labels.forEach(label => {
              // Use the formatted serial number if available, otherwise extract from label
              if (typeof label === 'object' && label !== null) {
                if (label.formatted_serial_number) {
                  allNumbers.push(label.formatted_serial_number);
                } else if (label.serial_number) {
                  allNumbers.push(label.serial_number);
                } else {
                  allNumbers.push(extractSerialNumber(label));
                }
              } else {
                allNumbers.push(extractSerialNumber(label));
              }
            });
          }
        });
      }
    } else {
      // For new prints, show the generated serial numbers
      allNumbers.push(...serialNumbers);
    }
    
    // Remove duplicates
    return [...new Set(allNumbers)];
  };
  
  const allSerialNumbers = getAllSerialNumbers();
  
  // Get the total count of labels to print
  const getTotalLabelCount = () => {
    if (isReprint || (filteredApprovedReprints && filteredApprovedReprints.length > 0)) {
      // Count reprint labels
      return filteredApprovedReprints.reduce((total, request) => {
        if (request.selected_labels && Array.isArray(request.selected_labels)) {
          return total + request.selected_labels.length;
        }
        return total;
      }, 0);
    } else {
      // Count new labels
      return serialNumbers.length;
    }
  };
  
  const totalLabelCount = getTotalLabelCount();
  
  if (!isOpen) {
    console.log('LotPrintSpecPopup: isOpen is false, returning null');
    return null;
  }
  
  console.log('LotPrintSpecPopup: Rendering popup with props:', {
    isOpen,
    selectedDesign,
    partNumber,
    productName,
    labelName,
    productionOrderNumber,
    quantity,
    generatedSerialNumber,
    approvedReprints,
    isReprint
  });

  // Function to handle print button click
  const handlePrintClick = async () => {
    console.log('handlePrintClick called');
    setLoading(true);
    setError(null);
    
    try {
      console.log('Calling handleLotPrint');
      await handleLotPrint();
      console.log('handleLotPrint completed');
      // Don't close the popup immediately, let the parent component handle it
      // onClose();
    } catch (err) {
      console.error('Error during lot printing:', err);
      // Provide a more user-friendly error message for popup blockers
      if (err.message && err.message.includes('Popup window was blocked')) {
        setError('Popup window was blocked by your browser. Please allow popups for this site and try again.');
      } else {
        setError('Failed to print labels: ' + (err.response?.data?.error || err.message || 'Unknown error occurred'));
      }
      // Keep the popup open so the user can see the error message
      console.log('Keeping popup open to display error');
    } finally {
      setLoading(false);
    }
  };

  // Function to cancel and close the popup
  const handleCancel = () => {
    onClose();
  };

  return (
    <div className="popup-overlay">
      <div className="popup-content" style={{ maxWidth: '800px', width: '90%' }}>
        <div className="popup-header">
          <h2>{isReprint ? 'Reprinting Labels' : 'Lot Print Specifications'}</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>
        
        <div className="popup-body">
          {error && <div className="error-message">{error}</div>}
          
          <div className="print-specs-screen">
            <h3>Print Details</h3>
            <div className="specs-details" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '20px' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <p><strong>Part Number:</strong> {partNumber}</p>
                <p><strong>Product Name:</strong> {productName}</p>
                <p><strong>Production Order:</strong> {productionOrderNumber}</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <p><strong>Label Name:</strong> {labelName}</p>
                {isReprint && reprintRange ? (
                  <>
                    <p><strong>Serial Range:</strong> {reprintRange.start} to {reprintRange.end}</p>
                    <p><strong>Reprint Quantity:</strong> {reprintRange.count}</p>
                  </>
                ) : (
                  <>
                    <p><strong>Starting Serial:</strong> {generatedSerialNumber}</p>
                    <p><strong>Quantity:</strong> {quantity}</p>
                  </>
                )}
              </div>
            </div>
            
            {/* Approved Reprints Section */}
            {filteredApprovedReprints && filteredApprovedReprints.length > 0 && (
              <div style={{ 
                marginTop: '20px', 
                padding: '15px', 
                backgroundColor: '#e8f5e9', 
                border: '1px solid #c8e6c9', 
                borderRadius: '4px'
              }}>
                <h4 style={{ margin: '0 0 10px 0', color: '#2e7d32' }}>Approved Reprints Ready for Printing</h4>
                <p style={{ margin: '5px 0' }}>
                  <strong>Total Approved Requests:</strong> {filteredApprovedReprints.length}
                </p>
                <p style={{ margin: '5px 0' }}>
                  <strong>Total Labels to Reprint:</strong> {totalLabelCount}
                </p>
                <p style={{ margin: '5px 0' }}>
                  These reprint requests have been approved by quality and are ready for printing.
                </p>
              </div>
            )}
            
            <div style={{ marginTop: '20px' }}>
              <h4>Serial Numbers to Print:</h4>
              <div style={{ 
                maxHeight: '150px', 
                overflowY: 'auto', 
                border: '1px solid #ddd', 
                borderRadius: '4px', 
                padding: '10px',
                backgroundColor: '#f9f9f9'
              }}>
                {/* Display all serial numbers without duplicates */}
                {allSerialNumbers.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {allSerialNumbers.map((serial, index) => (
                      <span 
                        key={`all-${index}`} 
                        style={{ 
                          backgroundColor: '#e3f2fd', 
                          padding: '2px 6px', 
                          borderRadius: '3px', 
                          fontSize: '12px'
                        }}
                      >
                        {serial}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p>No serial numbers to print</p>
                )}
                
                {/* Show breakdown only if we have both new and reprint labels */}
                {(serialNumbers.length > 0 && approvedReprints && approvedReprints.length > 0) && (
                  <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #ddd' }}>
                    <h5>Print Breakdown:</h5>
                    {serialNumbers.length > 0 && (
                      <p><strong>New Labels:</strong> {serialNumbers.length}</p>
                    )}
                    {approvedReprints && approvedReprints.length > 0 && (
                      <p><strong>Reprint Labels:</strong> {
                        approvedReprints.reduce((total, request) => {
                          if (request.selected_labels && Array.isArray(request.selected_labels)) {
                            return total + request.selected_labels.length;
                          }
                          return total;
                        }, 0)
                      }</p>
                    )}
                  </div>
                )}
              </div>
            </div>
            
            <div className="specs-actions" style={{ marginTop: '30px', textAlign: 'center' }}>
              {/* Regular Browser Print Button */}
              <button 
                className="primary-button" 
                onClick={handlePrintClick}
                disabled={loading}
                style={{ marginRight: '10px' }}
              >
                {loading ? 'Printing...' : 'Browser Print'}
              </button>
              
              {/* ZPL Printer Options */}
              {sendToZPLPrinter && (
                <div style={{ display: 'inline-block', marginLeft: '10px', verticalAlign: 'middle' }}>
                  <input
                    type="text"
                    placeholder="ZPL Printer Name"
                    value={printerName}
                    onChange={(e) => setPrinterName(e.target.value)}
                    style={{ 
                      padding: '8px', 
                      marginRight: '10px', 
                      borderRadius: '4px',
                      border: '1px solid #ccc',
                      width: '150px'
                    }}
                  />
                  <button 
                    className="primary-button" 
                    onClick={() => sendToZPLPrinter(printerName)}
                    disabled={loading || !printerName.trim()}
                    style={{ marginRight: '10px' }}
                  >
                    {loading ? 'Sending...' : 'Send to ZPL'}
                  </button>
                </div>
              )}
              
              {/* Download ZPL File Button */}
              {downloadZPLFile && (
                <button 
                  className="secondary-button" 
                  onClick={downloadZPLFile}
                  disabled={loading}
                  style={{ marginRight: '10px' }}
                >
                  {loading ? 'Preparing...' : 'Download ZPL'}
                </button>
              )}
              
              {/* Cancel Button */}
              <button 
                className="secondary-button" 
                onClick={handleCancel}
              >
                Cancel
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default LotPrintSpecPopup;