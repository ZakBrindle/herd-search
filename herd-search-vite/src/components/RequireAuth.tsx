import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const ADMIN_UIDS = ['bUNLX0K2L7b4pROkz4LR2JUXsjn2', 'z8VvRjk1rmWHKT6nNFCu5eWU12C3'];

export function RequireAuth({ children }: { children: React.JSX.Element }) {
    const { currentUser, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#121212', color: 'white' }}>
                <div className="spinner" aria-label="Loading session" />
            </div>
        );
    }

    if (!currentUser) {
        return <Navigate to="/" state={{ from: location }} replace />;
    }

    return children;
}

export function RequireAdmin({ children }: { children: React.JSX.Element }) {
    const { currentUser, userData, loading } = useAuth();
    const location = useLocation();

    if (loading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', backgroundColor: '#121212', color: 'white' }}>
                <div className="spinner" aria-label="Checking permissions" />
            </div>
        );
    }

    if (!currentUser) {
        return <Navigate to="/" state={{ from: location }} replace />;
    }

    const isAdmin = Boolean(userData?.isDev || ADMIN_UIDS.includes(currentUser.uid));
    if (!isAdmin) {
        return <Navigate to="/" replace />;
    }

    return children;
}
