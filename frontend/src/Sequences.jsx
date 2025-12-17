import React, { useState, useEffect } from 'react';
import api from './api'; // Use our centralized API configuration

const Sequences = () => {
  const [sequences, setSequences] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingSequence, setEditingSequence] = useState(null); // For tracking which sequence is being edited
  const [nextId, setNextId] = useState(null); // For tracking the next available ID
  const [newSequence, setNewSequence] = useState({
    starting_number: '',
    trigger: '', // Will store 'continuous', 'monthly', or 'weekly'
    name: ''
  });

  // Fetch sequences from the backend
  const fetchSequences = async () => {
    setLoading(true);
    try {
      const response = await api.get('/api/sequences');
      setSequences(response.data);
    } catch (error) {
      console.error('Error fetching sequences:', error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch next available ID
  const fetchNextId = async () => {
    try {
      const response = await api.get('/api/sequences/next-id');
      setNextId(response.data.next_id);
    } catch (error) {
      console.error('Error fetching next ID:', error);
      // Set a default value if fetching fails
      setNextId('N/A');
    }
  };

  // Check if sequence name is unique
  const isSequenceNameUnique = (name, editingId = null) => {
    return !sequences.some(sequence => 
      sequence.name.toLowerCase() === name.toLowerCase() && 
      sequence.id !== editingId
    );
  };

  // Create a new sequence
  const handleCreateSequence = async () => {
    if (!newSequence.name || !newSequence.starting_number) {
      alert('Please fill in all required fields');
      return;
    }
    
    // Validate that sequence name is unique
    if (!isSequenceNameUnique(newSequence.name)) {
      alert('Sequence name must be unique. A sequence with this name already exists.');
      return;
    }
    
    // Validate that a trigger is selected
    if (!newSequence.trigger) {
      alert('Please select a trigger type');
      return;
    }

    try {
      // Convert trigger selection to boolean values for backend
      const continuous = newSequence.trigger === 'continuous';
      const monthly = newSequence.trigger === 'monthly';
      const weekly = newSequence.trigger === 'weekly';
      
      const response = await api.post('/api/sequences', {
        starting_number: parseInt(newSequence.starting_number),
        continuous,
        monthly,
        weekly,
        name: newSequence.name
      });
      
      setSequences([...sequences, response.data]);
      setNewSequence({
        starting_number: '',
        trigger: '',
        name: ''
      });
      
      // Fetch the new next ID after creating a sequence
      fetchNextId();
    } catch (error) {
      console.error('Error creating sequence:', error);
      if (error.response && error.response.data && error.response.data.error) {
        alert(error.response.data.error);
      } else {
        alert('Error creating sequence');
      }
    }
  };

  // Create a part-specific sequence
  const handleCreatePartSpecificSequence = async (partNumber, startingNumber) => {
    if (!partNumber || !startingNumber) {
      alert('Part number and starting number are required');
      return;
    }

    try {
      // Convert trigger selection to boolean values for backend (using continuous as default)
      const response = await api.post('/api/sequences/part-specific', {
        starting_number: parseInt(startingNumber),
        continuous: true,
        monthly: false,
        weekly: false,
        part_number: partNumber
      });
      
      return response.data;
    } catch (error) {
      console.error('Error creating part-specific sequence:', error);
      if (error.response && error.response.data && error.response.data.error) {
        alert(error.response.data.error);
      } else {
        alert('Error creating part-specific sequence');
      }
      return null;
    }
  };

  // Start editing a sequence
  const handleEditSequence = (sequence) => {
    // Prevent editing if sequence is used
    if (sequence.is_used) {
      alert('Cannot edit this sequence because it is currently in use in serial design or label specifications.');
      return;
    }
    
    setEditingSequence(sequence);
    setNewSequence({
      starting_number: sequence.starting_number.toString(),
      trigger: sequence.continuous ? 'continuous' : sequence.monthly ? 'monthly' : 'weekly',
      name: sequence.name
    });
  };

  // Save edited sequence
  const handleSaveEdit = async () => {
    if (!newSequence.name || !newSequence.starting_number) {
      alert('Please fill in all required fields');
      return;
    }
    
    // Validate that sequence name is unique (excluding the current sequence being edited)
    if (!isSequenceNameUnique(newSequence.name, editingSequence.id)) {
      alert('Sequence name must be unique. A sequence with this name already exists.');
      return;
    }
    
    // Validate that a trigger is selected
    if (!newSequence.trigger) {
      alert('Please select a trigger type');
      return;
    }

    try {
      // Convert trigger selection to boolean values for backend
      const continuous = newSequence.trigger === 'continuous';
      const monthly = newSequence.trigger === 'monthly';
      const weekly = newSequence.trigger === 'weekly';
      
      const response = await api.put(`/api/sequences/${editingSequence.id}`, {
        starting_number: parseInt(newSequence.starting_number),
        continuous,
        monthly,
        weekly,
        name: newSequence.name
      });
      
      // Update the sequence in the state
      setSequences(sequences.map(seq => seq.id === editingSequence.id ? response.data : seq));
      
      // Reset editing state
      setEditingSequence(null);
      setNewSequence({
        starting_number: '',
        trigger: '',
        name: ''
      });
      
      // Fetch the new next ID after editing a sequence
      fetchNextId();
    } catch (error) {
      console.error('Error updating sequence:', error);
      if (error.response && error.response.data && error.response.data.error) {
        alert(error.response.data.error);
      } else {
        alert('Error updating sequence');
      }
    }
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingSequence(null);
    setNewSequence({
      starting_number: '',
      trigger: '',
      name: ''
    });
  };

  // Delete a sequence
  const handleDeleteSequence = async (id) => {
    // Find the sequence to check if it's used
    const sequence = sequences.find(seq => seq.id === id);
    
    // Prevent deleting if sequence is used
    if (sequence && sequence.is_used) {
      alert('Cannot delete this sequence because it is currently in use in serial design or label specifications.');
      return;
    }
    
    if (window.confirm('Are you sure you want to delete this sequence?')) {
      try {
        await api.delete(`/api/sequences/${id}`);
        setSequences(sequences.filter(seq => seq.id !== id));
        // If we were editing this sequence, cancel the edit
        if (editingSequence && editingSequence.id === id) {
          handleCancelEdit();
        }
        
        // Fetch the new next ID after deleting a sequence
        fetchNextId();
      } catch (error) {
        console.error('Error deleting sequence:', error);
        alert('Error deleting sequence');
      }
    }
  };

  // Load sequences and next ID when component mounts
  useEffect(() => {
    fetchSequences();
    fetchNextId();
  }, []);

  return (
    <div className="sequences-container">
      <h2>Sequence Management</h2>
      
      <div className="sequence-form-block">
        <h3>{editingSequence ? 'Edit Sequence' : 'Create New Sequence'}</h3>
        <div className="sequence-form-grid">
          <label className="sequence-field">
            <span>Sequence Name *</span>
            <input
              type="text"
              className="sequence-input"
              value={newSequence.name}
              onChange={(e) => setNewSequence({ ...newSequence, name: e.target.value })}
            />
          </label>
          <label className="sequence-field">
            <span>Starting Number *</span>
            <input
              type="number"
              className="sequence-input"
              value={newSequence.starting_number}
              onChange={(e) => setNewSequence({ ...newSequence, starting_number: e.target.value })}
            />
          </label>
          <label className="sequence-field">
            <span>Sequence ID</span>
            <input
              type="text"
              className="sequence-input"
              value={nextId || ''}
              readOnly
              style={{ backgroundColor: '#f5f5f5', cursor: 'not-allowed' }}
            />
          </label>
        </div>

        <div className="sequence-checkbox-row">
          <label className="checkbox-label compact">
            <input
              type="radio"
              name="trigger"
              value="continuous"
              checked={newSequence.trigger === 'continuous'}
              onChange={(e) => setNewSequence({ ...newSequence, trigger: e.target.value })}
            />
            Continuous
          </label>
          <label className="checkbox-label compact">
            <input
              type="radio"
              name="trigger"
              value="monthly"
              checked={newSequence.trigger === 'monthly'}
              onChange={(e) => setNewSequence({ ...newSequence, trigger: e.target.value })}
            />
            Monthly
          </label>
          <label className="checkbox-label compact">
            <input
              type="radio"
              name="trigger"
              value="weekly"
              checked={newSequence.trigger === 'weekly'}
              onChange={(e) => setNewSequence({ ...newSequence, trigger: e.target.value })}
            />
            Weekly
          </label>
        </div>

        <div className="action-row">
          {editingSequence ? (
            <>
              <button className="primary-button" onClick={handleSaveEdit}>
                Save Changes
              </button>
              <button className="ghost-button" onClick={handleCancelEdit}>
                Cancel
              </button>
            </>
          ) : (
            <button className="primary-button" onClick={handleCreateSequence}>
              Create Sequence
            </button>
          )}
        </div>
      </div>
      
      <div className="sequences-table-wrapper">
        <h3>Existing Sequences</h3>
        {loading ? (
          <p>Loading sequences...</p>
        ) : sequences.length === 0 ? (
          <p>No sequences found</p>
        ) : (
          <div className="designs-table sequences-table">
            <div className="table-header">
              <div className="table-cell">ID</div>
              <div className="table-cell">Name</div>
              <div className="table-cell">Start.No</div>
              <div className="table-cell">Continuous</div>
              <div className="table-cell">Monthly</div>
              <div className="table-cell">Weekly</div>
              <div className="table-cell">Created</div>
              <div className="table-cell">Actions</div>
            </div>
            {sequences.map((sequence) => (
              <div className="table-row" key={sequence.id}>
                <div className="table-cell">{sequence.id}</div>
                <div className="table-cell">{sequence.name}</div>
                <div className="table-cell">{sequence.starting_number}</div>
                <div className="table-cell">{sequence.continuous ? 'Yes' : 'No'}</div>
                <div className="table-cell">{sequence.monthly ? 'Yes' : 'No'}</div>
                <div className="table-cell">{sequence.weekly ? 'Yes' : 'No'}</div>
                <div className="table-cell">
                  {sequence.created_at ? (() => {
                    const date = new Date(sequence.created_at);
                    const day = String(date.getDate()).padStart(2, '0');
                    const month = String(date.getMonth() + 1).padStart(2, '0');
                    const year = date.getFullYear();
                    return `${day}/${month}/${year}`;
                  })() : 'N/A'}
                </div>
                <div className="table-cell actions-cell">
                  <button 
                    className="edit-btn" 
                    onClick={() => handleEditSequence(sequence)}
                    disabled={sequence.is_used}
                    title={sequence.is_used ? "Cannot edit: Sequence is in use" : ""}
                  >
                    Edit
                  </button>
                  <button 
                    className="delete-btn" 
                    onClick={() => handleDeleteSequence(sequence.id)}
                    disabled={sequence.is_used}
                    title={sequence.is_used ? "Cannot delete: Sequence is in use" : ""}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Sequences;