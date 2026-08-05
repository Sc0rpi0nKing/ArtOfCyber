import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">ArtOfCyber</div>
        <nav>
          <NavLink to="/dashboard" className={({ isActive }) => (isActive ? 'active' : '')}>
            Content
          </NavLink>
          <NavLink to="/messages" className={({ isActive }) => (isActive ? 'active' : '')}>
            Messages
          </NavLink>
        </nav>
        {user && (
          <div className="user-chip">
            {user.profileImageUrl && <img src={user.profileImageUrl} alt="" />}
            <span>{user.name}</span>
            <button onClick={logout}>Sign out</button>
          </div>
        )}
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
