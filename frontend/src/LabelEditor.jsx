import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration
import './LabelEditor.css';

// Try to import libraries with error handling
let JsBarcode, QRCode;
try {
  JsBarcode = require('jsbarcode').default;
} catch (error) {
  console.warn('JsBarcode library not available:', error);
  JsBarcode = null;
}

try {
  QRCode = require('qrcode.react').default;
} catch (error) {
  console.warn('QRCode library not available:', error);
  QRCode = null;
}

// We'll implement barcode/QR code generation without external libraries to avoid white screen issues
const LabelEditor = () => {
  const [activeSection, setActiveSection] = useState('home');
  const [selectedSequence, setSelectedSequence] = useState('');
  const [labelWidth, setLabelWidth] = useState('');
  const [labelHeight, setLabelHeight] = useState('');
  const [barcodeFormat, setBarcodeFormat] = useState('barcode');
  const [labelDesignText, setLabelDesignText] = useState('');
  const [elements, setElements] = useState([]);
  const [selectedElement, setSelectedElement] = useState(null);
  const [serialDesigns, setSerialDesigns] = useState([]);
  const [sequences, setSequences] = useState([]); // Add sequences state
  const [barcodeImages, setBarcodeImages] = useState({}); // Store generated barcode images
  // Additional state variables
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [savedDesigns, setSavedDesigns] = useState([]);
  const [notification, setNotification] = useState({ message: '', type: '' });
  const [designName, setDesignName] = useState(''); // Added missing state
  
  // Text formatting states
  const [textFormatting, setTextFormatting] = useState({
    bold: false,
    italic: false,
    underline: false,
    fontFamily: ''
  });

  // Fetch serial designs (part numbers) when component mounts
  useEffect(() => {
    fetchSerialDesigns();
    fetchSequences(); // Also fetch sequences
  }, []);
  
  // Fetch label specifications when component mounts
  useEffect(() => {
    fetchSavedDesigns();
  }, []);
  
  // Auto-suggest label design text when sequence changes
  useEffect(() => {
    if (selectedSequence) {
      const serialDesign = serialDesigns.find(design => design.sequence_id === parseInt(selectedSequence));
      if (serialDesign) {
        setLabelDesignText(serialDesign.serial_design_text || '');
        
        // Update all elements with data from the newly selected part number
        updateElementsWithDataFromSequence(serialDesign, serialDesigns);
      } else {
        setLabelDesignText('');
      }
    } else {
      setLabelDesignText('');
    }
  }, [selectedSequence, serialDesigns]);
  
  // Function to update elements with data from a specific sequence
  const updateElementsWithDataFromSequence = (serialDesign, serialDesigns) => {
    // Get the sequence to get its starting number
    const sequence = sequences.find(seq => seq.id === serialDesign.sequence_id);
    const startingNumber = sequence ? sequence.starting_number : 1;
    
    setElements(prevElements => 
      prevElements.map(element => {
        // Update element content based on its type and the selected sequence data
        switch (element.type) {
          case 'productName':
            return { ...element, content: serialDesign.product || 'Product Name' };
          case 'partNumber':
            return { ...element, content: serialDesign.part_number || 'Part Number' };
          case 'sequenceNumber':
            // Generate actual serial number from the format using the sequence's starting number
            const serialNumber = generateSerialNumber(serialDesign.label_format, startingNumber);
            return { ...element, content: serialNumber };
          case 'barcode':
            // Generate actual serial number for barcode using the sequence's starting number
            const barcodeContent = generateSerialNumber(serialDesign.label_format, startingNumber);
            // Regenerate barcode image with new content
            generateBarcodeImage(barcodeContent, barcodeFormat).then(barcodeImage => {
              if (barcodeImage) {
                setBarcodeImages(prev => ({
                  ...prev,
                  [element.id]: barcodeImage
                }));
              }
            });
            return { ...element, content: barcodeContent };
          default:
            return element;
        }
      })
    );
  };

  // Added missing function
  const loadLabelDesignFromProduct = async (sequenceId) => {
    try {
      // Fetch the label specification for this sequence from the backend
      // Use the endpoint that returns an array of specifications
      const response = await api.get(`/api/label-specifications/by-sequence/${sequenceId}`, {
        withCredentials: true
      });
      
      if (response.data && response.data.length > 0) {
        // Get the first (and typically only) design for this sequence
        const design = response.data[0];
        
        // Set the selected sequence
        setSelectedSequence(sequenceId);
        
        // Set the design name
        setDesignName(design.label_design_text || '');
        
        // Set label dimensions if available
        if (design.label_width) setLabelWidth(design.label_width.toString());
        if (design.label_height) setLabelHeight(design.label_height.toString());
        
        // Set barcode format if available
        if (design.barcode_format) setBarcodeFormat(design.barcode_format);
        
        // Load elements if available
        if (design.elements) {
          try {
            const parsedElements = typeof design.elements === 'string' 
              ? JSON.parse(design.elements) 
              : design.elements;
            setElements(parsedElements);
          } catch (err) {
            console.error('Error parsing elements:', err);
            setElements([]);
          }
        } else {
          setElements([]);
        }
        
        setNotification({ message: 'Label design loaded successfully!', type: 'success' });
      } else {
        setNotification({ message: 'No saved design found for this product', type: 'warning' });
      }
    } catch (error) {
      console.error('Error loading label design:', error);
      // Handle 404 specifically
      if (error.response && error.response.status === 404) {
        setNotification({ message: 'No saved design found for this product', type: 'warning' });
      } else {
        setNotification({ message: 'Failed to load label design: ' + error.message, type: 'error' });
      }
    }
  };

  const fetchSerialDesigns = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/api/serial-design', {
        withCredentials: true
      });
      console.log('Serial designs response:', response.data);
      if (Array.isArray(response.data)) {
        setSerialDesigns(response.data);
      }
    } catch (error) {
      console.error('Error fetching serial designs:', error);
      setError('Failed to load serial designs: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Add function to fetch sequences
  const fetchSequences = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/api/sequences', {
        withCredentials: true
      });
      console.log('Sequences response:', response.data);
      if (Array.isArray(response.data)) {
        setSequences(response.data);
      }
    } catch (error) {
      console.error('Error fetching sequences:', error);
      setError('Failed to load sequences: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSavedDesigns = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/api/label-specifications', {
        withCredentials: true
      });
      console.log('Saved designs response:', response.data);
      if (Array.isArray(response.data)) {
        setSavedDesigns(response.data);
      }
    } catch (error) {
      console.error('Error fetching saved designs:', error);
      setError('Failed to load saved designs: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchLabelSpecificationsBySequence = async (sequenceId) => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get(`/api/label-specification/by-sequence/${sequenceId}`, {
        withCredentials: true
      });
      console.log('Label specifications response:', response.data);
      if (Array.isArray(response.data)) {
        setSavedDesigns(response.data);
      }
    } catch (error) {
      console.error('Error fetching label specifications:', error);
      setError('Failed to load label specifications: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Generate QR code or Barcode from the backend based on format
  const generateCode = async (content, format) => {
    try {
      let response;
      if (format === 'qrcode') {
        response = await api.post('/api/generate-qrcode', {
          content: content
        }, {
          withCredentials: true
        });
      } else {
        // For barcode format, try the barcode endpoint first
        try {
          response = await api.post('/api/generate-barcode', {
            content: content,
            type: 'code128' // Default barcode type
          }, {
            withCredentials: true
          });
        } catch (barcodeError) {
          // If barcode generation fails, fall back to QR code
          console.log('Barcode generation failed, falling back to QR code');
          response = await api.post('/api/generate-qrcode', {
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

  const handleSaveDesign = async () => {
    if (!selectedSequence) {
      setError('Please select a sequence first');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      
      // Check if a design already exists for this sequence
      let existingSpecResponse;
      try {
        existingSpecResponse = await api.get(`/api/label-specifications/by-sequence/${selectedSequence}`, {
          withCredentials: true
        });
      } catch (error) {
        // If 404, it means no existing design, which is fine
        if (error.response && error.response.status !== 404) {
          throw error;
        }
      }

      const designData = {
        sequence_id: parseInt(selectedSequence),
        label_design_text: designName, // Changed from labelDesignText to designName
        label_width: parseFloat(labelWidth),
        label_height: parseFloat(labelHeight),
        barcode_format: barcodeFormat,
        elements: JSON.stringify(elements)
      };

      let response;
      if (existingSpecResponse && existingSpecResponse.data && existingSpecResponse.data.length > 0) {
        // Update existing design
        const existingId = existingSpecResponse.data[0].id;
        response = await api.put(
          `/api/label-specifications/${existingId}`,
          designData,
          {
            withCredentials: true
          }
        );
      } else {
        // Create new design
        response = await api.post(
          '/api/label-specifications',
          designData,
          {
            withCredentials: true
          }
        );
      }

      console.log('Design saved:', response.data);
      setNotification({ message: 'Design saved successfully!', type: 'success' });
      fetchSavedDesigns(); // Refresh the saved designs list
    } catch (error) {
      console.error('Error saving design:', error);
      setError('Failed to save design: ' + error.message);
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
  
  // Helper function to generate actual serial number from format
  const generateSerialNumber = (format, startingNumber = 1) => {
    if (!format) return 'SAMPLE_SERIAL';
    
    const now = new Date();
    const year = now.getFullYear().toString().slice(-2);
    const fullYear = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const week = getWeekNumber(now).toString().padStart(2, '0');
    
    // Replace format codes with actual values
    let serial = format
      .replace(/\{\{yyyy\}\}/g, fullYear)
      .replace(/\{\{yy\}\}/g, year)
      .replace(/\{\{mm\}\}/g, month)
      .replace(/\{\{wk\}\}/g, week)
      .replace(/\{\{nn+\}\}/g, (match) => {
        const count = match.length - 4; // Subtract 4 for the {{}} characters
        // Use the starting number instead of hardcoded '1'
        return startingNumber.toString().padStart(count, '0');
      })
      // Also handle single brace formats
      .replace(/\{yyyy\}/g, fullYear)
      .replace(/\{yy\}/g, year)
      .replace(/\{mm\}/g, month)
      .replace(/\{wk\}/g, week)
      .replace(/\{nn+\}/g, (match) => {
        const count = match.length - 2; // Subtract 2 for the {} characters
        // Use the starting number instead of hardcoded '1'
        return startingNumber.toString().padStart(count, '0');
      });
    
    return serial;
  };
  
  const handleSequenceChange = (e) => {
    setSelectedSequence(e.target.value);
  };
  
  // Generate barcode/QR code from backend
  const generateBarcodeImage = async (content, format) => {
    try {
      let response;
      if (format === 'qrcode') {
        response = await api.post('/api/generate-qrcode', {
          content: content
        });
        return response.data.qrcode;
      } else {
        // For barcode format, try the barcode endpoint first
        try {
          response = await api.post('/api/generate-barcode', {
            content: content,
            type: 'code128' // Default barcode type
          });
          return response.data.barcode;
        } catch (barcodeError) {
          // If barcode generation fails, fall back to QR code
          console.log('Barcode generation failed, falling back to QR code');
          response = await api.post('/api/generate-qrcode', {
            content: content
          });
          return response.data.qrcode;
        }
      }
    } catch (error) {
      console.error('Error generating barcode image:', error);
      return null;
    }
  };
  
  // Insert functions that use data from selected part number and generate actual serial numbers
  const insertElement = async (type) => {
    // Get the selected serial design
    const serialDesign = serialDesigns.find(design => design.sequence_id === parseInt(selectedSequence));
    
    // Get the sequence to get its starting number
    let startingNumber = 1;
    if (serialDesign) {
      const sequence = sequences.find(seq => seq.id === serialDesign.sequence_id);
      startingNumber = sequence ? sequence.starting_number : 1;
    }
    
    let content = '';
    let width = 120;
    let height = 30;
    
    if (serialDesign) {
      switch (type) {
        case 'productName':
          content = serialDesign.product || 'Product Name';
          break;
        case 'partNumber':
          content = serialDesign.part_number || 'Part Number';
          break;
        case 'sequenceNumber':
          // Generate actual serial number from the format using the sequence's starting number
          content = generateSerialNumber(serialDesign.label_format, startingNumber);
          break;
        case 'barcode':
          // Generate actual serial number for barcode using the sequence's starting number
          content = generateSerialNumber(serialDesign.label_format, startingNumber);
          width = 100;
          height = 50;
          break;
        case 'image':
          // For image elements, we'll set a placeholder content
          content = 'Image';
          width = 150;
          height = 100;
          break;
        default:
          content = type === 'text' ? 'Text Box' : 'Element';
      }
    } else {
      content = type === 'productName' ? 'Product Name' : 
                type === 'partNumber' ? 'Part Number' : 
                type === 'sequenceNumber' ? 'Sequence Number' : 
                type === 'text' ? 'Text Box' : 
                type === 'barcode' ? 'BARCODE' : 
                type === 'image' ? 'Image' : 'Element';
    }
    
    const newElement = {
      id: Date.now(),
      type: type,
      content: content,
      x: 50,
      y: 50,
      width: type === 'barcode' ? width : width,
      height: type === 'barcode' ? height : height,
      showBorder: true, // Default to showing border
      fontSize: 12, // Default font size
      fontColor: '#000000' // Default font color (black)
    };    
    // If this is a barcode element, generate the actual barcode image
    if (type === 'barcode') {
      const barcodeImage = await generateBarcodeImage(content, barcodeFormat);
      if (barcodeImage) {
        setBarcodeImages(prev => ({
          ...prev,
          [newElement.id]: barcodeImage
        }));
      }
    }
    
    setElements([...elements, newElement]);
  };
  
  // Element drag functions
  const handleElementMouseDown = (e, elementId) => {
    e.stopPropagation();
    
    // Left mouse button - start dragging
    setSelectedElement(elementId);
    
    const element = elements.find(el => el.id === elementId);
    if (!element) return;
    
    const startX = e.clientX;
    const startY = e.clientY;
    const startElementX = element.x;
    const startElementY = element.y;
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      
      setElements(elements.map(el => 
        el.id === elementId 
          ? { ...el, x: startElementX + deltaX, y: startElementY + deltaY }
          : el
      ));
    };
    
    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };
  
  // Element resize functions
  const handleResizeStart = (e, elementId, direction) => {
    e.stopPropagation();
    e.preventDefault();
    
    const startX = e.clientX;
    const startY = e.clientY;
    
    const element = elements.find(el => el.id === elementId);
    if (!element) return;
    
    const startWidth = element.width;
    const startHeight = element.height;
    const startXPos = element.x;
    const startYPos = element.y;
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      
      let newWidth = startWidth;
      let newHeight = startHeight;
      let newX = startXPos;
      let newY = startYPos;
      
      if (direction.includes('right')) {
        newWidth = Math.max(20, startWidth + deltaX);
      }
      if (direction.includes('bottom')) {
        newHeight = Math.max(20, startHeight + deltaY);
      }
      if (direction.includes('left')) {
        newWidth = Math.max(20, startWidth - deltaX);
        newX = startXPos + deltaX;
      }
      if (direction.includes('top')) {
        newHeight = Math.max(20, startHeight - deltaY);
        newY = startYPos + deltaY;
      }
      
      setElements(elements.map(el => 
        el.id === elementId 
          ? { ...el, width: newWidth, height: newHeight, x: newX, y: newY }
          : el
      ));
    };
    
    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };
  
  // Delete element function
  const deleteElement = (elementId) => {
    setElements(elements.filter(el => el.id !== elementId));
    // Remove barcode image if it exists
    setBarcodeImages(prev => {
      const newImages = { ...prev };
      delete newImages[elementId];
      return newImages;
    });
    if (selectedElement === elementId) {
      setSelectedElement(null);
    }
  };
  
  // Update element properties
  const updateElement = async (elementId, updatedProperties) => {
    const element = elements.find(el => el.id === elementId);
    if (!element) return;
    
    // If content is being updated for a barcode element, regenerate the barcode
    if (element.type === 'barcode' && updatedProperties.content !== undefined) {
      const barcodeImage = await generateBarcodeImage(updatedProperties.content, barcodeFormat);
      if (barcodeImage) {
        setBarcodeImages(prev => ({
          ...prev,
          [elementId]: barcodeImage
        }));
      }
    }
    
    setElements(elements.map(el => 
      el.id === elementId 
        ? { ...el, ...updatedProperties }
        : el
    ));
  };
  
  // Save label specification to backend
  const saveLabelSpecification = async () => {
    if (!selectedSequence || !labelWidth || !labelHeight) {
      alert('Please select a part number and enter label dimensions');
      return;
    }
    
    try {
      const labelSpecData = {
        sequence_id: parseInt(selectedSequence),
        label_design_text: labelDesignText,
        label_width: parseFloat(labelWidth),
        label_height: parseFloat(labelHeight),
        barcode_format: barcodeFormat,
        elements: elements
      };
      
      // Check if there's an existing specification for this sequence
      let existingSpec = null;
      try {
        const existingSpecResponse = await api.get(`/api/label-specifications/by-sequence/${selectedSequence}`);
        if (existingSpecResponse.data && existingSpecResponse.data.length > 0) {
          existingSpec = existingSpecResponse.data[0];
        }
      } catch (error) {
        // If we get a 404 or any other error, it means no existing specification exists
        console.log('No existing specification found, will create a new one');
      }
      
      let response;
      if (existingSpec) {
        // Update existing specification
        console.log('Updating existing specification:', existingSpec.id);
        response = await api.put(
          `/api/label-specification/${existingSpec.id}`,
          labelSpecData
        );
      } else {
        // Create new specification
        console.log('Creating new specification');
        response = await api.post(
          '/api/label-specification',
          labelSpecData
        );
      }
      
      if (response.status === 200 || response.status === 201) {
        alert('Label specification saved successfully!');
      }
    } catch (error) {
      console.error('Error saving label specification:', error);
      if (error.response && error.response.data) {
        alert(`Error saving label specification: ${error.response.data.error || error.response.data.message || 'Unknown error'}`);
      } else {
        alert('Error saving label specification. Please try again.');
      }
    }
  };
  
  // Handle image upload for image elements
  const handleImageUpload = (event, elementId) => {
    const file = event.target.files[0];
    if (!file) return;
    
    // Check if file is an image
    if (!file.type.match('image.*')) {
      alert('Please select an image file (PNG, JPG, JPEG, etc.)');
      return;
    }
    
    // Read the file as a data URL
    const reader = new FileReader();
    reader.onload = (e) => {
      // Update the element with the image URL
      setElements(elements.map(el => 
        el.id === elementId 
          ? { ...el, imageUrl: e.target.result }
          : el
      ));
    };
    reader.readAsDataURL(file);
  };

  // Text formatting functions
  const toggleBold = () => {
    if (!selectedElement) return;
    
    const element = elements.find(el => el.id === selectedElement);
    if (!element || element.type === 'barcode' || element.type === 'image') return;
    
    // Update the element with bold formatting info
    setElements(elements.map(el => 
      el.id === selectedElement 
        ? { ...el, isBold: !el.isBold }
        : el
    ));
    
    // Update the text formatting state
    setTextFormatting(prev => ({
      ...prev,
      bold: !prev.bold
    }));
  };
  
  const toggleItalic = () => {
    if (!selectedElement) return;
    
    const element = elements.find(el => el.id === selectedElement);
    if (!element || element.type === 'barcode' || element.type === 'image') return;
    
    // Update the element with italic formatting info
    setElements(elements.map(el => 
      el.id === selectedElement 
        ? { ...el, isItalic: !el.isItalic }
        : el
    ));
    
    // Update the text formatting state
    setTextFormatting(prev => ({
      ...prev,
      italic: !prev.italic
    }));
  };
  
  const toggleUnderline = () => {
    if (!selectedElement) return;
    
    const element = elements.find(el => el.id === selectedElement);
    if (!element || element.type === 'barcode' || element.type === 'image') return;
    
    // Update the element with underline formatting info
    setElements(elements.map(el => 
      el.id === selectedElement 
        ? { ...el, isUnderline: !el.isUnderline }
        : el
    ));
    
    // Update the text formatting state
    setTextFormatting(prev => ({
      ...prev,
      underline: !prev.underline
    }));
  };
  
  const updateFontFamily = (fontFamily) => {
    if (!selectedElement) return;
    
    const element = elements.find(el => el.id === selectedElement);
    if (!element || element.type === 'barcode' || element.type === 'image') return;
    
    // Update the element with font family info
    setElements(elements.map(el => 
      el.id === selectedElement 
        ? { ...el, fontFamily: fontFamily }
        : el
    ));
    
    // Update the text formatting state
    setTextFormatting(prev => ({
      ...prev,
      fontFamily: fontFamily
    }));
  };
  
  // Update the useEffect to sync text formatting state with selected element
  useEffect(() => {
    if (selectedElement) {
      const element = elements.find(el => el.id === selectedElement);
      if (element && element.type !== 'barcode' && element.type !== 'image') {
        setTextFormatting({
          bold: element.isBold || false,
          italic: element.isItalic || false,
          underline: element.isUnderline || false,
          fontFamily: element.fontFamily || ''
        });
      } else {
        // Reset formatting for non-text elements
        setTextFormatting({
          bold: false,
          italic: false,
          underline: false,
          fontFamily: ''
        });
      }
    } else {
      // Reset formatting when no element is selected
      setTextFormatting({
        bold: false,
        italic: false,
        underline: false,
        fontFamily: ''
      });
    }
  }, [selectedElement, elements]);

  return (
    <div className="label-editor-container">
      <h2>Label Editor</h2>
      
      {/* Section Navigation */}
      <div className="section-navigation">
        <button 
          className={`section-button ${activeSection === 'home' ? 'active' : ''}`}
          onClick={() => setActiveSection('home')}
        >
          Home
        </button>
        <button 
          className={`section-button ${activeSection === 'insert' ? 'active' : ''}`}
          onClick={() => setActiveSection('insert')}
        >
          Insert
        </button>
      </div>
      
      {/* Home Section */}
      {activeSection === 'home' && (
        <div className="toolbar-section">
          <div className="toolbar-group">
            <button 
              className={`toolbar-button ${textFormatting.bold ? 'active' : ''}`}
              title="Bold"
              onClick={toggleBold}
              disabled={!selectedElement}
            >
              <strong>B</strong>
            </button>
            <button 
              className={`toolbar-button ${textFormatting.italic ? 'active' : ''}`}
              title="Italic"
              onClick={toggleItalic}
              disabled={!selectedElement}
            >
              <em>I</em>
            </button>
            <button 
              className={`toolbar-button ${textFormatting.underline ? 'active' : ''}`}
              title="Underline"
              onClick={toggleUnderline}
              disabled={!selectedElement}
            >
              <u>U</u>
            </button>
          </div>
          
          <div className="toolbar-group">
            <select 
              className="toolbar-select" 
              value={textFormatting.fontFamily}
              onChange={(e) => updateFontFamily(e.target.value)}
              disabled={!selectedElement}
            >
              <option value="" disabled>Font Style</option>
              <option value="Arial, sans-serif">Arial</option>
              <option value="'Times New Roman', serif">Times New Roman</option>
              <option value="'Courier New', monospace">Courier New</option>
              <option value="Poppins, sans-serif">Poppins</option>
            </select>
          </div>
        </div>
      )}

      {/* Insert Section */}
      {activeSection === 'insert' && (
        <div className="toolbar-section">
          <div className="toolbar-group">
            <button className="toolbar-button" onClick={() => insertElement('productName')}>
              Product Name
            </button>
            <button className="toolbar-button" onClick={() => insertElement('sequenceNumber')}>
              Sequence Number
            </button>
            <button className="toolbar-button" onClick={() => insertElement('partNumber')}>
              Part Number
            </button>
            <button className="toolbar-button" onClick={() => insertElement('barcode')}>
              Barcode ({barcodeFormat})
            </button>
            <button className="toolbar-button" onClick={() => insertElement('image')}>
              Insert Image
            </button>
            <button className="toolbar-button" onClick={() => insertElement('text')}>
              Text Box
            </button>
          </div>
        </div>
      )}
      
      {/* Label Design Settings */}
      <div className="design-settings-panel">
        <h4>Label Design Settings</h4>
        
        {/* Load label from other product section */}
        <div className="load-label-section" style={{ 
          padding: '15px', 
          backgroundColor: '#f0f8ff', 
          borderRadius: '8px', 
          marginBottom: '15px',
          border: '1px solid #0b75b9'
        }}>
          <h5 style={{ marginTop: 0, color: '#0b75b9' }}>Load Label Design from Existing Product</h5>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px' }}>
            <select
              onChange={async (e) => {
                if (e.target.value) {
                  await loadLabelDesignFromProduct(e.target.value);
                }
              }}
              className="setting-select"
              style={{ flex: 1 }}
            >
              <option value="">Select a product to load design from</option>
              {serialDesigns
                .filter((design, index, self) => 
                  design.product && 
                  design.product.trim() !== '' &&
                  self.findIndex(d => d.product === design.product) === index
                )
                .map((design) => (
                  <option key={`load-${design.sequence_id}`} value={design.sequence_id}>
                    {design.product} (Part: {design.part_number || 'N/A'})
                  </option>
                ))
              }
            </select>
          </div>
          <p style={{ fontSize: '12px', color: '#666', margin: '5px 0 0 0' }}>
            Select a product to load its saved label design into the current editor
          </p>
        </div>
        
        <div className="settings-grid">
          <div className="setting-field">
            <label>Part Number *</label>
            <select 
              value={selectedSequence} 
              onChange={handleSequenceChange}
              className="setting-select"
            >
              <option value="">Select a part number</option>
              {serialDesigns.map(serialDesign => (
                <option key={serialDesign.sequence_id} value={serialDesign.sequence_id}>
                  {serialDesign.part_number}
                </option>
              ))}
            </select>
          </div>
          
          <div className="setting-field">
            <label>Label Design Text</label>
            <input 
              type="text" 
              value={labelDesignText} 
              onChange={(e) => setLabelDesignText(e.target.value)}
              className="setting-input"
              placeholder="Enter label design name"
            />
          </div>
          
          <div className="setting-field">
            <label>Label Width (inches) *</label>
            <input 
              type="number" 
              step="0.1"
              value={labelWidth} 
              onChange={(e) => setLabelWidth(e.target.value)}
              className="setting-input"
              placeholder="4"
            />
          </div>
          
          <div className="setting-field">
            <label>Label Height (inches) *</label>
            <input 
              type="number" 
              step="0.1"
              value={labelHeight} 
              onChange={(e) => setLabelHeight(e.target.value)}
              className="setting-input"
              placeholder="2"
            />
          </div>
          
          <div className="setting-field">
            <label>Barcode Format *</label>
            <select 
              value={barcodeFormat} 
              onChange={(e) => setBarcodeFormat(e.target.value)}
              className="setting-select"
            >
              <option value="barcode">Barcode</option>
              <option value="qrcode">QR Code</option>
            </select>
          </div>
          
          {/* Save Button */}
          <div className="setting-field">
            <label>&nbsp;</label>
            <button 
              className="primary-button"
              onClick={saveLabelSpecification}
              disabled={!selectedSequence || !labelWidth || !labelHeight}
            >
              Save Label Specification
            </button>
          </div>
        </div>
      </div>
      
      {/* Label Preview Area */}
      <div className="label-editor-with-preview">
        <div 
          className="label-preview-container"
          style={{
            width: labelWidth ? `${parseFloat(labelWidth) * 96}px` : '300px',
            height: labelHeight ? `${parseFloat(labelHeight) * 96}px` : '150px',
            border: '2px dashed #0b75b9',
            backgroundColor: '#f0f8ff',
            position: 'relative',
            marginBottom: '1rem'
          }}
          onClick={() => setSelectedElement(null)}
        >
          {/* Label elements */}
          {elements.map(element => (
            <div
              key={element.id}
              className={`label-element ${element.type === 'barcode' ? 'barcode' : ''} ${selectedElement === element.id ? 'selected' : ''}`}
              style={{
                position: 'absolute',
                left: `${element.x}px`,
                top: `${element.y}px`,
                width: `${element.width}px`,
                height: `${element.height}px`,
                border: element.showBorder !== false ? (element.type === 'barcode' ? '2px solid #0b75b9' : '1px solid #6c737f') : 'none',
                backgroundColor: element.type === 'barcode' ? '#e6f7ff' : '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'move',
                userSelect: 'none',
                fontSize: '12px',
                padding: '2px',
                boxSizing: 'border-box',
                boxShadow: element.showBorder !== false ? '0 2px 4px rgba(0,0,0,0.1)' : 'none'
              }}
              onMouseDown={(e) => handleElementMouseDown(e, element.id)}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedElement(element.id);
              }}
            >
              {/* Delete button for each element */}
              <button
                className="element-delete-button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteElement(element.id);
                }}
                title="Delete element"
              >
                ×
              </button>
              
              <div className="element-content" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {element.type === 'barcode' ? (
                  // Display actual barcode/QR code image if available, otherwise show placeholder
                  <div style={{ 
                    width: '100%', 
                    height: '100%', 
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    {barcodeImages[element.id] ? (
                      // Display actual barcode/QR code image
                      <img 
                        src={barcodeImages[element.id]} 
                        alt={barcodeFormat === 'qrcode' ? "QR Code" : "Barcode"}
                        style={{ 
                          maxWidth: '100%', 
                          maxHeight: '100%',
                          objectFit: 'contain'
                        }} 
                      />
                    ) : (
                      // Fallback to CSS placeholder with correct format indication
                      <>
                        {barcodeFormat === 'qrcode' ? (
                          // QR Code placeholder
                          <div style={{ 
                            width: '90%', 
                            height: '80%',
                            border: '2px dashed #000',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '8px',
                            textAlign: 'center',
                            backgroundColor: '#f0f0f0'
                          }}>
                            QR CODE
                            <br />
                            {element.content}
                          </div>
                        ) : (
                          // Barcode placeholder with visual representation
                          <div style={{ 
                            width: '95%', 
                            height: '50px',
                            border: '2px dashed #000',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '8px',
                            textAlign: 'center',
                            backgroundColor: '#f0f0f0'
                          }}>
                            BARCODE
                            <br />
                            {element.content}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ) : element.type === 'image' ? (
                  // Display image element
                  <div style={{ 
                    width: '100%', 
                    height: '100%', 
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#f9f9f9'
                  }}>
                    {element.imageUrl ? (
                      // Display actual image if available
                      <img 
                        src={element.imageUrl} 
                        alt="User uploaded"
                        style={{ 
                          maxWidth: '100%', 
                          maxHeight: '100%',
                          objectFit: 'contain'
                        }} 
                      />
                    ) : (
                      // Display placeholder for image
                      <div style={{ 
                        width: '100%', 
                        height: '100%', 
                        border: '2px dashed #666',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '10px',
                        textAlign: 'center',
                        backgroundColor: '#f0f0f0'
                      }}>
                        <div>📷</div>
                        IMAGE
                        <br />
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            // Trigger file input for this element
                            const fileInput = document.createElement('input');
                            fileInput.type = 'file';
                            fileInput.accept = 'image/*';
                            fileInput.onchange = (event) => handleImageUpload(event, element.id);
                            fileInput.click();
                          }}
                          style={{
                            marginTop: '5px',
                            padding: '2px 5px',
                            fontSize: '8px',
                            cursor: 'pointer'
                          }}
                        >
                          Browse
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ 
                    padding: '2px', 
                    textAlign: 'center', 
                    width: '100%',
                    fontWeight: element.isBold ? 'bold' : 'normal',
                    fontStyle: element.isItalic ? 'italic' : 'normal',
                    textDecoration: element.isUnderline ? 'underline' : 'none',
                    fontFamily: element.fontFamily || 'inherit',
                    fontSize: `${element.fontSize || 12}px`,
                    color: element.fontColor || '#000000'
                  }}>
                    {element.content}
                  </div>                )}
              </div>

              {/* Resize handles for selected elements */}
              {selectedElement === element.id && (
                <>
                  <div
                    className="resize-handle resize-nw"
                    onMouseDown={(e) => handleResizeStart(e, element.id, 'top-left')}
                  />
                  <div
                    className="resize-handle resize-ne"
                    onMouseDown={(e) => handleResizeStart(e, element.id, 'top-right')}
                  />
                  <div
                    className="resize-handle resize-sw"
                    onMouseDown={(e) => handleResizeStart(e, element.id, 'bottom-left')}
                  />
                  <div
                    className="resize-handle resize-se"
                    onMouseDown={(e) => handleResizeStart(e, element.id, 'bottom-right')}
                  />
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      
      {/* Element Properties Panel */}
      {selectedElement && (
        <div className="element-properties-panel">
          <h4>Element Properties</h4>
          {(() => {
            const element = elements.find(el => el.id === selectedElement);
            if (!element) return null;
            
            return (
              <div className="properties-grid">
                <div className="property-field">
                  <label>Content</label>
                  {element.type === 'image' ? (
                    <div>
                      <button 
                        onClick={() => {
                          // Trigger file input for this element
                          const fileInput = document.createElement('input');
                          fileInput.type = 'file';
                          fileInput.accept = 'image/*';
                          fileInput.onchange = (event) => handleImageUpload(event, element.id);
                          fileInput.click();
                        }}
                        className="property-input"
                        style={{ width: '100%' }}
                      >
                        {element.imageUrl ? 'Change Image' : 'Select Image'}
                      </button>
                      {element.imageUrl && (
                        <button 
                          onClick={() => updateElement(selectedElement, { ...element, imageUrl: null })}
                          className="delete-button"
                          style={{ marginTop: '5px', width: '100%' }}
                        >
                          Remove Image
                        </button>
                      )}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={element.content || ''}
                      onChange={(e) => updateElement(selectedElement, { ...element, content: e.target.value })}
                      className="property-input"
                    />
                  )}
                </div>
                
                {/* Border visibility toggle */}
                <div className="property-field">
                  <label>Border</label>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      onClick={() => updateElement(selectedElement, { ...element, showBorder: true })}
                      className={element.showBorder !== false ? 'toolbar-button active' : 'toolbar-button'}
                      style={{ padding: '5px 10px' }}
                    >
                      Show Border
                    </button>
                    <button
                      onClick={() => updateElement(selectedElement, { ...element, showBorder: false })}
                      className={element.showBorder === false ? 'toolbar-button active' : 'toolbar-button'}
                      style={{ padding: '5px 10px' }}
                    >
                      Hide Border
                    </button>
                  </div>
                </div>
                
                {/* Text formatting options for text elements */}
                {element.type !== 'barcode' && element.type !== 'image' && (
                  <>
                    <div className="property-field">
                      <label>Text Formatting</label>
                      <div style={{ display: 'flex', gap: '10px' }}>
                        <button
                          onClick={() => updateElement(selectedElement, { ...element, isBold: !element.isBold })}
                          className={element.isBold ? 'toolbar-button active' : 'toolbar-button'}
                          title="Bold"
                          style={{ padding: '5px 10px' }}
                        >
                          <strong>B</strong>
                        </button>
                        <button
                          onClick={() => updateElement(selectedElement, { ...element, isItalic: !element.isItalic })}
                          className={element.isItalic ? 'toolbar-button active' : 'toolbar-button'}
                          title="Italic"
                          style={{ padding: '5px 10px' }}
                        >
                          <em>I</em>
                        </button>
                        <button
                          onClick={() => updateElement(selectedElement, { ...element, isUnderline: !element.isUnderline })}
                          className={element.isUnderline ? 'toolbar-button active' : 'toolbar-button'}
                          title="Underline"
                          style={{ padding: '5px 10px' }}
                        >
                          <u>U</u>
                        </button>
                      </div>
                    </div>
                    
                    <div className="property-field">
                      <label>Font Family</label>
                      <select
                        value={element.fontFamily || ''}
                        onChange={(e) => updateElement(selectedElement, { ...element, fontFamily: e.target.value })}
                        className="property-input"
                      >
                        <option value="">Default</option>
                        <option value="Arial, sans-serif">Arial</option>
                        <option value="'Times New Roman', serif">Times New Roman</option>
                        <option value="'Courier New', monospace">Courier New</option>
                        <option value="Poppins, sans-serif">Poppins</option>
                      </select>
                    </div>

                    {/* Font Size Control */}
                    <div className="property-field">
                      <label>Font Size</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={element.fontSize || 12}
                        onChange={(e) => updateElement(selectedElement, { ...element, fontSize: parseInt(e.target.value) || 12 })}
                        className="property-input"
                      />
                    </div>

                    {/* Font Color Control */}
                    <div className="property-field">
                      <label>Font Color</label>
                      <input
                        type="color"
                        value={element.fontColor || '#000000'}
                        onChange={(e) => updateElement(selectedElement, { ...element, fontColor: e.target.value })}
                        className="property-input"
                        style={{ height: '30px' }}
                      />
                    </div>                  </>
                )}
                
                <div className="property-field">
                  <label>Position</label>
                  <div className="position-grid">
                    <div>
                      <label>X:</label>
                      <input
                        type="number"
                        value={Math.round(element.x)}
                        onChange={(e) => updateElement(selectedElement, { ...element, x: parseInt(e.target.value) || 0 })}
                        className="property-input small"
                      />
                    </div>
                    <div>
                      <label>Y:</label>
                      <input
                        type="number"
                        value={Math.round(element.y)}
                        onChange={(e) => updateElement(selectedElement, { ...element, y: parseInt(e.target.value) || 0 })}
                        className="property-input small"
                      />
                    </div>
                  </div>
                </div>
                
                <div className="property-field">
                  <label>Size</label>
                  <div className="position-grid">
                    <div>
                      <label>W:</label>
                      <input
                        type="number"
                        value={Math.round(element.width)}
                        onChange={(e) => updateElement(selectedElement, { ...element, width: parseInt(e.target.value) || 1 })}
                        className="property-input small"
                      />
                    </div>
                    <div>
                      <label>H:</label>
                      <input
                        type="number"
                        value={Math.round(element.height)}
                        onChange={(e) => updateElement(selectedElement, { ...element, height: parseInt(e.target.value) || 1 })}
                        className="property-input small"
                      />
                    </div>
                  </div>
                </div>
                
                <div className="property-actions">
                  <button 
                    className="delete-button" 
                    onClick={() => deleteElement(selectedElement)}
                  >
                    Delete Element
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
      
    </div>
  );
};

export default LabelEditor;