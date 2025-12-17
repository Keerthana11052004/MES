import React, { useState, useRef, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration
import './LabelPrinting.css';

const SamplePrintPopup = ({ 
  isOpen, 
  onClose, 
  selectedDesign, 
  qrCodeImage,
  generatedSerialNumber,
  partNumber,
  productName,
  labelName,
  productionOrderNumber,
  quantity, // Add quantity prop
  handleActualSamplePrint
}) => {
  const [sampleImage, setSampleImage] = useState(null);
  const [sampleImagePreview, setSampleImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // New states for camera functionality
  const [showCamera, setShowCamera] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  // State for sample serial number
  const [sampleSerialNumber, setSampleSerialNumber] = useState('');
  const [loadingSerialNumber, setLoadingSerialNumber] = useState(false);
  
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  // State to track if print specification screen should be shown
  const [showPrintSpecs, setShowPrintSpecs] = useState(false);

  // Generate sample serial number when popup opens and selectedDesign changes
  useEffect(() => {
    if (isOpen && selectedDesign) {
      generateSampleSerialNumber();
    }
  }, [isOpen, selectedDesign]);

  // Function to generate sample serial number with sample_print flag
  const generateSampleSerialNumber = async () => {
    if (!selectedDesign) return;
    
    setLoadingSerialNumber(true);
    try {
      // Include part_number and sample_print in the request
      const params = {};
      if (partNumber) {
        params.part_number = partNumber.trim(); // Trim part number to remove spaces
      }
      params.sample_print = 'true'; // Always use sample print flag for sample printing
      
      const response = await api.get(`/api/generate-serial-number/${selectedDesign.sequence_id}`, {
        params: params,
        withCredentials: true
      });
      
      if (response.data && response.data.serial_number) {
        setSampleSerialNumber(response.data.serial_number);
      } else {
        setSampleSerialNumber('SN0001');
      }
    } catch (error) {
      console.error('Error generating sample serial number:', error);
      setSampleSerialNumber('SN0001');
    } finally {
      setLoadingSerialNumber(false);
    }
  };

  // Clean up camera stream when component unmounts or showCamera changes
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  if (!isOpen) {
    console.log('SamplePrintPopup: isOpen is false, returning null');
    return null;
  }

  console.log('SamplePrintPopup: Rendering popup', {
    isOpen,
    showPrintSpecs,
    selectedDesign,
    partNumber,
    productName
  });

  // Function to handle image upload
  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSampleImage(file);
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setSampleImagePreview(e.target.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Function to open camera
  const openCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setCameraStream(stream);
      setShowCamera(true);
      
      // Wait for video element to be available
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('Could not access camera. Please check permissions.');
    }
  };

  // Function to capture photo from camera
  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Set canvas dimensions to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Draw video frame to canvas
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convert to blob and set as sample image
      canvas.toBlob((blob) => {
        if (blob) {
          const file = new File([blob], 'sample_photo.png', { type: 'image/png' });
          setSampleImage(file);
          
          // Create preview
          const reader = new FileReader();
          reader.onload = (e) => {
            setSampleImagePreview(e.target.result);
          };
          reader.readAsDataURL(file);
        }
      }, 'image/png');
      
      // Close camera
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        setCameraStream(null);
      }
      setShowCamera(false);
    }
  };

  // Function to close camera without capturing
  const closeCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setShowCamera(false);
  };

  // Function to handle print sample label button click
  const handlePrintSampleLabelClick = () => {
    // Instead of printing directly, show print specification screen
    setShowPrintSpecs(true);
  };

  // Function to handle actual printing from specification screen
  const handlePrintFromSpecs = async () => {
    // Call the actual sample print function
    await handleActualSamplePrint();
    
    // Hide the print specification screen
    setShowPrintSpecs(false);
  };

  // Function to cancel print specification
  const handleCancelPrintSpecs = () => {
    setShowPrintSpecs(false);
  };

  // Function to submit sample print for approval
  const handleSubmitForApproval = async () => {
    if (!sampleImage) {
      setError('Please capture or upload a sample image before submitting for approval');
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      // Sample prints should NOT be saved to the lot_printing table
      // They should only be saved to the approvals table
      // Remove the incorrect code that was saving sample prints to pre_printing table
      
      // Create FormData to send image file
      const formData = new FormData();
      formData.append('part_number', partNumber.trim()); // Trim part number to remove spaces
      formData.append('product_name', productName);
      formData.append('label_text', selectedDesign?.label_design_text || '');
      formData.append('production_order', productionOrderNumber);
      formData.append('quantity', quantity); // Use actual quantity instead of hardcoded 1
      formData.append('starting_number', sampleSerialNumber || generatedSerialNumber);
      formData.append('ending_number', endingSerialNumber); // Calculate proper ending number
      formData.append('image', sampleImage);
      
      // Submit approval request
      const response = await api.post('/api/approvals', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      console.log('Approval submitted:', response.data);
      alert('Sample print submitted for approval successfully!');
      
      // Close popup
      onClose();
    } catch (err) {
      console.error('Error submitting for approval:', err);
      setError('Failed to submit for approval: ' + (err.response?.data?.error || err.message));
    } finally {
      setLoading(false);
    }
  };

  // Helper function to get week number
  const getWeekNumber = (date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  };

  // Calculate ending serial number based on quantity
  const calculateEndingSerialNumber = (startSerial, qty) => {
    if (!startSerial || qty <= 1) return startSerial;
    
    // Extract numeric part and prefix
    const match = startSerial.match(/^(.*?)(\d+)$/);
    if (match) {
      const prefix = match[1];
      const startNumber = parseInt(match[2]);
      const endNumber = startNumber + qty - 1;
      // Preserve leading zeros
      const paddedEndNumber = endNumber.toString().padStart(match[2].length, '0');
      return prefix + paddedEndNumber;
    }
    return startSerial;
  };

  // Calculate the ending serial number for display
  const endingSerialNumber = calculateEndingSerialNumber(sampleSerialNumber || generatedSerialNumber, quantity);

  // Function to render label elements using sample serial number
  const renderLabelElements = () => {
    console.log('Selected design in popup:', selectedDesign);
    console.log('QR Code Image:', qrCodeImage);
    
    if (!selectedDesign) {
      console.log('No selected design found');
      return null;
    }
    
    // Log the label dimensions for debugging
    console.log('Label dimensions:', selectedDesign.label_width, 'x', selectedDesign.label_height);
    
    // Parse elements if they're stored as a string
    let elements = selectedDesign.elements;
    console.log('Raw elements data:', elements);
    console.log('Elements data type:', typeof elements);
    
    if (typeof elements === 'string') {
      try {
        elements = JSON.parse(elements);
        console.log('Parsed elements:', elements);
      } catch (e) {
        console.error('Error parsing elements:', e);
        return null;
      }
    }
    
    if (!Array.isArray(elements)) {
      console.log('Elements is not an array:', elements);
      return null;
    }
    
    console.log('Rendering label elements:', elements);
    
    // If no elements, return a message
    if (elements.length === 0) {
      return (
        <div style={{ 
          position: 'absolute', 
          top: '50%', 
          left: '50%', 
          transform: 'translate(-50%, -50%)',
          textAlign: 'center',
          color: '#666'
        }}>
          No elements in design
        </div>
      );
    }
    
    // Use the same approach as the working printing function
    return elements.map((element, index) => {
      // Log each element for debugging
      console.log('Rendering element:', element);
      
      // Handle barcode elements specially
      if (element.type === 'barcode') {
        const style = {
          position: 'absolute',
          left: `${element.x}px`,
          top: `${element.y}px`,
          width: `${element.width}px`,
          height: `${element.height}px`,
          border: '2px solid #0b75b9',
          backgroundColor: '#e6f7ff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          padding: '2px',
          boxSizing: 'border-box'
        };
        
        let content;
        // Check if qrCodeImage is a valid data URL
        if (qrCodeImage && (qrCodeImage.startsWith('data:image') || qrCodeImage.startsWith('http'))) {
          content = (
            <img 
              src={qrCodeImage} 
              alt="Barcode" 
              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
            />
          );
        } else if (qrCodeImage) {
          // If it's base64 encoded without prefix, add the data URL prefix
          content = (
            <img 
              src={`data:image/png;base64,${qrCodeImage}`} 
              alt="Barcode" 
              style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
            />
          );
        } else {
          content = (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '10px', marginBottom: '2px' }}>
                {selectedDesign.barcode_format === 'qrcode' ? 'SCAN QR' : 'SCAN BARCODE'}
              </div>
              <div style={{ 
                width: '100%', 
                height: '80%', 
                backgroundColor: '#000', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                color: '#fff', 
                fontSize: '8px', 
                fontWeight: 'bold' 
              }}>
                {sampleSerialNumber || generatedSerialNumber || 'SN0001'}
              </div>
              <div style={{ fontSize: '8px', marginTop: '2px', wordBreak: 'break-all' }}>
                {sampleSerialNumber || generatedSerialNumber || 'SN0001'}
              </div>
            </div>
          );
        }
        
        return (
          <div key={element.id || index} style={style}>
            {content}
          </div>
        );
      }
      
      // Handle other elements
      const style = {
        position: 'absolute',
        left: `${element.x}px`,
        top: `${element.y}px`,
        width: `${element.width}px`,
        height: `${element.height}px`,
        border: '1px solid #6c737f',
        backgroundColor: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: `${Math.max(8, Math.min(24, element.fontSize || 12))}px`, // Ensure readable font size
        padding: '2px',
        boxSizing: 'border-box',
        fontWeight: element.isBold ? 'bold' : 'normal',
        fontStyle: element.isItalic ? 'italic' : 'normal',
        textDecoration: element.isUnderline ? 'underline' : 'none',
        fontFamily: element.fontFamily || 'inherit'
      };
      
      let content;
      if (element.type === 'image' && element.imageUrl) {
        content = (
          <img 
            src={element.imageUrl} 
            alt="Label element" 
            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
          />
        );
      } else {
        // Replace placeholders with actual values
        let elementContent = element.content || 'Text Element';
        elementContent = elementContent.replace('{part_number}', partNumber || '');
        elementContent = elementContent.replace('{product_name}', productName || '');
        elementContent = elementContent.replace('{serial_number}', sampleSerialNumber || generatedSerialNumber || '');
        content = elementContent;
      }
      
      return (
        <div key={element.id || index} style={style}>
          {content}
        </div>
      );
    });
  };

  return (
    <div className="popup-overlay">
      <div className="popup-content" style={{ maxWidth: '800px', width: '90%' }}>
        <div className="popup-header">
          <h2>Sample Print Preview</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>
        
        <div className="popup-body">
          {error && <div className="error-message">{error}</div>}
          
          {/* Loading indicator for serial number */}
          {loadingSerialNumber && (
            <div style={{ textAlign: 'center', padding: '20px' }}>
              <p>Generating sample serial number...</p>
            </div>
          )}
          
          {/* Print Specification Screen */}
          {showPrintSpecs && !loadingSerialNumber && (
            <div className="print-specs-screen">
              <h3>Print Specifications</h3>
              <div className="specs-details" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '20px' }}>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <p><strong>Part Number:</strong> {partNumber}</p>
                  <p><strong>Product Name:</strong> {productName}</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <p><strong>Label Name:</strong> {labelName}</p>
                  <p><strong>Serial Number:</strong> {sampleSerialNumber || generatedSerialNumber}</p>
                </div>
                <div style={{ gridColumn: 'span 2', textAlign: 'center' }}>
                  <p><strong>Quantity:</strong> {quantity}</p>
                  <p><strong>Serial Range:</strong> {sampleSerialNumber || generatedSerialNumber} - {endingSerialNumber}</p>
                </div>
              </div>
              <div className="specs-actions" style={{ marginTop: '30px', textAlign: 'center' }}>
                <button 
                  className="primary-button" 
                  onClick={handlePrintFromSpecs}
                  disabled={loading}
                >
                  {loading ? 'Printing...' : 'Print Label'}
                </button>
                <button 
                  className="secondary-button" 
                  onClick={handleCancelPrintSpecs}
                  style={{ marginLeft: '10px' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          
          {/* Camera View */}
          {!showPrintSpecs && showCamera && !loadingSerialNumber && (
            <div className="camera-view">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                style={{ width: '100%', maxHeight: '300px' }}
              />
              <canvas ref={canvasRef} style={{ display: 'none' }} />
              <div className="camera-controls">
                <button className="primary-button" onClick={capturePhoto}>
                  Take Photo
                </button>
                <button className="secondary-button" onClick={closeCamera}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          
          {/* Main Content - Show label design directly */}
          {!showPrintSpecs && !showCamera && !loadingSerialNumber && (
            <>
              {/* Label Design Preview */}
              <div className="label-preview-section">
                <h3>Label Design</h3>
                {selectedDesign ? (
                  <div className="label-preview-container">
                    <div 
                      className="label-preview" 
                      style={{
                        width: `${selectedDesign.label_width * 96}px`, // Actual size in pixels (assuming 96 DPI)
                        height: `${selectedDesign.label_height * 96}px`, // Actual size in pixels (assuming 96 DPI)
                        backgroundColor: '#f0f8ff',
                        position: 'relative',
                        margin: '0 auto',
                        overflow: 'hidden'
                      }}
                    >
                      {/* Render actual label elements */}
                      {renderLabelElements()}
                    </div>
                    <div style={{ 
                      marginTop: '10px', 
                      textAlign: 'center', 
                      fontSize: '14px', 
                      color: '#333',
                      fontWeight: 'bold'
                    }}>
                      {selectedDesign.label_design_text || 'Label Design'}
                    </div>
                  </div>
                ) : (
                  <div style={{ 
                    textAlign: 'center', 
                    padding: '20px', 
                    backgroundColor: '#f5f5f5', 
                    borderRadius: '4px',
                    border: '1px dashed #ccc'
                  }}>
                    No label design selected
                  </div>
                )}
                
                <button 
                  className="primary-button" 
                  onClick={handlePrintSampleLabelClick}
                  disabled={loading}
                  style={{ marginTop: '10px' }}
                >
                  {loading ? 'Preparing...' : 'Print Sample Label'}
                </button>
              </div>
              
              {/* Image Upload Section */}
              <div className="image-upload-section">
                <h3>Sample Image</h3>
                <div className="image-controls">
                  <button className="primary-button" onClick={openCamera}>
                    Take Photo
                  </button>
                  <label className="primary-button" style={{ marginLeft: '10px', cursor: 'pointer' }}>
                    Browse Image
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
                
                {sampleImagePreview && (
                  <div className="image-preview">
                    <img 
                      src={sampleImagePreview} 
                      alt="Sample Preview" 
                      style={{ 
                        maxWidth: '100%', 
                        maxHeight: '200px',
                        border: '1px solid #ccc',
                        marginTop: '10px',
                        borderRadius: '4px'
                      }}
                    />
                  </div>
                )}
              </div>
              
              {/* Approval Submission */}
              <div className="approval-section">
                <button 
                  className="primary-button" 
                  onClick={handleSubmitForApproval}
                  disabled={loading || !sampleImage}
                  style={{ width: '100%', padding: '12px', marginTop: '20px' }}
                >
                  {loading ? 'Submitting...' : 'Send for Approval'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default SamplePrintPopup;