import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, Check } from 'lucide-react';

interface Props {
    toolId: string;
    className?: string;
}

export const EthicalGuidelinesWarning: React.FC<Props> = ({ toolId, className = '' }) => {
    const { t } = useTranslation();
    const [acknowledged, setAcknowledged] = useState(false);

    useEffect(() => {
        const hasAck = sessionStorage.getItem(`ethical_ack_${toolId}`);
        if (hasAck) {
            setAcknowledged(true);
        }
    }, [toolId]);

    const handleAck = () => {
        sessionStorage.setItem(`ethical_ack_${toolId}`, 'true');
        setAcknowledged(true);
    };

    if (acknowledged) return null;

    return (
        <div className={`bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-6 mb-8 animate-in fade-in slide-in-from-top-4 ${className}`}>
            <div className="flex flex-col sm:flex-row items-start gap-4">
                <div className="p-3 bg-amber-100 dark:bg-amber-900/30 rounded-xl shrink-0">
                    <ShieldAlert className="text-amber-600 dark:text-amber-500" size={24} />
                </div>
                <div className="flex-1 space-y-3">
                    <h3 className="text-lg font-bold text-amber-900 dark:text-amber-400">
                        {t('tool_warnings.ethical_title')}
                    </h3>
                    <p className="text-sm text-amber-800 dark:text-amber-300 leading-relaxed font-medium">
                        {t('tool_warnings.ethical_desc')}
                    </p>
                    <button
                        onClick={handleAck}
                        className="mt-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl shadow-lg shadow-amber-600/20 transition-all hover:scale-[1.02] active:scale-95 flex items-center gap-2"
                    >
                        <Check size={16} />
                        {t('tool_warnings.acknowledge')}
                    </button>
                </div>
            </div>
        </div>
    );
};
