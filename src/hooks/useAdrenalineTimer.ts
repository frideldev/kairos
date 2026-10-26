import { useState, useEffect } from 'react';
import type { Timestamp } from 'firebase/firestore';

export interface AdrenalineData {
  mission_id: string;
  mission_title: string;
  end_time: Date;
  time_remaining: number; // milliseconds
  hours: number;
  minutes: number;
  seconds: number;
  urgency_level: 'high' | 'medium' | 'low';
  is_expired: boolean;
}

export function useAdrenalineTimer(endTime: Date | Timestamp | null | undefined): AdrenalineData | null {
  const [timeData, setTimeData] = useState<AdrenalineData | null>(null);

  useEffect(() => {
    if (!endTime) {
      setTimeData(null);
      return;
    }

    const endDate = endTime instanceof Date ? endTime : endTime.toDate();

    const calculateTimeRemaining = () => {
      const now = new Date().getTime();
      const end = endDate.getTime();
      const remaining = end - now;

      if (remaining <= 0) {
        return {
          time_remaining: 0,
          hours: 0,
          minutes: 0,
          seconds: 0,
          urgency_level: 'high' as const,
          is_expired: true
        };
      }

      const hours = Math.floor(remaining / (1000 * 60 * 60));
      const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((remaining % (1000 * 60)) / 1000);

      let urgency_level: 'high' | 'medium' | 'low';
      if (hours < 2) {
        urgency_level = 'high';
      } else if (hours < 24) {
        urgency_level = 'medium';
      } else {
        urgency_level = 'low';
      }

      return {
        time_remaining: remaining,
        hours,
        minutes,
        seconds,
        urgency_level,
        is_expired: false
      };
    };

    const updateTimer = () => {
      const timeInfo = calculateTimeRemaining();
      setTimeData({
        mission_id: '',
        mission_title: '',
        end_time: endDate,
        ...timeInfo
      });
    };

    // Update immediately
    updateTimer();

    // Update every second
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [endTime]);

  return timeData;
}
