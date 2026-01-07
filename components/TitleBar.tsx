import React, { useState, useEffect } from 'react';

interface TitleBarProps {
  title?: string;
}

const TitleBar: React.FC<TitleBarProps> = ({ title = 'Deep Nexus' }) => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    checkMaximized();
    window.addEventListener('resize', checkMaximized);
    return () => window.removeEventListener('resize', checkMaximized);
  }, []);

  const checkMaximized = async () => {
    if (window.electronAPI?.windowIsMaximized) {
      setIsMaximized(await window.electronAPI.windowIsMaximized());
    }
  };

  const handleMinimize = () => window.electronAPI?.windowMinimize();
  const handleMaximize = () => window.electronAPI?.windowMaximize();
  const handleClose = () => window.electronAPI?.windowClose();

  return (
    <div className="h-10 bg-white flex justify-between items-center px-3 border-b border-gray-100 select-none" style={{ WebkitAppRegion: 'drag' } as any}>
      {/* Left Section: Icon + Title */}
      <div className="flex items-center space-x-2">
        <img src="./titlebar-icon.png" alt="App Icon" className="w-5 h-5 object-contain" />
        <span className="font-bold text-sm tracking-tight text-black">{title}</span>
      </div>

      {/* Right Section: Window Controls */}
      <div className="flex items-center space-x-2 no-drag" style={{ WebkitAppRegion: 'no-drag' } as any}>
         <button onClick={handleMinimize} className="p-2 hover:bg-gray-100 rounded-md transition-colors text-gray-500 hover:text-black">
           <svg width="10" height="1" viewBox="0 0 10 1"><path d="M0 0h10v1H0z" fill="currentColor"/></svg>
         </button>
         <button onClick={handleMaximize} className="p-2 hover:bg-gray-100 rounded-md transition-colors text-gray-500 hover:text-black">
           {isMaximized ? (
             <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2.1,0v2H0v8.1h8.2v-2h2V0H2.1z M7.2,9.2H1.1V3h6.1V9.2z M9.2,7.1h-1V2H3.1V1h6.1V7.1z" fill="currentColor"/></svg>
           ) : (
             <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0,0v10h10V0H0z M9,9H1V1h8V9z" fill="currentColor"/></svg>
           )}
         </button>
         <button onClick={handleClose} className="p-2 hover:bg-red-500 hover:text-white rounded-md transition-colors text-gray-500">
           <svg width="10" height="10" viewBox="0 0 10 10"><path d="M5,4.1L8.5,0.6L9.4,1.5L5.9,5l3.5,3.5L8.5,9.4L5,5.9L1.5,9.4L0.6,8.5L4.1,5L0.6,1.5L1.5,0.6L5,4.1z" fill="currentColor"/></svg>
         </button>
      </div>
    </div>
  );
};

export default TitleBar;
