// Utility functions for text handling in chat

export const countCharacters = (text: string): number => {
  return text.length;
};

export const validateMessageLength = (text: string, maxCharacters: number = 600): { isValid: boolean; characterCount: number; message?: string } => {
  const characterCount = countCharacters(text);
  
  if (characterCount > maxCharacters) {
    return {
      isValid: false,
      characterCount,
      message: `Message too long! Please limit to ${maxCharacters} characters. Current: ${characterCount} characters.`
    };
  }
  
  return {
    isValid: true,
    characterCount
  };
};

export const truncateMessage = (text: string, maxCharacters: number = 600): string => {
  if (text.length <= maxCharacters) {
    return text;
  }
  return text.slice(0, maxCharacters) + '...';
};

// ==== Shared limits for Groups and Events ====
// Maximum characters for group names and event titles
export const GROUP_EVENT_NAME_MAX = 20;
// Maximum characters for group and event descriptions
export const GROUP_EVENT_DESC_MAX = 300;

// Generic validator for any labeled text field
export const validateLength = (
  text: string,
  max: number,
  label: string
): { isValid: boolean; characterCount: number; message?: string } => {
  const characterCount = countCharacters(text);
  if (characterCount > max) {
    return {
      isValid: false,
      characterCount,
      message: `${label} too long! Please limit to ${max} characters. Current: ${characterCount}.`
    };
  }
  return { isValid: true, characterCount };
};

// Field-specific helpers for convenience and consistency
export const validateGroupOrEventName = (text: string) =>
  validateLength(text, GROUP_EVENT_NAME_MAX, 'Name');

export const validateGroupOrEventDescription = (text: string) =>
  validateLength(text, GROUP_EVENT_DESC_MAX, 'Description');

export const truncateText = (text: string, max: number): string => {
  if (text.length <= max) return text;
  return text.slice(0, max) + '...';
};
