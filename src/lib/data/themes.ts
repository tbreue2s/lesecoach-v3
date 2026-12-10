import type { ThemeMeta } from '../types/book';

export const THEMES: readonly ThemeMeta[] = [
  {
    id: 'drachen_zauberer',
    label: 'Zauberer & Drachen',
    icon: '🐉',
    description: 'Magische Abenteuer im Zauberturm mit kleinen Drachen und sprechenden Besen',
  },
  {
    id: 'piraten',
    label: 'Piraten',
    icon: '🏴‍☠️',
    description: 'Schatzkarten, Segelschiffe und geheimnisvolle Inseln',
  },
  {
    id: 'einhorn_prinzessin',
    label: 'Einhorn & Prinzessin',
    icon: '🦄',
    description: 'Verzauberte Gärten, Regenbögen und mutige Freundinnen',
  },
  {
    id: 'weltraum',
    label: 'Weltraum',
    icon: '🚀',
    description: 'Ferne Planeten, kleine Raketen und leuchtende Sterne',
  },
];
