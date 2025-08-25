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
