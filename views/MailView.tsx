import React, { useState, useEffect } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import { fetchWithAuth } from '../common/fetchWithAuth'; 
import { useUserStore } from '../store/useUserStore';

interface Mail {
  id: string;
  sender: string;
  recipient?: string;
  subject: string;
  date: string;
  isNew: boolean;
  content: string;
}

interface Contact {
  id: string;
  name: string;
  email: string;
  dept: string;
  position: string;
  phone: string;
}

interface MailViewProps {
  lang: Language;
  onToggleLang: () => void;
}

interface MailListResponse {
  mail_id: number;
  receiver_email: string;
  subject: string;
  content: string;
  sent_at: string;
}

interface AddressBookResponse {
  employee_name: string;
  company_email: string;
  home_address?: string;
  phone_number: string;
  department_name: string;
  job_rank_name: string;
}

const MailView: React.FC<MailViewProps> = ({ lang, onToggleLang }) => {
  const { loginMember } = useUserStore();

  const [activeFolder, setActiveFolder] = useState<'inbox' | 'sent' | 'trash' | 'compose' | 'detail' | 'addressbook'>('compose');
  const [previousFolder, setPreviousFolder] = useState<'inbox' | 'sent' | 'trash' | 'addressbook'>('sent');
  const [selectedMail, setSelectedMail] = useState<Mail | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  const [inboxMails, setInboxMails] = useState<Mail[]>([
    { id: '1', sender: '전사 임직원', subject: '[공지] 2025년도 연봉 계약', date: '25.01.20', isNew: true, content: '2025년도 연봉 계약 체결 안내입니다. 각 부서별 일정을 확인하시기 바랍니다.' },
    { id: '2', sender: '개발 백건우', subject: 'Re: 개발팀 충원 요청', date: '25.01.20', isNew: false, content: '요청하신 개발팀 충원 건에 대해 긍정적으로 검토되었습니다. 채용 공고 시안 확인 부탁드립니다.' },
    { id: '3', sender: '면접 대상자', subject: '[축하] 신입 사원 최종 합격', date: '25.01.19', isNew: false, content: '최종 합격을 축하드립니다. 입사 서류 안내 드립니다.' },
    { id: '4', sender: '회계 이소윤', subject: '1월분 퇴직연금 납입 및 해지', date: '25.01.19', isNew: false, content: '1월분 퇴직연금 납입 내역입니다. 확인 부탁드립니다.' },
    { id: '5', sender: '대표이사', subject: '[보고] 24년 하반기 이직률 분석', date: '25.01.19', isNew: false, content: '24년 하반기 이직률 분석 결과 보고서입니다. 향후 대책 수립에 참고 바랍니다.' },
  ]);

  const [sentMails, setSentMails] = useState<Mail[]>([]);
  const [trashMails, setTrashMails] = useState<Mail[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);

  const [composeRecipient, setComposeRecipient] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');

  const fetchAddressBook = async () => {
    try {
      const response = await fetchWithAuth('http://localhost:8000/address-book', {
         method: 'GET'
      });
      
      if (response.ok) {
        const data: AddressBookResponse[] = await response.json();
        
        const formattedContacts: Contact[] = data.map((item, index) => ({
          id: `c${index}`,
          name: item.employee_name,
          email: item.company_email,
          dept: item.department_name,
          position: item.job_rank_name,
          phone: item.phone_number
        }));
        
        setContacts(formattedContacts);
      } else {
         console.error('Failed to fetch address book');
      }
    } catch (error) {
      console.error('Error loading contacts:', error);
    }
  };

  const fetchSentMails = async () => {
    if (!loginMember?.company_email) return;

    try {
      const response = await fetchWithAuth(`http://localhost:8000/mails/sent?sender_email=${loginMember.company_email}`, {
        method: 'GET'
      });

      if (response.ok) {
        const data: MailListResponse[] = await response.json();

        const mappedMails: Mail[] = data.map((mail) => ({
          id: mail.mail_id.toString(),
          sender: 'Me',
          recipient: mail.receiver_email,
          subject: mail.subject,
          date: String(mail.sent_at),
          isNew: false,
          content: mail.content
        }));

        setSentMails(mappedMails);
      } else {
        console.error('Failed to fetch sent mails');
      }
    } catch (error) {
      console.error('Error fetching sent mails:', error);
    }
  };

  useEffect(() => {
    if (activeFolder === 'sent') {
      fetchSentMails();
    } else if (activeFolder === 'addressbook') {
      fetchAddressBook();
    }
  }, [activeFolder, loginMember]);

  const handleSendMail = async () => {
    if (!composeSubject.trim() || !composeBody.trim()) return;
    if (!loginMember?.company_email) {
      alert("로그인 정보가 없습니다.");
      return;
    }

    try {
      const payload = {
        receiver_email: composeRecipient || (lang === 'KR' ? '미지정' : 'Unknown'),
        sender_email: loginMember.company_email,
        subject: composeSubject,
        content: composeBody
      };

      const response = await fetchWithAuth('http://localhost:8000/mails/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setComposeRecipient('');
        setComposeSubject('');
        setComposeBody('');
        alert(lang === 'KR' ? '전송이 완료되었습니다.' : 'Transmission complete.');
        
        setActiveFolder('sent');
        setSelectedMail(null);
        setSelectedIds(new Set());
      } else {
        alert(lang === 'KR' ? '전송에 실패했습니다.' : 'Failed to send mail.');
      }
    } catch (error) {
      console.error('Error sending mail:', error);
      alert('Error sending mail');
    }
  };

  const currentMails = activeFolder === 'sent' ? sentMails : (activeFolder === 'trash' ? trashMails : inboxMails);

  const handleMailClick = (mail: Mail) => {
    setSelectedMail(mail);
    if (mail.isNew) {
      setInboxMails(inboxMails.map(m => m.id === mail.id ? { ...m, isNew: false } : m));
    }
    if (activeFolder === 'inbox' || activeFolder === 'sent' || activeFolder === 'trash' || activeFolder === 'addressbook') {
      setPreviousFolder(activeFolder);
    }
    setActiveFolder('detail');
  };

  const handleReply = (mail: Mail) => {
    setComposeRecipient(mail.sender === 'Me' ? (mail.recipient || '') : mail.sender);
    setComposeSubject(`Re: ${mail.subject}`);
    setComposeBody(`\n\n--- Original Message ---\nFrom: ${mail.sender}\nSent: ${mail.date}\n\n${mail.content}`);
    setActiveFolder('compose');
    setSelectedMail(null);
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === currentMails.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(currentMails.map(m => m.id)));
    }
  };

  const toggleSelectOne = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleMarkAsRead = () => {
    if (selectedIds.size === 0) return;
    if (activeFolder === 'inbox') {
      setInboxMails(prev => prev.map(m => selectedIds.has(m.id) ? { ...m, isNew: false } : m));
    }
    setSelectedIds(new Set());
  };

  const handleRestoreSelected = () => {
    if (selectedIds.size === 0) return;
    const toRestore = trashMails.filter(m => selectedIds.has(m.id));
    setInboxMails(prev => [...prev, ...toRestore]);
    setTrashMails(prev => prev.filter(m => !selectedIds.has(m.id)));
    setSelectedIds(new Set());
    alert(lang === 'KR' ? '메일이 복원되었습니다.' : 'Mails have been restored.');
  };

  // ---------------------------------------------------------
  // [수정] 삭제 로직: 'sent' 폴더일 때 서버 API 호출 추가
  // ---------------------------------------------------------
  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;

    if (activeFolder === 'sent') {
      // 1. 보낸 메일함 삭제 로직 (서버 API 호출)
      if (!loginMember?.company_email) {
        alert("로그인 정보가 없습니다.");
        return;
      }

      if (window.confirm(lang === 'KR' ? '선택한 메일을 삭제하시겠습니까?' : 'Delete selected emails?')) {
        try {
          // 선택된 모든 메일에 대해 삭제 요청 병렬 전송
          const deletePromises = Array.from(selectedIds).map((id) =>
            fetchWithAuth(`http://localhost:8000/mails/${id}?sender_email=${loginMember.company_email}`, {
              method: 'DELETE'
            })
          );

          await Promise.all(deletePromises);

          // UI 업데이트: 보낸 메일함에서 제거
          setSentMails(prev => prev.filter(m => !selectedIds.has(m.id)));
          setSelectedIds(new Set());
          alert(lang === 'KR' ? '삭제되었습니다.' : 'Deleted.');
        } catch (error) {
          console.error('Failed to delete sent mails:', error);
          alert(lang === 'KR' ? '삭제 중 오류가 발생했습니다.' : 'Error occurred while deleting.');
        }
      }
    } else {
      // 2. 다른 폴더(inbox, trash) 삭제 로직 (기존 로직 유지)
      const toDelete = currentMails.filter(m => selectedIds.has(m.id));
      
      if (activeFolder === 'trash') {
        if (window.confirm(lang === 'KR' ? '선택한 메일을 영구 삭제하시겠습니까?' : 'Permanently delete selected emails?')) {
          setTrashMails(prev => prev.filter(m => !selectedIds.has(m.id)));
        }
      } else if (activeFolder === 'inbox') {
        // 받은 편지함에서는 휴지통으로 이동
        setInboxMails(prev => prev.filter(m => !selectedIds.has(m.id)));
        setTrashMails(prev => [...prev, ...toDelete.map(m => ({ ...m, isNew: false }))]);
      }
      setSelectedIds(new Set());
    }
  };

  const moveToTrash = (mail: Mail) => {
    if (previousFolder === 'inbox') {
      setInboxMails(inboxMails.filter(m => m.id !== mail.id));
      setTrashMails(prev => [...prev, { ...mail, isNew: false }]);
    } else if (previousFolder === 'sent') {
      // 보낸 메일함에서 상세 보기 후 삭제 시에도 API 호출이 필요하다면 여기서 처리해야 함.
      // 현재 UI 구조상 상세화면에서 '삭제' 버튼 클릭 시 호출됨.
      // 일관성을 위해 여기서는 리스트에서만 제거하거나 API 호출 추가 가능.
      // 우선 기존 로직대로 휴지통 UI로 이동시킵니다. (필요 시 API 호출로 변경)
      setSentMails(sentMails.filter(m => m.id !== mail.id));
      setTrashMails(prev => [...prev, { ...mail, isNew: false }]);
    }
    setSelectedMail(null);
    setActiveFolder('trash');
  };

  const deletePermanently = (id: string) => {
    if (window.confirm(lang === 'KR' ? '이 메일을 영구적으로 삭제하시겠습니까? 복구할 수 없습니다.' : 'Are you sure you want to permanently delete this email? This cannot be undone.')) {
      setTrashMails(prev => prev.filter(m => m.id !== id));
      setSelectedMail(null);
      setActiveFolder('trash');
    }
  };

  const renderFolderList = () => (
    <div className="w-20 lg:w-56 border-r border-gray-200 flex flex-col py-10 px-4 lg:px-6 space-y-10 transition-all duration-300">
      <button 
        onClick={() => { setActiveFolder('compose'); setSelectedMail(null); setSelectedIds(new Set()); setComposeRecipient(''); setComposeSubject(''); setComposeBody(''); }} 
        className={`flex flex-col items-center group transition-all ${activeFolder === 'compose' ? 'text-black' : 'text-gray-300'}`}
      >
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${activeFolder === 'compose' ? 'bg-black text-white' : 'bg-gray-50 group-hover:bg-black group-hover:text-white'}`}>
          <Icons.Plus className="w-6 h-6" />
        </div>
        <span className="mt-2 text-[10px] font-black uppercase tracking-widest hidden lg:block">{lang === 'KR' ? '메일 작성' : 'Compose'}</span>
      </button>

      <button 
        onClick={() => { setActiveFolder('sent'); setSelectedMail(null); setSelectedIds(new Set()); }} 
        className={`flex flex-col items-center group transition-all ${activeFolder === 'sent' ? 'text-black' : 'text-gray-300'}`}
      >
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${activeFolder === 'sent' ? 'bg-black text-white' : 'bg-gray-50 group-hover:bg-black group-hover:text-white'}`}>
          <Icons.Send className="w-6 h-6" />
        </div>
        <span className="mt-2 text-[10px] font-black uppercase tracking-widest hidden lg:block">{lang === 'KR' ? '보낸 메일함' : 'Sent'}</span>
      </button>

      <button 
        onClick={() => { setActiveFolder('addressbook'); setSelectedMail(null); setSelectedIds(new Set()); }} 
        className={`flex flex-col items-center group transition-all ${activeFolder === 'addressbook' ? 'text-black' : 'text-gray-300'}`}
      >
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${activeFolder === 'addressbook' ? 'bg-black text-white' : 'bg-gray-50 group-hover:bg-black group-hover:text-white'}`}>
          <Icons.Users className="w-6 h-6" />
        </div>
        <span className="mt-2 text-[10px] font-black uppercase tracking-widest hidden lg:block">{lang === 'KR' ? '주소록' : 'Contacts'}</span>
      </button>
    </div>
  );

  const renderContent = () => {
    if (activeFolder === 'addressbook') {
      return (
        <div className="flex-1 p-10 animate-in fade-in duration-300 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold">{lang === 'KR' ? '주소록' : 'Address Book'}</h2>
            <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
              <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
              <span className="text-gray-200">|</span>
              <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
            </button>
          </div>

          <div className="bg-gray-50 rounded-[40px] p-4 lg:p-8 border border-gray-100 shadow-sm overflow-hidden flex flex-col flex-1">
            <div className="hidden lg:grid lg:grid-cols-[120px_1fr_120px_100px_140px] gap-4 px-10 pb-4 border-b border-gray-200 text-[11px] font-black uppercase text-black tracking-widest">
              <span>{lang === 'KR' ? '성명' : 'Name'}</span>
              <span>{lang === 'KR' ? '메일 주소' : 'Email'}</span>
              <span>{lang === 'KR' ? '부서' : 'Department'}</span>
              <span>{lang === 'KR' ? '직급' : 'Position'}</span>
              <span>{lang === 'KR' ? '전화번호' : 'Phone'}</span>
            </div>
            <div className="overflow-y-auto flex-1 mt-4 space-y-4 lg:pr-2">
              {contacts.map((contact) => (
                <div key={contact.id} className="flex flex-col lg:grid lg:grid-cols-[120px_1fr_120px_100px_140px] gap-2 lg:gap-4 items-start lg:items-center bg-white p-6 lg:p-8 rounded-[24px] border border-transparent hover:border-black transition-all group shadow-sm">
                   <span className="text-lg md:text-xl lg:text-2xl font-black text-black">{contact.name}</span>
                  <span className="text-sm lg:text-base font-bold text-black truncate tracking-tight w-full">{contact.email}</span>
                  <div className="flex lg:contents items-center space-x-2 text-xs lg:text-sm font-bold text-black opacity-60 lg:opacity-100">
                    <span>{contact.dept}</span>
                    <span className="lg:hidden">|</span>
                    <span className="font-black uppercase tracking-tighter">{contact.position}</span>
                  </div>
                  <span className="text-xs lg:text-sm font-bold text-black opacity-60 lg:opacity-100">{contact.phone}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (activeFolder === 'compose') {
      return (
        <div className="flex-1 p-10 space-y-8 animate-in fade-in duration-300 overflow-y-auto">
          <button 
            onClick={() => setActiveFolder(previousFolder)}
            className="flex items-center text-xs font-black text-gray-300 hover:text-black transition-colors uppercase tracking-widest mb-4"
          >
            <span className="mr-1">←</span> {lang === 'KR' ? '뒤로 가기' : 'BACK'}
          </button>
          <div className="flex justify-between items-center mb-10">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold">{lang === 'KR' ? '메일 작성' : 'Compose Email'}</h2>
            <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
              <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
              <span className="text-gray-200">|</span>
              <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
            </button>
          </div>
          <div className="bg-gray-50 rounded-[40px] p-10 space-y-6 border border-gray-100 shadow-sm">
             <div className="grid grid-cols-1 gap-4">
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                  <label className="text-[10px] text-gray-400 block mb-1 uppercase font-black">{lang === 'KR' ? '수신자' : 'Recipient'}</label>
                  <input 
                    type="text"
                    value={composeRecipient}
                    onChange={(e) => setComposeRecipient(e.target.value)}
                    placeholder={lang === 'KR' ? '수신자 이메일 또는 이름을 입력하세요' : 'Enter recipient name or email'}
                    className="w-full text-lg font-bold bg-transparent outline-none"
                  />
                </div>
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                  <label className="text-[10px] text-gray-400 block mb-1 uppercase font-black">{lang === 'KR' ? '제목' : 'Subject'}</label>
                  <input 
                    type="text"
                    value={composeSubject}
                    onChange={(e) => setComposeSubject(e.target.value)}
                    placeholder={lang === 'KR' ? '제목을 입력하세요' : 'Enter subject'}
                    className="w-full text-lg font-bold bg-transparent outline-none"
                  />
                </div>
             </div>
             <textarea 
               className="w-full bg-white h-[300px] lg:h-[400px] p-6 lg:p-8 rounded-[24px] lg:rounded-[30px] border border-gray-100 outline-none focus:border-black text-base lg:text-lg resize-none font-medium shadow-sm transition-all"
               placeholder={lang === 'KR' ? '메일 내용을 입력하세요...' : 'Start typing your message...'}
               value={composeBody}
               onChange={(e) => setComposeBody(e.target.value)}
             ></textarea>
             <div className="flex justify-center pt-4">
               <button 
                onClick={handleSendMail}
                className="w-full bg-black text-white py-6 rounded-[24px] font-black text-xl hover:bg-white hover:text-black border-4 border-black transition-all shadow-2xl flex items-center justify-center group"
               >
                 {lang === 'KR' ? '메일 전송' : 'Send Mail'}
               </button>
             </div>
          </div>
        </div>
      );
    }

    if (activeFolder === 'detail' && selectedMail) {
      return (
        <div className="flex-1 p-10 space-y-8 animate-in fade-in slide-in-from-right-4 duration-300 overflow-y-auto max-h-screen text-left">
          <button 
            onClick={() => setActiveFolder(previousFolder)}
            className="flex items-center text-xs font-black text-gray-300 hover:text-black transition-colors uppercase tracking-widest mb-4"
          >
            <span className="mr-1">←</span> {lang === 'KR' ? '뒤로 가기' : 'BACK'}
          </button>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold">{lang === 'KR' ? '메일 읽기' : 'Read Email'}</h2>
            <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
              <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
              <span className="text-gray-200">|</span>
              <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
            </button>
          </div>
          <div className="bg-gray-50 rounded-[40px] p-10 space-y-8 border border-gray-100 shadow-xl mb-10 overflow-hidden flex flex-col">
              <div className="border-b border-gray-200 pb-8 space-y-4">
                <h3 className="text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight">{selectedMail.subject}</h3>
                <div className="flex justify-between items-center text-sm">
                  <div className="flex items-center space-x-6">
                    <span className="text-gray-400 uppercase font-black text-[10px] tracking-widest">Sender: <span className="text-black text-sm ml-1 font-bold">{selectedMail.sender}</span></span>
                    {selectedMail.recipient && <span className="text-gray-400 uppercase font-black text-[10px] tracking-widest">Recipient: <span className="text-black text-sm ml-1 font-bold">{selectedMail.recipient}</span></span>}
                  </div>
                  <span className="text-gray-400 font-bold">{selectedMail.date}</span>
                </div>
              </div>
              <div className="min-h-[300px] lg:min-h-[400px] max-h-[500px] overflow-y-auto text-base lg:text-xl leading-relaxed whitespace-pre-wrap py-4 font-medium pr-4">
                {selectedMail.content}
              </div>
              <div className="flex justify-end space-x-4 pt-10">
                {previousFolder !== 'trash' ? (
                  <>
                  </>
                ) : (
                  <>
                    <button onClick={() => {
                        setInboxMails(prev => [...prev, selectedMail]);
                        setTrashMails(prev => prev.filter(m => m.id !== selectedMail.id));
                        setSelectedMail(null);
                        setActiveFolder('inbox');
                        alert(lang === 'KR' ? '메일이 복원되었습니다.' : 'Mail has been restored.');
                    }} className="px-8 py-3 border-2 border-black hover:bg-black hover:text-white transition-all rounded-xl text-sm font-bold uppercase">{lang === 'KR' ? '복원' : 'Restore'}</button>
                    <button onClick={() => deletePermanently(selectedMail.id)} className="px-8 py-3 border-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white transition-all rounded-xl text-sm font-bold uppercase">{lang === 'KR' ? '영구 삭제' : 'Delete Permanently'}</button>
                  </>
                )}
              </div>
          </div>
        </div>
      );
    }

    return (
      <div className="flex-1 p-10 animate-in fade-in duration-300 overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-10">
          <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold">
            {activeFolder === 'inbox' ? (lang === 'KR' ? '받은 메일함' : 'Inbox') : 
             activeFolder === 'sent' ? (lang === 'KR' ? '보낸 메일함' : 'Sent') : 
             (lang === 'KR' ? '휴지통' : 'Trash')}
          </h2>
          <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
            <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
            <span className="text-gray-200">|</span>
            <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
          </button>
        </div>

        <div className="flex items-center space-x-6 mb-8 border-b border-gray-100 pb-4">
          <input 
            type="checkbox" 
            className="w-5 h-5 cursor-pointer accent-black" 
            checked={currentMails.length > 0 && selectedIds.size === currentMails.length}
            onChange={toggleSelectAll}
          />
          <button 
            onClick={toggleSelectAll}
            className="text-sm font-black text-gray-400 hover:text-black transition-colors uppercase tracking-widest"
          >
            {lang === 'KR' ? '전체 선택' : 'Select All'}
          </button>
          
          {activeFolder === 'trash' && (
            <button 
              onClick={handleRestoreSelected}
              className={`text-sm font-black uppercase tracking-widest transition-colors ${selectedIds.size > 0 ? 'text-black hover:underline' : 'text-gray-200 cursor-not-allowed'}`}
            >
              {lang === 'KR' ? '복원' : 'Restore'}
            </button>
          )}

          {activeFolder === 'inbox' && (
            <button 
              onClick={handleMarkAsRead}
              className={`text-sm font-black uppercase tracking-widest transition-colors ${selectedIds.size > 0 ? 'text-black hover:underline' : 'text-gray-200 cursor-not-allowed'}`}
            >
              {lang === 'KR' ? '읽음 처리' : 'Mark as Read'}
            </button>
          )}
          <button 
            onClick={handleDeleteSelected}
            className={`text-sm font-black uppercase tracking-widest transition-colors ${selectedIds.size > 0 ? 'text-black hover:underline' : 'text-gray-200 cursor-not-allowed'}`}
          >
            {lang === 'KR' ? '삭제' : 'Delete'}
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto flex-1 lg:pr-4">
          {currentMails.map((mail) => (
            <div 
              key={mail.id} 
              onClick={() => handleMailClick(mail)}
              className={`flex flex-col lg:flex-row lg:items-center group cursor-pointer py-4 lg:py-5 px-6 rounded-2xl transition-all border border-transparent 
                ${mail.isNew ? 'bg-gray-50 border-gray-100' : 'hover:bg-gray-50 hover:border-gray-100'}`}
            >
              <div className="flex items-center mb-2 lg:mb-0">
                <input 
                  type="checkbox" 
                  className="w-5 h-5 mr-6 lg:mr-8 cursor-pointer accent-black" 
                  checked={selectedIds.has(mail.id)}
                  onClick={(e) => toggleSelectOne(mail.id, e)}
                  onChange={() => {}} // Controlled component
                />
                <div className="w-8 flex-shrink-0 flex justify-start">
                  {mail.isNew && (
                    <div className="bg-black text-white w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-black">N</div>
                  )}
                </div>
                <span className={`w-36 lg:w-40 text-sm truncate mr-4 lg:mr-10 ${mail.isNew ? 'font-black text-black' : 'font-bold text-gray-400'}`}>
                  {mail.sender === 'Me' ? `To: ${mail.recipient}` : mail.sender}
                </span>
              </div>
              
              <div className="flex-1 flex justify-between items-center min-w-0">
                <span className={`flex-1 text-sm truncate pr-4 lg:pr-12 ${mail.isNew ? 'font-black text-black' : 'font-medium text-gray-800'}`}>
                  {mail.subject}
                </span>
                <span className={`w-24 lg:w-32 text-right text-[10px] lg:text-xs font-black transition-colors ${mail.isNew ? 'text-black' : 'text-gray-300 group-hover:text-black'}`}>
                  {mail.date}
                </span>
              </div>
            </div>
          ))}
          {currentMails.length === 0 && (
            <div className="py-32 text-center text-gray-300 font-bold text-xl uppercase tracking-widest animate-pulse">
              No messages found
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-full flex overflow-hidden bg-white">
      {renderFolderList()}
      {renderContent()}
    </div>
  );
};

export default MailView;