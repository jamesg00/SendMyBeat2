import type { Namespace } from './index';

// Namespace "ui": shared components. English is the source.
const ui: Namespace = {
  en: {
    working: 'Working…',
    timeLeft: '~{time} left',
    timeElapsed: '{time} elapsed',
    keep: 'Keep',
    close: 'Close',
  },
  es: {
    working: 'Trabajando…',
    timeLeft: '~{time} restante',
    timeElapsed: '{time} transcurrido',
    keep: 'Conservar',
    close: 'Cerrar',
  },
  pt: {
    working: 'Processando…',
    timeLeft: '~{time} restante',
    timeElapsed: '{time} decorrido',
    keep: 'Manter',
    close: 'Fechar',
  },
  fr: {
    working: 'En cours…',
    timeLeft: '~{time} restant',
    timeElapsed: '{time} écoulé',
    keep: 'Garder',
    close: 'Fermer',
  },
  de: {
    working: 'Läuft…',
    timeLeft: 'noch ~{time}',
    timeElapsed: '{time} vergangen',
    keep: 'Behalten',
    close: 'Schließen',
  },
  hi: {
    working: 'काम चल रहा है…',
    timeLeft: '~{time} बाकी',
    timeElapsed: '{time} बीत गए',
    keep: 'रखें',
    close: 'बंद करें',
  },
  ko: {
    working: '작업 중…',
    timeLeft: '~{time} 남음',
    timeElapsed: '{time} 경과',
    keep: '유지',
    close: '닫기',
  },
  ja: {
    working: '処理中…',
    timeLeft: '残り約{time}',
    timeElapsed: '{time} 経過',
    keep: '残す',
    close: '閉じる',
  },
};

export default ui;
