import { useState } from 'react';
import StageList, { type Stage } from './StageList';
import StageSchedule from './StageSchedule';
import ScheduleModal from '../modals/ScheduleModal';
import type { FestivalId } from '../../festivals/calendar';
import { FESTIVALS } from '../../festivals/festivals';

interface WhatsOnTabProps {
    festivalId: FestivalId;
    userData: any;
    showAlert: (msg: string) => void;
    showConfirm: (msg: string, onConfirm: () => void, confirmText?: string, cancelText?: string) => void;
    initialSubTab?: 'programme' | 'schedule';
}

export default function WhatsOnTab({ festivalId, userData, showAlert, showConfirm, initialSubTab = 'programme' }: WhatsOnTabProps) {
    const [selectedStage, setSelectedStage] = useState<Stage | null>(null);
    const [activeSubTab, setActiveSubTab] = useState<'programme' | 'schedule'>(initialSubTab);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#121212', color: 'white' }}>
            <h2 style={{ margin: 0, padding: '14px 16px 0', fontSize: '1.1rem' }}>{FESTIVALS[festivalId].name}</h2>

            <div style={{ display: 'flex', gap: '8px', padding: '16px', borderBottom: '1px solid #333' }}>
                <button 
                    onClick={() => setActiveSubTab('programme')} 
                    className="btn" 
                    style={{ 
                        flex: 1, 
                        background: activeSubTab === 'programme' ? 'var(--primary)' : '#333', 
                        color: activeSubTab === 'programme' ? 'black' : 'white',
                        fontWeight: activeSubTab === 'programme' ? 'bold' : 'normal',
                        padding: '10px'
                    }}>
                    Programme
                </button>
                <button 
                    onClick={() => setActiveSubTab('schedule')} 
                    className="btn" 
                    style={{ 
                        flex: 1, 
                        background: activeSubTab === 'schedule' ? 'var(--primary)' : '#333', 
                        color: activeSubTab === 'schedule' ? 'black' : 'white',
                        fontWeight: activeSubTab === 'schedule' ? 'bold' : 'normal',
                        padding: '10px'
                    }}>
                    My Schedule
                </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
                {activeSubTab === 'schedule' ? (
                    <ScheduleModal 
                        festivalId={festivalId}
                        userData={userData} 
                        showAlert={showAlert} 
                        showConfirm={showConfirm} 
                        inline={true} 
                    />
                ) : selectedStage ? (
                    <StageSchedule 
                        festivalId={festivalId}
                        stage={selectedStage} 
                        userData={userData} 
                        showAlert={showAlert}
                        showConfirm={showConfirm}
                        onBack={() => setSelectedStage(null)} 
                    />
                ) : (
                    <StageList 
                        festivalId={festivalId}
                        userData={userData} 
                        onSelectStage={setSelectedStage} 
                        showAlert={showAlert}
                    />
                )}
            </div>
        </div>
    );
}
