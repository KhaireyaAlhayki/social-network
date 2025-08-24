import { useEffect, useState, useCallback } from 'react';

export type DashboardTab = 'home' | 'profile' | 'people' | 'groups' | 'user_profile';

export function useDashboardNav() {
  const [selectedPage, setSelectedPage] = useState<DashboardTab>('home');

  // Helper to map current location to tab
  const deriveFromPath = useCallback((): DashboardTab => {
    if (typeof window === 'undefined') return 'home';
    const parts = window.location.pathname.split('/').filter(Boolean);
    const base = parts[0];
    const sub = parts[1];
    if (base !== 'dashboard') return 'home';
    if (!sub) return 'home';
    if (sub === 'people' || sub === 'groups' || sub === 'profile') return sub as DashboardTab;
    return 'home';
  }, []);

  // Initialize from URL and attach popstate to support back/forward without remount
  useEffect(() => {
    setSelectedPage(deriveFromPath());
    const onPop = () => setSelectedPage(deriveFromPath());
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', onPop);
      return () => window.removeEventListener('popstate', onPop);
    }
  }, [deriveFromPath]);

  // Navigation helpers now push to subpaths
  const pushState = (path: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
    }
  };

  const goHome = useCallback(() => { setSelectedPage('home'); pushState('/dashboard'); }, []);
  const goPeople = useCallback(() => { setSelectedPage('people'); pushState('/dashboard/people'); }, []);
  const goGroups = useCallback(() => { setSelectedPage('groups'); pushState('/dashboard/groups'); }, []);
  const goProfile = useCallback(() => { setSelectedPage('profile'); pushState('/dashboard/profile'); }, []);

  return { selectedPage, setSelectedPage, goHome, goPeople, goGroups, goProfile };
}

