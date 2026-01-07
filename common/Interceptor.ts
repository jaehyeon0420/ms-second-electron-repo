import axios, { AxiosInstance } from 'axios';
import { useUserStore } from '../store/useUserStore';

const BASE_URL = 'http://localhost:8000';

const createInstance = (): AxiosInstance => {
  const instance = axios.create({
    baseURL: BASE_URL,
    timeout: 10000,
  });

  // Request Interceptor
  instance.interceptors.request.use(
    (config) => {
      const accessToken = useUserStore.getState().accessToken;
      if (accessToken && config.headers) {
        config.headers.Authorization = `${accessToken}`;
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  // Response Interceptor
  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const originalRequest = error.config;
      
      // If 401 error and not already retrying
      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true;
        const refreshToken = useUserStore.getState().refreshToken;

        if (refreshToken) {
          try {
            const response = await axios.post(`${BASE_URL}/refresh`, {
              refresh_token: refreshToken
            });

            if (response.status === 200) {
              const newAccessToken = response.data.token.access_token;
              useUserStore.getState().setAccessToken(newAccessToken);
              
              // Update generic header for the instance (optional since request interceptor handles it)
              // originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
              
              return instance(originalRequest);
            }
          } catch (refreshError) {
            console.error('Token refresh failed:', refreshError);
            useUserStore.getState().clearLoginData();
            // Optional: redirect to login or force reload
            // window.location.href = '/login'; 
          }
        } else {
          useUserStore.getState().clearLoginData();
        }
      }
      return Promise.reject(error);
    }
  );

  return instance;
};

export default createInstance;
