
import React, { useState } from 'react';
import { DashboardTab, Language } from '../types';
import { Icons } from '../constants';
import ChatView from './ChatView';
import MailView from './MailView';
import NoticeView from './NoticeView';
import CalendarView from './CalendarView';
import ReportView from './ReportView';

interface DashboardProps {
  lang: Language;
  onToggleLang: () => void;
  activeTab: DashboardTab;
  onTabChange: (tab: DashboardTab) => void;
  onLogout: () => void;
  sessionStartTime: string;
  isHistoryRestored: boolean;
  setIsHistoryRestored: (val: boolean) => void;
  userPosition: string;
  userName: string;
}

const Dashboard: React.FC<DashboardProps> = ({ 
  lang, onToggleLang, activeTab, onTabChange, onLogout,
  sessionStartTime, isHistoryRestored, setIsHistoryRestored,
  userPosition, userName
}) => {
  const [reportDraft, setReportDraft] = useState('');

  const tabs = [
    { 
      id: DashboardTab.CHAT, 
      icon: Icons.ArrowUpRight,
      title: '탐색 및 보고',
      description: '자료 찾고 정리하는 시간,\n거의 안 써요.'
    },
    { 
      id: DashboardTab.MAIL, 
      icon: Icons.Mail,
      title: '이메일 전송',
      description: '메일이랑 공지,\n중요한 것만 보여줘요.'
    },
    { 
      id: DashboardTab.NOTICE, 
      icon: Icons.Notice,
      title: '사내 알림',
      description: '회사 공지, 놓칠 걱정 없어요.'
    },
    { 
      id: DashboardTab.CALENDAR, 
      icon: Icons.Calendar,
      title: '회의실 예약',
      description: '회의 시간과 회의실까지 \n한 번에 진행해요.'
    },
  ];

  const handleNavigateToReport = (text?: string) => {
    setReportDraft(text || '');
    onTabChange(DashboardTab.REPORT);
  };

  return (
    <div className="flex h-full bg-white">
      {/* Sidebar */}
      <aside className="w-24 lg:w-80 border-r border-gray-200 flex flex-col py-10 relative transition-all duration-300">
        {/* Wide View Header */}
        <div className="hidden lg:block px-10 mb-14">
          <h1 className="text-[32px] font-bold leading-[1.2] text-black">Seamless Workflow</h1>
          <h1 className="text-[32px] font-bold leading-[1.2] text-black">Customized Search</h1>
          <div className="w-14 h-[4px] bg-black mt-8" />
        </div>

        <div className="space-y-12 lg:space-y-8 w-full flex flex-col items-center lg:items-start lg:px-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`relative w-14 lg:w-full flex items-center justify-center lg:justify-start transition-all duration-300 group
                  ${isActive ? 'text-black' : 'text-black opacity-40 hover:opacity-100'}`}
              >
                {/* Icon Container */}
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all duration-300
                  ${isActive ? 'bg-black text-white' : 'bg-gray-50 text-black group-hover:bg-black group-hover:text-white'}`}>
                  <Icon className="w-8 h-8 lg:w-7 lg:h-7" />
                </div>

                {/* Text Content (Wide View Only) */}
                <div className="hidden lg:flex flex-col ml-6 text-left">
                  <span className="font-bold text-xl leading-tight mb-1">{tab.title}</span>
                  <span className="text-[13px] text-gray-400 font-medium leading-normal whitespace-pre-wrap">{tab.description}</span>
                </div>

                {/* Narrow View Active Indicator */}
                {isActive && (
                  <div className="absolute -right-[20px] lg:hidden w-[2px] h-full bg-gray-300" />
                )}
              </button>
            );
          })}
        </div>
        
        <div className="mt-auto flex flex-col items-center lg:items-start lg:px-8 space-y-8">
          <button 
            onClick={onLogout}
            className="p-4 text-[10px] font-black uppercase text-gray-300 hover:text-black transition-colors"
          >
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto bg-white relative">
        {activeTab === DashboardTab.CHAT && (
          <ChatView 
            lang={lang} 
            onToggleLang={onToggleLang} 
            onNavigateToReport={handleNavigateToReport} 
            sessionStartTime={sessionStartTime}
            isHistoryRestored={isHistoryRestored}
            setIsHistoryRestored={setIsHistoryRestored}
            userName={userName}
          />
        )}
        {activeTab === DashboardTab.MAIL && <MailView lang={lang} onToggleLang={onToggleLang} />}
        {activeTab === DashboardTab.NOTICE && <NoticeView lang={lang} onToggleLang={onToggleLang} userPosition={userPosition} />}
        {activeTab === DashboardTab.CALENDAR && <CalendarView lang={lang} onToggleLang={onToggleLang} />}
        {activeTab === DashboardTab.REPORT && (
          <ReportView 
            lang={lang} 
            onToggleLang={onToggleLang} 
            onBack={() => onTabChange(DashboardTab.CHAT)} 
            prefilledText={reportDraft}
          />
        )}
      </main>
    </div>
  );
};

export default Dashboard;
