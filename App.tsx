
// Add reference to electron types
/// <reference path="./types/electron.d.ts" />

import React, { useState, useEffect } from 'react';
import { View, DashboardTab, Language } from './types';
import Login from './views/Login';
import Signup from './views/Signup';
import Dashboard from './views/Dashboard';
import IntroView from './views/IntroView';
import TitleBar from './components/TitleBar';
import useUserStore from './store/useUserStore';

const posMap: {[key: number]: string} = {
    1: '사원', 2: '주임', 3: '대리', 4: '과장', 5: '차장', 
    6: '부장', 7: '이사', 8: '상무', 9: '전무', 10: '대표이사', 0: '인턴', 11: '프리랜서'
};

const App: React.FC = () => {
  const { loginMember, clearLoginData } = useUserStore();
  const [currentView, setCurrentView] = useState<View>(View.INTRO);
  const [activeTab, setActiveTab] = useState<DashboardTab>(DashboardTab.CHAT);
  const [lang, setLang] = useState<Language>('KR');
  const [isMaximized, setIsMaximized] = useState(false);
  const [sessionStartTime] = useState(new Date().toISOString());
  const [isHistoryRestored, setIsHistoryRestored] = useState(false);

  const userName = loginMember?.employee_name || '';
  const userPosition = loginMember ? (posMap[loginMember.job_rank_id] || '사원') : '사원';

  const toggleLang = () => setLang(prev => prev === 'EN' ? 'KR' : 'EN');

  useEffect(() => {
    if (loginMember) {
        setCurrentView(View.DASHBOARD);
    } else if (currentView === View.DASHBOARD) {
        setCurrentView(View.LOGIN);
    }
  }, [loginMember]);

  useEffect(() => {
    const checkMaximized = async () => {
        if (window.electronAPI?.windowIsMaximized) {
            setIsMaximized(await window.electronAPI.windowIsMaximized());
        }
    }
    window.addEventListener('resize', checkMaximized);
    return () => window.removeEventListener('resize', checkMaximized);
  }, []);

  // IPC Listeners for Menu/Tray navigation
  useEffect(() => {
    if (window.electronAPI) {
      const removeNavListener = window.electronAPI.onNavigateToFeature((feature: string) => {
        setCurrentView(View.DASHBOARD);
        if (feature === 'CHAT') setActiveTab(DashboardTab.CHAT);
      });

      const removeLogoutListener = window.electronAPI.onLogout(() => {
        handleLogout();
      });

      return () => {
        removeNavListener && removeNavListener();
        removeLogoutListener && removeLogoutListener();
      };
    }
  }, []);

  const handleLogin = async () => {
     try {
        const token = useUserStore.getState().accessToken;
        if (token && window.electronAPI?.setCookie) {
            await window.electronAPI.setCookie(token);
        }
     } catch (e) {
         console.error("Login state setup failed", e);
     }
     setCurrentView(View.DASHBOARD);
  };

  const handleLogout = async () => {
      try {
        clearLoginData();
        if (window.electronAPI?.removeCookie) {
            await window.electronAPI.removeCookie();
        }
      } catch (e) {
          console.error("Logout failed", e);
      }
      setCurrentView(View.LOGIN);
  };

  const renderContent = () => {
    switch (currentView) {
      case View.INTRO:
        return (
          <IntroView onComplete={() => setCurrentView(View.LOGIN)} />
        );
      case View.LOGIN:
        return (
          <Login 
            lang={lang}
            onToggleLang={toggleLang}
            onLogin={handleLogin} 
            onSignup={() => setCurrentView(View.SIGNUP)} 
          />
        );
      case View.SIGNUP:
        return (
          <Signup 
            lang={lang}
            onToggleLang={toggleLang}
            onBack={() => setCurrentView(View.LOGIN)} 
            onComplete={() => setCurrentView(View.LOGIN)} 
          />
        );
      case View.DASHBOARD:
        return (
          <Dashboard 
            lang={lang}
            onToggleLang={toggleLang}
            activeTab={activeTab} 
            onTabChange={setActiveTab} 
            onLogout={handleLogout}
            sessionStartTime={sessionStartTime}
            isHistoryRestored={isHistoryRestored}
            setIsHistoryRestored={setIsHistoryRestored}
            userPosition={userPosition}
            userName={userName}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col h-screen w-full bg-white text-black font-sans overflow-hidden">
       {/* Always show TitleBar unless in specific full screen modes if desired, but user asked for it */}
       {currentView !== View.INTRO && <TitleBar />}
       {/* If Splash should technically cover titlebar, we can condition it. 
           But usually Electron apps have custom titlebar always visible or specific controls. 
           User said "Activate top titlebar", so I'll include it. 
           If splash needs to be full window, we might hide it. Let's hide for SPLASH for aesthetics. */}
       
       <div className="flex-1 overflow-hidden relative">
          {renderContent()}
       </div>
    </div>
  );
};

export default App;
