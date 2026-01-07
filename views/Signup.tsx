
import React, { useState, useEffect } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import authService from '../services/authService';

interface SignupProps {
  lang: Language;
  onToggleLang: () => void;
  onBack: () => void;
  onComplete: () => void;
}

const DEPARTMENTS = [
  { 
    name: '경영지원부', 
    enName: 'Corporate Support',
    code: 'HQ_MG',
    subs: [
      { name: '인사팀', enName: 'Human Resources', code: 'MG_HR' },
      { name: '재무회계팀', enName: 'Finance & Accounting', code: 'MG_FIN' },
      { name: '총무팀', enName: 'General Affairs', code: 'MG_GA' },
      { name: '법무팀', enName: 'Legal', code: 'MG_LEG' }
    ] 
  },
  { 
    name: '영업본부', 
    enName: 'Sales HQ',
    code: 'HQ_SL',
    subs: [
      { name: '국내영업팀', enName: 'Domestic Sales', code: 'SL_DOM' },
      { name: '해외영업팀', enName: 'Global Sales', code: 'SL_OVR' },
      { name: '영업관리팀', enName: 'Sales Operations', code: 'SL_MGT' },
      { name: 'CS팀', enName: 'Customer Success', code: 'SL_CS' }
    ] 
  },
  { 
    name: '기술연구소', 
    enName: 'R&D Center',
    code: 'HQ_IT',
    subs: [
      { name: '서비스기획팀', enName: 'Service Strategy', code: 'IT_PLN' },
      { name: '개발팀', enName: 'Engineering', code: 'IT_DEV' },
      { name: '디자인팀', enName: 'Design', code: 'IT_DSN' },
      { name: 'QA팀', enName: 'Quality Assurance', code: 'IT_QA' }
    ] 
  },
  { 
    name: '마케팅실', 
    enName: 'Marketing Dept',
    code: 'HQ_MK',
    subs: [
      { name: '퍼포먼스마케팅팀', enName: 'Performance Marketing', code: 'MK_PRF' },
      { name: '콘텐츠팀', enName: 'Content Strategy', code: 'MK_CON' },
      { name: '홍보/PR팀', enName: 'PR & Communications', code: 'MK_PR' }
    ] 
  },
  { 
    name: '생산/물류부', 
    enName: 'SCM & Production',
    code: 'HQ_PD',
    subs: [
      { name: '생산관리팀', enName: 'Production Planning', code: 'PD_MGT' },
      { name: '구매자재팀', enName: 'Procurement', code: 'PD_PUR' },
      { name: '물류운영팀', enName: 'Logistics Operations', code: 'PD_LOG' }
    ] 
  },
];

const POSITION_GROUPS = [
  { 
    name: '실무', 
    enName: 'Staff',
    subs: [
      { name: '사원', enName: 'Associate', id: 1 },
      { name: '주임', enName: 'Senior Associate', id: 2 },
      { name: '대리', enName: 'Assistant Manager', id: 3 }
    ] 
  },
  { 
    name: '관리', 
    enName: 'Management',
    subs: [
      { name: '과장', enName: 'Manager', id: 4 },
      { name: '차장', enName: 'Senior Manager', id: 5 },
      { name: '부장', enName: 'Director', id: 6 }
    ] 
  },
  { 
    name: '임원', 
    enName: 'Executive',
    subs: [
      { name: '이사', enName: 'Executive Director', id: 7 },
      { name: '상무', enName: 'Managing Director', id: 8 },
      { name: '전무', enName: 'Senior Managing Director', id: 9 }
    ] 
  },
  { 
    name: '경영진', 
    enName: 'C-Suite',
    subs: [
      { name: '대표이사', enName: 'CEO', id: 10 }
    ] 
  },
  { 
    name: '기타', 
    enName: 'Others',
    subs: [
      { name: '인턴', enName: 'Intern', id: 0 },
      { name: '프리랜서', enName: 'Freelancer', id: 11 }
    ] 
  },
];

