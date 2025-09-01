/**
 * Utility functions for handling usernames in URLs
 */

/**
 * Generates a URL-friendly username from first and last names
 * @param firstName - User's first name
 * @param lastName - User's last name
 * @returns A URL-friendly username (e.g., "john-doe")
 */
export function generateUsername(firstName: string, lastName: string): string {
  // Convert to lowercase and replace any non-alphanumeric characters with hyphens
  const cleanFirstName = firstName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanLastName = lastName.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${cleanFirstName}-${cleanLastName}`;
}

/**
 * Generates a username from a user object
 * @param user - User object with first_name and last_name properties
 * @returns A URL-friendly username
 */
export function generateUsernameFromUser(user: { first_name: string; last_name: string }): string {
  return generateUsername(user.first_name, user.last_name);
}

/**
 * Creates a mapping of usernames to user IDs for reverse lookup
 * Handles potential conflicts by adding unique identifiers
 * @param users - Array of users
 * @returns Object mapping usernames to user IDs
 */
export function createUsernameToIdMap(users: Array<{ id: string; first_name: string; last_name: string }>): Record<string, string> {
  const usernameMap: Record<string, string> = {};
  const usernameCounts: Record<string, number> = {};
  
  users.forEach(user => {
    let username = generateUsernameFromUser(user);
    
    // If username already exists, add a number suffix
    if (usernameMap[username]) {
      usernameCounts[username] = (usernameCounts[username] || 1) + 1;
      username = `${username}-${usernameCounts[username]}`;
    } else {
      usernameCounts[username] = 1;
    }
    
    usernameMap[username] = user.id;
  });
  
  return usernameMap;
}

/**
 * Gets a user ID from a username using the provided mapping
 * @param username - The username to look up
 * @param usernameMap - The mapping of usernames to user IDs
 * @returns The user ID if found, undefined otherwise
 */
export function getUserIdFromUsername(username: string, usernameMap: Record<string, string>): string | undefined {
  return usernameMap[username];
}
