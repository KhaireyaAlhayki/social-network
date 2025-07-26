// User type for eligible users
export type User = {
  id: string;
  name: string;
  avatar?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  is_public?: boolean;
};

export const fetchEligibleUsers = async (userId: string): Promise<User[]> => {
  try {
    // First fetch all potential users
    const usersResponse = await fetch(`/api/users?currentUser=${userId}`);
    const allUsersRaw = await usersResponse.json();
    const allUsers: User[] = allUsersRaw.map((u: any) => ({
      id: u.id,
      name: u.name ?? `${u.first_name} ${u.last_name}`,
      avatar: u.avatar_path,
      is_public: u.isPublic ?? u.is_public,
      email: u.email,
      first_name: u.first_name,
      last_name: u.last_name,
    }));

    console.log('All users fetched:', allUsers.map(u => ({ id: u.id, name: u.name, is_public: u.is_public })));

    // Filter based on your WebSocket rules
    const eligibleUsers = await Promise.all(
      allUsers.map(async (user) => {
        if (user.id === userId) return null;

        // Public users are always eligible
        if (user.is_public) return user;

        // Check follow relationships
        const [isFollowing, isFollowed] = await Promise.all([
          fetch(`/api/follows/isFollowing?follower=${userId}&followed=${user.id}`)
            .then(res => res.json())
            .then(data => data.isFollowing),
          fetch(`/api/follows/isFollowing?follower=${user.id}&followed=${userId}`)
            .then(res => res.json())
            .then(data => data.isFollowing)
        ]);

        // Eligible if either follows the other (matches your WebSocket logic)
        return (isFollowing || isFollowed) 
          ? { ...user, followsYou: isFollowed, youFollow: isFollowing } 
          : null;
      })
    );

    console.log(
      'Eligible users:',
      eligibleUsers.filter((u): u is User => Boolean(u)).map(u => ({
        id: u.id,
        name: u.name,
        is_public: u.is_public,
      }))
    );

    return eligibleUsers.filter(Boolean) as User[];
  } catch (error) {
    console.error("Error fetching eligible users:", error);
    return [];
  }
};
