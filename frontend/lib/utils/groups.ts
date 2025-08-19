// Utility functions for Groups feature

// Build full URL for avatar_path values that come from the backend static directory
export const getAvatarUrl = (avatarPath?: string | null) => {
  if (!avatarPath) return undefined;
  if (avatarPath.startsWith("/static/")) return `http://localhost:8080${avatarPath}`;
  return avatarPath;
};

// Check if an event is in the past (with a 1-hour buffer)
export const isEventPast = (dateString: string) => {
  const eventDate = new Date(dateString);
  const now = new Date();
  const oneHourInMs = 1 * 60 * 60 * 1000; // 1 hour
  return eventDate.getTime() + oneHourInMs < now.getTime();
};

// Format event date for display
export const formatEventDate = (dateString: string) => {
  const date = new Date(dateString);
  const formattedDate = date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const formattedTime = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return { date: formattedDate, time: formattedTime };
};
