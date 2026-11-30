import { useEffect, useState } from 'react';
import { Clock, GraduationCap, MapPin, Sun, Waves } from 'lucide-react';
import type { SiteConfig } from '../types';

interface DualCityBannerProps {
  site: SiteConfig;
  onOpenStudy: () => void;
}

function getGreetingByHour(hour: number): string {
  if (hour < 6) return '夜深了，早点休息';
  if (hour < 11) return '早安，开启元气满满的一天';
  if (hour < 14) return '午安，记得好好吃午饭';
  if (hour < 18) return '午后好，忙里偷闲喝口水';
  if (hour < 21) return '晚霞时分，两地同频';
  return '晚安时刻，给家人道声好梦';
}

function formatUtc8Clock(date: Date): { timeText: string; dateText: string; hour: number } {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: 'long',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const pick = (t: string) => parts.find((p) => p.type === t)?.value || '';
  return {
    timeText: `${pick('hour')}:${pick('minute')}:${pick('second')}`,
    dateText: `${pick('month')}${pick('day')} ${pick('weekday')}`,
    hour: Number(pick('hour')) || 12,
  };
}

export function DualCityBanner({ site, onOpenStudy }: DualCityBannerProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const { timeText, dateText, hour } = formatUtc8Clock(now);
  const greeting = getGreetingByHour(hour);

  const targetMs = new Date(site.gaokao.targetDate).getTime();
  const daysLeft = Math.max(0, Math.ceil((targetMs - now.getTime()) / (1000 * 60 * 60 * 24)));

  return (
    <section className="dual-city-banner" aria-label="双城实时同频">
      <div className="dual-city-grid">
        <div className="city-block">
          <span className="city-kicker">
            <Waves size={14} /> {site.cities.dalian.landmark}
          </span>
          <h2 className="city-name">{site.cities.dalian.name}</h2>
          <span className="city-meta">
            <MapPin size={12} style={{ display: 'inline', verticalAlign: '-1px' }} />{' '}
            {site.cities.dalian.members} · {site.gaokao.currentGrade}温暖大本营
          </span>
        </div>

        <div className="city-bridge">
          <span className="bridge-label">
            <Clock size={12} style={{ display: 'inline', verticalAlign: '-2px' }} /> 大连 ↔ 吉隆坡 · 同在 UTC+8
          </span>
          <div className="bridge-clock">{timeText}</div>
          <span className="bridge-label">
            {dateText} · {greeting}
          </span>
        </div>

        <div className="city-block right">
          <span className="city-kicker">
            {site.cities.kl.landmark} <Sun size={14} />
          </span>
          <h2 className="city-name">{site.cities.kl.name}</h2>
          <span className="city-meta">
            {site.cities.kl.members} · 跨越 {site.distanceKm.toLocaleString()} 公里的牵挂
          </span>
        </div>
      </div>

      <div className="banner-bottom">
        <p className="banner-welcome">{site.welcomeNote}</p>
        <button type="button" className="banner-countdown-chip" onClick={onOpenStudy}>
          <GraduationCap size={16} />
          <span>距离 {site.gaokao.targetYear} 高考还有 {daysLeft} 天</span>
        </button>
      </div>
    </section>
  );
}
