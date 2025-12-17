import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration
import './LabelPrinting.css';

const ReprintPopup = ({ 
  isOpen, 
  onClose, 
  partNumber,
  productName,
  lotPrintingId
}) => {
  // Add early return if not open
  if (!isOpen) {
    return null;
  }
  
  // Add check to ensure partNumber exists
  if (!partNumber) {
    console.log('ReprintPopup: No partNumber provided, closing popup');
    onClose();
    return null;
  }
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lotIndividuals, setLotIndividuals] = useState([]);
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [reprintReason, setReprintReason] = useState('');
  const [reprintRequestSubmitted, setReprintRequestSubmitted] = useState(false);
  const [reprintRequestId, setReprintRequestId] = useState(null);
  const [reprintRequestStatus, setReprintRequestStatus] = useState(null);
  // New state for approved reprints
  const [approvedReprints, setApprovedReprints] = useState([]);
  const [hasApprovedReprints, setHasApprovedReprints] = useState(false);
  
  // Fetch lot individuals and approved reprints when popup opens
  useEffect(() => {
    if (isOpen && partNumber) {
      // Check if lot printing actually exists before fetching data
      checkLotPrintExists();
    }
  }, [isOpen, partNumber]);
  
  // Function to check if lot printing exists
  const checkLotPrintExists = async () => {
    try {
      const response = await api.get(`/api/lot-printing/exists/${partNumber}`, {
        withCredentials: true
      });
      
      if (!response.data.exists) {
        console.log('ReprintPopup: Lot print does not exist for part number', partNumber);
        setError('Lot printing has not been completed for this part number. Reprinting is not available.');
        return false;
      }
      
      // If lot print exists, fetch the data
      await fetchLotIndividuals();
      await fetchApprovedReprints();
      return true;
    } catch (error) {
      console.error('Error checking lot print existence:', error);
      setError('Failed to verify lot print status');
      return false;
    }
  };

  // Fetch reprint request status periodically if request is pending
  useEffect(() => {
    let interval;
    if (reprintRequestId && reprintRequestStatus === 'pending') {
      interval = setInterval(() => {
        checkReprintRequestStatus();
      }, 5000); // Check every 5 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [reprintRequestId, reprintRequestStatus]);

  const fetchLotIndividuals = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/api/lot-individuals/part/${partNumber}`, {
        withCredentials: true
      });
      
      console.log('Lot individuals response:', response.data);
      
      // Format the serial numbers to match the serial design template
      let formattedIndividuals = response.data || [];
      
      // If we have individuals, try to format their serial numbers
      if (formattedIndividuals.length > 0) {
        try {
          // Get the sequence ID from the lot printing record
          const lotResponse = await api.get(`/api/lot-printing/exists/${partNumber}`, {
            withCredentials: true
          });
          
          console.log('Lot print exists response:', lotResponse.data);
          
          if (lotResponse.data && lotResponse.data.exists && lotResponse.data.lot) {
            const sequenceId = lotResponse.data.lot.sequence_id;
            console.log('Sequence ID:', sequenceId);
            
            // Format each serial number according to the serial design template
            formattedIndividuals = await Promise.all(formattedIndividuals.map(async (individual, index) => {
              try {
                // Calculate the correct counter value for this individual
                // Use the starting number from the lot plus the index
                const counterValue = lotResponse.data.lot.starting_number + index;
                console.log('Index:', index, 'Counter value:', counterValue);
                
                // Generate a properly formatted serial number using the backend API
                const serialResponse = await api.get(
                  `/api/generate-serial-number/${sequenceId}`,
                  {
                    params: {
                      part_number: partNumber,
                      counter_override: counterValue
                    }
                  }
                );
                
                console.log('Serial generation response:', serialResponse.data);
                
                if (serialResponse.data && serialResponse.data.serial_number) {
                  return {
                    ...individual,
                    formatted_serial_number: serialResponse.data.serial_number
                  };
                }
              } catch (formatError) {
                console.error('Error generating formatted serial number:', formatError);
              }
              return individual;
            }));
          }
        } catch (formatError) {
          console.error('Error formatting serial numbers:', formatError);
          // Continue with original serial numbers if formatting fails
        }
      }
      
      console.log('Final formatted individuals:', formattedIndividuals);
      setLotIndividuals(formattedIndividuals);
      setSelectedLabels([]);
      setSelectAll(false);
    } catch (error) {
      console.error('Error fetching lot individuals:', error);
      // Check if it's a 404 error (no lot print found)
      if (error.response && error.response.status === 404) {
        setError('Lot printing has not been completed for this part number. No labels available for reprint.');
      } else {
        setError('Failed to load label data');
      }
      setLotIndividuals([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch approved reprints for this part number
  const fetchApprovedReprints = async () => {
    try {
      const response = await api.get(`/api/reprint-requests`, {
        withCredentials: true
      });
    
      // Filter for approved reprints for this part number
      const approved = response.data.filter(req => 
        req.part_number === partNumber && req.status === 'approved'
      );
    
      // Check if any of these approved reprints have already been printed
      const approvedWithPrintStatus = await Promise.all(
        approved.map(async (request) => {
          try {
            const statusResponse = await api.get(
              `/api/reprint-requests/${request.id}/printed-status`
            );
            return {
              ...request,
              isPrinted: statusResponse.data.is_printed,
              printedCount: statusResponse.data.printed_count
            };
          } catch (error) {
            console.error('Error checking print status for request', request.id, error);
            return {
              ...request,
              isPrinted: false,
              printedCount: 0
            };
          }
        })
      );
    
      setApprovedReprints(approvedWithPrintStatus);
      setHasApprovedReprints(approvedWithPrintStatus.length > 0);
    } catch (error) {
      console.error('Error fetching approved reprints:', error);
    }
  };

  const checkReprintRequestStatus = async () => {
    try {
      const response = await api.get(`/api/reprint-requests`, {
        withCredentials: true
      });
      
      const request = response.data.find(req => req.id === reprintRequestId);
      if (request) {
        setReprintRequestStatus(request.status);
        if (request.status !== 'pending') {
          // Stop polling when status changes
          setReprintRequestSubmitted(false);
          // Refresh approved reprints if approved
          if (request.status === 'approved') {
            fetchApprovedReprints();
          }
        }
      }
    } catch (error) {
      console.error('Error checking reprint request status:', error);
    }
  };

  const handleSelectLabel = (labelId) => {
    if (selectedLabels.includes(labelId)) {
      setSelectedLabels(selectedLabels.filter(id => id !== labelId));
    } else {
      setSelectedLabels([...selectedLabels, labelId]);
    }
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedLabels([]);
    } else {
      setSelectedLabels(lotIndividuals.map(label => label.id));
    }
    setSelectAll(!selectAll);
  };

  const handleSubmitReprintRequest = async () => {
    if (selectedLabels.length === 0) {
      setError('Please select at least one label for reprint');
      return;
    }
    
    if (!reprintReason.trim()) {
      setError('Please provide a reason for reprint');
      return;
    }
    
    setLoading(true);
    try {
      // Get selected label details
      const selectedLabelDetails = lotIndividuals.filter(label => 
        selectedLabels.includes(label.id)
      );
      
      const requestData = {
        part_number: partNumber,
        product_name: productName,
        reason: reprintReason,
        selected_labels: selectedLabelDetails
      };
      
      const response = await api.post('/api/reprint-requests', requestData, {
        withCredentials: true
      });
      
      setReprintRequestId(response.data.id);
      setReprintRequestStatus('pending');
      setReprintRequestSubmitted(true);
      setError(null);
    } catch (error) {
      console.error('Error submitting reprint request:', error);
      setError('Failed to submit reprint request');
    } finally {
      setLoading(false);
    }
  };

  const handleApproveReprint = async () => {
    // In a real implementation, this would be handled by the quality team
    // For demo purposes, we'll simulate approval
    try {
      await api.post(`/api/reprint-requests/${reprintRequestId}/approve`, {
        approved_by: 'System'
      }, {
        withCredentials: true
      });
      
      setReprintRequestStatus('approved');
    } catch (error) {
      console.error('Error approving reprint request:', error);
      setError('Failed to approve reprint request');
    }
  };

  const handleRejectReprint = async () => {
    // In a real implementation, this would be handled by the quality team
    // For demo purposes, we'll simulate rejection
    try {
      await api.post(`/api/reprint-requests/${reprintRequestId}/reject`, {
        rejection_reason: 'Demo rejection',
        approved_by: 'System'
      }, {
        withCredentials: true
      });
      
      setReprintRequestStatus('rejected');
    } catch (error) {
      console.error('Error rejecting reprint request:', error);
      setError('Failed to reject reprint request');
    }
  };

  const handleReadyToReprint = () => {
    // Close the popup and indicate that reprint is ready
    onClose(true);
  };

  // Handle printing of existing approved reprints
  const handlePrintExistingApprovedReprints = () => {
    // Close the popup and indicate that reprint is ready
    onClose(true);
  };

  return (
    <div className="popup-overlay">
      <div className="popup-content" style={{ maxWidth: '800px', width: '90%' }}>
        <div className="popup-header">
          <h2>Reprint Request</h2>
          <button className="close-button" onClick={() => onClose(false)}>×</button>
        </div>
        
        <div className="popup-body">
          {error && (
            <div style={{ padding: '10px', backgroundColor: '#ffebee', color: '#c62828', marginBottom: '10px' }}>
              Error: {error}
            </div>
          )}
          
          {/* Show existing approved reprints section if there are any */}
          {hasApprovedReprints && !reprintRequestSubmitted && (
            <div className="existing-approved-section" style={{ 
              marginBottom: '20px', 
              padding: '15px', 
              backgroundColor: '#e8f5e9', 
              border: '1px solid #c8e6c9', 
              borderRadius: '4px'
            }}>
              <h3 style={{ margin: '0 0 10px 0', color: '#2e7d32' }}>Approved Reprints Available</h3>
              <p style={{ margin: '5px 0' }}>
                There are {approvedReprints.length} approved reprint request(s) for this part number.
              </p>
              <p style={{ margin: '5px 0' }}>
                Total labels to reprint: {
                  approvedReprints.reduce((total, request) => {
                    if (request.selected_labels && Array.isArray(request.selected_labels)) {
                      return total + request.selected_labels.length;
                    }
                    return total;
                  }, 0)
                }
              </p>
              {approvedReprints.some(req => req.isPrinted) ? (
                <div style={{ marginTop: '10px', padding: '10px', backgroundColor: '#fff3e0', borderRadius: '4px' }}>
                  <p style={{ margin: '0 0 10px 0', color: '#e65100' }}>
                    <strong>Note:</strong> Some approved reprints have already been printed and cannot be reprinted again.
                  </p>
                  <button 
                    className="primary-button" 
                    onClick={handlePrintExistingApprovedReprints}
                    style={{ marginTop: '10px' }}
                    disabled={approvedReprints.every(req => req.isPrinted)}
                  >
                    {approvedReprints.every(req => req.isPrinted) 
                      ? 'All Reprints Printed' 
                      : 'Print Remaining Reprints'}
                  </button>
                </div>
              ) : (
                <button 
                  className="primary-button" 
                  onClick={handlePrintExistingApprovedReprints}
                  style={{ marginTop: '10px' }}
                >
                  Ready to Print Approved Reprints
                </button>
              )}
            </div>
          )}
          
          {reprintRequestSubmitted ? (
            <div className="reprint-status-section">
              <h3>Reprint Request Submitted</h3>
              <p>Your reprint request has been submitted for approval.</p>
              
              <div className="status-info">
                <p>Status: <strong>{reprintRequestStatus}</strong></p>
                {reprintRequestStatus === 'pending' && (
                  <p>Please wait for quality team approval...</p>
                )}
                {reprintRequestStatus === 'approved' && (
                  <div>
                    <p>✓ Reprint request approved!</p>
                    <button 
                      className="primary-button" 
                      onClick={handleReadyToReprint}
                      style={{ marginTop: '10px' }}
                    >
                      Ready to Re-print
                    </button>
                  </div>
                )}
                {reprintRequestStatus === 'rejected' && (
                  <p>✗ Reprint request rejected</p>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="reprint-info-section">
                <h3>Part Information</h3>
                <div className="info-grid">
                  <div className="info-item">
                    <label>Part Number:</label>
                    <span>{partNumber}</span>
                  </div>
                  <div className="info-item">
                    <label>Product Name:</label>
                    <span>{productName}</span>
                  </div>
                </div>
              </div>
              
              <div className="reprint-reason-section">
                <h3>Reprint Reason</h3>
                <textarea
                  value={reprintReason}
                  onChange={(e) => setReprintReason(e.target.value)}
                  placeholder="Please provide a reason for reprint..."
                  rows="3"
                  style={{ width: '100%', padding: '8px' }}
                />
              </div>
              
              <div className="reprint-labels-section">
                <h3>Select Labels for Reprint</h3>
                
                {loading ? (
                  <div style={{ textAlign: 'center', padding: '20px' }}>
                    Loading label data...
                  </div>
                ) : lotIndividuals.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '20px' }}>
                    No labels found for this part number
                  </div>
                ) : (
                  <>
                    <div className="select-all-container">
                      <label>
                        <input
                          type="checkbox"
                          checked={selectAll}
                          onChange={handleSelectAll}
                        />
                        Select All
                      </label>
                    </div>
                    
                    <div className="labels-list">
                      {lotIndividuals.map((label) => (
                        <div key={label.id} className="label-item">
                          <label>
                            <input
                              type="checkbox"
                              checked={selectedLabels.includes(label.id)}
                              onChange={() => handleSelectLabel(label.id)}
                            />
                            <span>{label.formatted_serial_number || label.serial_number}</span>
                            <span style={{ marginLeft: '10px', fontSize: '12px', color: '#666' }}>
                              Created: {new Date(label.created_at).toLocaleString()}
                            </span>
                          </label>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
              
              <div className="popup-actions">
                <button 
                  className="secondary-button" 
                  onClick={() => onClose(false)}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button 
                  className="primary-button" 
                  onClick={handleSubmitReprintRequest}
                  disabled={loading || selectedLabels.length === 0 || !reprintReason.trim()}
                >
                  {loading ? 'Submitting...' : 'Submit for Approval'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ReprintPopup;