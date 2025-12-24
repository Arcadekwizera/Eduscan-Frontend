import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

const getBaseURL = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  
  if (__DEV__) {
    if (Platform.OS === 'ios') {
      return 'http://localhost:4000';
    }
    
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:4000';
    }
    
    return 'http://localhost:4000';
    return 'http://localhost:4000';
  }
  
  return 'https://eduscan-backend-fl27.onrender.com';
};

const DEFAULT_BASE_URL = getBaseURL();

if (__DEV__) {
  console.log('API URL:', DEFAULT_BASE_URL);
  console.log('Platform:', Platform.OS);
  console.log('Using LOCAL backend for development');
}

let authToken = null;

export function setAuthToken(token) {
  authToken = token;
}

export function getAuthToken() {
  return authToken;
}

async function request(path, options = {}) {
  const url = `${DEFAULT_BASE_URL}${path}`;
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let body = options.body;
  if (body && typeof body !== 'string') {
    body = JSON.stringify(body);
  }

  const config = {
    ...options,
    headers,
    body,
  };

  if (__DEV__) {
    console.log(`[API] ${options.method || 'GET'} ${url}`);
    if (body && options.method !== 'GET') {
      try {
        const bodyObj = typeof body === 'string' ? JSON.parse(body) : body;
        console.log(`[API] Body:`, bodyObj);
      } catch (e) {
        console.log(`[API] Body:`, body);
      }
    }
  }

  try {
    const response = await fetch(url, config);
    
    // Check content type before parsing
    const contentType = response.headers.get('content-type');
    let data;
    
    if (contentType && contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch (jsonError) {
        // If JSON parsing fails, try to get text response
        const text = await response.text();
        console.error('JSON parse error. Response text:', text.substring(0, 200));
        throw new Error(`Invalid JSON response: ${text.substring(0, 100)}`);
      }
    } else {
      // Non-JSON response (likely an error)
      const text = await response.text();
      console.error('Non-JSON response:', text.substring(0, 200));
      throw new Error(text || `Request failed with status ${response.status}`);
    }

    if (!response.ok) {
      if (response.status === 401) {
        authToken = null;
        throw new Error('Authentication failed. Please log in and try again.');
      }
      const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
      // Check if error is authentication-related
      if (errorMsg.toLowerCase().includes('authentication') || 
          errorMsg.toLowerCase().includes('unauthorized') ||
          errorMsg.toLowerCase().includes('access token') ||
          errorMsg.toLowerCase().includes('invalid token') ||
          errorMsg.toLowerCase().includes('expired token') ||
          errorMsg.toLowerCase().includes('login required')) {
        throw new Error(`${errorMsg} Please log in and try again.`);
      }
      throw new Error(errorMsg);
    }

    return data;
  } catch (error) {
    if (error.message.includes('Network request failed') || error.message.includes('Failed to fetch')) {
      throw new Error(`Can't connect to backend at ${DEFAULT_BASE_URL}. Is it running?`);
    }
    throw error;
  }
}

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (userData) => request('/auth/register', { method: 'POST', body: userData }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  verifyToken: () => request('/auth/verify'),
  deleteAccount: () => request('/auth/account', { method: 'DELETE' }),
  
  getNotes: () => request('/notes'),
  getNote: (id) => request(`/notes/${id}`),
  createNote: (note) => request('/notes', { method: 'POST', body: note }),
  updateNote: (id, note) => request(`/notes/${id}`, { method: 'PUT', body: note }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
  
  getQuestions: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.subject) params.append('subject', filters.subject);
    if (filters.grade) params.append('grade', filters.grade);
    if (filters.unanswered) params.append('unanswered', 'true');
    if (filters.search) params.append('search', filters.search);
    if (filters.sort) params.append('sort', filters.sort);
    const query = params.toString();
    return request(`/questions${query ? `?${query}` : ''}`);
  },
  getQuestion: (id) => request(`/questions/${id}`),
  createQuestion: (question) => request('/questions', { method: 'POST', body: question }),
  deleteQuestion: (id) => request(`/questions/${id}`, { method: 'DELETE' }),
  addAnswer: (questionId, answer) => request(`/questions/${questionId}/answers`, { method: 'POST', body: answer }),
  voteAnswer: (questionId, answerId, voteType) => request(`/questions/${questionId}/answers/${answerId}/vote`, { method: 'POST', body: { voteType } }),
  thankAnswer: (questionId, answerId) => request(`/questions/${questionId}/answers/${answerId}/thank`, { method: 'POST' }),
  markBestAnswer: (questionId, answerId) => request(`/questions/${questionId}/answers/${answerId}/best`, { method: 'POST' }),
  addComment: (questionId, answerId, comment) => request(`/questions/${questionId}/answers/${answerId}/comments`, { method: 'POST', body: comment }),
  getComments: (questionId, answerId) => request(`/questions/${questionId}/answers/${answerId}/comments`),
  reportQuestion: (questionId, reason) => request(`/questions/${questionId}/report`, { method: 'POST', body: { reason } }),
  reportAnswer: (questionId, answerId, reason) => request(`/questions/${questionId}/answers/${answerId}/report`, { method: 'POST', body: { reason } }),
  saveAnswer: (questionId, answerId) => request(`/questions/${questionId}/answers/${answerId}/save`, { method: 'POST' }),
  unsaveAnswer: (questionId, answerId) => request(`/questions/${questionId}/answers/${answerId}/save`, { method: 'DELETE' }),
  getSavedAnswers: () => request('/profile/saved-answers'),
  
  getProfile: () => request('/profile'),
  getProfileById: (userId) => request(`/profile/${userId}`),
  updateProfile: (profileData) => request('/profile', { method: 'PUT', body: profileData }),
  followUser: (userId) => request(`/profile/${userId}/follow`, { method: 'POST' }),
  unfollowUser: (userId) => request(`/profile/${userId}/follow`, { method: 'DELETE' }),
  
  getNotifications: () => request('/notifications'),
  markNotificationAsRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
  
  getMessages: () => request('/messages'),
  sendMessage: (message) => request('/messages', { method: 'POST', body: { message } }),
  
  getBrowsingHistory: () => request('/browsing-history'),
  
  getBlockedUsers: () => request('/blocked-users'),
  blockUser: (userId) => request('/blocked-users', { method: 'POST', body: { userId } }),
  unblockUser: (userId) => request(`/blocked-users/${userId}`, { method: 'DELETE' }),
  
  getSettings: () => request('/settings'),
  updateSettings: (settings) => request('/settings', { method: 'PUT', body: settings }),
  
  chat: async (message, imageUri = null, conversationHistory = []) => {
    const body = {};
    
    if (message && message.trim()) {
      body.message = message.trim();
    }
    
    if (conversationHistory && conversationHistory.length > 0) {
      body.conversationHistory = conversationHistory;
    }
    
    if (imageUri) {
      try {
        const base64 = await FileSystem.readAsStringAsync(imageUri, {
          encoding: 'base64',
        });
        
        let imageType = 'jpeg';
        if (imageUri.includes('.png')) {
          imageType = 'png';
        } else if (imageUri.includes('.jpg') || imageUri.includes('.jpeg')) {
          imageType = 'jpeg';
        }
        
        body.imageData = `data:image/${imageType};base64,${base64}`;
      } catch (error) {
        console.error('Error reading image:', error);
        body.imageUri = imageUri;
      }
    }
    
    return request('/api/chat', { method: 'POST', body });
  },
  ask: (question, context = {}) => {
    return request('/api/ask', { method: 'POST', body: { question, ...context } });
  },
  
  extractTextFromImage: (imageData) => {
    return request('/ocr/extract-text', { 
      method: 'POST', 
      body: { imageData }
    });
  },
  
  transcribeAudio: async (audioUri, language = 'en') => {
    try {
      const base64 = await FileSystem.readAsStringAsync(audioUri, {
        encoding: 'base64',
      });
      
      const response = await fetch(`${DEFAULT_BASE_URL}/speech/transcribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          audioData: base64,
          language,
        }),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Transcription error:', error);
      throw new Error(error.message || 'Failed to transcribe audio');
    }
  },
};
