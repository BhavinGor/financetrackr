import React from 'react';
import { Modal } from '../../../components/ui/Modal';
import { FileText, ScanSearch, Sparkles, CheckCircle2 } from 'lucide-react';

interface LoadingStepProps {
    icon: React.ReactNode;
    label: string;
    isActive: boolean;
    isCompleted: boolean;
}

const LoadingStep = ({ icon, label, isActive, isCompleted }: LoadingStepProps) => {
    return (
        <div className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${isActive ? 'bg-[var(--ground)]' : 'opacity-60'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isCompleted ? 'bg-[var(--data)] text-white' :
                isActive ? 'bg-[var(--ink)] text-white' :
                    'bg-[var(--raised)] text-[var(--muted)]'
                }`}>
                {isCompleted ? <CheckCircle2 size={16} /> : icon}
            </div>
            <span className={`font-medium ${isActive ? 'text-[var(--text)]' : 'text-[var(--muted)]'}`}>{label}</span>
            {isActive && <div className="ml-auto w-4 h-4 border-2 border-[var(--ink)] border-t-transparent rounded-full animate-spin" />}
        </div>
    );
};

interface PdfLoadingModalProps {
    isOpen: boolean;
    stage: 'uploading' | 'parsing' | 'ai_analysis' | 'complete';
}

export const PdfLoadingModal = ({ isOpen, stage }: PdfLoadingModalProps) => {
    return (
        <Modal isOpen={isOpen} onClose={() => { }} title="Processing document" size="sm">
            <div className="space-y-4 py-4">
                <LoadingStep
                    icon={<FileText size={16} />}
                    label="Uploading PDF"
                    isActive={stage === 'uploading'}
                    isCompleted={stage !== 'uploading'}
                />
                <LoadingStep
                    icon={<ScanSearch size={16} />}
                    label="Reading transactions"
                    isActive={stage === 'parsing'}
                    isCompleted={stage === 'ai_analysis' || stage === 'complete'}
                />
                <LoadingStep
                    icon={<Sparkles size={16} />}
                    label="Understanding with AI"
                    isActive={stage === 'ai_analysis'}
                    isCompleted={stage === 'complete'}
                />
            </div>
            <p className="text-center text-[13px] text-[var(--muted)] mt-4">This usually takes 10 to 20 seconds.</p>
        </Modal>
    );
};
