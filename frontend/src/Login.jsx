import React, { useState } from 'react';
import api from './api'; // Use our centralized API configuration

// Add interceptors for debugging
// Interceptors are already added in the api service



const Login = ({ onLogin }) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      console.log('Attempting login with:', { username: formData.username, password: formData.password });
      
      if (isRegistering) {
        // Registration
        await api.post('/api/register', formData); // Removed explicit withCredentials since it's in api config
        // After registration, switch to login mode
        setIsRegistering(false);
        setError('Registration successful! Please login.');
      } else {
        // Login
        console.log('Making POST request to /api/login');
        const response = await api.post('/api/login', {
          username: formData.username,
          password: formData.password
        });
        console.log('Login response:', response);
        onLogin(response.data.user);
      }
    } catch (err) {
      console.error('Login error:', err); // Log the full error for debugging
      console.error('Error details:', {
        message: err.message,
        response: err.response,
        request: err.request
      });
      
      // Handle different types of errors
      if (err.response) {
        // Server responded with error status
        console.log('Error response received:', err.response);
        if (err.response.status === 401) {
          setError('Invalid username or password. Please try again.');
        } else if (err.response.status === 400) {
          setError('Bad request. Please check your input.');
        } else if (err.response.status === 500) {
          setError('Server error. Please try again later.');
        } else {
          setError(err.response.data?.error || `Login failed: ${err.response.statusText}`);
        }
      } else if (err.request) {
        // Request was made but no response received
        console.log('No response received:', err.request);
        setError('Network error. Please check your connection and try again.');
      } else {
        // Something else happened
        console.log('Other error:', err.message);
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-form">
        <h2>{isRegistering ? 'Register' : 'Login'}</h2>
        {error && <div className="error-message">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <input
              type="text"
              name="username"
              placeholder="Username"
              value={formData.username}
              onChange={handleChange}
              required
            />
          </div>
          <div className="form-group">
            <input
              type="password"
              name="password"
              placeholder="Password"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>
          {isRegistering && (
            <div className="form-group">
              <input
                type="email"
                name="email"
                placeholder="Email (optional)"
                value={formData.email}
                onChange={handleChange}
              />
            </div>
          )}
          <button type="submit" disabled={loading}>
            {loading ? 'Processing...' : (isRegistering ? 'Register' : 'Login')}
          </button>
        </form>
        <div className="login-toggle">
          <p>
            {isRegistering 
              ? 'Already have an account? ' 
              : "Don't have an account? "}
            <button onClick={() => setIsRegistering(!isRegistering)}>
              {isRegistering ? 'Login' : 'Register'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;