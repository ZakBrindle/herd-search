import React from 'react';
import { FaCheck } from 'react-icons/fa';
import Popup from '../Popup';

interface PaymentResultModalProps {
    paymentStatus: 'pending' | 'success' | 'failure' | string;
    onClose: () => void;
    onGoToMap: () => void;
    onRetry: () => void;
}

const PaymentResultModal: React.FC<PaymentResultModalProps> = ({ paymentStatus, onClose, onGoToMap, onRetry }) => {
return (
        paymentStatus === 'pending' ? (
            <Popup
                centered
                closeOnBackdrop={false}
                icon={<span className="spinner" style={{ width: '26px', height: '26px', margin: 0 }} />}
                title="Checking your payment"
                subtitle="Waiting for the payment to be confirmed. This usually takes a few seconds."
                onClose={onClose}
                footer={<button type="button" onClick={onClose} className="btn btn-secondary">Close</button>}
            />
        ) : paymentStatus === 'success' ? (
            <Popup
                centered
                icon={<FaCheck />}
                title="Payment successful"
                subtitle="Your account has been upgraded. You are all set!"
                onClose={onClose}
                footer={<button type="button" onClick={onGoToMap} className="btn btn-primary">Go to the map</button>}
            />
        ) : (
            <Popup
                centered
                tone="danger"
                icon="!"
                title="Payment not completed"
                subtitle="Your payment has not been confirmed yet. If you already paid, use “Restore Purchase” on the Upgrade page, or try again."
                onClose={onClose}
                footer={<>
                    <button type="button" onClick={onClose} className="btn btn-secondary">Close</button>
                    <button type="button" onClick={onRetry} className="btn btn-primary">Try again</button>
                </>}
            />
        )
    );
};

export default PaymentResultModal;
