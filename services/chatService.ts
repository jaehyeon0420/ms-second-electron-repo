import { fetchWithAuth } from '../common/fetchWithAuth';

const CHAT_API_URL = 'https://your-azure-backend-api.azurewebsites.net/chat'; 
const STT_API_URL = 'http://localhost:8000/stt'; 

export const chatService = {
    async sendMessage(text: string, file?: File | null) {
        const formData = new FormData();
        formData.append('text', text);
        if (file) {
            formData.append('file', file);
        }

        try {
            // fetchWithAuth를 사용하므로 토큰 처리는 내부에서 수행됩니다.
            // FormData 전송 시 Content-Type 헤더를 직접 설정하면 안 됩니다 (브라우저가 boundary 자동 설정).
            const response = await fetchWithAuth(CHAT_API_URL, {
                method: 'POST',
                body: formData,
            });

            if (!response.ok) {
                throw new Error(`Chat API Error: ${response.status} ${response.statusText}`);
            }

            return await response.json();
        } catch (error) {
            console.error('Chat API Error:', error);
            throw error;
        }
    },

    async transcribeAudio(blob: Blob) {
        const formData = new FormData();
        // 파일명(recording.wav)을 명시해야 서버(FastAPI)가 확장자를 인식하기 좋습니다.
        formData.append('file', blob, 'recording.wav');

        try {
            const response = await fetchWithAuth(STT_API_URL, {
                method: 'POST',
                body: formData,
                // 여기서도 Content-Type 헤더를 설정하지 않습니다.
            });

            if (!response.ok) {
                throw new Error(`STT API Error: ${response.status} ${response.statusText}`);
            }

            return await response.json(); // Expected { transcript: "..." }
        } catch (error) {
            console.error('STT API Error:', error);
            throw error;
        }
    }
};

export default chatService;