import React from 'react';

const StatCard = ({ title, value, icon: Icon, color = 'brand', subtitle }) => {
  const colorMap = {
    brand: {
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-600 dark:text-emerald-400',
      border: 'border border-emerald-500/20',
    },
    emerald: {
      bg: 'bg-emerald-500/10',
      text: 'text-emerald-600 dark:text-emerald-400',
      border: 'border border-emerald-500/20',
    },
    blue: {
      bg: 'bg-blue-500/10',
      text: 'text-blue-600 dark:text-blue-400',
      border: 'border border-blue-500/20',
    },
    amber: {
      bg: 'bg-amber-500/10',
      text: 'text-amber-600 dark:text-amber-400',
      border: 'border border-amber-500/20',
    },
    purple: {
      bg: 'bg-indigo-500/10',
      text: 'text-indigo-600 dark:text-indigo-400',
      border: 'border border-indigo-500/20',
    },
    indigo: {
      bg: 'bg-indigo-500/10',
      text: 'text-indigo-600 dark:text-indigo-400',
      border: 'border border-indigo-500/20',
    },
    rose: {
      bg: 'bg-rose-500/10',
      text: 'text-rose-600 dark:text-rose-400',
      border: 'border border-rose-500/20',
    },
  };

  const scheme = colorMap[color] || colorMap.brand;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs dark:shadow-lg transition hover:border-slate-300 dark:hover:border-slate-700 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
          {title}
        </span>
        <div className={`p-2 sm:p-2.5 rounded-xl flex-shrink-0 ${scheme.bg} ${scheme.text} ${scheme.border}`}>
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
      </div>
      <div className="mt-2.5 sm:mt-3">
        <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
          {value}
        </div>
        {subtitle && (
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
