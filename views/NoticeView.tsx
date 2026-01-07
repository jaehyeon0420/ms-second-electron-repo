import React, { useState, useEffect } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import { fetchWithAuth } from '../common/fetchWithAuth';
import { useUserStore } from '../store/useUserStore';

interface NoticeItem {
  id: string;
  title: string;
  content: string;
  isNew: boolean;
  date: string;
  author: string;
}

interface NoticeViewProps {
  lang: Language;
  onToggleLang: () => void;
  userPosition: string;
}

// [수정] 사이드바 렌더링을 위한 부서 목록 키값 유지 (데이터는 비워둠)
const INITIAL_DEPT_KEYS = ['경영 지원', '기술 연구', '마케팅', '영업', '생산 / 물류'];
const INITIAL_PAR_DEPT_KEYS = ['HQ_MG', 'HQ_IT', 'HQ_MK', 'HQ_SL', '생산 / 물류'];

const AUTHORIZED_ROLES = ['과장', '차장', '부장', '이사', '상무', '전무', '대표이사', '경영진'];

// [추가] 백엔드 응답 타입 정의
interface AnnouncementListResponse {
  announcement_id: number;
  title: string;
  department_name: string;
  created_at: string;
}

interface AnnouncementDetailResponse {
  announcement_id: number;
  title: string;
  content: string;
  parent_department_code: string;
  department_name: string;
  employee_id: string;
  employee_name: string;
  created_at: string;
  updated_at?: string;
}

