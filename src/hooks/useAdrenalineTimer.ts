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
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endTime) return;

    const interval = setInterval(() => setNow(Date.now()), 1000);

    return () => clearInterval(interval);
  }, [endTime]);

  if (!endTime) return null;

  const endDate = endTime instanceof Date ? endTime : endTime.toDate();
  const remaining = Math.max(0, endDate.getTime() - now);
  const hours = Math.floor(remaining / (1000 * 60 * 60));
  const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((remaining % (1000 * 60)) / 1000);
  const urgency_level: AdrenalineData['urgency_level'] = hours < 2
    ? 'high'
    : hours < 24
      ? 'medium'
      : 'low';

  return {
    mission_id: '',
    mission_title: '',
    end_time: endDate,
    time_remaining: remaining,
    hours,
    minutes,
    seconds,
    urgency_level,
    is_expired: remaining === 0
  };
}
