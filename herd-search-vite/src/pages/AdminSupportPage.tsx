import { useState } from 'react';
import AdminReports from '../components/AdminReports';
import SupportSystem from '../components/SupportSystem';
import { useAuth } from '../contexts/AuthContext';

const AdminSupportPage = () => {
    const { currentUser, userData, loading } = useAuth();
    const [tab, setTab] = useState<'reports' | 'tickets'>('reports');

    if (loading) {
        return <div style={{ padding: '2rem', color: '#fff' }}>Loading session...</div>;
    }

    if (!currentUser || !userData?.isDev) {
        return <div style={{ padding: '2rem', color: '#fff' }}>Unauthorized</div>;
    }

    return (
        <div style={{ height: 'calc(100dvh - var(--safe-top))', display: 'flex', flexDirection: 'column', background: '#121212' }}>
            <div style={{ display: 'flex', gap: 8, padding: '0.75rem 1rem', flexWrap: 'wrap' }}>
                {(['reports', 'tickets'] as const).map((t) => (
                    <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`btn ${tab === t ? 'btn-primary' : 'btn-secondary'}`} style={{ minHeight: 44 }}>
                        {t === 'reports' ? 'Reports' : 'Support tickets'}
                    </button>
                ))}
                {tab === 'reports' && <a href="/" className="btn btn-secondary" style={{ textDecoration: 'none', marginLeft: 'auto', minHeight: 44, display: 'flex', alignItems: 'center' }}>Exit</a>}
            </div>
            {tab === 'reports' ? <AdminReports /> : (
        <SupportSystem
            currentUser={{
                uid: currentUser.uid,
                email: currentUser.email || undefined,
                displayName: currentUser.displayName || undefined,
            }}
            visible={true}
            isDev={true}
            isModal={false}
        />
            )}
        </div>
    );
};

export default AdminSupportPage;
