import React from 'react';
import './Sidebar.css';

const Sidebar = ({ isOpen, toggleSidebar, activeMenu, setActiveMenu, onLogout, currentUser }) => {
  // Menu items for quality users (Quality Approvals and Reprint Approvals)
  if (currentUser?.role === 'quality') {
    const qualityMenuItems = [
      { id: 'quality-approvals', label: 'Sample Approvals', icon: '✅' },
      { id: 'quality-reprint-approvals', label: 'Reprint Approvals', icon: '🖨️' }
    ];

    return (
      <>
        <button type="button" className="hamburger-icon" onClick={toggleSidebar} aria-label="Toggle navigation">
          <span className="hamburger-line"></span>
          <span className="hamburger-line"></span>
          <span className="hamburger-line"></span>
        </button>

        <div className={`sidebar-overlay ${isOpen ? 'show' : ''}`} onClick={toggleSidebar}></div>

        <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
          <div className="sidebar-header">
            <button type="button" className="sidebar-close" onClick={toggleSidebar} aria-label="Close navigation">
              ×
            </button>
          </div>

          <div className="sidebar-nav-scroll">
            <nav className="sidebar-nav">
              <ul>
                {qualityMenuItems.map((item) => (
                  <li
                    key={item.id}
                    className={activeMenu === item.id ? 'active' : ''}
                    onClick={() => {
                      setActiveMenu(item.id);
                      toggleSidebar();
                    }}
                  >
                    <span className="menu-icon">{item.icon}</span>
                    <div className="menu-copy">
                      <span className="menu-label">{item.label}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <div className="sidebar-footer">
            <button type="button" className="sidebar-logout" onClick={onLogout}>
              Logout
            </button>
          </div>
        </aside>
      </>
    );
  }

  // Menu items for regular users (admin, etc.)
  const menuItems = [
    { id: 'sequences', label: 'Sequences', icon: '🔢' },
    { id: 'serial-design', label: 'Serial Design', icon: '🔢' },
    { id: 'labels', label: 'Labels', icon: '🏷️' },
    { id: 'printing', label: 'Label Printing', icon: '🖨️' }
  ];

  // Add Quality Approvals menu item for quality users
  if (currentUser?.role === 'quality') {
    menuItems.push({ id: 'quality-approvals', label: 'Sample Approvals', icon: '✅' });
    menuItems.push({ id: 'quality-reprint-approvals', label: 'Reprint Approvals', icon: '🖨️' });
  }

  // Add Reports menu item for all users
  menuItems.push({ id: 'reports', label: 'Reports', icon: '📈' });

  return (
    <>
      <button type="button" className="hamburger-icon" onClick={toggleSidebar} aria-label="Toggle navigation">
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
      </button>

      <div className={`sidebar-overlay ${isOpen ? 'show' : ''}`} onClick={toggleSidebar}></div>

      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <button type="button" className="sidebar-close" onClick={toggleSidebar} aria-label="Close navigation">
            ×
          </button>
        </div>

        <div className="sidebar-nav-scroll">
          <nav className="sidebar-nav">
            <ul>
              {menuItems.map((item) => (
                <li
                  key={item.id}
                  className={activeMenu === item.id ? 'active' : ''}
                  onClick={() => {
                    setActiveMenu(item.id);
                    toggleSidebar();
                  }}
                >
                  <span className="menu-icon">{item.icon}</span>
                <div className="menu-copy">
                  <span className="menu-label">{item.label}</span>
                </div>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-logout" onClick={onLogout}>
            Logout
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;