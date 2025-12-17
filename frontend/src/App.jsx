import React, { useState, useEffect, useMemo } from 'react';
import api from './api'; // Use our centralized API configuration
import Login from './Login';
import Sidebar from './Sidebar';
import Sequences from './Sequences';
import SerialNumberDesign from './SerialNumberDesign';
import LabelEditor from './LabelEditor';
import LabelPrinting from './LabelPrinting'; // Added LabelPrinting component
import QualityApprovals from './QualityApprovals'; // Added QualityApprovals component
import QualityReprintApprovals from './QualityReprintApprovals'; // Added QualityReprintApprovals component
import Notification from './Notification';
import logoVT from './assets/vt-logo.png';
import './App.css';

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState('sequences');
  const [notification, setNotification] = useState({ message: '', type: '', visible: false });

  useEffect(() => {
    checkAuthStatus();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setIsSidebarOpen(true);
    }
  }, []);

  const checkAuthStatus = async () => {
    try {
      const response = await api.get('/api/user');
      setCurrentUser(response.data);
    } catch (error) {
      // Not authenticated, which is fine
      console.log('Not authenticated');
    }
  };

  const handleLogin = (user) => {
    setCurrentUser(user);
    setNotification({
      message: `Welcome back, ${user.username}!`,
      type: 'success',
      visible: true
    });
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/logout');
      setCurrentUser(null);
      setNotification({
        message: 'You have been successfully logged out',
        type: 'info',
        visible: true
      });
    } catch (error) {
      console.error('Error logging out:', error);
      setNotification({
        message: 'Error logging out. Please try again.',
        type: 'error',
        visible: true
      });
    }
  };

  const toggleSidebar = () => {
    setIsSidebarOpen(!isSidebarOpen);
  };

  const userInitials = useMemo(() => {
    if (!currentUser?.username) return 'OP';
    return currentUser.username
      .split(' ')
      .map((name) => name.charAt(0))
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }, [currentUser]);

  // If not authenticated, show login page
  if (!currentUser) {
    return <Login onLogin={handleLogin} />;
  }

  return (
    <div className={`App ${isSidebarOpen ? 'sidebar-open' : ''}`}>
      <Notification 
        message={notification.message}
        type={notification.type}
        onClose={() => setNotification({ message: '', type: '', visible: false })}
      />
      <Sidebar
        isOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        activeMenu={activeMenu}
        setActiveMenu={setActiveMenu}
        onLogout={handleLogout}
        currentUser={currentUser}
      />

      <div className="main-content">
        <header className="topbar">
          <div className="topbar-heading">
            <h1 className="topbar-title">MES - Label Generation</h1>
          </div>
          <div className="topbar-right">
            <div className="topbar-user">
              <div className="user-chip">
                <span className="user-initials">{userInitials}</span>
                <div>
                  <p>{currentUser?.username}</p>
                  <small>{currentUser?.role === 'quality' ? 'Quality Inspector' : 'Administrator'}</small>
                </div>
              </div>
            </div>
            <img src={logoVT} alt="Violin Technologies" className="vt-logo" />
          </div>
        </header>

        <main className="dashboard-content">
          {/* For quality users, show both Quality Approvals and Reprint Approvals pages */}
          {currentUser?.role === 'quality' ? (
            <>
              {activeMenu === 'quality-approvals' && <QualityApprovals currentUser={currentUser} />}
              {activeMenu === 'quality-reprint-approvals' && <QualityReprintApprovals currentUser={currentUser} />}
            </>
          ) : (
            <>
              {activeMenu === 'sequences' && <Sequences />}
              {activeMenu === 'serial-design' && (
                <SerialNumberDesign 
                  showNotification={(message, type) => setNotification({ message, type, visible: true })} 
                />
              )}
              {activeMenu === 'labels' && <LabelEditor />}
              {activeMenu === 'printing' && <LabelPrinting />} {/* Added LabelPrinting component */}
              {activeMenu === 'quality-approvals' && currentUser?.role === 'quality' && <QualityApprovals currentUser={currentUser} />} {/* Added QualityApprovals component */}
              {activeMenu === 'quality-reprint-approvals' && currentUser?.role === 'quality' && <QualityReprintApprovals currentUser={currentUser} />} {/* Added QualityReprintApprovals component */}

              {activeMenu === 'reports' && (
                <div className="coming-soon">
                  <h2>Reports</h2>
                  <p>This section is coming soon...</p>
                </div>
              )}
              
              {activeMenu === 'quality-approvals' && currentUser?.role !== 'quality' && (
                <div className="access-denied">
                  <h2>Access Denied</h2>
                  <p>You don't have permission to access this section.</p>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;