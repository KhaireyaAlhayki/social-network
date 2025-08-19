import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

interface UseGroupUrlHandlerArgs {
  userGroups: Array<{ id: string }>;
  setSelectedGroupId: (id: string | null) => void;
  setSelectedPage: (tab: 'home' | 'profile' | 'people' | 'groups' | 'user_profile') => void;
}

export function useGroupUrlHandler({ userGroups, setSelectedGroupId, setSelectedPage }: UseGroupUrlHandlerArgs) {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const viewParam = searchParams.get('view');
    const groupParam = searchParams.get('id');

    if (viewParam === 'group' && groupParam) {
      setSelectedPage('groups');
      setSelectedGroupId(groupParam);
      router.replace('/dashboard');
    } else {
      const oldGroupParam = searchParams.get('group');
      if (oldGroupParam && userGroups.length > 0) {
        const groupExists = userGroups.find((g) => g.id === oldGroupParam);
        if (groupExists) {
          setSelectedPage('groups');
          setSelectedGroupId(oldGroupParam);
          router.replace('/dashboard');
        }
      }
    }
  }, [searchParams, userGroups, router, setSelectedGroupId, setSelectedPage]);
}
