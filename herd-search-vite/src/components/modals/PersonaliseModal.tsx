import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaGem, FaCoffee, FaCheckCircle, FaTimes } from 'react-icons/fa';

interface PersonaliseModalProps {
    onClose: () => void;
    onPurchase: () => void;
    onRestore: () => void;
    loading?: boolean;
    price?: string;
}

const HALO_SKINS = ['/halo-birthday.png', '/halo-purple.png', '/halo-lightning.png'];
const PARTYHAT_SKINS = ['/party-hat.png', '/dino-hat.png', '/princess-hat.png', '/wizard-hat.png'];
const CONE_SKINS = ['/traffic-cone.png', '/traffic-cone-green.png', '/traffic-cone-purple.png', '/traffic-cone-rainbow.png'];
const PREVIEW_COLORS = ['#00d2ff', '#00f5d4', '#9b5de5', '#f15bb5', '#fee440', 'rainbow'];

const PersonaliseModal: React.FC<PersonaliseModalProps> = ({ onClose, onPurchase, onRestore, loading, price }) => {
    const [cycleIndex, setCycleIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setCycleIndex((prev) => prev + 1);
        }, 1500);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loading) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [loading, onClose]);

    const currentColor = PREVIEW_COLORS[cycleIndex % PREVIEW_COLORS.length];

    return (
        <div
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="personalise-modal-title"
            onClick={() => !loading && onClose()}
        >
            <div
                className="modal-content"
                onClick={(e) => e.stopPropagation()}
                style={{
                    background: '#1a1a1a',
                    border: '1px solid rgba(255,255,255,0.1)',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.8)',
                    padding: '0',
                    overflow: 'hidden',
                    maxWidth: '400px',
                }}
            >
                {/* Header Gradient */}
                <div
                    style={{
                        background: 'linear-gradient(135deg, #6e8efb, #a777e3)',
                        height: '120px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                    }}
                >
                    <div
                        style={{
                            width: '70px',
                            height: '70px',
                            background: 'rgba(255,255,255,0.2)',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow: '0 4px 15px rgba(0,0,0,0.2)',
                        }}
                    >
                        <FaGem size={35} color="white" />
                    </div>
                    <button
                        type="button"
                        aria-label="Close modal"
                        disabled={loading}
                        onClick={onClose}
                        style={{
                            position: 'absolute',
                            top: '10px',
                            right: '10px',
                            background: 'rgba(0,0,0,0.35)',
                            border: 'none',
                            color: 'white',
                            width: '44px',
                            height: '44px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            opacity: loading ? 0.5 : 1,
                        }}
                    >
                        <FaTimes size={16} />
                    </button>
                </div>

                <div style={{ padding: '24px', textAlign: 'center' }}>
                    <h2
                        id="personalise-modal-title"
                        style={{
                            fontSize: '1.5rem',
                            fontWeight: 800,
                            margin: '0 0 8px',
                            color: 'white',
                        }}
                    >
                        Personalise Package
                    </h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '20px' }}>
                        Buy the Dev a coffee and unlock premium avatar customisations!
                    </p>

                    {/* Cycling Preview Row */}
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'center',
                            gap: '16px',
                            marginBottom: '20px',
                            background: 'rgba(255, 255, 255, 0.03)',
                            padding: '14px 12px',
                            borderRadius: '16px',
                            border: '1px solid rgba(255, 255, 255, 0.08)',
                            alignItems: 'center',
                        }}
                    >
                        {/* Halo Preview */}
                        <div style={{ position: 'relative', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <img
                                src={HALO_SKINS[cycleIndex % HALO_SKINS.length]}
                                style={{ position: 'absolute', top: '-10px', left: '50%', transform: 'translateX(-50%)', width: '20px', height: '20px', zIndex: 2 }}
                                alt="Halo Preview"
                            />
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                👤
                            </div>
                        </div>

                        {/* Party Hat Preview */}
                        <div style={{ position: 'relative', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <img
                                src={PARTYHAT_SKINS[cycleIndex % PARTYHAT_SKINS.length]}
                                style={{ position: 'absolute', top: '-12px', left: '42%', transform: 'translateX(-50%)', width: '22px', height: '22px', zIndex: 2 }}
                                alt="Party Hat Preview"
                            />
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                👤
                            </div>
                        </div>

                        {/* Traffic Cone Preview */}
                        <div style={{ position: 'relative', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <img
                                src={CONE_SKINS[cycleIndex % CONE_SKINS.length]}
                                style={{ position: 'absolute', top: '-12px', left: '50%', transform: 'translateX(-50%)', width: '22px', height: '22px', zIndex: 2 }}
                                alt="Traffic Cone Preview"
                            />
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#2a2a2a', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                👤
                            </div>
                        </div>

                        {/* Color Ring Preview */}
                        <div style={{ position: 'relative', width: '42px', height: '42px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <div
                                className={currentColor === 'rainbow' ? 'rainbow-animate' : ''}
                                style={{
                                    width: '36px',
                                    height: '36px',
                                    borderRadius: '50%',
                                    background: '#2a2a2a',
                                    border: '2px solid',
                                    borderColor: currentColor === 'rainbow' ? 'transparent' : currentColor,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'border-color 0.4s ease',
                                }}
                            >
                                👤
                            </div>
                        </div>
                    </div>

                    {/* Features List */}
                    <div style={{ textAlign: 'left', marginBottom: '24px', background: 'rgba(255,255,255,0.03)', borderRadius: '12px', padding: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                            <FaCheckCircle color="#03dac6" />
                            <span style={{ fontSize: '0.9rem' }}>8 Exclusive Ring Colours</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                            <FaCheckCircle color="#03dac6" />
                            <span style={{ fontSize: '0.9rem' }}>Animated Rainbow Effect</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' }}>
                            <FaCheckCircle color="#03dac6" />
                            <span style={{ fontSize: '0.9rem' }}>Glow, Spin, Halo, Party Hat &amp; Traffic Cone</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <FaCheckCircle color="#03dac6" />
                            <span style={{ fontSize: '0.9rem' }}>Permanent One-Time Purchase</span>
                        </div>
                    </div>

                    <div style={{ fontSize: '2rem', fontWeight: 'bold', marginBottom: '20px', color: 'var(--primary)' }}>
                        {price || '£3.99'}
                    </div>

                    <button
                        type="button"
                        onClick={onPurchase}
                        disabled={loading}
                        className="btn btn-primary w-full"
                        style={{
                            minHeight: '48px',
                            background: 'linear-gradient(45deg, var(--primary), var(--secondary))',
                            color: '#000',
                            fontWeight: 700,
                            borderRadius: '12px',
                            fontSize: '1rem',
                            border: 'none',
                            marginBottom: '14px',
                        }}
                    >
                        {loading ? 'Processing...' : (
                            <>
                                <FaCoffee /> Unlock Now
                            </>
                        )}
                    </button>

                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '14px', lineHeight: 1.4 }}>
                        By purchasing this package you agree to our{' '}
                        <Link to="/terms" style={{ color: 'var(--secondary)', textDecoration: 'underline' }}>
                            Terms &amp; Conditions
                        </Link>
                    </div>

                    <button
                        type="button"
                        onClick={onRestore}
                        disabled={loading}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-muted)',
                            fontSize: '0.85rem',
                            textDecoration: 'underline',
                            cursor: 'pointer',
                            minHeight: '44px',
                            padding: '0 12px',
                        }}
                    >
                        Already purchased? Restore purchase
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PersonaliseModal;
