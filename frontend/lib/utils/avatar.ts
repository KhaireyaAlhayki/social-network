// Centralized avatar URL utility
export const getAvatarUrl = (avatarPath?: string | null): string | undefined => {
    if (!avatarPath) return undefined;
    if (avatarPath.startsWith('/static/uploads/')) {
      return `http://localhost:8080${avatarPath}`;
    }
    return avatarPath;
  };