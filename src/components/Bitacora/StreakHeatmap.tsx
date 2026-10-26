import React from 'react';
import type { StreakActivityEntry } from '../../types/user.types';

interface Props {
  activityLog: StreakActivityEntry[];
  days?: number;
}

function toDateStr(d: Date): string {
  const year  = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day   = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const StreakHeatmap: React.FC<Props> = ({ activityLog, days = 14 }) => {
  const logMap = new Map(activityLog.map(e => [e.date, e]));

  const dayList: string[] = [];
  const todayDate = new Date();
  const todayStr = toDateStr(todayDate);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - i);
    dayList.push(toDateStr(d));
  }

  const getColor = (date: string): string => {
    const entry = logMap.get(date);
    if (!entry) return 'bg-gray-100';
    if (entry.shield_used) return 'bg-yellow-400';
    if (entry.justified) return 'bg-blue-300';
    return 'bg-green-500';
  };

  const getTooltip = (date: string): string => {
    const entry = logMap.get(date);
    if (!entry) return `${date} — sin actividad`;
    const triggers = entry.triggers.join(', ');
    const extra = entry.shield_used ? ' (escudo)' : entry.justified ? ' (justificada)' : '';
    return `${date} — ${triggers}${extra}`;
  };

  const getDayLabel = (dateStr: string): string =>
    // Add T00:00:00 so the string is parsed as LOCAL midnight, not UTC midnight
    new Date(dateStr + 'T00:00:00').toLocaleDateString('es', { weekday: 'narrow' });

  return (
    <div className="flex gap-1 items-end">
      {dayList.map(date => (
        <div key={date} className="flex flex-col items-center gap-0.5">
          <div
            title={getTooltip(date)}
            className={[
              'w-5 h-5 rounded-sm transition-colors',
              getColor(date),
              date === todayStr ? 'ring-2 ring-offset-1 ring-gray-500' : ''
            ].join(' ')}
          />
          {days <= 14 && (
            <span className="text-[9px] text-gray-400 leading-none">
              {getDayLabel(date)}
            </span>
          )}
        </div>
      ))}
    </div>
  );
};

export default StreakHeatmap;
