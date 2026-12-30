import Avatar from './Avatar';

interface Props {
    name: string;
    photoURL?: string | null;
    text: string;
    acceptLabel?: string;
    onAccept: () => void;
    onDecline: () => void;
    onBlock: () => void;
}

/** Someone waiting for an answer: a friend request, or a squad invite. Used on the Friends page and in the popup. */
export default function RequestCard({ name, photoURL, text, acceptLabel = 'Accept', onAccept, onDecline, onBlock }: Props) {
    return (
        <div className="request-card">
            <div className="who">
                <Avatar className="face" photoURL={photoURL} name={name} alt="" />
                <div>
                    <strong>{name}</strong>
                    <span>{text}</span>
                </div>
            </div>
            <div className="answers">
                <button type="button" className="btn btn-secondary" onClick={onDecline}>Decline</button>
                <button type="button" className="btn btn-primary" onClick={onAccept}>{acceptLabel}</button>
            </div>
            <button type="button" className="popup-link" onClick={onBlock}>Block or report</button>
        </div>
    );
}
