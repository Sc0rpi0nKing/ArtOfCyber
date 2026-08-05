import React from 'react';
import { useSearchParams, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, loading } = useAuth();
  const [searchParams] = useSearchParams();
  const error = searchParams.get('error');

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>ArtOfCyber</h1>
        <p>Post marketing content and manage LinkedIn conversations from one place.</p>
        {error && <div className="error-banner">{error}</div>}
        <a className="linkedin-button" href="/api/auth/linkedin">
          Sign in with LinkedIn
        </a>
      </div>
    </div>
  );
}
