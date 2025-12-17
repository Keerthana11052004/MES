import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration
import './QualityApprovals.css';

const QualityReprintApprovals = ({ currentUser }) => {
  const [reprintRequests, setReprintRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [currentRequestId, setCurrentRequestId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  // New state for approval preview popup
  const [showApprovalPreview, setShowApprovalPreview] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  // New state for active tab
  const [activeTab, setActiveTab] = useState('pending'); // 'pending' or 'history'

  // Fetch all reprint requests
  const fetchReprintRequests = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get('/api/reprint-requests', {
        withCredentials: true
      });
      setReprintRequests(response.data);
    } catch (error) {
      console.error('Error fetching reprint requests:', error);
      setError('Failed to load reprint requests: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  // Approve a reprint request
  const approveReprintRequest = async (requestId) => {
    try {
      await api.post(`/api/reprint-requests/${requestId}/approve`, {
        approved_by: currentUser?.username || 'Quality Inspector'
      }, {
        withCredentials: true
      });
      
      // Refresh the requests list
      fetchReprintRequests();
      // Close the preview popup
      setShowApprovalPreview(false);
    } catch (error) {
      console.error('Error approving reprint request:', error);
      setError('Failed to approve reprint request: ' + (error.response?.data?.error || error.message));
    }
  };

  // Open reject modal
  const openRejectModal = (requestId) => {
    setCurrentRequestId(requestId);
    setRejectReason('');
    setShowRejectModal(true);
  };

  // Close reject modal
  const closeRejectModal = () => {
    setShowRejectModal(false);
    setCurrentRequestId(null);
    setRejectReason('');
  };

  // Reject a reprint request with reason
  const rejectReprintRequest = async () => {
    if (!rejectReason.trim()) {
      setError('Please provide a reason for rejection');
      return;
    }

    try {
      await api.post(`/api/reprint-requests/${currentRequestId}/reject`, {
        approved_by: currentUser?.username || 'Quality Inspector',
        rejection_reason: rejectReason
      }, {
        withCredentials: true
      });
      
      // Refresh the requests list
      fetchReprintRequests();
      // Close modal and don't reopen preview
      setShowRejectModal(false);
      setCurrentRequestId(null);
      setRejectReason('');
      // Don't reopen the approval preview after successful rejection
      setSelectedRequest(null);
    } catch (error) {
      console.error('Error rejecting reprint request:', error);
      setError('Failed to reject reprint request: ' + (error.response?.data?.error || error.message));
    }
  };

  // Delete a reprint request
  const handleDeleteReprintRequest = async (requestId) => {
    try {
      await api.delete(`/api/reprint-requests/${requestId}`, {
        withCredentials: true
      });
      
      // Refresh the requests list
      fetchReprintRequests();
    } catch (error) {
      console.error('Error deleting reprint request:', error);
      setError('Failed to delete reprint request: ' + (error.response?.data?.error || error.message));
    }
  };

  // Open approval preview popup
  const openApprovalPreview = (request) => {
    setSelectedRequest(request);
    setShowApprovalPreview(true);
  };

  // Close approval preview popup
  const closeApprovalPreview = () => {
    setShowApprovalPreview(false);
    setSelectedRequest(null);
  };
  
  // Handle cancel in reject modal
  const handleCancelReject = () => {
    closeRejectModal();
    // Reopen the approval preview
    if (selectedRequest) {
      setShowApprovalPreview(true);
    }
  };

  // Load data on component mount
  useEffect(() => {
    // Since the App component already handles authentication and only renders this component
    // for quality users, we don't need to check the user role here
    if (currentUser && currentUser.role === 'quality') {
      fetchReprintRequests();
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

  return (
    <div className="quality-approvals-container">
      <div className="quality-approvals-header">
        <h1>Quality Reprint Approvals</h1>
        <p>Review and approve reprint requests submitted by production team</p>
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

      <div className="quality-approvals-content">
        {loading ? (
          <div className="loading">Loading reprint requests...</div>
        ) : (
          <div className="approvals-list">
            {activeTab === 'pending' ? (
              <>
                <h2>Pending Reprint Requests ({reprintRequests.filter(r => r.status === 'pending').length})</h2>
                
                {reprintRequests.filter(r => r.status === 'pending').length === 0 ? (
                  <div className="no-approvals">
                    <p>No pending reprint requests at this time.</p>
                  </div>
                ) : (
                  <div className="approvals-table-container">
                    <table className="approvals-table">
                      <thead>
                        <tr>
                          <th>Part Number</th>
                          <th>Product Name</th>
                          <th>Reason</th>
                          <th>Labels Count</th>
                          <th>Submitted</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reprintRequests
                          .filter(request => request.status === 'pending')
                          .map(request => (
                            <tr key={request.id}>
                              <td>{request.part_number}</td>
                              <td>{request.product_name}</td>
                              <td>{request.reason}</td>
                              <td>{Array.isArray(request.selected_labels) ? request.selected_labels.length : 0}</td>
                              <td>{formatDate(request.created_at)}</td>
                              <td>
                                <button 
                                  className="preview-button"
                                  onClick={() => openApprovalPreview(request)}
                                >
                                  Review
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2>Reprint Approval History ({reprintRequests.filter(r => r.status !== 'pending').length})</h2>
                
                {reprintRequests.filter(r => r.status !== 'pending').length === 0 ? (
                  <div className="no-approvals">
                    <p>No reprint approval history available.</p>
                  </div>
                ) : (
                  <div className="approvals-table-container">
                    <table className="approvals-table">
                      <thead>
                        <tr>
                          <th>Part Number</th>
                          <th>Product Name</th>
                          <th>Reason</th>
                          <th>Labels Count</th>
                          <th>Status</th>
                          <th>Submitted</th>
                          <th>Approved/Rejected</th>
                          <th>By</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reprintRequests
                          .filter(request => request.status !== 'pending')
                          .map(request => {
                            const statusDisplay = getStatusDisplay(request.status);
                            return (
                              <tr key={request.id}>
                                <td>{request.part_number}</td>
                                <td>{request.product_name}</td>
                                <td>{request.reason}</td>
                                <td>{Array.isArray(request.selected_labels) ? request.selected_labels.length : 0}</td>
                                <td>
                                  <span className={`status-badge ${statusDisplay.className}`}>
                                    {statusDisplay.text}
                                  </span>
                                </td>
                                <td>{formatDate(request.created_at)}</td>
                                <td>{formatDate(request.approved_at)}</td>
                                <td>{request.approved_by || 'N/A'}</td>
                                <td>
                                  <div className="table-actions">
                                    <button 
                                      className="approve-button small"
                                      onClick={() => openApprovalPreview(request)}
                                      style={{ marginRight: '5px' }}
                                    >
                                      View
                                    </button>
                                    <button 
                                      className="reject-button small"
                                      onClick={() => {
                                        if (window.confirm('Are you sure you want to delete this reprint approval record?')) {
                                          // We need to add a delete function for reprint requests
                                          handleDeleteReprintRequest(request.id);
                                        }
                                      }}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Reject Reprint Request</h2>
              <button className="close-button" onClick={closeRejectModal}>×</button>
            </div>
            <div className="modal-body">
              <p>Please provide a reason for rejecting this reprint request:</p>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection reason..."
                rows="4"
                style={{ width: '100%', padding: '8px' }}
              />
            </div>
            <div className="modal-actions">
              <button className="secondary-button" onClick={handleCancelReject}>
                Cancel
              </button>
              <button className="reject-button" onClick={rejectReprintRequest}>
                Reject Request
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Approval Preview Popup */}
      {showApprovalPreview && selectedRequest && (
        <div className="popup-overlay">
          <div className="popup-content" style={{ maxWidth: '800px', width: '90%' }}>
            <div className="popup-header">
              <h2>Reprint Request Review</h2>
              <button className="close-button" onClick={closeApprovalPreview}>×</button>
            </div>
            
            <div className="popup-body">
              <div className="approval-details">
                <div className="detail-section">
                  <h3>Request Information</h3>
                  <div className="info-grid">
                    <div className="info-item">
                      <label>Part Number:</label>
                      <span>{selectedRequest.part_number}</span>
                    </div>
                    <div className="info-item">
                      <label>Product Name:</label>
                      <span>{selectedRequest.product_name}</span>
                    </div>
                    <div className="info-item">
                      <label>Submitted By:</label>
                      <span>{selectedRequest.approved_by || 'Unknown'}</span>
                    </div>
                    <div className="info-item">
                      <label>Submitted At:</label>
                      <span>{formatDate(selectedRequest.created_at)}</span>
                    </div>
                    <div className="info-item full-width">
                      <label>Reprint Reason:</label>
                      <span>{selectedRequest.reason}</span>
                    </div>
                  </div>
                </div>
                
                <div className="detail-section">
                  <h3>Labels to Reprint</h3>
                  <div className="labels-list">
                    {Array.isArray(selectedRequest.selected_labels) && selectedRequest.selected_labels.length > 0 ? (
                      selectedRequest.selected_labels.map((label, index) => (
                        <div key={index} className="label-item">
                          <span>{label.serial_number || label}</span>
                        </div>
                      ))
                    ) : (
                      <p>No labels selected</p>
                    )}
                  </div>
                </div>
                
                <div className="detail-section">
                  <h3>Actions</h3>
                  <div className="action-buttons">
                    <button 
                      className="reject-button" 
                      onClick={() => {
                        closeApprovalPreview();
                        setTimeout(() => {
                          openRejectModal(selectedRequest.id);
                        }, 100);
                      }}
                    >
                      Reject Request
                    </button>
                    <button 
                      className="approve-button" 
                      onClick={() => approveReprintRequest(selectedRequest.id)}
                    >
                      Approve Request
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QualityReprintApprovals;