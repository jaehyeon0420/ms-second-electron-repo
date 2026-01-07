
/**
 * Storage Service for Chat Persistence
 * Handles local storage for now, designed for easy Azure integration.
 */

export interface Message {
  id: string;         // UUID
  chatId: string;     // Group messages by chat session
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;  // ISO string
  syncStatus: 'pending' | 'synced'; // Future-ready for Azure sync
}

const STORAGE_KEY = 'deepnexus_chat_history';

// Simple UUID generator fallback for environments without crypto.randomUUID
const generateUUID = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export const storageService = {
  /**
   * Save a single message to local storage
   */
  saveMessage: (message: Omit<Message, 'id' | 'timestamp' | 'syncStatus'>): Message => {
    const newMessage: Message = {
      ...message,
      id: generateUUID(),
      timestamp: new Date().toISOString(),
      syncStatus: 'pending',
    };

    const history = storageService.getMessages();
    history.push(newMessage);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));

    return newMessage;
  },

  /**
   * Get all messages from local storage
   */
  getMessages: (): Message[] => {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch (e) {
      console.error('Failed to parse chat history', e);
      return [];
    }
  },

  /**
   * Get messages for a specific chat ID
   */
  getMessagesByChatId: (chatId: string): Message[] => {
    return storageService.getMessages().filter(m => m.chatId === chatId);
  },

  /**
   * Clear all chat history (optional use)
   */
  clearHistory: () => {
    localStorage.removeItem(STORAGE_KEY);
  }
};
