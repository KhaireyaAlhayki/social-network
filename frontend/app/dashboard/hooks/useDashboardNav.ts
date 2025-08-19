import { useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

export type DashboardTab = 'home' | 'profile' | 'people' | 'groups' | 'user_profile';

export function useDashboardNav() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedPage, setSelectedPage] = useState<DashboardTab>('home');

  // Initialize from URL and keep URL in sync
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'groups' || tab === 'people' || tab === 'profile' || tab === 'home') {
      setSelectedPage(tab as DashboardTab);
    } else {
      setSelectedPage('home');
      if (!tab) router.replace('/dashboard?tab=home');
    }
  }, [searchParams, router]);

  // Handle browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const urlParams = new URLSearchParams(window.location.search);
      const tab = urlParams.get('tab');
      if (tab === 'groups' || tab === 'people' || tab === 'profile' || tab === 'home') {
        setSelectedPage(tab as DashboardTab);
      } else {
        setSelectedPage('home');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const goHome = useCallback(() => { setSelectedPage('home'); router.push('/dashboard?tab=home'); }, [router]);
  const goPeople = useCallback(() => { setSelectedPage('people'); router.push('/dashboard?tab=people'); }, [router]);
  const goGroups = useCallback(() => { setSelectedPage('groups'); router.push('/dashboard?tab=groups'); }, [router]);
  const goProfile = useCallback(() => { setSelectedPage('profile'); router.push('/dashboard?tab=profile'); }, [router]);

  return { selectedPage, setSelectedPage, goHome, goPeople, goGroups, goProfile };
}
