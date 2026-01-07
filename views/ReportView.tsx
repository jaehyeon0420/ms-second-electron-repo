
import React, { useState, useRef } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import chatService from '../services/chatService';

interface ReportViewProps {
  lang: Language;
  onToggleLang: () => void;
  onBack: () => void;
  prefilledText?: string;
}

const ReportView: React.FC<ReportViewProps> = ({ lang, onToggleLang, onBack, prefilledText = '' }) => {
  const [step, setStep] = useState(1);
  const [reportInput, setReportInput] = useState(prefilledText);
  const [isGenerated, setIsGenerated] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showCopySuccess, setShowCopySuccess] = useState(false);
  const [reportData, setReportData] = useState({
    performance1: '',
    performance1Title: '',
    performance2: '',
    performance2Title: '',
    analysis: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const templates = [
    { id: '001', title: '주간 업무 및 성과 보고서', desc: '이번 주 팀 내 주요 활동과 수치 변화를 한눈에 정리해 드립니다.' },
    { id: '002', title: '예산 집행 및 지출 정산 보고서', desc: '표, 이미지를 분석하여 월간 목표 달성 현황을 확인합니다.' },
  ];

  const selectedTemplate = templates.find(t => t.id === selectedTemplateId);

  const handleGenerateReport = async () => {
    if (!reportInput.trim() && !selectedFile) return;

    const currentInput = reportInput;
    setIsGenerating(true);
    setIsGenerated(false);

    const templateTitle = selectedTemplate?.title || '';
    
    // System-style prompt to force structured output
    const structuredPrompt = `
      대상 보고서: ${templateTitle}
      사용자 입력: ${reportInput}
      
      위 내용을 바탕으로 다음 형식의 JSON 응답을 주세요 (마크다운 없이 순수 JSON):
      {
        "performance1Title": "성과 1 제목 (핵심 요약 1줄)",
        "performance1": "성과 1 상세 내용 (기존 대비 2배 분량 요약)",
        "performance2Title": "성과 2 제목 (핵심 요약 1줄)",
        "performance2": "성과 2 상세 내용 (기존 대비 2배 분량 요약)",
        "analysis": "성과 1, 2를 통합한 분석 결과 (핵심 중점 3~5줄 내외)"
      }
    `;

    try {
        const response = await chatService.sendMessage(structuredPrompt, selectedFile);
        let parsedData;
        try {
            // Backend should ideally return structured JSON
            parsedData = typeof response.message === 'string' ? JSON.parse(response.message) : response.message;
        } catch (e) {
            // Fallback parsing if backend returns raw text or wrapped in json code block
            const jsonMatch = response.message.match(/\{[\s\S]*\}/);
            parsedData = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
        }

        if (parsedData) {
            setReportData(parsedData);
            setIsGenerated(true);
            setReportInput(''); // Clear on success
        } else {
            console.error('Format error');
            // If format error, keep input
            setReportInput(currentInput); 
        }
    } catch (error) {
        console.error("Report Generation Failed:", error);
        // Restore input for retry
        setReportInput(currentInput); 
    } finally {
        setIsGenerating(false);
    }
  };

  const handleCopyToClipboard = () => {
    const textToCopy = `
      [${selectedTemplate?.title}]
      
      성과 1: ${reportData.performance1Title}
      ${reportData.performance1}
      
      성과 2: ${reportData.performance2Title}
      ${reportData.performance2}
      
      분석 결과:
      ${reportData.analysis}
    `.trim();

    navigator.clipboard.writeText(textToCopy).then(() => {
        setShowCopySuccess(true);
        setTimeout(() => setShowCopySuccess(false), 2000);
    });
  };

  const handleDownloadWord = () => {
    const content = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head><meta charset='utf-8'><title>Report</title></head>
      <body>
        <h1>${selectedTemplate?.title}</h1>
        <h3>성과 1: ${reportData.performance1Title}</h3>
        <p>${reportData.performance1}</p>
        <h3>성과 2: ${reportData.performance2Title}</h3>
        <p>${reportData.performance2}</p>
        <hr/>
        <h3>분석 결과</h3>
        <p>${reportData.analysis}</p>
      </body>
      </html>
    `;
    const blob = new Blob(['\ufeff', content], {
      type: 'application/msword'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${selectedTemplate?.title || 'Report'}.docx`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleFileButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const fileName = `(첨부 파일: ${file.name})`;
      if (!reportInput.includes(fileName)) {
        setReportInput(prev => prev + (prev.trim() ? ' ' : '') + fileName);
      }
    }
    // Reset to allow selecting same file again
    e.target.value = '';
  };

  return (
    <div className="h-full flex flex-col p-10 animate-in fade-in duration-700">
      <header className="mb-10 text-left flex flex-col space-y-4">
        <button 
          onClick={onBack} 
          className="flex items-center text-xs text-gray-300 hover:text-black transition-all uppercase font-black tracking-widest self-start"
        >
          <span className="mr-1">←</span> {lang === 'KR' ? '뒤로 가기' : 'BACK'}
        </button>
        <div className="flex justify-between items-center">
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight">{lang === 'KR' ? '보고 자료 생성' : 'Generate Reports'}</h2>
          <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
            <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
            <span className="text-gray-200">|</span>
            <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
          </button>
        </div>
      </header>

      {step === 1 && (
        <div className="space-y-12 max-w-4xl text-left">
          <label className="text-[10px] text-gray-400 block uppercase tracking-[0.3em] font-black">Report type template</label>
          <div className="space-y-8">
            {templates.map(t => (
              <button 
                key={t.id} 
                onClick={() => { 
                  setSelectedTemplateId(t.id);
                  setStep(2); 
                  setIsGenerated(false); 
                }}
                className="w-full flex justify-between items-start group hover:bg-gray-50 p-8 transition-all rounded-[30px] border border-transparent hover:border-gray-100"
              >
                <div className="text-left space-y-2">
                  <h3 className="text-2xl md:text-3xl font-bold group-hover:pl-2 transition-all">{t.title}</h3>
                  <p className="text-base md:text-lg text-gray-400 font-medium">{t.desc}</p>
                </div>
                <span className="text-xs font-black text-gray-300 group-hover:text-black transition-colors pt-2">{t.id}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-10 animate-in slide-in-from-bottom-8 duration-500 overflow-y-auto pb-20 text-left">
           <div className="flex items-center justify-start">
             <h3 className="text-3xl md:text-4xl font-bold tracking-tight">{selectedTemplate?.title}</h3>
           </div>
                      <div className={`bg-[#F8F8F8] rounded-[40px] p-10 space-y-12 border border-gray-100 relative transition-all ${isGenerating ? 'bg-white' : ''}`}>
              {!isGenerated && (
                <div className="w-full bg-white/80 backdrop-blur-md p-8 rounded-[30px] border border-white/60 shadow-sm space-y-6 focus-within:ring-2 focus-within:ring-black/5 transition-all text-left animate-in fade-in duration-500">
                   <textarea 
                      value={reportInput}
                      onChange={(e) => setReportInput(e.target.value)}
                      className="w-full bg-transparent text-black text-xl md:text-2xl font-bold outline-none resize-none leading-relaxed h-20 placeholder-gray-300"
                      placeholder={selectedTemplateId === '001' 
                        ? "(비정형 데이터)와 (정형 데이터) 자료 기반으로, 주간 업무 보고서 초안 작성해줘."
                        : "(비정형 데이터)와 (정형 데이터) 자료 기반으로, 예산 집행 및 지출 전산 보고서 초안 작성해줘."
                      }
                      autoFocus
                   />
                    <div className="flex justify-between items-center text-black">
                      <button 
                        onClick={handleFileButtonClick}
                        disabled={isGenerating}
                        className={`hover:opacity-60 transition-opacity ${isGenerating ? 'opacity-50 cursor-not-allowed' : ''}`}
                      >
                        <Icons.Plus className="w-8 h-8" />
                      </button>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        onChange={handleFileChange} 
                        className="hidden" 
                      />
                      <button 
                         onClick={handleGenerateReport}
                         disabled={isGenerating}
                         className={`hover:opacity-60 transition-all hover:translate-x-1 hover:-translate-y-1 duration-300 ${isGenerating ? 'opacity-50' : ''}`}
                      >
                        <Icons.ArrowUpRight className="w-8 h-8" />
                      </button>
                    </div>
                </div>
              )}

              {isGenerating && !isGenerated && (
                 <div className="flex flex-col items-center justify-center w-full py-10 space-y-10 animate-in fade-in zoom-in-95 duration-700">
                    <video 
                      src="./loading motion 3.mp4" 
                      autoPlay 
                      loop 
                      muted 
                      playsInline
                      className="w-48 h-48 lg:w-72 lg:h-72 object-contain"
                    />
                    <div className="text-center space-y-2">
                      <div className="text-2xl lg:text-3xl font-black text-black tracking-tight animate-pulse">
                         {lang === 'KR' ? '보고서 생성 중...' : 'Generating Report...'}
                      </div>
                      <div className="text-sm lg:text-base font-bold text-gray-400">
                         {lang === 'KR' ? '데이터를 분석하여 최적의 초안을 작성하고 있습니다.' : 'Analyzing data to create the best draft for you.'}
                      </div>
                    </div>
                 </div>
              )}

              {isGenerated && (
                <div className="w-full space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700 text-left">
                   <div className="space-y-6">
                     <h4 className="text-sm font-black uppercase text-gray-400 tracking-widest">{reportData.performance1Title}</h4>
                     <p className="text-xl font-medium leading-relaxed text-gray-800">
                        {reportData.performance1}
                     </p>
                   </div>
                   <div className="space-y-6">
                     <h4 className="text-sm font-black uppercase text-gray-400 tracking-widest">{reportData.performance2Title}</h4>
                     <p className="text-xl font-medium leading-relaxed text-gray-800">
                        {reportData.performance2}
                     </p>
                   </div>
                   <div className="pt-10 border-t border-gray-200 text-left">
                     <h4 className="text-sm font-black uppercase text-black mb-4 tracking-widest">분석 결과</h4>
                     <p className="text-lg md:text-xl font-bold leading-relaxed text-black">
                        {reportData.analysis}
                     </p>
                   </div>
                </div>
              )}
            </div>

           {isGenerated && (
             <div className="flex space-x-6 animate-in fade-in duration-1000 relative">
                <button 
                  onClick={handleDownloadWord}
                  className="flex-1 py-6 bg-black text-white font-black text-lg rounded-2xl hover:bg-white hover:text-black border-2 border-black transition-all shadow-xl uppercase tracking-widest"
                >
                  Word 초안 생성하기
                </button>
                <button 
                  onClick={handleCopyToClipboard}
                  className="flex-1 py-6 bg-black text-white font-black text-lg rounded-2xl hover:bg-white hover:text-black border-2 border-black transition-all shadow-xl uppercase tracking-widest"
                >
                  클립보드에 저장하기
                </button>
                
                {showCopySuccess && (
                  <div className="absolute -top-12 right-0 bg-black text-white text-xs px-4 py-2 rounded-full animate-in fade-in slide-in-from-bottom-2 duration-300">
                    {lang === 'KR' ? '클립보드에 저장 완료' : 'Saved to clipboard'}
                  </div>
                )}
             </div>
           )}
        </div>
      )}
    </div>
  );
};

export default ReportView;