const Signup: React.FC<SignupProps> = ({ lang, onToggleLang, onBack, onComplete }) => {
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [selectedPosition, setSelectedPosition] = useState<string | null>(null);
  const [expandedDept, setExpandedDept] = useState<string | null>(null);
  const [expandedPosition, setExpandedPosition] = useState<string | null>(null);
  const [gender, setGender] = useState<'M' | 'F' | null>(null);
  const [step, setStep] = useState<1 | 2>(1); // Mobile step state
  const [showAddressPopup, setShowAddressPopup] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    name: '', birth: '', phone: '', email: '', password: '', 
    address: '', ext: ''
  });
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  
  const [isDesktop, setIsDesktop] = useState(window.innerWidth >= 1024);

  useEffect(() => {
    const handleResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const t = {
    title: lang === 'KR' ? 'Create Account' : 'Create Account',
    basicInfo: lang === 'KR' ? '기본 정보' : 'Basic Info',
    deptInfo: lang === 'KR' ? '회사 및 주소' : 'Company & Address', 
    positionInfo: lang === 'KR' ? '직급 정보' : 'Position Info',
    addressInfo: lang === 'KR' ? '주소 정보' : 'Address Info',
    submit: lang === 'KR' ? '회원가입' : 'Sign Up', 
    back: lang === 'KR' ? '뒤로가기' : 'Back',
    fields: {
      name: lang === 'KR' ? '성명' : 'Name',
      gender: lang === 'KR' ? '성별' : 'Gender',
      birth: lang === 'KR' ? '생년월일' : 'Birth',
      phone: lang === 'KR' ? '전화번호' : 'Phone',
      email: lang === 'KR' ? '사내 이메일' : 'Work Email',
      password: lang === 'KR' ? '비밀번호' : 'Password',
      address: lang === 'KR' ? '주소' : 'Address',
      dept: lang === 'KR' ? '부서' : 'Dept',
      team: lang === 'KR' ? '부서' : 'Department', 
      extension: lang === 'KR' ? '내선 번호' : 'Extension',
      position: lang === 'KR' ? '직급' : 'Position',
    },
    addressPopup: {
      title: lang === 'KR' ? '도로명 / 우편번호 찾기' : 'Find Street Name / Zip Code',
      searchLabel: lang === 'KR' ? '검색어' : 'Search Term',
      streetAddress: lang === 'KR' ? '도로명 주소' : 'Street Address',
      detailAddress: lang === 'KR' ? '상세 주소 입력' : 'Enter Detailed Address',
      submit: lang === 'KR' ? '주소 입력' : 'Enter Address',
    }
  };

    const validateStep1 = () => {
      const errors = [];
      const filledItems = [];
      if (formData.name) filledItems.push('name'); else errors.push('name');
      if (gender) filledItems.push('gender'); else errors.push('gender');
      if (formData.birth) filledItems.push('birth'); else errors.push('birth');
      if (formData.phone) filledItems.push('phone'); else errors.push('phone');
      if (formData.email) filledItems.push('email'); else errors.push('email');
      if (formData.password) filledItems.push('password'); else errors.push('password');
      
      // 파트별 최소 3가지 선택/기입 체크
      const isPart1Valid = filledItems.length >= 3 && errors.length === 0;
      
      setValidationErrors(prev => [...prev.filter(e => !['name', 'gender', 'birth', 'phone', 'email', 'password'].includes(e)), ...errors]);
      return isPart1Valid;
    };

    const validateStep2 = () => {
      const errors = [];
      const filledItems = [];
      if (selectedDept) filledItems.push('dept'); else errors.push('dept');
      if (selectedPosition) filledItems.push('position'); else errors.push('position');
      

      // 파트2도 최소 3가지 기입/선택 체크
      const isPart2Valid = filledItems.length >= 2 && errors.length === 0;

      setValidationErrors(prev => [...prev.filter(e => !['dept', 'position'].includes(e)), ...errors]);
      return isPart2Valid;
    };

   const handleNext = () => {
     if (validateStep1()) {
       setStep(2);
     }
   };

   const handleSubmit = async () => {
     let step1Valid = validateStep1();
     let step2Valid = validateStep2();
     
     if (isDesktop ? (step1Valid && step2Valid) : (step === 2 && step2Valid)) {
        try {
            // Map data for backend
            const deptObj = DEPARTMENTS.flatMap(d => d.subs).find(s => selectedDept?.includes(s.name));
            const posObj = POSITION_GROUPS.flatMap(d => d.subs).find(s => selectedPosition?.includes(s.name));

            const signupData = {
                employee_name: formData.name,
                phone_number: formData.phone,
                job_rank_id: posObj?.id ?? 0,
                department_code: deptObj?.code || 'IT_DEV',
                home_address: formData.address,
                company_email: formData.email,
                login_password: formData.password,
                gender_code: gender,
                birth_date: formData.birth
            };
            console.log('Signup Data : ', signupData);
            await authService.signup(signupData);
            alert(lang === 'KR' ? '회원가입이 성공적으로 완료되었습니다.' : 'Signup Success!');
            onComplete();
        } catch (error: any) {
            console.error("Signup failed", error);
            alert(error.response?.data?.message || (lang === 'KR' ? '회원가입 실패' : 'Signup Failed'));
        }
     } else if (!isDesktop && step === 1 && step1Valid) {
        setStep(2);
     }
   };

   const renderBasicInfoSection = () => (
    <div className="flex-1 w-full">
         <div className="flex items-center gap-4 mb-10 border-b border-gray-100 pb-4">
             <div className="w-8 h-8 rounded-full border border-black flex items-center justify-center text-sm font-bold">
                 <Icons.ArrowUpRight className="w-4 h-4 transform rotate-45" />
             </div>
             <h2 className="text-3xl font-bold text-black">{t.basicInfo}</h2>
         </div>

         <div className="space-y-12 px-2">
              {[
                { label: t.fields.name, type: 'text', key: 'name' },
                { label: t.fields.gender, type: 'gender', key: 'gender' },
                { label: t.fields.birth, type: 'date', key: 'birth' },
                { label: t.fields.phone, type: 'tel', key: 'phone' },
                { label: t.fields.email, type: 'email', key: 'email' },
                { label: t.fields.password, type: 'password', key: 'password' },
              ].map((field) => (
                <div key={field.label} className="w-full">
                  {field.type === 'gender' ? (
                    <div className="flex flex-col space-y-4">
                      <label className={`text-sm font-bold ${validationErrors.includes('gender') ? 'text-red-500 underline' : 'text-black'}`}>{field.label}</label>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => { setGender('M'); setValidationErrors(prev => prev.filter(e => e !== 'gender')); }}
                          className={`flex-1 py-3 text-sm font-bold transition-all rounded-xl border ${gender === 'M' ? 'bg-black text-white border-black' : validationErrors.includes('gender') ? 'bg-white text-red-500 border-red-500' : 'bg-white text-gray-400 border-gray-200 hover:border-black hover:text-black'}`}
                        >
                          {lang === 'KR' ? '남 (Male)' : 'Male'}
                        </button>
                        <button 
                          onClick={() => { setGender('F'); setValidationErrors(prev => prev.filter(e => e !== 'gender')); }}
                          className={`flex-1 py-3 text-sm font-bold transition-all rounded-xl border ${gender === 'F' ? 'bg-black text-white border-black' : validationErrors.includes('gender') ? 'bg-white text-red-500 border-red-500' : 'bg-white text-gray-400 border-gray-200 hover:border-black hover:text-black'}`}
                        >
                           {lang === 'KR' ? '여 (Female)' : 'Female'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={`border-b ${validationErrors.includes(field.key) ? 'border-red-500' : 'border-gray-200'} pb-2 relative transition-all focus-within:border-black`}>
                      <label className={`block text-sm font-bold mb-1 ${validationErrors.includes(field.key) ? 'text-red-500 underline' : 'text-black'}`}>{field.label}</label>
                      <div className="relative cursor-pointer w-full" onClick={(e) => {
                           if(field.type === 'date') (e.target as HTMLElement).querySelector('input')?.showPicker?.();
                      }}>
                        <input 
                          type={field.type === 'date' && formData.birth ? 'date' : field.type === 'date' ? 'text' : field.type}
                          value={(formData as any)[field.key]}
                          onChange={(e) => {
                            setFormData(prev => ({ ...prev, [field.key]: e.target.value }));
                            if (validationErrors.includes(field.key)) setValidationErrors(prev => prev.filter(err => err !== field.key));
                          }}
                          className="w-full text-xl outline-none bg-transparent placeholder-transparent"
                          onClick={(e) => {
                            if (field.type === 'date') {
                               const el = e.target as HTMLInputElement;
                               el.type = 'date';
                               setTimeout(() => el.showPicker?.(), 0);
                            }
                          }}
                          onBlur={(e) => {
                            if (field.type === 'date' && !(e.target as HTMLInputElement).value) {
                               (e.target as HTMLInputElement).type = 'text';
                            }
                          }}
                          placeholder=""
                        />
                        {field.type === 'date' && (
                          <div className="absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none text-black">
                             <img src="./calendar-icon.png" alt="Calendar" className="w-5 h-5 object-contain" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
    </div>
  );

   const renderCompanyInfoSection = () => (
    <div className="flex-1 w-full">
         <div className="flex items-center gap-4 mb-10 border-b border-gray-100 pb-4">
             <div className="w-8 h-8 rounded-full border border-black flex items-center justify-center text-sm font-bold">
                 <Icons.ArrowUpRight className="w-4 h-4 transform rotate-45" />
             </div>
             <h2 className="text-3xl font-bold text-black">{t.deptInfo}</h2>
         </div>

          <div className="space-y-12 px-2">
               {/* Address */}
               <div className="w-full border-b border-gray-200 pb-2 relative transition-all focus-within:border-black">
                 <label className="block text-sm font-bold mb-1 text-black">{t.fields.address}</label>
                 <div className="flex items-center gap-4">
                   <input 
                     type="text" 
                     className="flex-1 text-xl outline-none bg-transparent" 
                     placeholder="" 
                     value={formData.address}
                     onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                   />
                   <button 
                     onClick={() => setShowAddressPopup(true)} 
                     className="bg-[#9CA3AF] text-white px-6 py-2 text-sm font-bold hover:bg-black transition-all whitespace-nowrap rounded-xl"
                   >
                     {lang === 'KR' ? '주소 찾기' : 'Find'}
                   </button>
                 </div>
               </div>

               {/* Department Selection */}
               <div className="flex flex-col space-y-4">
                  <label className={`text-sm font-bold ${validationErrors.includes('dept') ? 'text-red-500 underline' : 'text-black'}`}>{t.fields.dept}</label>
                  <div className={`grid grid-cols-2 gap-x-8 gap-y-6 p-4 rounded-xl border ${validationErrors.includes('dept') ? 'border-red-500' : 'border-transparent'}`}>
                      {DEPARTMENTS.map(dept => (
                           <div key={dept.name} className="relative">
                              <div 
                                 className="flex justify-between items-center cursor-pointer pb-2"
                                 onClick={() => setExpandedDept(expandedDept === dept.name ? null : dept.name)}
                              >
                                 <span className={`text-sm font-bold transition-colors ${selectedDept?.startsWith(dept.name) || expandedDept === dept.name ? 'text-black' : validationErrors.includes('dept') ? 'text-red-500 underline' : 'text-gray-500 hover:text-black'}`}>
                                   {selectedDept?.startsWith(dept.name) && selectedDept.includes(' - ') 
                                     ? selectedDept.split(' - ')[1] 
                                     : (lang === 'KR' ? dept.name : dept.enName)}
                                 </span>
                                 <Icons.Plus className={`w-5 h-5 transition-transform duration-300 ${expandedDept === dept.name ? 'rotate-45' : ''} ${validationErrors.includes('dept') ? 'text-red-500' : ''}`} />
                              </div>
                              
                              {expandedDept === dept.name && (
                                 <div className="absolute top-full left-0 w-full bg-white border border-gray-200 shadow-xl z-50 mt-1 rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-1">
                                   {dept.subs.map(sub => {
                                     const isSelected = selectedDept === dept.name + ' - ' + sub.name;
                                     return (
                                       <button 
                                         key={sub.name}
                                         onClick={(e) => {
                                           e.stopPropagation();
                                           setSelectedDept(dept.name + ' - ' + sub.name);
                                           setExpandedDept(null);
                                           setValidationErrors(prev => prev.filter(err => err !== 'dept'));
                                         }}
                                         className={`w-full text-left p-3 hover:bg-gray-50 text-xs font-bold border-b border-gray-50 last:border-0 flex justify-between items-center transition-colors ${isSelected ? 'text-black bg-gray-50' : 'text-gray-400'}`}
                                         disabled={isSelected}
                                       >
                                         <span>{lang === 'KR' ? sub.name : sub.enName}</span>
                                         {isSelected && <Icons.Check className="w-4 h-4 text-black" />}
                                       </button>
                                     );
                                   })}
                                 </div>
                              )}
                           </div>
                      ))}
                  </div>
               </div>

              {/* Position Selection */}
               <div className="flex flex-col space-y-4">
                  <label className={`text-sm font-bold ${validationErrors.includes('position') ? 'text-red-500 underline' : 'text-black'}`}>{t.fields.position}</label>
                  <div className={`grid grid-cols-2 gap-x-8 gap-y-6 p-4 rounded-xl border ${validationErrors.includes('position') ? 'border-red-500' : 'border-transparent'}`}>
                        {POSITION_GROUPS.map(group => (
                           <div key={group.name} className="relative">
                              <div 
                                 className="flex justify-between items-center cursor-pointer pb-2"
                                 onClick={() => setExpandedPosition(expandedPosition === group.name ? null : group.name)}
                              >
                                 <span className={`text-sm font-bold transition-colors ${selectedPosition?.startsWith(group.name) || expandedPosition === group.name ? 'text-black' : validationErrors.includes('position') ? 'text-red-500 underline' : 'text-gray-500 hover:text-black'}`}>
                                   {selectedPosition?.startsWith(group.name) && selectedPosition.includes(' - ') 
                                     ? selectedPosition.split(' - ')[1] 
                                     : (lang === 'KR' ? group.name : group.enName)}
                                 </span>
                                 <Icons.Plus className={`w-5 h-5 transition-transform duration-300 ${expandedPosition === group.name ? 'rotate-45' : ''} ${validationErrors.includes('position') ? 'text-red-500' : ''}`} />
                              </div>
  
                              {expandedPosition === group.name && (
                                 <div className="absolute top-full left-0 w-full bg-white border border-gray-200 shadow-xl z-50 mt-1 rounded-lg overflow-hidden animate-in fade-in slide-in-from-top-1">
                                   {group.subs.map(sub => {
                                     const isSelected = selectedPosition === group.name + ' - ' + sub.name;
                                     return (
                                       <button 
                                         key={sub.name}
                                         onClick={(e) => {
                                           e.stopPropagation();
                                           setSelectedPosition(group.name + ' - ' + sub.name);
                                           setExpandedPosition(null);
                                           setValidationErrors(prev => prev.filter(err => err !== 'position'));
                                         }}
                                         className={`w-full text-left p-3 hover:bg-gray-50 text-xs font-bold border-b border-gray-50 last:border-0 flex justify-between items-center transition-colors ${isSelected ? 'text-black bg-gray-50' : 'text-gray-400'}`}
                                         disabled={isSelected}
                                       >
                                         <span>{lang === 'KR' ? sub.name : sub.enName}</span>
                                         {isSelected && <Icons.Check className="w-4 h-4 text-black" />}
                                       </button>
                                     );
                                   })}
                                 </div>
                              )}
                           </div>
                        ))}
                  </div>
               </div>

          </div>
     </div>
   );

  return (
    <div className="h-full bg-white flex flex-col">
      <header className="px-10 py-6 flex justify-between items-center bg-white sticky top-0 z-30">
         <div className="flex-1"></div>
         <div className="flex items-center gap-10">
            <button onClick={onToggleLang} className="text-sm font-bold transition-all flex items-center space-x-1 uppercase">
              <span className={lang === 'EN' ? 'text-black' : 'text-gray-400'}>EN</span>
              <span className="text-gray-200">/</span>
              <span className={lang === 'KR' ? 'text-black' : 'text-gray-400'}>KR</span>
            </button>
         </div>
      </header>

      <main className="flex-1 overflow-y-auto px-6 py-4">
        <div className="max-w-6xl mx-auto w-full pb-20">
          <h1 className="text-6xl md:text-7xl font-medium tracking-tighter leading-none mb-20 text-center">{t.title}</h1>
          
          <div className="flex flex-col lg:flex-row gap-20 lg:gap-32 relative">
             <div className={`${!isDesktop && step !== 1 ? 'hidden' : 'block'} flex-1`}>
                 {renderBasicInfoSection()}
                 
                  {!isDesktop && (
                      <div className="mt-20 flex justify-end">
                         <button 
                          onClick={handleNext} 
                          className="bg-black text-white px-12 py-4 text-sm font-bold hover:bg-white hover:text-black border border-black transition-all rounded-xl"
                         >
                            {lang === 'KR' ? 'NEXT' : 'NEXT'}
                         </button>
                      </div>
                  )}
             </div>

             <div className={`${!isDesktop && step !== 2 ? 'hidden' : 'block'} flex-1 flex flex-col justify-between`}>
                 {renderCompanyInfoSection()}

                  <div className="mt-20 flex justify-end">
                      <button 
                        onClick={handleSubmit}
                        className="bg-black text-white px-12 py-4 text-sm font-bold hover:bg-white hover:text-black border border-black transition-all rounded-xl"
                      >
                        {t.submit}
                      </button>
                  </div>
             </div>
          </div>

        </div>
      </main>
      {showAddressPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white w-[500px] rounded-lg shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                <div className="flex items-center justify-between p-6 pb-4">
                    <h3 className="text-xl font-medium text-gray-500">{t.addressPopup.title}</h3>
                    <div className="flex items-center gap-4">
                        <svg className="w-6 h-6 text-black cursor-pointer" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                        <button onClick={() => setShowAddressPopup(false)}>
                            <svg className="w-6 h-6 text-black" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        </button>
                    </div>
                </div>
                <div className="p-6 pt-2 flex flex-col space-y-6">
                    <div>
                        <label className="block text-sm font-bold mb-2 text-gray-500">{t.addressPopup.searchLabel}</label>
                        <input type="text" className="w-full border-b border-gray-200 mb-6 py-2 outline-none font-bold text-black bg-transparent" placeholder={lang === 'KR' ? '검색어를 입력하세요' : 'Enter search term'} />
                        
                        <label className="block text-xl font-bold text-gray-400 mb-2">{t.addressPopup.streetAddress}</label>
                        <input type="text" className="w-full border-b border-gray-200 mb-6 py-2 outline-none text-xl font-bold text-black bg-transparent" />
                        
                        <label className="block text-xl font-bold text-gray-400 mb-2">{t.addressPopup.detailAddress}</label>
                        <input type="text" className="w-full border-b border-black mb-2 py-2 outline-none text-lg text-black bg-transparent" />
                    </div>
                </div>
                <div className="p-6 pt-0">
                    <button onClick={() => setShowAddressPopup(false)} className="w-full bg-black text-white py-4 font-bold rounded-xl text-lg hover:bg-gray-800 transition-colors">{t.addressPopup.submit}</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default Signup;
