import { useEffect, useState } from 'react';
import { Clock, AlertTriangle, Zap } from 'lucide-react';

interface AdrenalineTimerProps {
  endTime: Date;
}

export default function AdrenalineTimer({ endTime }: AdrenalineTimerProps) {
  const [timeLeft, setTimeLeft] = useState<{
    total: number;
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 });

  const [urgencyLevel, setUrgencyLevel] = useState<'normal' | 'warning' | 'critical'>('normal');

  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const end = endTime.getTime();
      const difference = end - now;

      if (difference <= 0) {
        setTimeLeft({ total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({ total: difference, days, hours, minutes, seconds });

      // Calculate urgency level
      const hoursLeft = difference / (1000 * 60 * 60);
      if (hoursLeft <= 1) {
        setUrgencyLevel('critical');
      } else if (hoursLeft <= 6) {
        setUrgencyLevel('warning');
      } else {
        setUrgencyLevel('normal');
      }
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [endTime]);

  if (timeLeft.total <= 0) {
    return (
      <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-6 text-center">
        <Clock className="w-12 h-12 text-gray-500 mx-auto mb-3" />
        <p className="text-gray-400 text-lg font-semibold">Tiempo agotado</p>
      </div>
    );
  }

  const getUrgencyStyles = () => {
    switch (urgencyLevel) {
      case 'critical':
        return {
          container: 'bg-linear-to-br from-red-900/40 to-red-600/40 border-red-500/50 animate-pulse',
          icon: 'text-red-400',
          text: 'text-red-400',
          label: 'text-red-300',
          time: 'text-red-100',
          glow: 'shadow-red-500/50'
        };
      case 'warning':
        return {
          container: 'bg-linear-to-br from-yellow-900/40 to-yellow-600/40 border-yellow-500/50',
          icon: 'text-yellow-400',
          text: 'text-yellow-400',
          label: 'text-yellow-300',
          time: 'text-yellow-100',
          glow: 'shadow-yellow-500/30'
        };
      default:
        return {
          container: 'bg-linear-to-br from-blue-900/40 to-blue-600/40 border-blue-500/50',
          icon: 'text-blue-400',
          text: 'text-blue-400',
          label: 'text-blue-300',
          time: 'text-blue-100',
          glow: 'shadow-blue-500/30'
        };
    }
  };

  const styles = getUrgencyStyles();

  return (
    <div className={`border rounded-xl p-6 shadow-lg ${styles.container} ${styles.glow}`}>
      <div className="flex items-center justify-center gap-3 mb-6">
        {urgencyLevel === 'critical' ? (
          <AlertTriangle className={`w-6 h-6 ${styles.icon} animate-bounce`} />
        ) : urgencyLevel === 'warning' ? (
          <Zap className={`w-6 h-6 ${styles.icon}`} />
        ) : (
          <Clock className={`w-6 h-6 ${styles.icon}`} />
        )}
        <h2 className={`text-xl font-bold ${styles.text}`}>
          {urgencyLevel === 'critical' && '⚠️ ¡TIEMPO CRÍTICO!'}
          {urgencyLevel === 'warning' && '⏰ Tiempo limitado'}
          {urgencyLevel === 'normal' && 'Tiempo restante'}
        </h2>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {/* Days */}
        {timeLeft.days > 0 && (
          <div className="text-center">
            <div className={`text-4xl font-bold mb-2 ${styles.time}`}>
              {timeLeft.days.toString().padStart(2, '0')}
            </div>
            <div className={`text-sm font-medium ${styles.label}`}>
              {timeLeft.days === 1 ? 'Día' : 'Días'}
            </div>
          </div>
        )}

        {/* Hours */}
        <div className="text-center">
          <div className={`text-4xl font-bold mb-2 ${styles.time}`}>
            {timeLeft.hours.toString().padStart(2, '0')}
          </div>
          <div className={`text-sm font-medium ${styles.label}`}>
            {timeLeft.hours === 1 ? 'Hora' : 'Horas'}
          </div>
        </div>

        {/* Minutes */}
        <div className="text-center">
          <div className={`text-4xl font-bold mb-2 ${styles.time}`}>
            {timeLeft.minutes.toString().padStart(2, '0')}
          </div>
          <div className={`text-sm font-medium ${styles.label}`}>
            {timeLeft.minutes === 1 ? 'Minuto' : 'Minutos'}
          </div>
        </div>

        {/* Seconds */}
        <div className="text-center">
          <div className={`text-4xl font-bold mb-2 ${styles.time} ${
            urgencyLevel === 'critical' ? 'animate-pulse' : ''
          }`}>
            {timeLeft.seconds.toString().padStart(2, '0')}
          </div>
          <div className={`text-sm font-medium ${styles.label}`}>
            {timeLeft.seconds === 1 ? 'Segundo' : 'Segundos'}
          </div>
        </div>
      </div>

      {urgencyLevel === 'critical' && (
        <div className="mt-6 text-center">
          <p className="text-red-300 font-semibold text-lg animate-pulse">
            ¡Date prisa! El tiempo se está agotando
          </p>
        </div>
      )}

      {urgencyLevel === 'warning' && (
        <div className="mt-6 text-center">
          <p className="text-yellow-300 font-medium">
            Completa las tareas pronto para maximizar tu XP
          </p>
        </div>
      )}
    </div>
  );
}
