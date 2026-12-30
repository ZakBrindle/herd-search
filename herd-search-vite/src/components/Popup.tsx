import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FaTimes } from 'react-icons/fa';

interface PopupProps {
    title: string;
    subtitle?: ReactNode;
    icon?: ReactNode;
    /** Colour of the icon: warm for tents and children, danger for blocking and removing */
    tone?: 'warm' | 'danger';
    /** Leave out for popups that need an answer, such as confirmations */
    onClose?: () => void;
    busy?: boolean;
    /** Set to false when tapping outside must not lose something half done */
    closeOnBackdrop?: boolean;
    /** Centres the icon and title, for short messages */
    centered?: boolean;
    /** Buttons that stay visible below the scrolling part */
    footer?: ReactNode;
    maxWidth?: number;
    children?: ReactNode;
}

/** The look and behaviour every popup shares. Styles are under "Popups" in index.css. */
export default function Popup({ title, subtitle, icon, tone, onClose, busy = false, closeOnBackdrop = true, centered = false, footer, maxWidth, children }: PopupProps) {
    const overlay = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!onClose || busy) return;
        const onKey = (e: KeyboardEvent) => {
            // Only the popup on top closes
            if (e.key === 'Escape' && [...document.querySelectorAll('.modal-overlay')].pop() === overlay.current) onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose, busy]);

    // Placed on the page itself so that nothing, such as the bottom bar, shows on top of it
    return createPortal(
        <div
            ref={overlay}
            className="modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={() => closeOnBackdrop && !busy && onClose?.()}
        >
            <div className={`modal-content popup${centered ? ' popup-centered' : ''}`} style={maxWidth ? { maxWidth } : undefined} onClick={(e) => e.stopPropagation()}>
                {onClose && (
                    <button type="button" className="popup-close" aria-label="Close" onClick={onClose} disabled={busy}>
                        <FaTimes size={15} />
                    </button>
                )}
                <div className="popup-head">
                    {icon && <div className={`popup-icon ${tone ?? ''}`} aria-hidden="true">{icon}</div>}
                    <div>
                        <h3>{title}</h3>
                        {subtitle && <p>{subtitle}</p>}
                    </div>
                </div>
                {children && <div className="popup-body">{children}</div>}
                {footer && <div className="popup-actions">{footer}</div>}
            </div>
        </div>,
        document.body,
    );
}
