import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { isChildUid } from './flags';

/** Wherever a child's phone lands, such as from an alert, it shows the children's version. They may still read the policies. */
export function ChildrenStayInKids({ children }: { children: ReactNode }) {
    const { currentUser } = useAuth();
    const { pathname } = useLocation();
    if (isChildUid(currentUser?.uid) && !['/kids', '/privacypolicy', '/terms'].includes(pathname)) return <Navigate to="/kids" replace />;
    return children;
}
