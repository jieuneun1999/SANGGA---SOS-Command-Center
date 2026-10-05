/** Details are reviewed before the app starts the durable submission flow. */
export function screenAfterDetailsContinue(): 'review' {
  return 'review';
}

export type AppScreen = 'home' | 'category' | 'details' | 'review' | 'result' | 'progress' | 'reports' | 'status';

const BACK_DESTINATIONS: Record<AppScreen, AppScreen> = {
  home: 'home',
  category: 'home',
  details: 'category',
  review: 'details',
  result: 'home',
  progress: 'home',
  reports: 'home',
  status: 'home',
};

export function screenAfterBack(screen: AppScreen): AppScreen {
  return BACK_DESTINATIONS[screen];
}
