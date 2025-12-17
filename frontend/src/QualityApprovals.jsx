import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration
import './QualityApprovals.css';

const QualityApprovals = ({ currentUser }) => {
  const [approvals, setApprovals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [currentApprovalId, setCurrentApprovalId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  // New state for approval preview popup
  const [showApprovalPreview, setShowApprovalPreview] = useState(false);
  const [selectedApproval, setSelectedApproval] = useState(null);
  // New state for active tab
  const [activeTab, setActiveTab] = useState('pending'); // 'pending' or 'history'

  // Fetch all approvals
  const fetchApprovals = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/api/approvals', {
        withCredentials: true
      });
      
      setApprovals(response.data);
    } catch (error) {
      console.error('Error fetching approvals:', error);
      setError('Failed to load approvals: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  // Approve a sample print
  const approveSamplePrint = async (approvalId) => {
    try {
      await api.post(`/api/approvals/${approvalId}/approve`, {
        approved_by: currentUser?.username || 'Quality Inspector'
      }, {
        withCredentials: true
      });
      
      // Refresh the approvals list
      fetchApprovals();
      // Close the preview popup
      setShowApprovalPreview(false);
    } catch (error) {
      console.error('Error approving sample print:', error);
      setError('Failed to approve sample print: ' + (error.response?.data?.error || error.message));
    }
  };

  // Open reject modal
  const openRejectModal = (approvalId) => {
    setCurrentApprovalId(approvalId);
    setRejectReason('');
    setShowRejectModal(true);
  };

  // Close reject modal
  const closeRejectModal = () => {
    setShowRejectModal(false);
    setCurrentApprovalId(null);
    setRejectReason('');
  };

  // Reject a sample print with reason
  const rejectSamplePrint = async () => {
    if (!rejectReason.trim()) {
      setError('Please provide a reason for rejection');
      return;
    }

    try {
      await api.post(`/api/approvals/${currentApprovalId}/reject`, {
        approved_by: currentUser?.username || 'Quality Inspector',
        reason: rejectReason
      }, {
        withCredentials: true
      });
      
      // Refresh the approvals list
      fetchApprovals();
      closeRejectModal();
      // Close the preview popup
      setShowApprovalPreview(false);
    } catch (error) {
      console.error('Error rejecting sample print:', error);
      setError('Failed to reject sample print: ' + (error.response?.data?.error || error.message));
    }
  };

  // Open approval preview popup
  const openApprovalPreview = (approval) => {
    setSelectedApproval(approval);
    setShowApprovalPreview(true);
  };

  // Close approval preview popup
  const closeApprovalPreview = () => {
    setShowApprovalPreview(false);
    setSelectedApproval(null);
  };

  // Load data on component mount
  useEffect(() => {
    // Since the App component already handles authentication and only renders this component
    // for quality users, we don't need to check the user role here
    if (currentUser && currentUser.role === 'quality') {
      fetchApprovals();
    }
  }, [currentUser]);

  // Format date for display - show exactly as in database
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    
    // Handle MySQL datetime format (YYYY-MM-DD HH:MM:SS) directly
    if (typeof dateString === 'string' && dateString.match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)) {
      // Split the datetime string
      const [datePart, timePart] = dateString.split(' ');
      const [year, month, day] = datePart.split('-');
      const [hours, minutes, seconds] = timePart.split(':');
      
      // Format as DD/MM/YYYY, HH:MM:SS (using the time exactly as in database)
      return `${day}/${month}/${year}, ${hours}:${minutes}:${seconds}`;
    }
    
    // Handle ISO date format (what PyMySQL likely converts to)
    if (typeof dateString === 'string' && dateString.includes('T')) {
      const date = new Date(dateString);
      
      // Get UTC components to match the database times (assuming database stores in UTC)
      const day = String(date.getUTCDate()).padStart(2, '0');
      const month = String(date.getUTCMonth() + 1).padStart(2, '0');
      const year = date.getUTCFullYear();
      const hours = String(date.getUTCHours()).padStart(2, '0');
      const minutes = String(date.getUTCMinutes()).padStart(2, '0');
      const seconds = String(date.getUTCSeconds()).padStart(2, '0');
      
      return `${day}/${month}/${year}, ${hours}:${minutes}:${seconds}`;
    }
    
    // For other formats, return as-is or N/A
    return dateString || 'N/A';
  };

  // Get status display text and class
  const getStatusDisplay = (status) => {
    switch (status) {
      case 'approved':
        return { text: 'Approved', className: 'status-approved' };
      case 'rejected':
        return { text: 'Rejected', className: 'status-rejected' };
      default:
        return { text: 'Pending', className: 'status-pending' };
    }
  };

  // Function to delete an approval
  const handleDeleteApproval = async (approvalId) => {
    if (window.confirm('Are you sure you want to delete this approval record?')) {
      try {
        await api.delete(`/api/approvals/${approvalId}`, {
          withCredentials: true
        });
        
        // Refresh the approvals list
        fetchApprovals();
      } catch (error) {
        console.error('Error deleting approval:', error);
        setError('Failed to delete approval: ' + (error.response?.data?.error || error.message));
      }
    }
  };

  return (
    <div className="quality-approvals-container" style={{ width: '100%', maxWidth: 'none' }}>
      <div className="quality-approvals-header">
        <h1>Quality Sample Approvals</h1>
        <p>Review and approve sample prints submitted by production team</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      {/* Tab Navigation */}
      <div className="tabs">
        <button 
          className={`tab-button ${activeTab === 'pending' ? 'active' : ''}`}
          onClick={() => setActiveTab('pending')}
        >
          Pending Approvals
        </button>
        <button 
          className={`tab-button ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Approval History
        </button>
      </div>

      <div className="quality-approvals-content" style={{ width: '100%', maxWidth: 'none' }}>
        {loading ? (
          <div className="loading">Loading approvals...</div>
        ) : (
          <div className="approvals-list">
            {activeTab === 'pending' ? (
              <>
                <h2>Pending Approvals ({approvals.filter(a => a.status === 'pending').length})</h2>
                
                {approvals.filter(a => a.status === 'pending').length === 0 ? (
                  <div className="no-approvals">
                    <p>No pending approvals at this time.</p>
                  </div>
                ) : (
                  <div className="approvals-table-container">
                    <table className="approvals-table">
                      <thead>
                        <tr>
                          <th>Part Number</th>
                          <th>Product Name</th>
                          <th>Production Order</th>
                          <th>Label Text</th>
                          <th>Quantity</th>
                          <th>Serial Range</th>
                          <th>Submitted</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {approvals
                          .filter(approval => approval.status === 'pending')
                          .map(approval => (
                            <tr key={approval.id}>
                              <td>{approval.part_number}</td>
                              <td>{approval.product_name}</td>
                              <td>{approval.production_order}</td>
                              <td>{approval.label_text}</td>
                              <td>{approval.ending_number && approval.starting_number ? 
                                (isNaN(parseInt(approval.ending_number)) || isNaN(parseInt(approval.starting_number)) ? 
                                  approval.quantity : 
                                  (parseInt(approval.ending_number) - parseInt(approval.starting_number) + 1)) : 
                                approval.quantity}</td>
                              <td>{approval.starting_number} - {approval.ending_number}</td>
                              <td>{formatDate(approval.created_at)}</td>
                              <td>
                                <div className="table-actions">
                                  <button 
                                    className="approve-button small"
                                    onClick={() => openApprovalPreview(approval)}
                                  >
                                    Approve
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2>Approval History ({approvals.filter(a => a.status !== 'pending').length})</h2>
                
                {approvals.filter(a => a.status !== 'pending').length === 0 ? (
                  <div className="no-approvals">
                    <p>No approval history available.</p>
                  </div>
                ) : (
                  <div className="approvals-table-container">
                    <table className="approvals-table">
                      <thead>
                        <tr>
                          <th>Part Number</th>
                          <th>Product Name</th>
                          <th>Production Order</th>
                          <th>Label Text</th>
                          <th>Serial Range</th>
                          <th>Submitted</th>
                          <th>Status</th>
                          <th>Rejection Reason</th>
                          <th>Processed At</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {approvals
                          .filter(approval => approval.status !== 'pending')
                          .map(approval => (
                            <tr key={approval.id}>
                              <td>{approval.part_number}</td>
                              <td>{approval.product_name}</td>
                              <td>{approval.production_order}</td>
                              <td>{approval.label_text}</td>
                              <td>{approval.starting_number} - {approval.ending_number}</td>
                              <td>{formatDate(approval.created_at)}</td>
                              <td>
                                <span className={`status-badge ${getStatusDisplay(approval.status).className}`}>
                                  {getStatusDisplay(approval.status).text}
                                </span>
                              </td>
                              <td>{approval.rejection_reason || 'N/A'}</td>
                              <td>{approval.approved_at ? formatDate(approval.approved_at) : 'N/A'}</td>
                              <td>
                                <div className="table-actions">
                                  <button 
                                    className="approve-button small"
                                    onClick={() => openApprovalPreview(approval)}
                                    style={{ marginRight: '5px' }}
                                  >
                                    View
                                  </button>
                                  <button 
                                    className="reject-button small"
                                    onClick={() => handleDeleteApproval(approval.id)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        }
                      </tbody>
                    </table>
                  </div>
                )}
              </>

            )}
          </div>
        )}
      </div>

      {/* Approval Preview Popup */}
      {showApprovalPreview && selectedApproval && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px', width: '90%' }}>
            <div className="modal-header">
              <h2>Sample Print Approval</h2>
              <button className="close-button" onClick={closeApprovalPreview}>×</button>
            </div>
            <div className="modal-body">
              <div className="sample-image-section" style={{ marginTop: '20px' }}>
                <h3>Sample Image</h3>
                <div className="image-preview-container" style={{ 
                  border: '1px solid #ddd', 
                  borderRadius: '4px', 
                  padding: '10px', 
                  textAlign: 'center',
                  minHeight: '200px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  {selectedApproval.image_path ? (
                    <div>
                      <img 
                        src={`http://localhost:5000/api/uploads/${selectedApproval.image_path}`}
                        alt="Sample print"
                        style={{ 
                          maxWidth: '100%', 
                          maxHeight: '300px',
                          border: '1px solid #ccc',
                          borderRadius: '4px'
                        }}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.style.display = 'none';
                          e.target.nextSibling.style.display = 'flex';
                        }}
                      />
                      <div style={{ 
                        width: '100%', 
                        height: '300px', 
                        backgroundColor: '#f0f0f0', 
                        display: 'none',
                        alignItems: 'center', 
                        justifyContent: 'center',
                        border: '1px dashed #ccc',
                        borderRadius: '4px',
                        marginTop: '10px'
                      }}>
                        <span>Image not available</span>
                      </div>
                      <p style={{ marginTop: '10px', fontSize: '14px', color: '#666' }}>
                        Sample image for Part: {selectedApproval.part_number}
                      </p>
                    </div>
                  ) : (
                    <p>No image available for this sample print</p>
                  )}
                </div>
              </div>

              <div className="approval-details" style={{ marginTop: '20px' }}>
                <h3>Label Information</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '10px' }}>
                  <div>
                    <p><strong>Part Number:</strong> {selectedApproval.part_number}</p>
                    <p><strong>Product Name:</strong> {selectedApproval.product_name}</p>
                    <p><strong>Production Order:</strong> {selectedApproval.production_order}</p>
                  </div>
                  <div>
                    <p><strong>Label Text:</strong> {selectedApproval.label_text}</p>
                    <p><strong>Quantity:</strong> {selectedApproval.ending_number && selectedApproval.starting_number ? 
                      (isNaN(parseInt(selectedApproval.ending_number)) || isNaN(parseInt(selectedApproval.starting_number)) ? 
                        selectedApproval.quantity : 
                        (parseInt(selectedApproval.ending_number) - parseInt(selectedApproval.starting_number) + 1)) : 
                      selectedApproval.quantity}</p>
                    <p><strong>Serial Range:</strong> {selectedApproval.starting_number} - {selectedApproval.ending_number}</p>
                  </div>
                </div>
              </div>

              <div className="approval-actions" style={{ marginTop: '30px', textAlign: 'center' }}>
                <button 
                  className="approve-button" 
                  onClick={() => approveSamplePrint(selectedApproval.id)}
                  style={{ marginRight: '10px', padding: '10px 20px' }}
                >
                  Approve Sample Print
                </button>
                <button 
                  className="reject-button" 
                  onClick={() => {
                    closeApprovalPreview();
                    openRejectModal(selectedApproval.id);
                  }}
                  style={{ padding: '10px 20px' }}
                >
                  Reject Sample Print
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Reject Sample Print</h2>
              <button className="close-button" onClick={closeRejectModal}>×</button>
            </div>
            <div className="modal-body">
              <p>Please provide a reason for rejecting this sample print:</p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection reason..."
                className="reject-reason-textarea"
                rows="4"
              />
              {error && <div className="error-message">{error}</div>}
            </div>
            <div className="modal-footer">
              <button className="secondary-button" onClick={closeRejectModal}>
                Cancel
              </button>
              <button className="reject-button" onClick={rejectSamplePrint}>
                Reject Sample Print
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QualityApprovals;