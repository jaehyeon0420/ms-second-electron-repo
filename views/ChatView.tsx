import { fetchWithAuth } from '../common/fetchWithAuth';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import { storageService, Message as StorageMessage } from '../services/storageService';
import chatService from '../services/chatService';
import useUserStore from '../store/useUserStore';

interface ChatViewProps {
  lang: Language;
  onToggleLang: () => void;
  onNavigateToReport: (text?: string) => void;
  sessionStartTime: string;
  isHistoryRestored: boolean;
  setIsHistoryRestored: (val: boolean) => void;
  userName?: string;
}

const ChatView: React.FC<ChatViewProps> = ({ 
  lang, onToggleLang, onNavigateToReport, 
  sessionStartTime, isHistoryRestored, setIsHistoryRestored,
  userName = ''
}) => {
  const displayName = userName || (lang === 'KR' ? '유저' : 'User');
  const chatId = 'default-session';
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSTTLoading, setIsSTTLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  
  // Keyword detection for Generate Report icon
  const hasReportKeywords = ['보고서', '양식', '서식', '작성해줘'].some(keyword => input.includes(keyword));

  const [showHistory, setShowHistory] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<Record<string, HTMLDivElement | null>>({});



  // Sync initial welcome message translation when history is empty or re-translate canned messages
  useEffect(() => {
    const allHistory = storageService.getMessagesByChatId(chatId);
    
    // If history is empty, save a placeholder but we won't show it if we have the HERO message
    if (allHistory.length === 0) {
      // Just return, we will handle showing the hero message in the JSX 
      return;
    }

    let displayMessages = [];

    if (isHistoryRestored) {
      // Show ALL history
      displayMessages = [...allHistory];
    } else {
      // Show only messages from the current session
      displayMessages = allHistory.filter(m => m.timestamp >= sessionStartTime);
    }

    // Translate canned messages in the display list
    setMessages(displayMessages.map(msg => {
      if (msg.sender === 'bot') {
        if (msg.text.includes('님, 안녕하세요') || msg.text.includes('Hello,')) {
          return {
            ...msg,
            text: lang === 'KR' 
              ? `${displayName}님, 안녕하세요.\n좋은 하루 보내셨나요?\n퇴근까지 화이팅입니다!` 
              : `Hello, ${displayName}.\nDid you have a good day?\nKeep it up until clock-out!`
          };
        }
        if (msg.text.includes('분석 중입니다') || msg.text.includes('Analyzing your request')) {
          return {
            ...msg,
            text: lang === 'KR' 
              ? '네, 질문하신 내용에 대해 분석 중입니다. 잠시만 기다려주세요.' 
              : 'Understood. Analyzing your request. Please wait a moment.'
          };
        }
      }
      return msg;
    }));
  }, [lang, isHistoryRestored, sessionStartTime, displayName]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const { loginMember, accessToken } = useUserStore();

  const handleSend = async () => {
    if (!input.trim() && !selectedFile) return;

    const currentInput = input;
    const currentFile = selectedFile;
    
    const displayText = currentFile 
      ? (currentInput.includes(`[첨부파일: ${currentFile.name}]`) ? currentInput : `${currentInput} [첨부파일: ${currentFile.name}]`.trim())
      : currentInput;

    const userMsg = storageService.saveMessage({
      chatId,
      sender: 'user',
      text: displayText
    });
    
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setSelectedFile(null);
    setIsLoading(true);
    
    // Initial bot message for streaming
    const botMsgId = `bot-${Date.now()}`;
    const initialBotMsg = {
        id: botMsgId,
        sender: 'bot',
        text: '',
        timestamp: new Date().toISOString()
    };
    
    // We'll add the placeholder bot message only after we get the first chunk
    // or we can add it now with empty text. 
    // To show the LOADING VIDEO, we'll use the isLoading state to render a special message.

    try {
        const formData = new FormData();

        // 1. JSON 데이터를 문자열로 변환하여 'request_data' 키에 저장
        const payload = {
            query: currentInput,
            employee_id: loginMember?.employee_id,
            job_rank_id: String(loginMember?.job_rank_id),
            department_code: loginMember?.department_code,
            company_email: loginMember?.company_email,
            parent_department: 'HQ_IT' 
        };
        formData.append('request_data', JSON.stringify(payload));

        // 2. 파일이 있다면 'file' 키에 저장
        if (currentFile) {
            formData.append('file', currentFile);
        }

        const response = await fetchWithAuth('http://localhost:8000/chat', {
            method: 'POST',
            body : formData
        });

        if (!response.ok) throw new Error('Network response was not ok');

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let aggregatedText = '';
        let lastUpdateTime = 0;
        const UPDATE_INTERVAL = 100; // ms

        if (reader) {
            setIsLoading(false);
            setIsStreaming(true);
            setMessages(prev => [...prev, initialBotMsg]);

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                aggregatedText += chunk;

                const now = Date.now();
                if (now - lastUpdateTime > UPDATE_INTERVAL) {
                    setMessages(prev => prev.map(m => 
                        m.id === botMsgId ? { ...m, text: aggregatedText } : m
                    ));
                    lastUpdateTime = now;
                }
            }

            setMessages(prev => prev.map(m => 
                m.id === botMsgId ? { ...m, text: aggregatedText } : m
            ));

            storageService.saveMessage({
                chatId,
                sender: 'bot',
                text: aggregatedText
            });
        }
    } catch (error) {
        console.error("Chat streaming failed", error);
        // Restore input so user can retry
        setInput(currentInput); 
        setIsLoading(false);
        const errorText = lang === 'KR' ? '백엔드 서버와 통신할 수 없습니다.' : 'Cannot connect to backend server.';
        setMessages(prev => {
            const exists = prev.find(m => m.id === botMsgId);
            if (exists) {
                return prev.map(m => m.id === botMsgId ? { ...m, text: errorText } : m);
            } else {
                return [...prev, { ...initialBotMsg, text: errorText }];
            }
        });
    } finally {
        setIsLoading(false);
        setIsStreaming(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const fileName = `[첨부파일: ${file.name}]`;
      // Only append if not already present
      if (!input.includes(fileName)) {
        setInput(prev => prev ? `${prev} ${fileName}` : fileName);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setIsSTTLoading(true);
        try {
            const data = await chatService.transcribeAudio(audioBlob);
            if (data.transcript) {
                setInput(prev => (prev ? `${prev} ${data.transcript}` : data.transcript));
            }
        } catch (error) {
            console.error("STT Failed:", error);
            // Non-blocking error handling
        } finally {
            setIsSTTLoading(false);
        }
        
        // Stop all tracks in stream
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start recording:', err);
      // Non-blocking error handling
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
      // On second click, we could also trigger handleSend() if they meant "output to chat" as "sending"
      // But the request says "하단 사용자 채팅창에 출력하도록" which usually means the input field (where chat is typed).
      // If it should be sent immediately, we could call handleSend(). 
      // Given the phrasing, I'll keep it in input first as it's safer.
    } else {
      startRecording();
    }
  };

  const scrollToMessage = (id: string) => {
    // If history is hidden, restore it first
    if (!isHistoryRestored) {
      setIsHistoryRestored(true);
    }
    
    // We need to wait for the state update and re-render before we can scroll
    setTimeout(() => {
      const element = messageRefs.current[id];
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setShowHistory(false);
      }
    }, 100);
  };

  const formatTimestamp = (isoString: string) => {
    const date = new Date(isoString);
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const relative = `${year}-${month}-${day}`;

    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? (lang === 'KR' ? '오후' : 'PM') : (lang === 'KR' ? '오전' : 'AM');
    const displayHours = hours % 12 || 12;
    const timeStr = `${ampm} ${displayHours}:${minutes < 10 ? '0' + minutes : minutes}`;

    return { relative, timeStr };
  };

  const t = {
    placeholder: lang === 'KR' ? '예: 2025년 보고서 작성해줘, 어제 받은 메일 요약해줘' : 'e.g. Write 2025 report, summarize yesterday\'s emails',
  };

  return (
    <div className="h-full flex flex-col pt-12 lg:pt-10 p-4 lg:p-10 relative bg-white">
      <header className="flex justify-between items-center mb-6">
        <div className="flex items-center space-x-6">
          <button 
            onClick={() => setShowHistory(!showHistory)} 
            className={`transition-all duration-300 ${showHistory ? 'text-black rotate-90' : 'text-gray-300 hover:text-black'}`}
          >
            <Icons.Menu className="w-8 h-8" />
          </button>
        </div>
        <div className="flex items-center space-x-6">
          <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
            <span className={lang === 'EN' ? 'text-black' : 'text-gray-300 hover:text-black transition-colors'}>EN</span>
            <span className="text-gray-200">|</span>
            <span className={lang === 'KR' ? 'text-black' : 'text-gray-300 hover:text-black transition-colors'}>KR</span>
          </button>
        </div>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 pb-40 lg:pb-48 scroll-smooth relative">
        {messages.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-10 -mt-20">
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-black leading-tight tracking-tight text-black animate-in fade-in slide-in-from-bottom-8 duration-700">
              {lang === 'KR' ? (
                <>
                  {displayName}님, 안녕하세요.<br />
                  좋은 하루 보내셨나요?<br />
                  퇴근까지 화이팅입니다!
                </>
              ) : (
                <>
                  Hello, {displayName}.<br />
                  Did you have a good day?<br />
                  Keep it up until clock-out!
                </>
              )}
            </h1>
          </div>
        ) : (
          <div className="space-y-10 pt-4">
            {messages.map((msg: StorageMessage) => (
              <div 
                key={msg.id} 
                ref={el => messageRefs.current[msg.id] = el}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in duration-300`}
              >
                <div className={`max-w-[85%] lg:max-w-[80%] p-4 lg:p-8 rounded-[24px] lg:rounded-[40px] shadow-sm transition-all ${
                  msg.sender === 'user' 
                    ? 'bg-black text-white rounded-tr-none' 
                    : 'bg-white text-black border-2 border-gray-100 rounded-tl-none'
                }`}>
                  <p className={`whitespace-pre-wrap ${msg.sender === 'bot' ? 'text-lg lg:text-2xl font-bold leading-tight' : 'text-sm lg:text-lg font-medium'}`}>
                    {msg.text}
                  </p>
                </div>
              </div>
            ))}
            {(isLoading || isStreaming) && (
              <div className="flex justify-start animate-in fade-in duration-300">
                <div className="bg-white text-black border-2 border-gray-100 rounded-[40px] rounded-tl-none p-4 lg:p-8 shadow-sm">
                  {isLoading ? (
                    <div className="flex flex-col items-center space-y-4">
                      <video 
                        src="./loading motion 3.mp4" 
                        autoPlay 
                        loop 
                        muted 
                        playsInline
                        className="w-24 h-24 lg:w-32 lg:h-32 object-contain"
                      />
                      <p className="text-sm lg:text-lg font-medium text-gray-400 animate-pulse">
                        {lang === 'KR' ? '생각 중...' : 'Thinking...'}
                      </p>
                    </div>
                  ) : (
                    <div className="w-2 h-2 bg-black rounded-full animate-bounce" />
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 좁은 창에서 LOGOUT 버튼(하단)과 동일 선상에 오도록 bottom 값 조정 (base: 10 -> lg: 16) */}
      <div className="absolute bottom-10 lg:bottom-16 left-6 md:left-8 lg:left-14 right-6 md:right-8 lg:right-14 z-10 transition-all duration-300">
        <div className={`bg-white rounded-[30px] lg:rounded-[40px] px-4 md:px-6 lg:px-8 py-2 md:py-3 lg:py-6 flex items-center shadow-2xl border transition-all ${isRecording ? 'border-red-500 ring-4 ring-red-50' : 'border-gray-100 focus-within:ring-2 focus-within:ring-black/10'}`}>
           <div className="flex items-center space-x-2 lg:space-x-4">
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                onChange={handleFileUpload}
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-8 h-8 lg:w-12 lg:h-12 border border-black/10 rounded-full flex items-center justify-center hover:bg-black hover:text-white transition-all bg-white shadow-sm"
              >
                <Icons.Plus className="w-4 h-4 lg:w-6 lg:h-6" />
              </button>
              <button 
                onClick={toggleRecording}
                className={`w-8 h-8 lg:w-12 lg:h-12 border border-black/10 rounded-full flex items-center justify-center transition-all bg-white shadow-sm ${isRecording ? 'bg-red-500 border-red-500 text-white animate-pulse' : 'hover:bg-black hover:text-white'}`}
              >
                <Icons.Mic className={`w-4 h-4 lg:w-6 lg:h-6 ${isSTTLoading ? 'animate-pulse' : ''}`} />
              </button>
           </div>

           <div className="flex-1 px-3 lg:px-6">
              <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !isLoading && !isStreaming && handleSend()}
                className="w-full bg-transparent outline-none text-sm lg:text-xl font-bold placeholder-gray-400 py-1 lg:py-2"
                placeholder={t.placeholder}
                autoFocus
              />
           </div>

           <div className="flex items-center space-x-2 lg:space-x-4">
              <button 
                onClick={() => onNavigateToReport(hasReportKeywords ? input : '')}
                disabled={isLoading || isStreaming}
                className={`w-8 h-8 lg:w-12 lg:h-12 border border-black/10 rounded-full flex items-center justify-center transition-all bg-white shadow-sm group ${hasReportKeywords ? 'text-black' : 'text-gray-300 hover:text-black hover:bg-black hover:text-white'} ${(isLoading || isStreaming) ? 'opacity-50 cursor-not-allowed' : ''}`}
                title="Generate Report"
              >
                <Icons.FileText className="w-4 h-4 lg:w-6 lg:h-6" />
              </button>
              <button 
                onClick={handleSend} 
                disabled={isLoading || isStreaming || (!input.trim() && !selectedFile)}
                className={`w-8 h-8 lg:w-12 lg:h-12 border border-black/10 rounded-full flex items-center justify-center hover:bg-black hover:text-white transition-all bg-white shadow-sm group ${(isLoading || isStreaming) ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <Icons.ArrowUpRight className="w-4 h-4 lg:w-6 lg:h-6 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </button>
           </div>
        </div>
      </div>

      {showHistory && (
        <div className="absolute left-10 top-20 w-80 max-h-[40vh] overflow-y-auto bg-white shadow-2xl rounded-3xl p-6 border border-gray-100 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex justify-between items-center mb-4 border-b border-gray-50 pb-2">
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{lang === 'KR' ? '채팅 내역' : 'History'}</span>
          </div>
          <div className="space-y-4">
            {storageService.getMessagesByChatId(chatId).filter(m => m.sender === 'user').length === 0 ? (
              <div className="text-center py-4 text-gray-300 text-xs font-bold">
                {lang === 'KR' ? '대화 내역이 없습니다.' : 'No history yet.'}
              </div>
            ) : (
              storageService.getMessagesByChatId(chatId)
                .filter(m => m.sender === 'user')
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .map((msg) => {
                const { relative, timeStr } = formatTimestamp(msg.timestamp);
                return (
                  <div 
                    key={msg.id} 
                    onClick={() => scrollToMessage(msg.id)}
                    className="flex flex-col group cursor-pointer hover:bg-gray-50 p-3 rounded-2xl transition-all border border-transparent hover:border-gray-100"
                  >
                    <span className="text-sm font-bold truncate text-black mb-1">{msg.text}</span>
                    <div className="flex flex-col text-[9px] text-gray-300 font-black uppercase tracking-tighter">
                      <span>{relative}</span>
                      <span>{timeStr}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatView;