const NoticeView: React.FC<NoticeViewProps> = ({ lang, onToggleLang, userPosition }) => {
  const { loginMember } = useUserStore();
  const isAuthorized = AUTHORIZED_ROLES.some(role => userPosition.includes(role));
  
  const [viewMode, setViewMode] = useState<'list' | 'write' | 'detail'>('list');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'dept' | 'company'>('company');
  const [selectedDept, setSelectedDept] = useState('경영 지원');
  const [selectedParDeptCd, setSelectedParDeptCd] = useState('all');
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);

  // [수정] 초기 상태는 키값만 있고 내용은 빈 배열로 초기화 (서버에서 로드)
  const [deptNotices, setDeptNotices] = useState<Record<string, NoticeItem[]>>(
    INITIAL_DEPT_KEYS.reduce((acc, key) => ({ ...acc, [key]: [] }), {})
  );
  
  // [수정] 회사 공지 초기 상태 빈 배열
  const [companyNotices, setCompanyNotices] = useState<NoticeItem[]>([]);

  const [titleInput, setTitleInput] = useState('');
  const [contentInput, setContentInput] = useState('');
  const [writeTarget, setWriteTarget] = useState<'dept' | 'company'>('dept');

  // ------------------------------------------------------------------
  // [추가] 공지사항 목록 조회 (List Fetch)
  // ------------------------------------------------------------------
  useEffect(() => {
    const fetchNotices = async () => {
      if (!loginMember?.employee_id) return;

      // 1. 요청할 부서 코드 결정 (회사 전체 vs 특정 부서)
      // 회사 공지인 경우 'all', 부서 공지인 경우 선택된 부서 코드 사용
      const targetCode = categoryFilter === 'company' ? 'all' : selectedParDeptCd;

      try {
        const response = await fetchWithAuth(
          `http://localhost:8000/announcements?parent_department_code=${targetCode}&employee_id=${loginMember.employee_id}`, 
          { method: 'GET' }
        );

        if (response.ok) {
          const data: AnnouncementListResponse[] = await response.json();

          // 백엔드 데이터를 프론트엔드 NoticeItem 형식으로 매핑
          const mappedNotices: NoticeItem[] = data.map((item) => ({
            id: item.announcement_id.toString(),
            title: item.title,
            content: '', // 목록 조회 시에는 내용 없음 (상세 조회 시 채움)
            isNew: false, // 생성일 비교 로직 추가 가능
            date: String(item.created_at),
            author: item.department_name // 목록에서는 부서명 표시
          }));

          if (categoryFilter === 'company') {
            setCompanyNotices(mappedNotices);
          } else {
            setDeptNotices(prev => ({
              ...prev,
              [selectedDept]: mappedNotices
            }));
          }
        }
      } catch (error) {
        console.error('Failed to fetch notices:', error);
      }
    };

    // 필터가 변경되거나, 부서 탭이 변경될 때 조회
    // viewMode가 'list'로 돌아올 때(등록 후)도 실행됨
    if (viewMode === 'list') {
      fetchNotices();
    }
  }, [categoryFilter, selectedDept, selectedParDeptCd, loginMember, viewMode]);


  // ------------------------------------------------------------------
  // [수정] 공지사항 상세 조회 (Detail Fetch) 및 클릭 핸들러
  // ------------------------------------------------------------------
  const handleNoticeClick = async (notice: NoticeItem) => {
    if (!loginMember?.employee_id) return;

    try {
      // 서버에 상세 정보 요청
      const response = await fetchWithAuth(
        `http://localhost:8000/announcements/${notice.id}?employee_id=${loginMember.employee_id}`,
        { method: 'GET' }
      );

      if (response.ok) {
        const detailData: AnnouncementDetailResponse = await response.json();

        // 상세 정보로 NoticeItem 업데이트
        const fullNotice: NoticeItem = {
          ...notice,
          content: detailData.content,
          author: `${detailData.department_name} ${detailData.employee_name}`, // 상세에서는 작성자 이름까지 표시
          date: String(detailData.created_at)
        };

        setSelectedNotice(fullNotice);
        setViewMode('detail');

        // (선택 사항) 읽음 처리 로직이 있다면 여기서 호출
        if (notice.isNew) {
           // 로컬 상태 업데이트 로직 유지
           if (categoryFilter === 'company') {
             setCompanyNotices(prev => prev.map(n => n.id === notice.id ? { ...n, isNew: false } : n));
           } else {
             setDeptNotices(prev => ({
               ...prev,
               [selectedDept]: prev[selectedDept].map(n => n.id === notice.id ? { ...n, isNew: false } : n)
             }));
           }
        }
      } else {
        console.error('Failed to fetch notice detail');
        alert(lang === 'KR' ? '공지 내용을 불러오는데 실패했습니다.' : 'Failed to load notice content.');
      }
    } catch (error) {
      console.error('Error fetching notice detail:', error);
    }
  };

  // ------------------------------------------------------------------
  // [수정] 공지사항 등록 (POST Request)
  // ------------------------------------------------------------------
  const handleRegisterNotice = async () => {
    if (!titleInput.trim() || !contentInput.trim()) return;
    
    if (!loginMember?.employee_id) {
        alert(lang === 'KR' ? '로그인 정보가 없습니다.' : 'No login info.');
        return;
    }

    // 작성 대상 부서 코드 결정
    // 회사 전체 공지면 'all', 부서 공지면 선택된 부서 코드(selectedParDeptCd) 사용
    const targetDeptCode = writeTarget === 'company' ? 'all' : selectedParDeptCd;

    const payload = {
        title: titleInput,
        content: contentInput,
        parent_department_code: targetDeptCode,
        employee_id: loginMember.employee_id,
        job_rank_id: String(loginMember.job_rank_id) // FastAPI Schema: job_rank_id: str
    };

    try {
        const response = await fetchWithAuth('http://localhost:8000/announcements', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            alert(lang === 'KR' ? '공지가 등록되었습니다.' : 'Notice registered.');
            
            // 입력창 초기화
            setTitleInput('');
            setContentInput('');
            
            // 목록 화면으로 이동 -> useEffect가 동작하여 목록을 새로고침함
            setViewMode('list');
        } else {
            alert(lang === 'KR' ? '등록에 실패했습니다.' : 'Registration failed.');
            console.error('Registration failed:', response.status);
        }
    } catch (error) {
        console.error('Error registering notice:', error);
        alert(lang === 'KR' ? '서버 오류가 발생했습니다.' : 'Server error.');
    }
  };

  const handleDeleteNotice = (id: string) => {
    if (window.confirm(lang === 'KR' ? '작성한 공지를 삭제하시겠습니까?' : 'Delete your notice?')) {
      // *실제 구현 시*: DELETE API 호출 필요
      setDeptNotices(prev => ({
        ...prev,
        [selectedDept]: prev[selectedDept].filter(n => n.id !== id)
      }));
      setCompanyNotices(prev => prev.filter(n => n.id !== id));
      setViewMode('list');
      setSelectedNotice(null);
    }
  };

  const resetFilters = () => {
    setCategoryFilter('company');
    setViewMode('list');
    setSelectedNotice(null);
  };

  const renderNoticeItem = (notice: NoticeItem) => (
    <div 
      onClick={() => handleNoticeClick(notice)}
      className="flex justify-between items-center py-6 border-b border-gray-200 group cursor-pointer hover:bg-white px-6 rounded-2xl transition-all"
    >
      <div className="flex items-center space-x-4">
        <span className="text-xl font-bold text-black transition-all group-hover:translate-x-1">{notice.title}</span>
        {notice.isNew && (
          <div className="bg-black text-white w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black">N</div>
        )}
      </div>
      <div className="flex flex-col lg:flex-row items-end lg:items-center space-y-1 lg:space-y-0 lg:space-x-4 flex-shrink-0 ml-4">
        <span className="text-[10px] lg:text-xs text-black lg:text-gray-200 font-black whitespace-nowrap">{notice.author}</span>
        <span className="text-[10px] lg:text-xs text-gray-300 font-bold whitespace-nowrap">{notice.date}</span>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col p-10 animate-in fade-in duration-300">
      <header className="flex flex-col mb-10 space-y-4">
        {((isAuthorized && categoryFilter !== 'all') || viewMode !== 'list') && (
          <button 
            onClick={resetFilters}
            className="flex items-center text-xs font-black text-gray-300 hover:text-black transition-colors uppercase tracking-widest self-start"
          >
            <span className="mr-1">←</span> {lang === 'KR' ? '뒤로 가기' : 'BACK'}
          </button>
        )}
        <div className="flex justify-between items-center">
          <h2 className="text-4xl font-bold text-black uppercase">
            {categoryFilter === 'dept' ? (lang === 'KR' ? `${selectedDept} 전체 공지` : `${selectedDept} All Notices`) : 
             categoryFilter === 'company' ? (lang === 'KR' ? '회사 전체 공지' : 'Company All Notices') : 
             (lang === 'KR' ? '알림판' : 'Notice Board')}
          </h2>
          <div className="flex items-center space-x-6">
            <span className="text-xs font-black text-gray-400 uppercase tracking-widest px-3 py-1 border border-gray-100 rounded-full">{userPosition}</span>
            <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
            <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
            <span className="text-gray-200">|</span>
            <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row flex-1 lg:space-x-12 space-y-8 lg:space-y-0 overflow-y-auto lg:overflow-hidden">
        {viewMode === 'list' && (categoryFilter === 'all' || categoryFilter === 'dept' || categoryFilter === 'company') && (
          <div className="w-full lg:w-64 lg:border-r lg:border-gray-100 lg:pr-8 space-y-6 lg:space-y-12 animate-in slide-in-from-left-4 duration-300">
            <div>
              <label className="text-[10px] text-gray-400 block mb-3 lg:mb-6 uppercase tracking-[0.2em] font-black">{lang === 'KR' ? '필터' : 'Filter'}</label>
              <div className="flex flex-col space-y-2 lg:space-y-6 pb-2 lg:pb-0">
                <button 
                  onClick={() => {
                    setCategoryFilter('company');
                    setSelectedNotice(null);
                    setViewMode('list');
                  }}
                  className={`text-left py-2 text-xl lg:text-2xl font-bold border-b-2 transition-all ${categoryFilter === 'company' ? 'border-black text-black' : 'border-transparent text-gray-200 hover:text-black'}`}
                >
                  {lang === 'KR' ? '회사 전체 공지' : 'Company-wide Notice'}
                </button>
                {/* INITIAL_DEPT_KEYS를 사용하여 사이드바 버튼 유지 */}
                {INITIAL_DEPT_KEYS.map(function(dept, index){
                  return (
                    <button 
                    key={dept}
                    onClick={() => {
                      setSelectedDept(dept);
                      setSelectedParDeptCd(INITIAL_PAR_DEPT_KEYS[index]);
                      setCategoryFilter('dept');
                      setSelectedNotice(null);
                      setViewMode('list');
                    }}
                    className={`text-left py-2 text-xl lg:text-2xl font-bold border-b-2 transition-all ${categoryFilter === 'dept' && selectedDept === dept ? 'border-black text-black' : 'border-transparent text-gray-200 hover:text-black'}`}
                  >
                    {dept}
                  </button>
                  )
                })}
                
              </div>
            </div>
          </div>
        )}

        <div className="flex-1 lg:overflow-y-auto lg:pr-4">
          {viewMode === 'list' && (
            <div className="bg-gray-50 rounded-[30px] lg:rounded-[40px] p-6 lg:p-10 space-y-12 lg:space-y-16 border border-gray-100 shadow-sm animate-in fade-in duration-300 min-h-full">
               {(categoryFilter === 'all' || categoryFilter === 'dept') && (
                 <div className="animate-in fade-in duration-500">
                     <div className="flex items-center justify-between mb-6 lg:mb-10 w-full px-2">
                       <div className="flex items-center space-x-2">
                         <h3 className="text-lg lg:text-xl font-black uppercase tracking-widest text-black">{lang === 'KR' ? `${selectedDept} 공지` : `${selectedDept} Notice`}</h3>
                         <Icons.ArrowUpRight className="w-5 h-5 lg:w-6 lg:h-6 text-gray-200" />
                       </div>
                       {isAuthorized && (
                         <button 
                           onClick={() => { setWriteTarget('dept'); setViewMode('write'); }} 
                           className="p-3 bg-black text-white rounded-full hover:bg-white hover:text-black transition-all border border-black shadow-lg"
                           title={lang === 'KR' ? '공지 작성' : 'Write Notice'}
                         >
                           <Icons.Plus className="w-4 h-4" />
                         </button>
                       )}
                     </div>
                   <div className="space-y-2">
                     {/* 선택된 부서의 공지사항 렌더링 */}
                     {(deptNotices[selectedDept] || []).map((n) => (
                       <React.Fragment key={n.id}>
                         {renderNoticeItem(n)}
                       </React.Fragment>
                     ))}
                     {/* 데이터가 없을 경우 안내 메시지 */}
                     {(deptNotices[selectedDept] || []).length === 0 && (
                        <div className="text-center py-10 text-gray-400 font-bold">
                            {lang === 'KR' ? '등록된 공지가 없습니다.' : 'No notices found.'}
                        </div>
                     )}
                   </div>
                 </div>
               )}

               {(categoryFilter === 'all' || categoryFilter === 'company') && (
                 <div className="animate-in fade-in duration-500">
                     <div className="flex items-center justify-between mb-6 lg:mb-10 w-full px-2">
                       <div className="flex items-center space-x-2">
                         <h3 className="text-lg lg:text-xl font-black uppercase tracking-widest text-black">{lang === 'KR' ? '회사 전체 공지' : 'Company Notice'}</h3>
                         <Icons.ArrowUpRight className="w-5 h-5 lg:w-6 lg:h-6 text-gray-200" />
                       </div>
                       {isAuthorized && (
                         <button 
                           onClick={() => { setWriteTarget('company'); setViewMode('write'); }} 
                           className="p-3 bg-black text-white rounded-full hover:bg-white hover:text-black transition-all border border-black shadow-lg"
                           title={lang === 'KR' ? '공지 작성' : 'Write Notice'}
                         >
                           <Icons.Plus className="w-4 h-4" />
                         </button>
                       )}
                     </div>
                   <div className="space-y-2">
                     {companyNotices.map((n) => (
                       <React.Fragment key={n.id}>
                         {renderNoticeItem(n)}
                       </React.Fragment>
                     ))}
                     {companyNotices.length === 0 && (
                        <div className="text-center py-10 text-gray-400 font-bold">
                            {lang === 'KR' ? '등록된 공지가 없습니다.' : 'No notices found.'}
                        </div>
                     )}
                   </div>
                 </div>
               )}
            </div>
          )}

          {viewMode === 'write' && (
            <div className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500 max-w-4xl mx-auto">
               <div className="flex items-center space-x-6">
                <h3 className="text-4xl font-bold">{lang === 'KR' ? '공지 작성' : 'Write Notice'}</h3>
                <span className="text-sm font-black text-gray-400 uppercase tracking-widest">
                  Post to: {writeTarget === 'company' ? (lang === 'KR' ? '회사 전체' : 'Company-wide') : selectedDept}
                </span>
               </div>
               <div className="space-y-10">
                 <div className="border-b-2 border-gray-100 pb-4 focus-within:border-black transition-colors">
                  <input 
                    type="text" 
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    className="w-full text-3xl font-black outline-none bg-transparent placeholder:text-gray-100" 
                    placeholder={lang === 'KR' ? "공지 제목을 입력하세요" : "Enter notice title"} 
                  />
                 </div>
                 <div className="bg-gray-50 rounded-[40px] p-10 h-[500px] border border-gray-100 focus-within:border-black transition-colors shadow-inner">
                   <textarea 
                    value={contentInput}
                    onChange={(e) => setContentInput(e.target.value)}
                    className="w-full h-full bg-transparent outline-none resize-none text-xl font-medium" 
                    placeholder={lang === 'KR' ? "공지 내용을 입력해주세요" : "Enter notice content"}
                   ></textarea>
                 </div>
                 <div className="flex justify-end space-x-6">
                   <button 
                    onClick={() => { setTitleInput(''); setContentInput(''); setViewMode('list'); }} 
                    className="px-12 py-4 text-sm font-black border-2 border-black hover:bg-black hover:text-white transition-all rounded-2xl uppercase tracking-widest"
                   >
                    {lang === 'KR' ? '취소' : 'Cancel'}
                   </button>
                   <button 
                    onClick={handleRegisterNotice} 
                    className="px-12 py-4 text-sm font-black bg-black text-white hover:bg-white hover:text-black border-2 border-black transition-all rounded-2xl uppercase tracking-widest shadow-xl"
                   >
                    {lang === 'KR' ? '공지 등록' : 'Register'}
                   </button>
                 </div>
               </div>
            </div>
          )}

          {viewMode === 'detail' && selectedNotice && (
            <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500 max-w-4xl mx-auto">
               <div className="flex items-center justify-between border-b border-gray-100 pb-8">
                  <div className="flex items-center space-x-6">
                    <div className="space-y-1">
                      <h3 className="text-4xl font-bold leading-tight">{selectedNotice.title}</h3>
                      <div className="flex items-center space-x-4 text-sm text-gray-400 font-bold">
                        <span>{selectedNotice.author}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-200"></span>
                        <span>{selectedNotice.date}</span>
                      </div>
                    </div>
                  </div>
                  {selectedNotice.author === 'Me' && (
                    <button 
                      onClick={() => handleDeleteNotice(selectedNotice.id)}
                      className="text-black hover:opacity-60 p-2 transition-opacity"
                      title="Delete notice"
                    >
                      <Icons.Trash className="w-8 h-8" />
                    </button>
                  )}
               </div>
               
               <div className="bg-gray-50 rounded-[40px] p-12 min-h-[400px] border border-gray-100 shadow-sm">
                  <p className="text-2xl font-medium leading-relaxed whitespace-pre-wrap text-black">
                    {/* 내용이 없으면 로딩중 메시지 (거의 안보임) */}
                    {selectedNotice.content || (lang === 'KR' ? '내용을 불러오는 중...' : 'Loading content...')}
                  </p>
               </div>

               <div className="flex justify-end pt-10">
                  <button 
                    onClick={() => setViewMode('list')}
                    className="px-16 py-5 bg-black text-white rounded-2xl font-black text-xl hover:bg-white hover:text-black border-4 border-black transition-all shadow-2xl"
                  >
                    {lang === 'KR' ? '목록으로 돌아가기' : 'Back to List'}
                  </button>
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NoticeView;