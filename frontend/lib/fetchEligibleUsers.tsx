import { getAvatarUrl } from './utils/avatar';

// User type for eligible users
export type User = {
  id: string;
  name: string;
  avatar?: string;
  is_public: boolean;
  email: string;
  first_name: string;
  last_name: string;
  followsYou?: boolean;
  youFollow?: boolean;
};

export const fetchEligibleUsers = async (userId: string): Promise<User[]> => {
  console.log('Fetching eligible users for userId:', userId);

  try {
    // First fetch all potential users
    const usersResponse = await fetch('/api/users'); // Changed this
    const allUsersRaw = await usersResponse.json();
    const allUsers: User[] = allUsersRaw.map((u: any) => ({
      id: u.id,
      name: u.name ?? `${u.first_name} ${u.last_name}`,
      avatar: getAvatarUrl(u.avatar_path),
      is_public: u.isPublic ?? u.is_public,
      email: u.email,
      first_name: u.first_name,
      last_name: u.last_name,
    }));

    console.log('All users fetched:', allUsers.map(u => ({ id: u.id, name: u.name, is_public: u.is_public })));

    const eligibleUsers = await Promise.all(
      allUsers.map(async (user) => {
        if (user.id === userId) return null;

        const [isFollowing, isFollowed] = await Promise.all([
          fetch(`/api/follows/isFollowing?follower=${userId}&followed=${user.id}`)
            .then(res => res.json())
            .then(data => data.isFollowing),
          fetch(`/api/follows/isFollowing?follower=${user.id}&followed=${userId}`)
            .then(res => res.json())
            .then(data => data.isFollowing)
        ]);

        return (isFollowing || isFollowed) 
          ? { ...user, followsYou: isFollowed, youFollow: isFollowing } 
          : null;
      })
    );

    // Removes null users--filtering precaution
    const filteredUsers = eligibleUsers.filter((u): u is User & { followsYou: boolean; youFollow: boolean } => u !== null);

    console.log(
      'Eligible users:',
      filteredUsers.map(u => ({
        id: u.id,
        name: u.name,
        is_public: u.is_public,
      }))
    );

    return filteredUsers;
  } catch (error) {
    console.error("Error fetching eligible users:", error);
    return [];
  }
};