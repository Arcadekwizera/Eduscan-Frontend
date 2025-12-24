/**
 * Checks if an error is authentication-related and formats the error message
 * @param {Error|string} error - The error object or error message
 * @returns {string} - Formatted error message with login prompt if auth-related
 */
export function formatAuthError(error) {
  const errorMessage = error?.message || error || '';
  const lowerMessage = errorMessage.toLowerCase();
  
  // Check if error is authentication-related
  const isAuthError = 
    lowerMessage.includes('authentication') ||
    lowerMessage.includes('unauthorized') ||
    lowerMessage.includes('access token') ||
    lowerMessage.includes('invalid token') ||
    lowerMessage.includes('expired token') ||
    lowerMessage.includes('login required') ||
    lowerMessage.includes('please login') ||
    lowerMessage.includes('please log in');
  
  // If it's already formatted with "please log in", return as is
  if (lowerMessage.includes('please log in and try again')) {
    return errorMessage;
  }
  
  // If it's an auth error, append the login message
  if (isAuthError) {
    return `${errorMessage} Please log in and try again.`;
  }
  
  return errorMessage;
}

