
export enum View {
  INTRO = 'INTRO',
  LOGIN = 'LOGIN',
  SIGNUP = 'SIGNUP',
  DASHBOARD = 'DASHBOARD'
}

export enum DashboardTab {
  CHAT = 'CHAT',
  MAIL = 'MAIL',
  NOTICE = 'NOTICE',
  CALENDAR = 'CALENDAR',
  REPORT = 'REPORT'
}

export type Language = 'EN' | 'KR';

export interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: Date;
}

export interface Email {
  id: string;
  sender: string;
  subject: string;
  date: string;
  isRead: boolean;
  folder: 'inbox' | 'sent' | 'trash';
}

export interface Room {
  id: string;
  name: string;
  status: 'available' | 'unavailable';
}

export interface Notice {
  id: string;
  title: string;
  isNew: boolean;
  type: 'dept' | 'company';
}
