import { Clock, CheckCircle, PlayCircle } from 'lucide-react';
import type { StageStatus } from '../types/stage.types';

interface StageStatusBadgeProps {
  status: StageStatus;
  size?: 'sm' | 'md';
}

const config: Record<StageStatus, { label: string; color: string; Icon: React.ElementType }> = {
  active:   { label: 'En curso',  color: 'bg-green-100 text-green-700 ring-1 ring-green-300',  Icon: PlayCircle },
  upcoming: { label: 'Próxima',   color: 'bg-blue-100 text-blue-700 ring-1 ring-blue-300',     Icon: Clock },
  past:     { label: 'Historial', color: 'bg-gray-100 text-gray-600 ring-1 ring-gray-300',     Icon: CheckCircle },
};

export function StageStatusBadge({ status, size = 'md' }: StageStatusBadgeProps) {
  const { label, color, Icon } = config[status];
  const sizeClasses = size === 'sm'
    ? 'text-xs px-2 py-0.5 gap-1'
    : 'text-sm px-3 py-1 gap-1.5';

  return (
    <span className={`inline-flex items-center rounded-full font-medium ${color} ${sizeClasses}`}>
      {status === 'active' ? (
        <span className="relative flex shrink-0" style={{ width: size === 'sm' ? 8 : 10, height: size === 'sm' ? 8 : 10 }}>
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
          <span className="relative inline-flex rounded-full h-full w-full bg-green-500" />
        </span>
      ) : (
        <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-4 h-4'} />
      )}
      {label}
    </span>
  );
}
