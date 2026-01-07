import createInstance from '../common/Interceptor';

const authApi = createInstance();

export const authService = {
    async login(email: string, password: string) {
        const response = await authApi.post('/login', {
            company_email: email,
            login_password: password
        });
        return response.data;
    },

    async signup(data: any) {
        const response = await authApi.post('/signup', data);
        return response.data;
    },

    async logout() {
        // Zustand store should be cleared by the component
    }
};

export default authService;

