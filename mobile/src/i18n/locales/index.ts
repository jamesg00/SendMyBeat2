import type { LanguageCode } from '../languages';
import common from './common';
import home from './home';
import prefs from './prefs';
import auth from './auth';
import plans from './plans';
import appSettings from './appSettings';
import tour from './tour';
import ui from './ui';
import studio from './studio';
import analytics from './analytics';
import spotlight from './spotlight';
import pros from './pros';

export type Namespace = Partial<Record<LanguageCode, Record<string, string>>>;

// Every translation namespace. Each file exports { en, es, pt, fr, de, hi, ko, ja }.
export const DICTIONARIES: Record<string, Namespace> = {
  common,
  home,
  prefs,
  auth,
  plans,
  appSettings,
  tour,
  ui,
  studio,
  analytics,
  spotlight,
  pros,
};
