import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  employee_id: string | number;
  employee_name: string;
  job_rank_id: number;
  department_code: string;
  company_email: string;
}

interface UserState {
  loginMember: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  setLoginData: (member: User, accessToken: string, refreshToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  clearLoginData: () => void;
}

export const useUserStore = create<UserState>()(
  persist(
    (set) => ({
      loginMember: null,
      accessToken: null,
      refreshToken: null,
      setLoginData: (member, accessToken, refreshToken) => 
        set({ loginMember: member, accessToken, refreshToken }),
      setAccessToken: (accessToken) => set({ accessToken }),
      clearLoginData: () => set({ loginMember: null, accessToken: null, refreshToken: null }),
    }),
    {
      name: 'user-storage',
    }
  )
);

export default useUserStore;
