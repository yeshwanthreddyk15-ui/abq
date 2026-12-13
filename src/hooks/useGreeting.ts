import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import {
  formatClockTime,
  formatDisplayDate,
  getGreetingForHour,
  getRestaurantOpenStatus,
} from '../utils';

export interface GreetingInfo {
  greeting: string;
  dateLabel: string;
  clockLabel: string;
  liveHoursStatus: string;
}

/**
 * Provides the real-time time-of-day greeting, formatted date, clock, and live open status.
 */
export function useGreeting(): GreetingInfo {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const syncClock = () => setNow(new Date());
    const timer = setInterval(syncClock, 15000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        syncClock();
      }
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  return useMemo(
    () => ({
      greeting: getGreetingForHour(now.getHours()),
      dateLabel: formatDisplayDate(now),
      clockLabel: formatClockTime(now),
      liveHoursStatus: getRestaurantOpenStatus(now),
    }),
    [now],
  );
}
