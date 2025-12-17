import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './LabelPrinting.css';
import SamplePrintPopup from './SamplePrintPopup';
import LotPrintSpecPopup from './LotPrintSpecPopup'; // Add this import
import ReprintPopup from './ReprintPopup'; // Add this import

// Add interceptors for debugging authentication issues
axios.interceptors.request.use(
  (config) => {
    console.log('Label Printing Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    console.log('Label Printing Request Error:', error);
    return Promise.reject(error);
  }
);

axios.interceptors.response.use(
  (response) => {
    console.log('Label Printing Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    console.log('Label Printing Response Error:', error.response?.status, error.config?.url, error.message);
    return Promise.reject(error);
  }
);

const LabelPrinting = () => {
  console.log('LabelPrinting component initializing');
  
  const [sequences, setSequences] = useState([]);
  const [selectedSequence, setSelectedSequence] = useState('');
  const [selectedDesign, setSelectedDesign] = useState(null);
  const [generatedSerialNumber, setGeneratedSerialNumber] = useState('');
  const [qrCodeImage, setQrCodeImage] = useState(null);
  const [printSettings, setPrintSettings] = useState({
    copies: 1,
    printer: '',
    orientation: 'portrait'
  });
  // New state for production order number
  const [productionOrderNumber, setProductionOrderNumber] = useState('');
  // New states for additional fields
  const [productName, setProductName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [serialDesigns, setSerialDesigns] = useState([]);
  const [savedDesigns, setSavedDesigns] = useState([]);
  // New state for loading status
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // New state for label name
  const [labelName, setLabelName] = useState('');
  // New states for printing workflow
  const [samplePrintApproved, setSamplePrintApproved] = useState(false);
  const [lotPrintCompleted, setLotPrintCompleted] = useState(false);
  const [lotPrintExists, setLotPrintExists] = useState(false);
  const [lotPrintExistsLoading, setLotPrintExistsLoading] = useState(false);
  // New states for sample print popup
  const [showSamplePrintPopup, setShowSamplePrintPopup] = useState(false);
  // New state for lot print exists check
  const [lotPrintCheckResult, setLotPrintCheckResult] = useState(null);
  // New state for lot print specification popup
  const [showLotPrintSpecPopup, setShowLotPrintSpecPopup] = useState(false); // Add this line
  // New state for reprint popup
  const [showReprintPopup, setShowReprintPopup] = useState(false);
  // New state for sample print approval status
  const [samplePrintStatus, setSamplePrintStatus] = useState(null);
  const [samplePrintStatusLoading, setSamplePrintStatusLoading] = useState(false);

  // New state for approved reprints
  const [approvedReprints, setApprovedReprints] = useState([]);
  
  // New state for reprint status
  const [reprintStatus, setReprintStatus] = useState(null);
  const [reprintStatusLoading, setReprintStatusLoading] = useState(false);

  // Function to fetch approved reprints for the current part number
  const fetchApprovedReprints = async (partNum) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/reprint-requests`, {
        withCredentials: true
      });
      
      // Filter for approved reprints for this part number
      const approved = response.data.filter(req => 
        req.part_number === partNum && req.status === 'approved'
      );
      
      setApprovedReprints(approved);
      return approved;
    } catch (error) {
      console.error('Error fetching approved reprints:', error);
      return [];
    }
  };

  // Function to fetch reprint status for a part number
  const fetchReprintStatus = async (partNum) => {
    if (!partNum) {
      setReprintStatus(null);
      return;
    }
    
    setReprintStatusLoading(true);
    try {
      console.log('Fetching reprint status for part number:', partNum);
      const response = await axios.get(`http://localhost:5000/api/reprint-requests`, {
        withCredentials: true
      });
      
      console.log('Reprint status response:', response.data);
      
      // Filter for all reprints for this part number
      const partReprints = response.data.filter(req => req.part_number === partNum);
      
      // Get the most recent reprint request
      if (partReprints.length > 0) {
        // Sort by created_at descending to get the most recent
        partReprints.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const latestReprint = partReprints[0];
        setReprintStatus(latestReprint);
      } else {
        setReprintStatus(null);
      }
    } catch (error) {
      console.error('Error fetching reprint status:', error);
      setReprintStatus(null);
    } finally {
      setReprintStatusLoading(false);
    }
  };

  // Update the reprint popup onClose handler to fetch approved reprints
  const handleReprintPopupClose = async (readyToReprint) => {
    setShowReprintPopup(false);
    if (readyToReprint) {
      // Fetch approved reprints before showing the lot print spec popup
      const approved = await fetchApprovedReprints(partNumber);
      setApprovedReprints(approved);
      // Show the lot print specification popup for actual reprinting
      setShowLotPrintSpecPopup(true);
    }
    // Also fetch reprint status to update the display
    fetchReprintStatus(partNumber);
  };

  // Fetch sequences when component mounts
  useEffect(() => {
    console.log('Label Printing component mounted');
    // Remove the explicit authentication check since the App component handles this
    // Just load the data directly
    fetchSequences();
    fetchSerialDesigns();
  }, []);

  // Generate serial number when selectedDesign changes
  useEffect(() => {
    if (selectedDesign && selectedDesign.sequence_id) {
      generateSerialNumberForDesign(selectedDesign.sequence_id);
    } else {
      setGeneratedSerialNumber('');
    }
  }, [selectedDesign]);

  // Generate QR code when generatedSerialNumber or selectedDesign.barcode_format changes
  useEffect(() => {
    if (generatedSerialNumber && selectedDesign && selectedDesign.barcode_format) {
      generateCode(generatedSerialNumber, selectedDesign.barcode_format);
    }
  }, [generatedSerialNumber, selectedDesign?.barcode_format]);

  const checkAuthenticationAndLoadData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // First check if user is authenticated
      console.log('Checking authentication status...');
      const userResponse = await axios.get('http://localhost:5000/api/user', {
        withCredentials: true
      });
      console.log('User authenticated:', userResponse.data);
      
      // If authenticated, load data
      await fetchSequences();
      await fetchSerialDesigns();
    } catch (error) {
      console.error('Authentication check failed:', error);
      if (error.response && error.response.status === 401) {
        setError('Please log in to access the Label Printing page.');
      } else {
        setError('Failed to check authentication status: ' + error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchSequences = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Fetching sequences from backend...');
      
      const response = await axios.get('http://localhost:5000/api/sequences', {
        withCredentials: true
      });
      console.log('Sequences response received:', response.data);
      
      if (Array.isArray(response.data)) {
        setSequences(response.data);
        console.log('Set sequences count:', response.data.length);
        
        // Auto-select first sequence if available
        if (response.data.length > 0) {
          const firstSequenceId = response.data[0].id.toString();
          console.log('Auto-selecting first sequence:', firstSequenceId);
          setSelectedSequence(firstSequenceId);
        } else {
          console.log('No sequences available');
        }
      } else {
        console.error('Unexpected sequences response format:', response.data);
        setError('Unexpected data format received for sequences');
      }
    } catch (error) {
      console.error('Error fetching sequences:', error);
      setError('Failed to load sequences: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch serial designs
  const fetchSerialDesigns = async () => {
    try {
      setLoading(true);
      setError(null);
      console.log('Fetching serial designs from backend...');
      
      const response = await axios.get('http://localhost:5000/api/serial-design', {
        withCredentials: true
      });
      console.log('Serial designs response received:', response.data);
      
      if (Array.isArray(response.data)) {
        setSerialDesigns(response.data);
        console.log('Set serial designs count:', response.data.length);
      } else {
        console.error('Unexpected serial designs response format:', response.data);
        setError('Unexpected data format received for serial designs');
      }
    } catch (error) {
      console.error('Error fetching serial designs:', error);
      setError('Failed to load serial designs: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Load saved designs when selectedSequence changes
  useEffect(() => {
    console.log('useEffect triggered - selectedSequence changed to:', selectedSequence);
    if (selectedSequence && selectedSequence !== '') {
      console.log('Loading saved designs because selectedSequence is valid');
      loadSavedDesigns();
    } else {
      console.log('Clearing saved designs because selectedSequence is invalid');
      setSavedDesigns([]);
    }
  }, [selectedSequence]); // Only run when selectedSequence changes

  const loadSavedDesigns = async () => {
    // Only load if we have a valid sequence
    if (!selectedSequence || selectedSequence === '') {
      console.log('No sequence selected, clearing saved designs');
      setSavedDesigns([]);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      const sequenceId = parseInt(selectedSequence);
      
      if (isNaN(sequenceId)) {
        console.log('Invalid sequence ID:', selectedSequence);
        setSavedDesigns([]);
        return;
      }
      
      console.log('Loading saved designs for sequence:', sequenceId);
      
      const response = await axios.get(`http://localhost:5000/api/label-specifications/by-sequence/${sequenceId}`, {
        withCredentials: true
      });
      console.log('Saved designs response for sequence', sequenceId, ':', response.data);
      
      if (response.data && Array.isArray(response.data)) {
        // Process each design to ensure elements is parsed correctly
        const processedDesigns = response.data.map(design => {
          if (typeof design.elements === 'string') {
            try {
              design.elements = JSON.parse(design.elements);
            } catch (e) {
              console.error('Error parsing elements JSON:', e);
              design.elements = [];
            }
          }
          return design;
        });
        
        setSavedDesigns(processedDesigns);
        console.log('Set saved designs count:', processedDesigns.length);
        
        // If we have designs, set the label name to the first design's text
        // and auto-select the first design
        if (processedDesigns.length > 0) {
          setLabelName(processedDesigns[0].label_design_text || '');
          setSelectedDesign(processedDesigns[0]);
        }
      } else if (response.data) {
        // If it's a single object, wrap it in an array
        let design = response.data;
        if (typeof design.elements === 'string') {
          try {
            design.elements = JSON.parse(design.elements);
          } catch (e) {
            console.error('Error parsing elements JSON:', e);
            design.elements = [];
          }
        }
        
        setSavedDesigns([design]);
        console.log('Set saved designs count: 1 (single object)');
        
        // Set the label name to the design's text
        // and auto-select the design
        setLabelName(design.label_design_text || '');
        setSelectedDesign(design);
      } else {
        setSavedDesigns([]);
        console.log('No saved designs found for sequence', sequenceId);
        setLabelName('');
        setSelectedDesign(null);
      }
    } catch (error) {
      console.error('Error loading saved designs for sequence', selectedSequence, ':', error);
      // Only set error state if it's not a 404 (which is expected when no designs exist)
      if (error.response && error.response.status !== 404) {
        setError('Failed to load saved designs: ' + error.message);
      }
      setSavedDesigns([]);
      setLabelName('');
      setSelectedDesign(null);
    } finally {
      setLoading(false);
    }
  };

  // Generate serial number for a specific design
  const generateSerialNumberForDesign = async (sequenceId, isSamplePrint = false) => {
    try {
      // Include part_number and sample_print in the request if available
      const params = {};
      if (partNumber) {
        params.part_number = partNumber.trim(); // Trim part number to remove spaces
      }
      if (isSamplePrint) {
        params.sample_print = 'true';
      }
      
      const response = await axios.get(`http://localhost:5000/api/generate-serial-number/${sequenceId}`, {
        params: params,
        withCredentials: true
      });
      
      if (response.data && response.data.serial_number) {
        setGeneratedSerialNumber(response.data.serial_number);
        
        // Also generate the QR code/barcode for this serial number
        if (selectedDesign) {
          await generateCode(response.data.serial_number, selectedDesign.barcode_format);
        }
      }
    } catch (error) {
      console.error('Error generating serial number:', error);
      setGeneratedSerialNumber('Error generating serial');
    }
  };

  const handleSequenceChange = (e) => {
    const value = e.target.value;
    setSelectedSequence(value);
  };

  // Function to handle part number change and auto-select sequence
  const handlePartNumberChange = async (e) => {
    const value = e.target.value;
    // Use trimmed value for state to prevent issues with leading/trailing spaces
    setPartNumber(value.trim());
    
    // Clear any part number related errors
    if (error && error.includes('part number')) {
      setError(null);
    }
    
    // Clear product name when part number changes
    setProductName('');
    setLabelName(''); // Also clear label name when part number changes
    
    // Trim the value to remove leading/trailing spaces
    const trimmedValue = value.trim();
    
    if (trimmedValue === '') {
      // Clear sequence selection if part number is empty
      setSelectedSequence('');
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      // Fetch serial design by part number to get product name
      try {
        const serialDesignResponse = await axios.get(`http://localhost:5000/api/serial-design/by-part-number/${trimmedValue}`, {
          withCredentials: true
        });
        
        if (serialDesignResponse.data && serialDesignResponse.data.product) {
          setProductName(serialDesignResponse.data.product);
        }
      } catch (serialDesignError) {
        console.log('No serial design found for this part number');
        // This is not an error condition, just means no product name is available
      }
      
      // Fetch sequences associated with this part number
      const response = await axios.get(`http://localhost:5000/api/sequences/by-part-number/${trimmedValue}`, {
        withCredentials: true
      });
      
      if (Array.isArray(response.data)) {
        if (response.data.length === 0) {
          // No sequences found for this part number
          setSelectedSequence('');
          setError(`No sequence found for part number: ${trimmedValue}. Please create a sequence for this part number.`);
        } else if (response.data.length === 1) {
          // Exactly one sequence found, auto-select it
          const sequenceId = response.data[0].id.toString();
          setSelectedSequence(sequenceId);
          // Load saved designs for this sequence to populate label name
          await loadSavedDesignsForSequence(sequenceId);
        } else {
          // Multiple sequences found, user needs to select one
          setSelectedSequence('');
          setError(`Multiple sequences found for part number: ${trimmedValue}. Please select a sequence from the dropdown.`);
        }
        setSequences(response.data);
      }
    } catch (error) {
      console.error('Error fetching sequences by part number:', error);
      setError('Failed to fetch sequences for this part number: ' + error.message);
    } finally {
      setLoading(false);
      // After setting the part number, also fetch the sample print and lot print status
      setTimeout(() => {
        fetchSamplePrintStatus(trimmedValue);
        fetchLotPrintStatus(trimmedValue);
      }, 100);
    }
  };

  // Helper function to load saved designs for a specific sequence
  const loadSavedDesignsForSequence = async (sequenceId) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/label-specifications/by-sequence/${sequenceId}`, {
        withCredentials: true
      });
      
      if (response.data && Array.isArray(response.data)) {
        // Process each design to ensure elements is parsed correctly
        const processedDesigns = response.data.map(design => {
          if (typeof design.elements === 'string') {
            try {
              design.elements = JSON.parse(design.elements);
            } catch (e) {
              console.error('Error parsing elements JSON:', e);
              design.elements = [];
            }
          }
          return design;
        });
        
        // If we have designs, set the label name to the first design's text
        if (processedDesigns.length > 0) {
          setLabelName(processedDesigns[0].label_design_text || '');
          setSelectedDesign(processedDesigns[0]);
        }
      } else if (response.data) {
        // If it's a single object, wrap it in an array
        let design = response.data;
        if (typeof design.elements === 'string') {
          try {
            design.elements = JSON.parse(design.elements);
          } catch (e) {
            console.error('Error parsing elements JSON:', e);
            design.elements = [];
          }
        }
        
        // Set the label name to the design's text
        setLabelName(design.label_design_text || '');
        setSelectedDesign(design);
      }
    } catch (error) {
      console.error('Error loading saved designs for sequence', sequenceId, ':', error);
      // Only set error state if it's not a 404 (which is expected when no designs exist)
      if (error.response && error.response.status !== 404) {
        setError('Failed to load saved designs: ' + error.message);
      }
      setLabelName('');
      setSelectedDesign(null);
    }
  };

  // Generate QR code or Barcode from the backend based on format
  const generateCode = async (content, format) => {
    try {
      let response;
      if (format === 'qrcode') {
        response = await axios.post('http://localhost:5000/api/generate-qrcode', {
          content: content
        }, {
          withCredentials: true
        });
      } else {
        // For barcode format, try the barcode endpoint first
        try {
          response = await axios.post('http://localhost:5000/api/generate-barcode', {
            content: content,
            type: 'code128' // Default barcode type
          }, {
            withCredentials: true
          });
        } catch (barcodeError) {
          // If barcode generation fails, fall back to QR code
          console.log('Barcode generation failed, falling back to QR code');
          response = await axios.post('http://localhost:5000/api/generate-qrcode', {
            content: content
          }, {
            withCredentials: true
          });
        }
      }
      
      if (response.data) {
        if (format === 'qrcode' && response.data.qrcode) {
          setQrCodeImage(response.data.qrcode);
        } else if (response.data.barcode) {
          setQrCodeImage(response.data.barcode);
        } else if (response.data.qrcode) {
          // Fallback to QR code if barcode fails
          setQrCodeImage(response.data.qrcode);
        }
      }
    } catch (error) {
      console.error('Error generating code:', error);
      setQrCodeImage(null);
    }
  };

  const handlePrintSettingsChange = (field, value) => {
    setPrintSettings(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Helper function to extract numeric part from serial number
  const extractNumericPart = (serial) => {
    const match = serial.match(/(\d+)$/);
    return match ? { prefix: serial.substring(0, serial.length - match[1].length), number: match[1] } : null;
  };
  
  // Helper function to generate incremented serial number
  const generateIncrementedSerial = (baseSerial, increment) => {
    const parts = extractNumericPart(baseSerial);
    if (parts) {
      const newNumber = (parseInt(parts.number) + increment).toString().padStart(parts.number.length, '0');
      return parts.prefix + newNumber;
    }
    return baseSerial;
  };
  
  // Helper function to get week number
  const getWeekNumber = (date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  };
  
  // Helper function to get serial design for sequence
  const getSerialDesignForSequence = (sequenceId) => {
    return serialDesigns.find(design => design.sequence_id === parseInt(sequenceId));
  };

  // Batch print multiple labels with incrementing serial numbers
  const handleBatchPrint = async () => {
    // Save production order data to pre_printing table
    if (productionOrderNumber && selectedDesign) {
      try {
        // Get the serial design for the selected sequence
        const serialDesign = getSerialDesignForSequence(selectedDesign.sequence_id);
        
        // Prepare data for pre_printing table
        const printQuantity = quantity || printSettings.copies || 1;
        const prePrintingData = {
          production_order: productionOrderNumber,
          product: partNumber || serialDesign?.part_number || '', // Use partNumber field or from serial design
          product_name: productName || serialDesign?.product || '', // Use productName field or from serial design
          qty: printQuantity, // Use quantity field or copies setting
          label_name: selectedDesign.label_design_text || '',
          sequence_id: selectedDesign.sequence_id,
          week_code: getWeekNumber(new Date()).toString().padStart(2, '0'),
          month_code: (new Date().getMonth() + 1).toString().padStart(2, '0'),
          starting_number: 1, // This would typically come from the sequence
          ending_number: printQuantity // Use quantity field or copies setting
        };
      
        // Save to pre_printing table
        await axios.post('http://localhost:5000/api/pre-printing', prePrintingData, {
          withCredentials: true
        });
        console.log('Production order data saved to pre_printing table');
      } catch (error) {
        console.error('Error saving production order data:', error);
        // Continue with printing even if save fails
      }
    }
    
    // Batch print multiple labels with incrementing serial numbers
    const printQuantity = quantity || printSettings.copies || 1;
    
    // Generate the starting serial number based on the actual sequence
    let baseSerialNumber = generatedSerialNumber || 'SN0001';
    
    // If we have a lot print record with actual starting number, use that instead
    if (lotPrintCheckResult && lotPrintCheckResult.starting_number !== undefined) {
      // Generate the correct serial number based on the starting number from the lot print record
      const parts = extractNumericPart(baseSerialNumber);
      if (parts) {
        const startingNumber = lotPrintCheckResult.starting_number;
        baseSerialNumber = parts.prefix + startingNumber.toString().padStart(parts.number.length, '0');
      }
    } else if (selectedDesign && selectedDesign.sequence_id) {
      // If we don't have a lot print record, generate the serial number from the backend
      // This ensures we use the correct sequence-based serial number generation
      try {
        const params = {};
        if (partNumber) {
          params.part_number = partNumber.trim();
        }
        
        const response = await axios.get(`http://localhost:5000/api/generate-serial-number/${selectedDesign.sequence_id}`, {
          params: params,
          withCredentials: true
        });
        
        if (response.data && response.data.serial_number) {
          // Extract the numeric part and use it as the base
          const backendSerial = response.data.serial_number;
          const parts = extractNumericPart(backendSerial);
          if (parts) {
            baseSerialNumber = backendSerial;
          }
        }
      } catch (error) {
        console.error('Error generating serial number from backend:', error);
      }
    }
    
    // Create print content for all labels (including approved reprints)
    let printContent = '';
    
    // Track serial numbers for new prints
    const newPrintSerialNumbers = [];
    
    // First, add labels for the new print job
    for (let i = 0; i < printQuantity; i++) {
      let currentSerialNumber = generateIncrementedSerial(baseSerialNumber, i);
      newPrintSerialNumbers.push(currentSerialNumber);
      
      // Generate code for current serial number
      let currentQrCodeImage = null;
      try {
        const codeResponse = await generateCodeForPrint(currentSerialNumber, selectedDesign?.barcode_format);
        currentQrCodeImage = codeResponse;
      } catch (error) {
        console.error('Error generating code for serial number:', currentSerialNumber, error);
      }
      
      // Add label to print content
      printContent += `
        <div style="page-break-after: always; width: ${selectedDesign?.label_width || 4}in; height: ${selectedDesign?.label_height || 2}in; display: flex; align-items: center; justify-content: center;">
          ${renderLabelPreview(currentSerialNumber, currentQrCodeImage)}
        </div>
      `;
    }
    
    // Track serial numbers for reprints
    const reprintSerialNumbers = [];
    
    // Then, add labels for approved reprints
    if (approvedReprints && approvedReprints.length > 0) {
      for (const reprint of approvedReprints) {
        if (reprint.selected_labels && Array.isArray(reprint.selected_labels)) {
          for (const label of reprint.selected_labels) {
            // Extract serial number from the label object
            // Handle different possible structures:
            // 1. Object with formatted_serial_number property (preferred)
            // 2. Object with serial_number property
            // 3. Object with id property
            // 4. String value
            // 5. Other object formats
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
            
            reprintSerialNumbers.push(currentSerialNumber);
            
            // Generate code for current serial number
            let currentQrCodeImage = null;
            try {
              const codeResponse = await generateCodeForPrint(currentSerialNumber, selectedDesign?.barcode_format);
              currentQrCodeImage = codeResponse;
            } catch (error) {
              console.error('Error generating code for reprint serial number:', currentSerialNumber, error);
            }
            
            // Add label to print content
            printContent += `
              <div style="page-break-after: always; width: ${selectedDesign?.label_width || 4}in; height: ${selectedDesign?.label_height || 2}in; display: flex; align-items: center; justify-content: center;">
                ${renderLabelPreview(currentSerialNumber, currentQrCodeImage)}
              </div>
            `;
          }
        }
      }
    }
    
    // Print all labels
    // Create a hidden iframe for printing instead of using window.open to avoid popup blockers
    const printFrame = document.createElement('iframe');
    printFrame.style.position = 'absolute';
    printFrame.style.top = '-1000px';
    printFrame.style.left = '-1000px';
    document.body.appendChild(printFrame);
    
    const printDocument = printFrame.contentDocument || printFrame.contentWindow.document;
    printDocument.write(`
      <html>
        <head>
          <title>Batch Label Print</title>
          <style>
            @media print {
              @page {
                size: ${selectedDesign?.label_width || 4}in ${selectedDesign?.label_height || 2}in;
                margin: 0;
              }
              body {
                margin: 0;
                padding: 0;
              }
            }
            body {
              margin: 0;
              padding: 0;
            }
          </style>
        </head>
        <body>
          ${printContent}
        </body>
      </html>
    `);
    printDocument.close();
    
    // Wait for content to load then print
    printFrame.contentWindow.focus();
    setTimeout(() => {
      try {
        printFrame.contentWindow.print();
      } catch (printError) {
        console.error('Error during print:', printError);
        // Fallback to window.open if iframe approach fails
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <html>
              <head>
                <title>Batch Label Print</title>
                <style>
                  @media print {
                    @page {
                      size: ${selectedDesign?.label_width || 4}in ${selectedDesign?.label_height || 2}in;
                      margin: 0;
                    }
                    body {
                      margin: 0;
                      padding: 0;
                    }
                  }
                  body {
                    margin: 0;
                    padding: 0;
                  }
                </style>
              </head>
              <body>
                ${printContent}
              </body>
            </html>
          `);
          printWindow.document.close();
          printWindow.focus();
          setTimeout(() => {
            printWindow.print();
            printWindow.close();
          }, 500);
        } else {
          // If both approaches fail, throw the original error
          throw new Error('Popup window was blocked by the browser. Please allow popups for this site and try again.');
        }
      }
      
      // Clean up the iframe after a delay
      setTimeout(() => {
        document.body.removeChild(printFrame);
      }, 2000);
      
      // After printing, mark reprint requests as printed
      if (approvedReprints && approvedReprints.length > 0 && reprintSerialNumbers.length > 0) {
        (async () => {
          try {
            // Mark each reprint request as printed
            for (const reprint of approvedReprints) {
              if (reprint.id) {
                await axios.post(`http://localhost:5000/api/reprint-requests/${reprint.id}/mark-as-printed`, {
                  serial_numbers: reprintSerialNumbers
                }, {
                  withCredentials: true
                });
                console.log(`Marked reprint request ${reprint.id} as printed`);
              }
            }
          } catch (error) {
            console.error('Error marking reprints as printed:', error);
          }
        })();
      }
    }, 500);
  };
  
  // Helper function to generate code for printing
  const generateCodeForPrint = async (content, format) => {
    try {
      let response;
      if (format === 'qrcode') {
        response = await axios.post('http://localhost:5000/api/generate-qrcode', {
          content: content
        }, {
          withCredentials: true
        });
      } else {
        // For barcode format, try the barcode endpoint first
        try {
          response = await axios.post('http://localhost:5000/api/generate-barcode', {
            content: content,
            type: 'code128' // Default barcode type
          }, {
            withCredentials: true
          });
        } catch (barcodeError) {
          // If barcode generation fails, fall back to QR code
          console.log('Barcode generation failed, falling back to QR code');
          response = await axios.post('http://localhost:5000/api/generate-qrcode', {
            content: content
          }, {
            withCredentials: true
          });
        }
      }
      
      if (response.data) {
        if (format === 'qrcode' && response.data.qrcode) {
          return response.data.qrcode;
        } else if (response.data.barcode) {
          return response.data.barcode;
        } else if (response.data.qrcode) {
          // Fallback to QR code if barcode fails
          return response.data.qrcode;
        }
      }
      return null;
    } catch (error) {
      console.error('Error generating code for print:', error);
      return null;
    }
  };
  
  // Helper function to render label preview for printing
  const renderLabelPreview = (serialNumber, qrCodeImage) => {
    if (!selectedDesign) return '<div>No design selected</div>';
    
    let elementsHtml = '';
    if (selectedDesign.elements && Array.isArray(selectedDesign.elements)) {
      elementsHtml = selectedDesign.elements.map(element => {
        // Handle barcode elements specially
        if (element.type === 'barcode') {
          return `
            <div
              style="
                position: absolute;
                left: ${element.x}px;
                top: ${element.y}px;
                width: ${element.width}px;
                height: ${element.height}px;
                border: ${element.showBorder !== false ? '2px solid #0b75b9' : 'none'};
                background-color: #e6f7ff;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 12px;
                padding: 2px;
                box-sizing: border-box;
              "
            >
              ${qrCodeImage ? 
                `<img src="${qrCodeImage}" alt="Barcode" style="max-width: 100%; max-height: 100%; object-fit: contain;" />` :
                `<div style="text-align: center;">
                  <div style="font-size: 10px; margin-bottom: 2px;">
                    ${selectedDesign.barcode_format === 'qrcode' ? 'SCAN QR' : 'SCAN BARCODE'}
                  </div>
                  <div style="width: 100%; height: 80%; background-color: #000; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 8px; font-weight: bold;">
                    ${serialNumber}
                  </div>
                  <div style="font-size: 8px; margin-top: 2px; word-break: break-all;">
                    ${serialNumber}
                  </div>
                </div>`
              }
            </div>
          `;
        }
        
        // Handle other elements (update content if it's a sequence number element)
        let elementContent = element.content;
        // If this element contains the original serial number, replace it with the current one
        if (generatedSerialNumber && elementContent.includes(generatedSerialNumber)) {
          elementContent = elementContent.replace(generatedSerialNumber, serialNumber);
        }
        
        return `
          <div
            style="
              position: absolute;
              left: ${element.x}px;
              top: ${element.y}px;
              width: ${element.width}px;
              height: ${element.height}px;
              border: ${element.showBorder !== false ? '1px solid #6c737f' : 'none'};
              background-color: #ffffff;
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 12px;
              padding: 2px;
              box-sizing: border-box;
              font-weight: ${element.isBold ? 'bold' : 'normal'};
              font-style: ${element.isItalic ? 'italic' : 'normal'};
              text-decoration: ${element.isUnderline ? 'underline' : 'none'};
              font-family: ${element.fontFamily || 'inherit'};
            "
          >
            ${element.type === 'image' && element.imageUrl ? 
              `<img src="${element.imageUrl}" alt="Label element" style="max-width: 100%; max-height: 100%; object-fit: contain;" />` :
              (element.type === 'barcode' ? `[${selectedDesign.barcode_format || 'BARCODE'}]` : elementContent)
            }
          </div>
        `;
      }).join('');
    }
    
    return `
      <div style="
        width: ${selectedDesign.label_width * 96}px;
        height: ${selectedDesign.label_height * 96}px;
        border: 2px dashed #0b75b9;
        background-color: #f0f8ff;
        position: relative;
        margin: 0 auto;
      ">
        ${elementsHtml}
      </div>
    `;
  };

  // Function to handle sample print approval
  const handleSamplePrintApproval = async () => {
    // Check if part number is entered
    if (!partNumber) {
      setError('Please enter a part number before printing');
      return;
    }
    
    // Check if sequence is selected
    if (!selectedSequence) {
      setError('Please select a sequence before printing');
      return;
    }
    
    // Check if design is selected
    if (!selectedDesign) {
      setError('Please select a label design before printing');
      return;
    }
    
    // Show the sample print popup
    setShowSamplePrintPopup(true);
  };

  // Function to handle actual sample printing
  const handleActualSamplePrint = async () => {
    // For sample printing, we always print exactly one label regardless of quantity field
    // This is a strict requirement - sample prints must always be exactly 1 label
    if (selectedDesign) {
      // Generate a fresh serial number specifically for sample printing
      let sampleSerialNumber = 'SN0001';
      try {
        // Include part_number and sample_print in the request
        const params = {};
        if (partNumber) {
          params.part_number = partNumber.trim(); // Trim part number to remove spaces
        }
        params.sample_print = 'true'; // Always use sample print flag for sample printing
        
        const response = await axios.get(`http://localhost:5000/api/generate-serial-number/${selectedDesign.sequence_id}`, {
          params: params,
          withCredentials: true
        });
        
        if (response.data && response.data.serial_number) {
          sampleSerialNumber = response.data.serial_number;
        }
      } catch (error) {
        console.error('Error generating sample serial number:', error);
      }
      
      // Save the original quantity
      const originalQuantity = quantity;
      
      // Temporarily set quantity to 1 for sample printing (enforce exactly 1)
      setQuantity(1);
      
      // Perform the actual printing with enforced quantity of 1
      // Create a temporary copy of print settings with quantity forced to 1
      const tempPrintSettings = { ...printSettings, copies: 1 };
      
      // Override the handleBatchPrint function to use exactly 1 label
      const printQuantity = 1; // Strictly enforce 1 label for sample printing
      
      // Sample prints should NOT be saved to the lot_printing table
      // They should only be saved to the approvals table
      // Remove the incorrect code that was saving sample prints to lot_printing table
      
      // Use the sample serial number for printing
      let baseSerialNumber = sampleSerialNumber;
      
      // Create print content for exactly 1 label
      let printContent = '';
      // Only generate 1 label for sample printing
      let currentSerialNumber = baseSerialNumber;
      
      // Generate code for current serial number
      let currentQrCodeImage = null;
      try {
        const codeResponse = await generateCodeForPrint(currentSerialNumber, selectedDesign?.barcode_format);
        currentQrCodeImage = codeResponse;
      } catch (error) {
        console.error('Error generating code for serial number:', currentSerialNumber, error);
      }
      
      // Add label to print content
      printContent += `
        <div style="page-break-after: always; width: ${selectedDesign?.label_width || 4}in; height: ${selectedDesign?.label_height || 2}in; display: flex; align-items: center; justify-content: center;">
          ${renderLabelPreview(currentSerialNumber, currentQrCodeImage)}
        </div>
      `;
      
      // Print exactly 1 label
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head>
            <title>Sample Label Print</title>
            <style>
              @media print {
                @page {
                  size: ${selectedDesign?.label_width || 4}in ${selectedDesign?.label_height || 2}in;
                  margin: 0;
                }
                body {
                  margin: 0;
                  padding: 0;
                }
              }
              body {
                margin: 0;
                padding: 0;
              }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      // Wait a bit for content to load before printing
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
      
      // Restore original quantity after printing
      setQuantity(originalQuantity);
    }
  };

  // Fetch lot print status to check if a lot print already exists for the part number
  const fetchLotPrintStatus = async (partNum) => {
    // Don't fetch if part number is empty
    if (!partNum) {
      setLotPrintExists(false);
      setLotPrintCheckResult(null);
      return;
    }
    
    setLotPrintExistsLoading(true);
    try {
      console.log('Fetching lot print status for part number:', partNum);
      const response = await axios.get(`http://localhost:5000/api/lot-printing/exists/${partNum}`, {
        withCredentials: true
      });
      
      console.log('Lot print status response:', response.data);
      
      if (response.data && response.data.exists) {
        console.log('Lot print exists for this part number');
        setLotPrintExists(true);
        setLotPrintCheckResult(response.data.lot);
        // Disable lot printing if it already exists
        setLotPrintCompleted(true);
      } else {
        console.log('No lot print found for this part number');
        setLotPrintExists(false);
        setLotPrintCheckResult(null);
        // Enable lot printing if it doesn't exist yet
        setLotPrintCompleted(false);
      }
    } catch (error) {
      console.error('Error fetching lot print status:', error);
      setLotPrintExists(false);
      setLotPrintCheckResult(null);
    } finally {
      setLotPrintExistsLoading(false);
    }
  };

  // Function to handle sample print popup close
  const handleSamplePrintPopupClose = (approved) => {
    console.log('Closing sample print popup, approved:', approved);
    setShowSamplePrintPopup(false);
    if (approved) {
      setSamplePrintApproved(true);
    }
    // Refresh the sample print status
    fetchSamplePrintStatus(partNumber);
    // Also refresh the lot print status
    fetchLotPrintStatus(partNumber);
  };
  
  // Function to handle lot print completion success
  const handleLotPrintCompletionSuccess = () => {
    // Mark lot print as completed
    setLotPrintCompleted(true);
    // Close the lot print spec popup
    setShowLotPrintSpecPopup(false);
    // Refresh the lot print status
    fetchLotPrintStatus(partNumber);
  };
  
  // Wrapper function for lot print completion that includes success handling
  const handleLotPrintWithSuccess = async () => {
    // Call the original lot print completion function
    await handleLotPrintCompletion();
    // Then call the success handler
    handleLotPrintCompletionSuccess();
  };

  // Function to handle lot print completion
  const handleLotPrintCompletion = async () => {
    // Check if part number is entered
    if (!partNumber) {
      setError('Please enter a part number before printing');
      return;
    }
    
    // Check if sequence is selected
    if (!selectedSequence) {
      setError('Please select a sequence before printing');
      return;
    }
    
    // Check if design is selected
    if (!selectedDesign) {
      setError('Please select a label design before printing');
      return;
    }
    
    // For lot printing, we print the specified quantity (user can print multiple labels)
    if (selectedDesign) {
      // Save production order data to lot_printing table before printing
      if (productionOrderNumber && selectedDesign) {
        try {
          // Get the serial design for the selected sequence
          const serialDesign = getSerialDesignForSequence(selectedDesign.sequence_id);
          
          // Prepare data for lot_printing table (server will calculate starting and ending numbers)
          const printQuantity = quantity || 1;
          const lotPrintingData = {
            production_order: productionOrderNumber,
            product: partNumber || serialDesign?.part_number || '', // Use partNumber field or from serial design
            product_name: productName || serialDesign?.product || '', // Use productName field or from serial design
            qty: printQuantity,
            label_name: selectedDesign.label_design_text || '',
            sequence_id: selectedDesign.sequence_id
            // week_code, month_code, starting_number, and ending_number will be calculated by the server
          };
          
          // Save to lot_printing table
          const lotResponse = await axios.post('http://localhost:5000/api/lot-printing', lotPrintingData, {
            withCredentials: true
          });
          
          console.log('Production order data saved to lot_printing table for lot print');
          
          // Set the lotPrintCheckResult with the new data
          setLotPrintCheckResult(lotResponse.data);
          
          // Get the lot printing ID and calculated numbers from the response
          const lotPrintingId = lotResponse.data.id;
          const startingNumber = lotResponse.data.starting_number;
          const endingNumber = lotResponse.data.ending_number;
          
          // Generate serial numbers based on the server-calculated range
          let serialNumbers = [];
          
          // Instead of generating serial numbers manually, use the backend API to generate properly formatted serial numbers
          try {
            // Get the serial design for the selected sequence
            const serialDesignResponse = await axios.get(`http://localhost:5000/api/serial-design/by-sequence/${selectedDesign.sequence_id}`, {
              withCredentials: true
            });
            
            if (serialDesignResponse.data) {
              const labelFormat = serialDesignResponse.data.label_format;
              
              // Generate serial numbers in the range from startingNumber to endingNumber
              for (let i = startingNumber; i <= endingNumber; i++) {
                // Generate a serial number using the backend API for each number in the range
                try {
                  const serialResponse = await axios.get(`http://localhost:5000/api/generate-serial-number/${selectedDesign.sequence_id}`, {
                    params: {
                      part_number: partNumber,
                      counter_override: i // We'll need to add this parameter to the backend
                    },
                    withCredentials: true
                  });
                  
                  if (serialResponse.data && serialResponse.data.serial_number) {
                    serialNumbers.push(serialResponse.data.serial_number);
                  } else {
                    // Fallback to manual generation if API fails
                    const paddedNumber = i.toString().padStart(5, '0'); // Default to 5 digits
                    serialNumbers.push(`SN${paddedNumber}`);
                  }
                } catch (serialError) {
                  console.error('Error generating serial number:', serialError);
                  // Fallback to manual generation if API fails
                  const paddedNumber = i.toString().padStart(5, '0'); // Default to 5 digits
                  serialNumbers.push(`SN${paddedNumber}`);
                }
              }
            } else {
              // Fallback to manual generation if we can't get serial design
              let baseSerialNumber = generatedSerialNumber || 'SN0001';
              const match = baseSerialNumber.match(/^(.*?)(\d+)$/);
              if (match) {
                const prefix = match[1];
                const startNum = parseInt(match[2]);
                
                for (let i = startingNumber; i <= endingNumber; i++) {
                  const currentNum = startNum + (i - startingNumber);
                  const paddedNumber = currentNum.toString().padStart(match[2].length, '0');
                  serialNumbers.push(prefix + paddedNumber);
                }
              } else {
                for (let i = startingNumber; i <= endingNumber; i++) {
                  serialNumbers.push(`SN${i.toString().padStart(5, '0')}`);
                }
              }
            }
          } catch (designError) {
            console.error('Error fetching serial design:', designError);
            // Fallback to manual generation if we can't get serial design
            let baseSerialNumber = generatedSerialNumber || 'SN0001';
            const match = baseSerialNumber.match(/^(.*?)(\d+)$/);
            if (match) {
              const prefix = match[1];
              const startNum = parseInt(match[2]);
              
              for (let i = startingNumber; i <= endingNumber; i++) {
                const currentNum = startNum + (i - startingNumber);
                const paddedNumber = currentNum.toString().padStart(match[2].length, '0');
                serialNumbers.push(prefix + paddedNumber);
              }
            } else {
              for (let i = startingNumber; i <= endingNumber; i++) {
                serialNumbers.push(`SN${i.toString().padStart(5, '0')}`);
              }
            }
          }
          
          // Create individual records for each serial number
          if (lotPrintingId && serialNumbers.length > 0) {
            const individualsData = {
              lot_printing_id: lotPrintingId,
              serial_numbers: serialNumbers
            };
            
            await axios.post('http://localhost:5000/api/lot-individuals', individualsData, {
              withCredentials: true
            });
            
            console.log(`Created ${serialNumbers.length} individual records for lot print`);
          }
        } catch (error) {
          console.error('Error saving production order data for lot print:', error);
          setError('Failed to save lot printing data: ' + (error.response?.data?.error || error.message));
          // Continue with printing even if save fails
        }
      }
      
      // Perform the actual printing with the quantity specified by user
      await handleBatchPrint();
    }
    
    setLotPrintCompleted(true);
  };

  // Function to handle re-print
  const handleReprint = async () => {
    // Check if part number is entered
    if (!partNumber) {
      setError('Please enter a part number before printing');
      return;
    }
    
    // Check if sequence is selected
    if (!selectedSequence) {
      setError('Please select a sequence before printing');
      return;
    }
    
    // Check if design is selected
    if (!selectedDesign) {
      setError('Please select a label design before printing');
      return;
    }
    
    // For re-printing, we print the specified quantity again (user can print multiple labels)
    if (selectedDesign) {
      // Perform the actual printing with the quantity specified by user
      await handleBatchPrint();
    }
  };

  // Reset workflow when part number changes
  useEffect(() => {
    setSamplePrintApproved(false);
    setLotPrintCompleted(false);
    // Reset sample print status when part number changes
    setSamplePrintStatus(null);
  }, [partNumber]);

  // Function to fetch sample print approval status for a part number
  const fetchSamplePrintStatus = async (partNum) => {
    if (!partNum) {
      setSamplePrintStatus(null);
      return;
    }
    
    setSamplePrintStatusLoading(true);
    try {
      console.log('Fetching sample print status for part number:', partNum);
      const response = await axios.get(`http://localhost:5000/api/approvals/status/${partNum}`, {
        withCredentials: true
      });
      
      console.log('Sample print status response:', response.data);
      
      if (response.data) {
        setSamplePrintStatus(response.data);
        // Automatically enable lot printing if the status is approved
        if (response.data.status === 'approved') {
          console.log('Setting samplePrintApproved to TRUE');
          setSamplePrintApproved(true);
        } else {
          console.log('Setting samplePrintApproved to FALSE, status:', response.data.status);
          setSamplePrintApproved(false);
        }
      } else {
        console.log('No sample print status data found');
        setSamplePrintStatus(null);
        setSamplePrintApproved(false);
      }
    } catch (error) {
      console.error('Error fetching sample print status:', error);
      setSamplePrintStatus(null);
      setSamplePrintApproved(false);
    } finally {
      setSamplePrintStatusLoading(false);
    }
  };

  // Fetch sample print status when part number changes
  useEffect(() => {
    fetchSamplePrintStatus(partNumber);
  }, [partNumber]);
  
  // Also check sample print status periodically to ensure it's up to date
  useEffect(() => {
    // Only set up interval if we have a part number
    if (!partNumber) return;
    
    // Check status every 30 seconds
    const interval = setInterval(() => {
      fetchSamplePrintStatus(partNumber);
      fetchReprintStatus(partNumber); // Also fetch reprint status
    }, 30000);
    
    // Clean up interval on unmount or when partNumber changes
    return () => clearInterval(interval);
  }, [partNumber]);
  
  // Fetch lot print status when part number changes
  useEffect(() => {
    if (partNumber) {
      fetchLotPrintStatus(partNumber);
      fetchReprintStatus(partNumber); // Also fetch reprint status when part number changes
    }
  }, [partNumber]);
  
  return (
    <div className="label-printing-container" style={{ width: '100%' }}>
      <h2>Label Printing</h2>
      
      {/* Error message - but not authentication errors since App component handles that */}
      {error && !error.includes('Please log in') && (
        <div style={{ padding: '10px', backgroundColor: '#ffebee', color: '#c62828', marginBottom: '10px' }}>
          Error: {error}
        </div>
      )}
      
      
      {/* Loading indicator */}
      {loading && (
        <div style={{ padding: '20px', textAlign: 'center' }}>
          Loading data...
        </div>
      )}
      
      {/* Production Information - Moved to the top */}
      <div className="printing-section" style={{ width: '100%' }}>
        <h3>Production Information</h3>
        <div className="label-printing-controls" style={{ width: '100%' }}>
          <div className="settings-grid" style={{ 
            gridTemplateColumns: 'repeat(2, 1fr)', 
            gap: '15px', 
            width: '100%',
            maxWidth: '100%'
          }}>
            <div className="setting-field">
              <label>Production Order Number:</label>
              <input 
                type="number"
                value={productionOrderNumber}
                onChange={(e) => setProductionOrderNumber(e.target.value)}
                className="setting-input"
                placeholder="Enter production order number"
                style={{ width: '100%' }}
                disabled={loading}
              />
            </div>
            
            <div className="setting-field">
              <label>Product Name:</label>
              <input 
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="setting-input"
                placeholder="Enter product name"
                style={{ width: '100%' }}
                disabled={loading}
              />
            </div>
            
            <div className="setting-field">
              <label>Part Number:</label>
              <input 
                type="text"
                value={partNumber}
                onChange={handlePartNumberChange}
                className="setting-input"
                placeholder="Enter part number"
                style={{ width: '100%' }}
                disabled={loading}
              />
            </div>
            
            <div className="setting-field">
              <label>Quantity:</label>
              <input 
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                className="setting-input"
                placeholder="Enter quantity"
                min="1"
                style={{ width: '100%' }}
                disabled={loading || showSamplePrintPopup}
              />
              {showSamplePrintPopup && (
                <p style={{ fontSize: '12px', color: '#666', margin: '5px 0 0 0' }}>
                  Quantity is fixed at 1 for sample printing
                </p>
              )}
            </div>
            
            {/* Label Name field showing the serial number text */}
            <div className="setting-field">
              <label>Label Name:</label>
              <input 
                type="text"
                value={labelName}
                onChange={(e) => setLabelName(e.target.value)}
                className="setting-input"
                placeholder="Serial number text"
                style={{ width: '100%' }}
                disabled={loading}
              />
            </div>
          </div>
        </div>
      </div>
      
      {/* Sequence Selection - Only show if there are multiple sequences for the part number */}
      {sequences.length > 1 && partNumber && (
        <div className="printing-section" style={{ width: '100%' }}>
          <h3>Select Sequence</h3>
          <div className="label-printing-controls" style={{ width: '100%' }}>
            <div className="settings-grid" style={{ 
              gridTemplateColumns: '1fr', 
              gap: '15px', 
              width: '100%',
              maxWidth: '100%'
            }}>
              <div className="setting-field">
                <label>Available Sequences for Part Number: {partNumber}</label>
                <select 
                  value={selectedSequence}
                  onChange={handleSequenceChange}
                  className="setting-select"
                  disabled={loading}
                >
                  <option value="">Select a sequence</option>
                  {sequences.map(sequence => (
                    <option key={sequence.id} value={sequence.id}>
                      {sequence.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printing Workflow Buttons */}
      <div className="printing-section" style={{ width: '100%' }}>
        <h3>Printing Workflow</h3>
        <div className="label-printing-controls" style={{ width: '100%' }}>
          <div className="settings-grid" style={{ 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '15px', 
            width: '100%',
            maxWidth: '100%'
          }}>
            <div className="setting-field">
              <button 
                className="primary-button" 
                onClick={(e) => {
                  e.preventDefault();
                  handleSamplePrintApproval();
                }}
                style={{ width: '100%', padding: '12px' }}
              >
                Sample Printing
              </button>
              <p style={{ fontSize: '12px', color: '#666', margin: '5px 0 0 0' }}>
                
              </p>
              {/* Sample Print Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {samplePrintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking status...</span>
                ) : samplePrintStatus ? (
                  <span style={{ 
                    color: samplePrintStatus.status === 'approved' ? '#2e7d32' : 
                           samplePrintStatus.status === 'rejected' ? '#c62828' : 
                           '#1565c0'
                  }}>
                    Status: {samplePrintStatus.status.charAt(0).toUpperCase() + samplePrintStatus.status.slice(1)}
                    {samplePrintStatus.status === 'rejected' && samplePrintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {samplePrintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No previous submissions</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check status</span>
                )}
              </div>
              {/* Lot Print Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {lotPrintExistsLoading ? (
                  <span style={{ color: '#666' }}>Checking lot print status...</span>
                ) : samplePrintStatus && samplePrintStatus.status === 'pending' ? (
                  <span style={{ color: '#1565c0' }}>
                    Waiting for sample approval
                  </span>
                ) : lotPrintExists ? (
                  <span style={{ color: '#c62828' }}>
                    Lot print already completed for this part number
                  </span>
                ) : samplePrintStatus && samplePrintStatus.status === 'approved' && !lotPrintExists ? (
                  <span style={{ color: '#2e7d32' }}>
                    Ready for lot printing
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>
                    No lot print found for this part number
                  </span>
                ) : (
                  <span style={{ color: '#666' }}>
                    Enter part number to check lot print status
                  </span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${(!(samplePrintStatus && samplePrintStatus.status === 'approved') || lotPrintExists) ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Show the lot print specification popup instead of directly printing
                  setShowLotPrintSpecPopup(true);
                }}
                disabled={!(samplePrintStatus && samplePrintStatus.status === 'approved') || lotPrintExists}
                style={{ width: '100%', padding: '12px' }}
              >
                Lot Printing
              </button>

            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>

              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
            </div>
            
            <div className="setting-field">
              <button 
                className={`primary-button ${!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending') ? 'disabled' : ''}`} 
                onClick={(e) => {
                  e.preventDefault();
                  // Additional check to ensure lotPrintExists is true and sample print is not pending before opening reprint popup
                  if (lotPrintExists && !(samplePrintStatus && samplePrintStatus.status === 'pending')) {
                    // Show the reprint popup instead of directly handling reprint
                    setShowReprintPopup(true);
                  } else if (samplePrintStatus && samplePrintStatus.status === 'pending') {
                    alert('Reprint is not available. Sample print approval is pending.');
                  } else {
                    alert('Reprint is not available. Lot printing must be completed first.');
                  }
                }}
                disabled={!lotPrintExists || (samplePrintStatus && samplePrintStatus.status === 'pending')}
                style={{ width: '100%', padding: '12px' }}
              >
                Re-printing
              </button>
              
              {/* Reprint Status Display */}
              <div style={{ 
                marginTop: '10px', 
                padding: '8px', 
                borderRadius: '4px', 
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 'bold'
              }}>
                {reprintStatusLoading ? (
                  <span style={{ color: '#666' }}>Checking reprint status...</span>
                ) : reprintStatus ? (
                  <span style={{ 
                    color: reprintStatus.status === 'approved' ? '#2e7d32' : 
                           reprintStatus.status === 'rejected' ? '#c62828' : 
                           reprintStatus.status === 'pending' ? '#1565c0' :
                           '#666'
                  }}>
                    Reprint Status: {reprintStatus.status.charAt(0).toUpperCase() + reprintStatus.status.slice(1)}
                    {reprintStatus.status === 'rejected' && reprintStatus.rejection_reason && (
                      <span style={{ display: 'block', fontWeight: 'normal', marginTop: '3px' }}>
                        Reason: {reprintStatus.rejection_reason}
                      </span>
                    )}
                  </span>
                ) : partNumber ? (
                  <span style={{ color: '#666' }}>No reprint requests</span>
                ) : (
                  <span style={{ color: '#666' }}>Enter part number to check reprint status</span>
                )}
              </div>
              >
                Re-printing
              </button>

            </div>
          </div>
        </div>
      </div>

      {/* Sample Print Popup */}
      <SamplePrintPopup
        isOpen={showSamplePrintPopup}
        onClose={handleSamplePrintPopupClose}
        selectedDesign={selectedDesign}
        qrCodeImage={qrCodeImage}
        generatedSerialNumber={generatedSerialNumber}
        partNumber={partNumber}
        productName={productName}
        labelName={labelName}
        productionOrderNumber={productionOrderNumber}
        quantity={quantity}
        handleActualSamplePrint={handleActualSamplePrint}
      />
      
      {/* Lot Print Specification Popup */}
      <LotPrintSpecPopup
        isOpen={showLotPrintSpecPopup}
        onClose={() => setShowLotPrintSpecPopup(false)}
        selectedDesign={selectedDesign}
        partNumber={partNumber}
        productName={productName}
        labelName={labelName}
        productionOrderNumber={productionOrderNumber}
        quantity={quantity}
        generatedSerialNumber={generatedSerialNumber}
        handleLotPrint={handleLotPrintWithSuccess}
        approvedReprints={approvedReprints} // Pass approved reprints
        isReprint={approvedReprints && approvedReprints.length > 0} // Indicate if this is a reprint
      />
      
      {/* Reprint Popup */}
      <ReprintPopup
        isOpen={showReprintPopup}
        onClose={handleReprintPopupClose}
        partNumber={partNumber}
        productName={productName}
        lotPrintingId={lotPrintCheckResult?.id}
      />
    </div>
  );
};

export default LabelPrinting;