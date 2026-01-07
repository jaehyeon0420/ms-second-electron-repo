import React, { useState } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import useUserStore from '../store/useUserStore';
import authService from '../services/authService';

interface LoginProps {
  lang: Language;
  onToggleLang: () => void;
  onLogin: () => void;
  onSignup: () => void;
}

const Login: React.FC<LoginProps> = ({ lang, onToggleLang, onLogin, onSignup }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [emailError, setEmailError] = useState(false);
  const setLoginData = useUserStore(state => state.setLoginData);
  
  const handleLogin = async () => {
    // 마스터 계정 체크 (Optional but kept for dev)
    if (email === 'master' && password === 'master') {
      const masterUser = { 
        employee_id: '0', 
        employee_name: 'Master', 
        job_rank_id: 1, 
        department_code: 'HQ_IT',
        company_email: 'master@deepnexus.com'
      };
      setLoginData(masterUser, 'master-token', 'master-refresh');
      onLogin();
      return;
    }

    const isEmailValid = email.includes('@') && email.includes('.');
    if (!isEmailValid) {
      setEmailError(true);
      return;
    }
    setEmailError(false);

    try {
        const data = await authService.login(email, password);
        // Login success - use structured data from backend
        if (data.member && data.token) {
            setLoginData(data.member, data.token.access_token, data.token.refresh_token);
            onLogin();
        }
    } catch (error: any) {
        const newAttempts = loginAttempts + 1;
        setLoginAttempts(newAttempts);
        
        if (newAttempts >= 5) {
            alert('관리자에게 문의 주세요. 02-000-0000');
        } else {
            const errorMsg = error.response?.data?.message || (lang === 'KR' ? '로그인 실패' : 'Login failed');
            alert(`${errorMsg} (시도: ${newAttempts}/5)`);
        }
    }
  };

  const t = {
    title: lang === 'KR' ? 'Login' : 'Login',
    email: lang === 'KR' ? '이메일' : 'Email',
    password: lang === 'KR' ? '비밀번호' : 'Password',
    remember: lang === 'KR' ? '로그인 정보 기억' : 'Remember me',
    loginBtn: lang === 'KR' ? '로그인' : 'Login',
    signupBtn: lang === 'KR' ? '회원가입' : 'Sign Up',
    placeholderEmail: lang === 'KR' ? '이메일을 입력하세요' : 'Enter your email',
  };

  return (
    <div className="flex flex-col min-h-screen bg-white px-8 md:px-0">
      <header className="p-8 flex justify-end">
        <button onClick={onToggleLang} className="text-sm font-black flex items-center space-x-2 uppercase group">
          <span className={lang === 'EN' ? 'text-black' : 'text-gray-300 group-hover:text-black'}>EN</span>
          <span className="text-gray-200">|</span>
          <span className={lang === 'KR' ? 'text-black' : 'text-gray-300 group-hover:text-black'}>KR</span>
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center max-w-lg mx-auto w-full">
        <h1 className="text-8xl font-medium mb-16 self-start tracking-tight">{t.title}</h1>
        
        <div className="w-full space-y-12 mb-16">
          <div className={`border-b ${emailError ? 'border-red-500' : 'border-gray-200'} pb-2 transition-colors`}>
            <label className="block text-sm font-bold mb-1">{t.email}</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(false);
              }}
              className="w-full text-xl outline-none focus:placeholder-transparent placeholder:text-gray-300 bg-transparent" 
              placeholder={t.placeholderEmail}
            />
          </div>

          <div className="border-b border-gray-200 pb-2 relative">
            <label className="block text-sm font-bold mb-1">{t.password}</label>
            <input 
              type={showPassword ? "text" : "password"} 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full text-xl outline-none placeholder:text-gray-300" 
              placeholder="••••••••••••••••"
            />
            <button 
              className={`absolute right-0 bottom-3 transition-colors ${showPassword ? 'text-black' : 'text-gray-300'} hover:text-black`}
              onClick={() => setShowPassword(!showPassword)}
            >
              <Icons.Eye className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="flex justify-between w-full items-center">
          <button 
            onClick={() => setRememberMe(!rememberMe)}
            className="flex items-center space-x-3 group"
          >
            <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${rememberMe ? 'bg-black border-black' : 'border-gray-200 group-hover:border-black'}`}>
              {rememberMe && <Icons.Check className="w-4 h-4 text-white" />}
            </div>
            <span className="text-sm font-medium">{t.remember}</span>
          </button>

          <div className="flex flex-col space-y-2 w-48">
            <button 
              onClick={handleLogin}
              className="bg-black text-white py-3 px-8 text-sm font-bold hover:bg-white hover:text-black border border-black transition-all rounded-xl"
            >
              {t.loginBtn}
            </button>
            <button 
              onClick={onSignup}
              className="bg-gray-400 text-white py-3 px-8 text-sm font-bold hover:bg-white hover:text-black border border-transparent hover:border-black transition-all rounded-xl"
            >
              {t.signupBtn}
            </button>
          </div>
        </div>
      </main>

      <footer className="p-8 text-center text-[10px] text-gray-300 tracking-wider">
        All copyrights are owned by DeepNexus
      </footer>
    </div>
  );
};

export default Login;
