import { useUserStore } from '../store/useUserStore';

const BASE_URL = 'http://localhost:8000';

export const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
  // 1. 현재 액세스 토큰 및 유저 정보 가져오기
  const store = useUserStore.getState();
  let accessToken = store.accessToken;

  // 2. 헤더에 토큰 주입
  const headers = {
    ...options.headers,
    ...(accessToken && { Authorization: `${accessToken}` }),
  };


  // STT 요청 시, Content-type이 'application/json'면 안됨.
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  } else if (options.body instanceof FormData) {
    // FormData인 경우 Content-Type 헤더를 명시적으로 제거 (혹시라도 들어있을 경우 대비)
    delete headers['Content-Type'];
  }

  // 3. 첫 번째 요청 시도
  let response = await fetch(url, { ...options, headers });

  // 4. 403(Forbidden) 에러 발생 시 토큰 갱신 로직 실행
  if (response.status === 403) {
    const { refreshToken, loginMember } = useUserStore.getState();

    // 리프레시 토큰과 바디에 넣을 회원 정보가 모두 있어야 함
    if (refreshToken && loginMember) {
      try {
   

        // 4-1. 리프레시 토큰 요청 (FastAPI 명세에 맞춤)
        const refreshResponse = await fetch(`${BASE_URL}/refresh`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'refreshToken': refreshToken // [수정] Header에 리프레시 토큰 추가 (FastAPI: Header(alias="refreshToken"))
          },
          // [수정] Body에 MemberInfo(loginMember) 정보 전달
          body: JSON.stringify(loginMember), 
        });

        if (refreshResponse.ok) {
          const data = await refreshResponse.json();
          // 서버 응답 구조에 따라 경로 확인 필요 (예: data.access_token 또는 data.token.access_token)
          // 보통 FastAPI에서 Token 모델을 리턴하면 data.access_token일 확률이 높음. 
          // 기존 코드 유지하되 확인 필요: data.token.access_token
          const newAccessToken = data.access_token || data.token?.access_token; 

          if (!newAccessToken) {
            throw new Error("New access token not found in response");
          }

          // 4-2. 스토어에 새 토큰 저장
          useUserStore.getState().setAccessToken(newAccessToken);

          // 4-3. 실패했던 원래 요청의 헤더를 새 토큰으로 교체
          const newHeaders = {
            ...options.headers,
            'Content-Type': 'application/json',
            Authorization: `${newAccessToken}`,
          };
          

          // 4-4. 원래 요청 재시도 (Retry)
          // 주의: 원래 요청의 options(method, body 등)를 그대로 유지해야 함
          response = await fetch(url, { ...options, headers: newHeaders });
          
        } else {
          // 리프레시 요청 자체가 실패한 경우 (예: 리프레시 토큰 만료)
          console.error('리프레시 토큰 만료 또는 유효하지 않음');
          useUserStore.getState().clearLoginData();
          // window.location.href = '/login'; 
        }
      } catch (error) {
        console.error('Token refresh failed:', error);
        useUserStore.getState().clearLoginData();
      }
    } else {
      // 리프레시 토큰이나 회원 정보가 없는 경우
      useUserStore.getState().clearLoginData();
    }
  }

  // 5. 최종 응답 반환
  return response;
};