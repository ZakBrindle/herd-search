import { useEffect } from 'react';
import { PageLoader } from '../components/AppErrorBoundary';
import { useAuth } from '../contexts/AuthContext';
import ActivateChild from './ActivateChild';
import ChildApp from './ChildApp';
import { isChildUid } from './flags';
import './kids.css';

/** herd-search.com/kids: the version for a child whose parent has added them to a squad. */
export default function KidsPage() {
    const { currentUser, userData, loading, signOut } = useAuth();

    // Added to a Home Screen from here, the icon opens the children's version
    useEffect(() => {
        document.title = 'Herd Search Kids';
        document.querySelector('link[rel="manifest"]')?.setAttribute('href', '/manifest-kids.json');
        document.querySelector('link[rel="apple-touch-icon"]')?.setAttribute('href', '/kids-touch-icon.png');
        document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', 'Herd Kids');
    }, []);

    if (loading) return <PageLoader />;
    if (!currentUser) return <ActivateChild />;
    if (!isChildUid(currentUser.uid)) {
        return (
            <main className="kids-page">
                <img src="/logo-kids.png" alt="" className="kids-logo" />
                <h1>This page is for your child's phone</h1>
                <p>You are signed in to the main Herd Search on this phone. To add a child, open your squad, tap Invite to Squad, then Invite Child Account.</p>
                <a className="kids-button" href="/">Back to Herd Search</a>
                <button type="button" className="kids-link" onClick={() => signOut()}>This is my child's phone. Sign me out</button>
            </main>
        );
    }
    return userData ? <ChildApp me={userData} /> : <PageLoader />;
}
