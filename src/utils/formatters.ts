/**
 * Returns a friendly time-of-day greeting for the given 24-hour clock hour.
 */
export function getGreetingForHour(hour: number): string {
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

/**
 * Formats a Date into a concise 12-hour clock label (e.g. "05:30 PM").
 */
export function formatClockTime(date: Date): string {
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hour12 = String(rawHours % 12 || 12).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hour12}:${minutes} ${period}`;
}

/**
 * Computes live restaurant open/closed status for the 11:30 AM - 11:30 PM service window.
 */
export function getRestaurantOpenStatus(date: Date): string {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const openMinutes = 11 * 60 + 30;
  const closeMinutes = 23 * 60 + 30;
  if (minutes < openMinutes) {
    return 'Opens Today at 11:30 AM';
  }
  if (minutes < closeMinutes) {
    return 'Open Now • Until 11:30 PM';
  }
  return 'Closed Now • Opens 11:30 AM';
}

/**
 * Formats a Date into a concise readable header label (e.g. "Thu, Dec 10").
 */
export function formatDisplayDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}
