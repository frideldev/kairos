import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Clock, X } from 'lucide-react';
import { AuthContext } from '../contexts/AuthContext';
import { missionService } from '../services/mission.service';
import { progressService } from '../services/progress.service';
import { where } from 'firebase/firestore';
import type { Mission } from '../types/mission.types';

export default function AdrenalineBoxFixed() {
  const authContext = useContext(AuthContext);
  const user = authContext?.userProfile;
  const navigate = useNavigate();
  
  const [urgentMission, setUrgentMission] = useState<Mission | null>(null);
  const [timeLeft, setTimeLeft] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'warning' | 'critical'>('normal');
  const [isVisible, setIsVisible] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    if (user?.id) {
      loadUrgentMission();
      const interval = setInterval(loadUrgentMission, 60000); // Actualizar cada minuto
      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const loadUrgentMission = async () => {
    if (!user?.id) return;

    try {
      // Obtener progreso del usuario
      const progress = await progressService.getAll([
        where('user_id', '==', user.id),
        where('status', '==', 'pending')
      ]);

      if (progress.length === 0) {
        setIsVisible(false);
        return;
      }

      // Obtener misiones activas
      const missionIds = [...new Set(progress.map(p => p.mission_id))];
      const missions = await Promise.all(
        missionIds.map(id => missionService.getById(id))
      );

      const activeMissions = missions.filter((m): m is Mission => {
        if (!m || !m.end_time) return false;
        const endTime = m.end_time.toDate();
        const now = new Date();
        return endTime > now;
      });

      if (activeMissions.length === 0) {
        setIsVisible(false);
        return;
      }

      // Encontrar la misión más urgente
      const sortedByUrgency = activeMissions.sort((a, b) => {
        const timeA = a.end_time.toDate().getTime() - Date.now();
        const timeB = b.end_time.toDate().getTime() - Date.now();
        return timeA - timeB;
      });

      const mostUrgent = sortedByUrgency[0];
      setUrgentMission(mostUrgent);
      setIsVisible(true);
      updateTimeAndUrgency(mostUrgent);
    } catch (error) {
      console.error('Error loading urgent mission:', error);
    }
  };

  const updateTimeAndUrgency = (mission: Mission) => {
    if (!mission.end_time) return;

    const now = new Date();
    const end = mission.end_time.toDate();
    const diff = end.getTime() - now.getTime();

    if (diff <= 0) {
      setTimeLeft('Finalizada');
      setUrgency('normal');
      setIsVisible(false);
      return;
    }

    // Calcular tiempo restante
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    if (hours > 6) {
      setTimeLeft(`${hours}h ${minutes}m`);
      setUrgency('normal');
    } else if (hours >= 1) {
      setTimeLeft(`${hours}h ${minutes}m`);
      setUrgency('warning');
    } else {
      setTimeLeft(`${minutes}m ${seconds}s`);
      setUrgency('critical');
    }
  };

  // Actualizar contador cada segundo si es crítico
  useEffect(() => {
    if (urgentMission && urgency === 'critical') {
      const interval = setInterval(() => {
        updateTimeAndUrgency(urgentMission);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [urgentMission, urgency]);

  const handleClick = () => {
    if (urgentMission) {
      navigate(`/estudiante/misiones/${urgentMission.id}`);
    }
  };

  if (!isVisible || !urgentMission) return null;
  if (isMinimized) {
    return (
      <button
        onClick={() => setIsMinimized(false)}
        className={`
          fixed bottom-6 right-6 z-40
          w-14 h-14 rounded-full shadow-2xl
          flex items-center justify-center
          transition-all duration-300 hover:scale-110
          ${urgency === 'critical' ? 'bg-linear-to-br from-red-500 to-red-600 animate-pulse' :
            urgency === 'warning' ? 'bg-linear-to-br from-orange-500 to-orange-600' :
            'bg-linear-to-br from-blue-500 to-blue-600'}
        `}
      >
        <Flame className="h-7 w-7 text-white" />
      </button>
    );
  }

  return (
    <div
      className={`
        fixed bottom-6 right-6 z-40
        w-80 rounded-xl shadow-2xl overflow-hidden
        transform transition-all duration-300 hover:scale-105
        ${urgency === 'critical' ? 'animate-pulse' : ''}
      `}
    >
      {/* Header */}
      <div
        className={`
          px-4 py-3 text-white
          ${urgency === 'critical' ? 'bg-linear-to-br from-red-500 to-red-600' :
            urgency === 'warning' ? 'bg-linear-to-br from-orange-500 to-orange-600' :
            'bg-linear-to-br from-blue-500 to-blue-600'}
        `}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5" />
            <span className="font-bold text-sm">
              {urgency === 'critical' ? '🔥 ¡URGENTE!' :
               urgency === 'warning' ? '⚠️ Pronto a vencer' :
               '📢 Misión Activa'}
            </span>
          </div>
          <button
            onClick={() => setIsMinimized(true)}
            className="p-1 hover:bg-white/20 rounded transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div
        onClick={handleClick}
        className="bg-white dark:bg-[#141828] p-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
      >
        <h4 className="font-bold text-gray-900 dark:text-gray-100 mb-2 line-clamp-2">
          {urgentMission.title}
        </h4>
        
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <Clock className="h-4 w-4" />
          <span className="font-semibold dark:text-gray-300">
            {timeLeft}
          </span>
          <span className="dark:text-gray-400">restantes</span>
        </div>

        <div className="mt-3 text-xs text-gray-500 dark:text-gray-500">
          Click para ver detalles
        </div>
      </div>
    </div>
  );
}
