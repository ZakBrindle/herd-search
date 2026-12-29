import React, { useEffect } from 'react';

interface PaymentResultModalProps {
    paymentStatus: 'pending' | 'success' | 'failure' | string;
    onClose: () => void;
    onGoToMap: () => void;
    onRetry: () => void;
}

const PaymentResultModal: React.FC<PaymentResultModalProps> = ({ paymentStatus, onClose, onGoToMap, onRetry }) => {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && paymentStatus !== 'pending') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [paymentStatus, onClose]);

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Payment status"
            onClick={paymentStatus === 'pending' ? undefined : onClose}
        >
            <div
                className="modal-content"
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: '#1a1a1a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.8)',
                }}
            >
                {paymentStatus === 'pending' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1rem 0' }}>
                        <div
                            className="spinner"
                            style={{
                                width: '40px',
                                height: '40px',
                                borderTopColor: 'var(--secondary)',
                                marginBottom: '20px',
                            }}
                        />
                        <h3
                            style={{
                                fontSize: '1.4rem',
                                fontWeight: 800,
                                marginBottom: '0.5rem',
                                background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            Checking Payment...
                        </h3>
                        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', marginBottom: '25px' }}>
                            Waiting for confirmation from Stripe. This usually takes just a few seconds.
                        </p>
                        <button
                            type="button"
                            onClick={onClose}
                            className="btn btn-secondary w-full"
                            style={{ minHeight: '44px' }}
                        >
                            Cancel / Close
                        </button>
                    </div>
                ) : paymentStatus === 'success' ? (
                    <>
                        <div style={{ fontSize: '3rem', textAlign: 'center', marginBottom: '10px', color: 'var(--secondary)' }}>✓</div>
                        <h3
                            className="modal-header"
                            style={{
                                background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                WebkitBackgroundClip: 'text',
                                backgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                marginBottom: '10px',
                            }}
                        >
                            Payment Successful!
                        </h3>
                        <p style={{ textAlign: 'center', marginBottom: '25px', fontSize: '0.95rem', color: 'var(--text-muted)' }}>
                            Your account has been upgraded successfully. You&apos;re all set!
                        </p>
                        <div className="modal-actions" style={{ flexDirection: 'column', gap: '12px' }}>
                            <button
                                type="button"
                                onClick={onGoToMap}
                                className="btn btn-primary w-full"
                                style={{
                                    minHeight: '46px',
                                    background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                    color: '#000',
                                    fontWeight: 700,
                                }}
                            >
                                Go to Map
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn btn-secondary w-full"
                                style={{ minHeight: '44px' }}
                            >
                                Close
                            </button>
                        </div>
                    </>
                ) : (
                    <>
                        <div style={{ fontSize: '3rem', textAlign: 'center', marginBottom: '10px' }}>⚠️</div>
                        <h3 className="modal-header" style={{ color: 'var(--error)' }}>Payment Not Completed</h3>
                        <p style={{ textAlign: 'center', marginBottom: '25px', color: 'var(--text-muted)' }}>
                            Your payment wasn&apos;t confirmed yet. If you already paid, use &ldquo;Restore Purchase&rdquo; on the Upgrade page or try again.
                        </p>
                        <div className="modal-actions" style={{ flexDirection: 'column', gap: '12px' }}>
                            <button
                                type="button"
                                onClick={onRetry}
                                className="btn btn-primary w-full"
                                style={{
                                    minHeight: '46px',
                                    background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                                    color: '#000',
                                    fontWeight: 700,
                                }}
                            >
                                Try Again
                            </button>
                            <button
                                type="button"
                                onClick={onClose}
                                className="btn btn-secondary w-full"
                                style={{ minHeight: '44px' }}
                            >
                                Close
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default PaymentResultModal;
