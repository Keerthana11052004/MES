import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration

const SerialNumberDesign = ({ showNotification }) => {
  const [serialDesign, setSerialDesign] = useState({
    product: '',
    partNumber: '',
    serialDesignText: '',
    labelFormat: '',
    sequenceId: ''
  });
  const [serialDesigns, setSerialDesigns] = useState([]);
  const [sequences, setSequences] = useState([]);
  const [generatedSerial, setGeneratedSerial] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Fetch sequences for the dropdown and serial designs
  useEffect(() => {
    fetchSequences();
    fetchSerialDesigns();
  }, []);

  const fetchSerialDesigns = async () => {
    try {
      const response = await api.get('/api/serial-design');
      const designs = response.data;
      
      // Add generated sample serial numbers to each design for display in history table
      const designsWithSamples = await Promise.all(designs.map(async (design) => {
        if (design.sequence_id && design.label_format) {
          try {
            // Get the sequence to get its starting number
            const sequence = sequences.find(seq => seq.id === design.sequence_id);
            const startingNumber = sequence ? sequence.starting_number : 1;
            
            // Generate a sample serial number for display purposes using the sequence's starting number
            const sampleSerial = generateSampleSerialNumber(design.label_format, startingNumber);
            return {
              ...design,
              sample_serial: sampleSerial
            };
          } catch (error) {
            console.error('Error generating sample serial for design:', error);
            return {
              ...design,
              sample_serial: 'Error generating sample'
            };
          }
        }
        return {
          ...design,
          sample_serial: 'Insufficient data'
        };
      }));
      
      setSerialDesigns(designsWithSamples);
    } catch (error) {
      console.error('Error fetching serial designs:', error);
    }
  };

  const handleEdit = (design) => {
    // Populate the form with the selected design data
    setSerialDesign({
      id: design.id,
      product: design.product,
      partNumber: design.part_number || '',
      serialDesignText: design.serial_design_text || '',
      labelFormat: design.label_format, // Use the original label_format for editing
      sequenceId: design.sequence_id || ''
    });
    // Scroll to the top of the form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this serial design?')) {
      try {
        await api.delete(`/api/serial-design/${id}`);
        setMessage('Serial design deleted successfully!');
        if (showNotification) {
          showNotification('Serial design deleted successfully!', 'success');
        }
        // Auto-clear the message after 3 seconds
        setTimeout(() => {
          setMessage('');
        }, 3000);
        // Refresh the serial designs list
        fetchSerialDesigns();
      } catch (error) {
        console.error('Error deleting serial design:', error);
        setMessage('Error deleting serial design');
        if (showNotification) {
          showNotification('Error deleting serial design', 'error');
        }
        // Auto-clear the error message after 4 seconds
        setTimeout(() => {
          setMessage('');
        }, 4000);
      }
    }
  };

  const fetchSequences = async () => {
    try {
      const response = await api.get('/api/sequences');
      setSequences(response.data);
    } catch (error) {
      console.error('Error fetching sequences:', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // If the part number field is changing, clear the product name first
    if (name === 'partNumber') {
      setSerialDesign({
        ...serialDesign,
        partNumber: value,
        product: '' // Clear product name when part number changes
      });
      
      // If the new part number is not empty, fetch product description from SAP
      if (value.trim() !== '') {
        fetchProductDescriptionFromSAP(value.trim());
      }
    } else {
      // For other fields, just update the value
      setSerialDesign({
        ...serialDesign,
        [name]: value
      });
    }
  };
  
  const fetchProductDescriptionFromSAP = async (partNumber) => {
    try {
      const response = await api.get(`/api/sap/product-description/${partNumber}`);
      if (response.data && response.data.productDescription) {
        // Update the product name field with the description from SAP
        setSerialDesign(prev => ({
          ...prev,
          product: response.data.productDescription
        }));
        
        if (showNotification) {
          showNotification(`Product name auto-filled from SAP`, 'success');
        }
      }
    } catch (error) {
      console.log('Could not fetch product description from SAP:', error.message);
      // Don't show error notification for failed SAP lookup as it's not critical
    }
  };

  const handleGenerateSerial = () => {
    if (!serialDesign.labelFormat) {
      setMessage('Please enter a label format');
      // Auto-clear the error message after 4 seconds
      setTimeout(() => {
        setMessage('');
      }, 4000);
      return;
    }

    // Get the selected sequence's starting number
    let startingNumber = 1;
    if (serialDesign.sequenceId) {
      const selectedSequence = sequences.find(seq => seq.id === parseInt(serialDesign.sequenceId));
      if (selectedSequence) {
        startingNumber = selectedSequence.starting_number;
      }
    }

    // Generate serial number based on the format and starting number
    const generated = generateSerialNumber(serialDesign.labelFormat, startingNumber);
    setGeneratedSerial(generated);
    setMessage('');
  };

  const generateSerialNumber = (format, startingNumber = 1) => {
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const week = getWeekNumber(now).toString().padStart(2, '0');
    
    // Replace format codes within curly braces with actual values
    let result = format
      .replace(/\{\{yyyy\}\}/g, year)
      .replace(/\{\{yy\}\}/g, year.slice(-2))
      .replace(/\{\{mm\}\}/g, month)
      .replace(/\{\{wk\}\}/g, week);
    
    // Handle nnn... pattern within curly braces (replace with starting number)
    result = result.replace(/\{\{n+\}\}/g, (match) => {
      const count = match.length - 4; // Subtract 4 for the {{}} characters
      return startingNumber.toString().padStart(count, '0');
    });
    
    // Remove any remaining curly braces
    result = result.replace(/\{\{|\}\}/g, '');
    
    return result;
  };

  // Function to generate a sample serial number for display
  const generateSampleSerialNumber = (format, startingNumber = 1) => {
    const now = new Date();
    const year = now.getFullYear().toString();
    const shortYear = year.slice(-2);
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const week = getWeekNumber(now).toString().padStart(2, '0');
    
    // Use the sequence's starting number for demonstration
    const counter = startingNumber.toString().padStart(5, '0'); // Pad to 5 digits to match nnnnn pattern
    
    // Replace format codes with actual values
    let result = format
      .replace(/\{\{yyyy\}\}/g, year)
      .replace(/\{\{yy\}\}/g, shortYear)
      .replace(/\{\{mm\}\}/g, month)
      .replace(/\{\{wk\}\}/g, week)
      .replace(/\{\{dd\}\}/g, '01'); // Sample day
    
    // Handle nnn... pattern within curly braces
    result = result.replace(/\{\{n+\}\}/g, (match) => {
      const count = match.length - 4; // Subtract 4 for the {{}} characters
      return counter.substring(0, count).padEnd(count, '0');
    });
    
    // Also handle single brace format
    result = result
      .replace(/\{yyyy\}/g, year)
      .replace(/\{yy\}/g, shortYear)
      .replace(/\{mm\}/g, month)
      .replace(/\{wk\}/g, week)
      .replace(/\{dd\}/g, '01')
      .replace(/\{n+\}/g, (match) => {
        const count = match.length - 2; // Subtract 2 for the {} characters
        return counter.substring(0, count).padEnd(count, '0');
      });
    
    return result;
  };

  // Helper function to get week number
  const getWeekNumber = (date) => {
    const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
    const pastDaysOfYear = (date - firstDayOfYear) / 86400000;
    return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  };

  // Handle saving the design
  const handleSaveDesign = async () => {
    // Validate required fields
    if (!serialDesign.product || !serialDesign.partNumber || !serialDesign.labelFormat || !serialDesign.sequenceId) {
      setMessage('Please fill in all required fields');
      return;
    }
    
    // Validate that the part number exists in SAP
    try {
      const sapResponse = await api.get(`/api/sap/product-description/${serialDesign.partNumber}`);
      if (!sapResponse.data || !sapResponse.data.productDescription) {
        setMessage('The part number does not exist in SAP. Please enter a valid part number.');
        return;
      }
    } catch (error) {
      console.log('Error validating part number with SAP:', error.message);
      setMessage('Unable to validate part number with SAP. Please check the part number and try again.');
      return;
    }
    
    setLoading(true);
    try {
      // Prepare data for backend (convert camelCase to snake_case)
      const backendData = {
        product: serialDesign.product,
        part_number: serialDesign.partNumber,
        serial_design_text: serialDesign.serialDesignText,
        label_format: serialDesign.labelFormat,
        sequence_id: serialDesign.sequenceId
      };

      // Check if we're editing an existing design (has an id)
      if (serialDesign.id) {
        // Update existing design
        const response = await api.put(`/api/serial-design/${serialDesign.id}`, backendData);
        setMessage('Serial design updated successfully!');
        if (showNotification) {
          showNotification('Serial design updated successfully!', 'success');
        }
        // Auto-clear the message after 3 seconds
        setTimeout(() => {
          setMessage('');
        }, 3000);
      } else {
        // Create new design
        const response = await api.post('/api/serial-design', backendData);
        setMessage('Serial design saved successfully!');
        if (showNotification) {
          showNotification('Serial design saved successfully!', 'success');
        }
        // Auto-clear the message after 3 seconds
        setTimeout(() => {
          setMessage('');
        }, 3000);
      }
      
      // Reset form
      setSerialDesign({
        product: '',
        partNumber: '',
        serialDesignText: '',
        labelFormat: '',
        sequenceId: ''
      });
      setGeneratedSerial('');
      // Refresh the serial designs list
      fetchSerialDesigns();
    } catch (error) {
      console.error('Error saving serial design:', error);
      setMessage('Error saving serial design');
      if (showNotification) {
        showNotification('Error saving serial design', 'error');
      }
      // Auto-clear the error message after 4 seconds
      setTimeout(() => {
        setMessage('');
      }, 4000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="labels-container">
      <h2>Serial Number Design</h2>
      
      <div className="form-container">
        <h3>Create Serial Number Format</h3>
        
        <label className="form-field">
          <span>Serial Design Text</span>
          <input
            type="text"
            name="serialDesignText"
            className="sequence-input"
            placeholder="Enter serial design name"
            value={serialDesign.serialDesignText}
            onChange={handleInputChange}
          />
        </label>
        
        <label className="form-field">
          <span>Part Number *</span>
          <input
            type="text"
            name="partNumber"
            className="sequence-input"
            value={serialDesign.partNumber}
            onChange={handleInputChange}
          />
        </label>
        
        <label className="form-field">
          <span>Product Name (Auto-generated from SAP) *</span>
          <input
            type="text"
            name="product"
            className="sequence-input"
            value={serialDesign.product}
            readOnly
            placeholder="Will be auto-populated from SAP when part number is entered"
          />
        </label>
        
        <label className="form-field">
          <span>Label Format *</span>
          <input
            type="text"
            name="labelFormat"
            className="sequence-input"
            placeholder=""
            value={serialDesign.labelFormat}
            onChange={handleInputChange}
          />
          <p className="help-text">
            Format codes: {'{{'}yy{'}}'} (2-digit year), {'{{'}yyyy{'}}'} (4-digit year), {'{{'}mm{'}}'} (2-digit month), {'{{'}wk{'}}'} (2-digit week), {'{{'}nnn...{'}}'} (serial number)
          </p>
        </label>
        
        <label className="form-field">
          <span>Select Sequence *</span>
          <select
            name="sequenceId"
            value={serialDesign.sequenceId}
            onChange={handleInputChange}
            className="sequence-select"
          >
            <option value="">Select Sequence *</option>
            {sequences.map(sequence => (
              <option key={sequence.id} value={sequence.id}>
                {sequence.name} (Start: {sequence.starting_number})
              </option>
            ))}
          </select>
        </label>
        
        <button onClick={handleGenerateSerial} className="secondary-button">
          Generate Preview
        </button>
        
        {generatedSerial && (
          <div className="generated-serial">
            <h4>Generated Serial Number:</h4>
            <p className="serial-number">{generatedSerial}</p>
          </div>
        )}
        
        {message && (
          <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
            {message}
          </div>
        )}
        
        <button 
          onClick={handleSaveDesign} 
          disabled={loading}
          className="primary-button"
        >
          {loading ? 'Saving...' : 'Save Serial Design'}
        </button>
      </div>
      
      {/* Saved Serial Designs Table */}
      <div className="saved-designs">
        <h3>Serial Number Designs - History</h3>
        {serialDesigns.length > 0 ? (
          <div className="designs-table">
            <div className="table-header">
              <div className="table-cell">ID</div>
              <div className="table-cell">Part Number</div>
              <div className="table-cell">Product</div>
              <div className="table-cell">Serial Design Text</div>
              <div className="table-cell">Sample Serial</div>
              <div className="table-cell">Sequence</div>
              <div className="table-cell">Actions</div>
            </div>
            {serialDesigns.map((design) => (
              <div className="table-row" key={design.id}>
                <div className="table-cell">{design.id}</div>
                <div className="table-cell">{design.part_number || ''}</div>
                <div className="table-cell">{design.product}</div>
                <div className="table-cell">{design.serial_design_text || ''}</div>
                <div className="table-cell">{design.sample_serial || design.label_format}</div>
                <div className="table-cell">
                  {design.sequence_id ? 
                    sequences.find(seq => seq.id === design.sequence_id)?.name || `Sequence ${design.sequence_id}` : 
                    'No Sequence'
                  }
                </div>
                <div className="table-cell actions-cell">
                  <button className="edit-btn" onClick={() => handleEdit(design)}>Edit</button>
                  <button className="delete-btn" onClick={() => handleDelete(design.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p>No serial designs saved yet.</p>
        )}
      </div>
    </div>
  );
};

export default SerialNumberDesign;