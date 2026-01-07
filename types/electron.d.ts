export interface ElectronAPI {
  // Platform and version info
  platform: string;
  versions: {
    node: string;
    chrome: string;
    electron: string;
  };
  // Environment variables
  getEnv: (key: string) => Promise<string>;
  
  // Window controls
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowRestore: () => Promise<void>;
  windowClose: () => Promise<void>;
  windowIsMaximized: () => Promise<boolean>;
  
  // Navigation
  onNavigateToFeature: (callback: (feature: string) => void) => () => void;
  onLogout: (callback: () => void) => () => void;
  
  // Cookie/Session Management
  setCookie: (token: string) => Promise<{ success: boolean; error?: string }>;
  getCookie: () => Promise<string | null>;
  removeCookie: () => Promise<{ success: boolean; error?: string }>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
