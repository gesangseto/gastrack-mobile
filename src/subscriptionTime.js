import {useEffect, useState} from 'react';

export function remainingTime(status, now = Date.now()) {
  if (!status) return '';
  const end = Date.parse(status.end_date);
  const dayWib = time => Math.floor((time + 7 * 3600000) / 86400000);
  if (!(end > now)) return '';
  if (dayWib(end) !== dayWib(now)) return `${Math.ceil((end - now) / 86400000)} hari`;
  const minutes = Math.floor((end - now) / 60000);
  if (!minutes) return 'kurang dari 1 menit';
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours} jam`, minutes % 60 && `${minutes % 60} menit`]
    .filter(Boolean).join(' ');
}

export function useSubscriptionTime(status) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!status?.active) {return;}
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [status]);
  const remaining = status?.active ? remainingTime(status, now) : '';
  return {remaining, expiring: !!remaining && Date.parse(status.end_date) - now <= 7 * 86400000};
}
