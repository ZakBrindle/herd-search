/** Off until someone turns it on. The same switch is in the tent window and in Profile. */
export default function ShareTentToggle({ on, onChange, disabled }: { on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(!on)}
            className="card"
            style={{
                width: '100%', boxSizing: 'border-box', margin: 0, padding: '12px 14px', display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '12px', textAlign: 'left',
                color: 'white', cursor: 'pointer', font: 'inherit', background: on ? '#333' : '#1e1e1e', border: on ? '2px solid #03dac6' : '1px solid #333',
            }}
        >
            <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: '0.92rem', color: on ? '#03dac6' : 'white' }}>Share Tent Location with Friends</span>
                <span style={{ display: 'block', fontSize: '0.8rem', color: '#999', marginTop: '2px' }}>
                    {on ? 'Your friends and squad can find your tent from your name.' : 'Only you can see your tent.'}
                </span>
            </span>
            <span style={{ width: '44px', height: '24px', boxSizing: 'border-box', borderRadius: '999px', padding: '2px', background: on ? 'var(--secondary)' : '#444', display: 'flex', justifyContent: on ? 'flex-end' : 'flex-start', flexShrink: 0 }}>
                <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: '#fff' }} />
            </span>
        </button>
    );
}
