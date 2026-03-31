import React from 'react';
import { Heart, Coffee, DollarSign, ExternalLink, Sparkles, Code2, Users2, ShieldCheck, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ShareButtons } from '../ShareButtons';

export const DonateTool: React.FC = () => {
    const { t } = useTranslation();

    const donationPlatforms = [
        {
            id: 'paypal',
            name: t('support.paypal'),
            icon: DollarSign,
            gradient: 'from-[#003087] to-[#0070ba]',
            text: 'text-white',
            link: 'https://paypal.me/yourusername',
            desc: t('support.platforms.paypal_desc')
        },
        {
            id: 'coffee',
            name: t('support.coffee'),
            icon: Coffee,
            gradient: 'from-[#FFDD00] to-[#FFBE00]',
            text: 'text-black',
            link: 'https://buymeacoffee.com/yourusername',
            desc: t('support.platforms.coffee_desc')
        },
        {
            id: 'venmo',
            name: t('support.venmo'),
            icon: DollarSign,
            gradient: 'from-[#3d95ce] to-[#008CFF]',
            text: 'text-white',
            link: 'https://venmo.com/yourusername',
            desc: t('support.platforms.venmo_desc')
        },
        {
            id: 'patreon',
            name: t('support.patreon'),
            icon: Heart,
            gradient: 'from-[#FF424D] to-[#E6461A]',
            text: 'text-white',
            link: 'https://patreon.com/yourusername',
            desc: t('support.platforms.patreon_desc')
        }
    ];

    return (
        <div className="max-w-6xl mx-auto px-4 py-12">
            <div className="text-center mb-16">
                <div className="inline-flex items-center justify-center p-3 bg-rose-50 dark:bg-rose-900/20 rounded-2xl mb-6 ring-8 ring-rose-50/50 dark:ring-rose-900/10">
                    <Heart size={40} className="text-rose-500 fill-rose-500 animate-pulse" />
                </div>
                <h1 className="text-4xl md:text-5xl font-black text-slate-800 dark:text-white mb-4 tracking-tight">
                    {t('support.title')}
                </h1>
                <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                    {t('support.subtitle')}
                </p>

                <div className="flex justify-center -mt-2 mt-6">
                    <ShareButtons title={`${t("Support Us")} | CraniumIT - PDF Tools`} />
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                {/* Left Side: Mission & Stats */}
                <div className="lg:col-span-5 space-y-8">
                    <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-12 opacity-10 scale-150 rotate-12 group-hover:scale-175 transition-transform duration-700">
                            <Sparkles size={160} />
                        </div>

                        <div className="relative z-10">
                            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
                                <ShieldCheck />
                                {t('support.mission')}
                            </h2>
                            <p className="text-indigo-50 text-lg leading-relaxed mb-8 opacity-90">
                                {t('support.desc')}
                            </p>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10">
                                    <div className="font-black text-2xl">100%</div>
                                    <div className="text-xs font-bold uppercase tracking-wider opacity-60">{t('support.private')}</div>
                                </div>
                                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10">
                                    <div className="font-black text-2xl">{t('support.open')}</div>
                                    <div className="text-xs font-bold uppercase tracking-wider opacity-60">{t('support.source')}</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
                        <h3 className="text-xl font-black text-slate-800 dark:text-white mb-6 flex items-center gap-3">
                            <Zap className="text-amber-500" />
                            {t('support.matters.title')}
                        </h3>
                        <ul className="space-y-5">
                            {[
                                { icon: Code2, text: t('support.matters.dev'), color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
                                { icon: Zap, text: t('support.matters.tools'), color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
                                { icon: Users2, text: t('support.matters.access'), color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' },
                            ].map((item, idx) => (
                                <li key={idx} className="flex items-start gap-4">
                                    <div className={`mt-1 p-2 rounded-lg ${item.color}`}>
                                        <item.icon size={16} />
                                    </div>
                                    <span className="text-slate-600 dark:text-slate-400 font-medium leading-tight pt-1">
                                        {item.text}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Right Side: Donation Cards */}
                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {donationPlatforms.map((platform) => (
                        <a
                            key={platform.id}
                            href={platform.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group relative flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-800 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 overflow-hidden"
                        >
                            {/* Hover Gradient Overlay */}
                            <div className={`absolute inset-0 bg-gradient-to-br ${platform.gradient} opacity-0 group-hover:opacity-5 transition-opacity duration-300`} />

                            <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${platform.gradient} ${platform.text} flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300 mb-6`}>
                                <platform.icon size={32} />
                            </div>

                            <h3 className="text-xl font-black text-slate-800 dark:text-white mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                {platform.name}
                            </h3>

                            <p className="text-center text-sm text-slate-500 dark:text-slate-400 mb-6 px-4">
                                {platform.desc}
                            </p>

                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-indigo-500 group-hover:gap-4 transition-all transition-colors">
                                {t('support.now')} <ExternalLink size={14} />
                            </div>
                        </a>
                    ))}

                    <div className="sm:col-span-2 mt-4 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-700 text-center">
                        <p className="text-sm font-bold text-slate-400 dark:text-slate-500 italic">
                            {t('support.quote')}
                        </p>
                    </div>
                </div>
            </div>

            <div className="mt-20 text-center">
                <h2 className="text-2xl font-black text-slate-800 dark:text-white mb-2">
                    {t('support.thank_you')}
                </h2>
                <div className="w-16 h-1 bg-rose-500 mx-auto rounded-full mt-4" />
            </div>
        </div>
    );
};
