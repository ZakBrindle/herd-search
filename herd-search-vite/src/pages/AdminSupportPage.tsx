import SupportSystem from '../components/SupportSystem';
import { useAuth } from '../contexts/AuthContext';

const AdminSupportPage = () => {
    const { currentUser, userData, loading } = useAuth();

    if (loading) {
        return <div style={{ padding: '2rem', color: '#fff' }}>Loading session...</div>;
    }

    if (!currentUser || !userData?.isDev) {
        return <div style={{ padding: '2rem', color: '#fff' }}>Unauthorized</div>;
    }

    return (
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
    );
};

export default AdminSupportPage;
