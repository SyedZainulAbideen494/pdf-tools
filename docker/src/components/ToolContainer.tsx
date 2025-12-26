import React, { ReactNode } from 'react';

interface ToolContainerProps {
    title: string;
    description: string;
    children: ReactNode;
}

export const ToolContainer: React.FC<ToolContainerProps> = ({ title, description, children }) => {
    return (
        <div className="space-y-6">
            <div className="space-y-1">
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">{title}</h2>
                <p className="text-slate-500 dark:text-slate-400">{description}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 transition-colors">
                {children}
            </div>
        </div>
    );
};
