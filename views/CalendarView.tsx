import React, { useState, useMemo, useEffect } from 'react';
import { Icons } from '../constants';
import { Language } from '../types';
import { fetchWithAuth } from '../common/fetchWithAuth';
import { useUserStore } from '../store/useUserStore';

interface CalendarViewProps {
  lang: Language;
  onToggleLang: () => void;
}

interface Reservation {
  date: number;
  month: number;
  year: number;
  times: string[];
  room: string;
  reservationIds: number[]; // [추가] 예약 ID 목록 저장
}

// 서버 응답 타입 정의
type MonthlyReservationResponse = Record<string, boolean>; 
interface DailyReservationItem {
  department_name: string | null;
  [key: string]: boolean | string | null | undefined;
}

const CalendarView: React.FC<CalendarViewProps> = ({ lang, onToggleLang }) => {
  const { loginMember } = useUserStore();

  const [selectedRoom, setSelectedRoom] = useState('SA');
  const [selectedRoomName, setSelectedRoomName] = useState('소회의실 A');
  const [selectedDay, setSelectedDay] = useState<number | null>(new Date().getDate());
  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [viewMode, setViewMode] = useState<'selection' | 'confirmed'>('selection');
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [monthlyReservations, setMonthlyReservations] = useState<MonthlyReservationResponse>({});
  const [dailyBookedStatus, setDailyBookedStatus] = useState<Record<string, string>>({});

  const [currentMonth, setCurrentMonth] = useState(0);
  const [currentYear, setCurrentYear] = useState(2026);

  const monthsKR = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
  const monthsEN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const rooms = [
    { 
      code : 'SA',
      name: lang === 'KR' ? '소회의실 A' : 'Small Room A', 
      capacity: lang === 'KR' ? '최대 10명' : 'Max 10',
      status: 'available' 
    },
    { 
      code : 'SB',
      name: lang === 'KR' ? '소회의실 B' : 'Small Room B', 
      capacity: lang === 'KR' ? '최대 20명' : 'Max 20',
      status: 'available' 
    },
    { 
      code : 'MA',
      name: lang === 'KR' ? '중회의실 A' : 'Medium Room A', 
      capacity: lang === 'KR' ? '최대 30명' : 'Max 30',
      status: 'available' 
    },
    { 
      code : 'MB',
      name: lang === 'KR' ? '중회의실 B' : 'Medium Room B', 
      capacity: lang === 'KR' ? '최대 30명' : 'Max 30',
      status: 'available' 
    },
    { 
      code : 'ALL',
      name: lang === 'KR' ? '외부 라운지' : 'Outdoor Lounge', 
      capacity: lang === 'KR' ? '최대 50명' : 'Max 50',
      status: 'available' 
    },
  ];

  const timeSlots = [
    '08:00 - 10:00', '10:00 - 12:00', '12:00 - 14:00', '14:00 - 16:00', 
    '16:00 - 18:00', '18:00 - 20:00', '20:00 - 22:00'
  ];

  const t = {
    title: lang === 'KR' ? '일정 예약' : 'Schedule Reservation',
    selectRoom: lang === 'KR' ? '회의실 선택' : 'Select Room',
    meetingDate: lang === 'KR' ? '예약 날짜' : 'Meeting Date',
    duration: lang === 'KR' ? '시간대 (중복 선택 가능)' : 'Duration (Multi-select)',
    unavailable: lang === 'KR' ? '사용 불가능' : 'Unavailable',
    available: lang === 'KR' ? '사용 가능' : 'Available',
    reserveBtn: lang === 'KR' ? '예약 진행하기' : 'Proceed with Reservation',
    confirmMsg: lang === 'KR' ? '예약이 완료되었습니다.' : 'Reservation Complete.',
    days: lang === 'KR' ? ['일','월','화','수','목','금','토'] : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],
    returnBtn: lang === 'KR' ? '예약 완료하기' : 'Complete Booking',
    cancelBtn: lang === 'KR' ? '예약 취소하기' : 'Cancel Reservation',
  };

  // 월별 예약 현황 조회
  useEffect(() => {
    const fetchMonthlyStatus = async () => {
      if (!loginMember?.employee_id) return;
      const yearMonth = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
      
      try {
        const response = await fetchWithAuth(
          `http://localhost:8000/meeting-rooms/reservations/monthly?meeting_room_id=${selectedRoom}&year_month=${yearMonth}&employee_id=${loginMember.employee_id}`,
          { method: 'GET' }
        );

        if (response.ok) {
          const data: MonthlyReservationResponse = await response.json();
          setMonthlyReservations(data);
        }
      } catch (error) {
        console.error('Failed to fetch monthly reservations:', error);
      }
    };
    fetchMonthlyStatus();
  }, [currentYear, currentMonth, selectedRoom, loginMember, refreshTrigger]);

  // 일별 예약 현황 조회
  useEffect(() => {
    const fetchDailyStatus = async () => {
      if (!selectedDay || !loginMember?.employee_id) {
        setDailyBookedStatus({});
        return;
      }

      const usageDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`;

      try {
        const response = await fetchWithAuth(
          `http://localhost:8000/meeting-rooms/reservations/daily?meeting_room_id=${selectedRoom}&usage_date=${usageDate}&employee_id=${loginMember.employee_id}`,
          { method: 'GET' }
        );

        if (response.ok) {
          const data: DailyReservationItem[] = await response.json();
          const newStatus: Record<string, string> = {};
          
          if (Array.isArray(data)) {
             data.forEach(item => {
                 const hourKey = Object.keys(item).find(key => key !== 'department_name');
                 if (hourKey && item[hourKey] === true) {
                     newStatus[hourKey] = item.department_name || (lang === 'KR' ? '예약됨' : 'Reserved');
                 }
             });
          }
          setDailyBookedStatus(newStatus);
        }
      } catch (error) {
        console.error('Failed to fetch daily reservations:', error);
        setDailyBookedStatus({});
      }
    };

    fetchDailyStatus();
    setSelectedTimes([]); 
  }, [selectedDay, currentYear, currentMonth, selectedRoom, loginMember, lang, refreshTrigger]);

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(prev => prev - 1);
    } else {
      setCurrentMonth(prev => prev - 1);
    }
    setSelectedDay(null);
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(prev => prev + 1);
    } else {
      setCurrentMonth(prev => prev + 1);
    }
    setSelectedDay(null);
  };

  const handleTimeToggle = (time: string) => {
    setSelectedTimes(prev => 
      prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]
    );
  };

  // [수정] 예약 요청 로직 (POST Request & ID 저장)
  const handleReserve = async () => {
    if (selectedDay && selectedTimes.length > 0) {
        if (!loginMember?.employee_id || !loginMember?.department_code) {
            alert(lang === 'KR' ? '로그인 정보가 없습니다.' : 'No login info.');
            return;
        }

        const usageDate = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`;

        try {
            // 선택된 각 시간대별로 API 요청 생성 (병렬 처리)
            const promises = selectedTimes.map(timeSlot => {
                const startTime = parseInt(timeSlot.split(':')[0]);
                const payload = {
                    department_code: loginMember.department_code,
                    employee_id: loginMember.employee_id,
                    meeting_room_id: selectedRoom,
                    usage_date: usageDate,
                    start_time: startTime
                };

                return fetchWithAuth('http://localhost:8000/meeting-rooms/reservations', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            });

            // 모든 요청 대기
            const responses = await Promise.all(promises);
            const allSuccess = responses.every(res => res.ok);

            if (allSuccess) {
                // [추가] 각 응답에서 reservation_id 추출
                const newIds: number[] = [];
                for (const res of responses) {
                    const data = await res.json(); // { "message": "...", "reservation_id": 10 }
                    if (data.reservation_id) {
                        newIds.push(data.reservation_id);
                    }
                }

                setRefreshTrigger(prev => prev + 1);

                // 성공 시 UI 상태 업데이트 (reservationIds 포함)
                const newReservation: Reservation = {
                    date: selectedDay,
                    month: currentMonth,
                    year: currentYear,
                    times: selectedTimes,
                    room: selectedRoomName, // UI 표시용 이름 저장
                    reservationIds: newIds
                };
                setReservations(prev => [...prev, newReservation]);
                setViewMode('confirmed');
            } else {
                alert(lang === 'KR' ? '일부 예약에 실패했습니다. 이미 예약된 시간일 수 있습니다.' : 'Some reservations failed.');
                setRefreshTrigger(prev => prev + 1); // 부분 성공 시에도 갱신
            }

        } catch (error) {
            console.error('Reservation error:', error);
            alert(lang === 'KR' ? '예약 중 오류가 발생했습니다.' : 'Error during reservation.');
        }
    }
  };

  // [수정] 예약 취소 로직 (DELETE Request)
  const handleCancelLastReservation = async () => {
    // 가장 최근 예약 정보 가져오기
    const lastReservation = reservations[reservations.length - 1];
    
    if (!lastReservation || !lastReservation.reservationIds || lastReservation.reservationIds.length === 0) {
        // 예약 정보가 없으면 그냥 화면만 돌림
        setReservations(prev => prev.slice(0, -1));
        setViewMode('selection');
        setSelectedTimes([]);
        return;
    }

    if (!loginMember?.employee_id) return;

    try {
        // DELETE 요청 (Body에 reservation_id_list 포함)
        console.log(lastReservation.reservationIds);
        console.log(loginMember.employee_id);
        const response = await fetchWithAuth('http://localhost:8000/meeting-rooms/reservations', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                reservation_id_list: lastReservation.reservationIds,
                employee_id: loginMember.employee_id
            })
        });

        if (response.ok) {
            alert(lang === 'KR' ? '예약이 취소되었습니다.' : 'Reservation cancelled.');
            
            // 데이터 갱신 및 UI 초기화
            setRefreshTrigger(prev => prev + 1);
            setReservations(prev => prev.slice(0, -1)); // State에서 제거
            setViewMode('selection');
            setSelectedTimes([]);
        } else {
            alert(lang === 'KR' ? '취소에 실패했습니다.' : 'Cancellation failed.');
        }
    } catch (error) {
        console.error('Cancellation error:', error);
        alert(lang === 'KR' ? '취소 중 오류가 발생했습니다.' : 'Error during cancellation.');
    }
  };

  const isDayReserved = (day: number) => {
    const dateKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return monthlyReservations[dateKey] === true;
  };

  const getMonthDisplay = () => {
    const monthName = lang === 'KR' ? monthsKR[currentMonth] : monthsEN[currentMonth];
    return lang === 'KR' ? `${currentYear}년 ${monthName}` : `${monthName} ${currentYear}`;
  };

  const getSlotStatus = (slot: string) => {
     const startHour = parseInt(slot.split(':')[0]).toString();
     const deptName = dailyBookedStatus[startHour];
     return {
         isBooked: deptName !== undefined,
         deptName: deptName
     };
  };

  const isDayFullyBooked = (day: number) => {
     return false; 
  };

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    
    const days = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  }, [currentMonth, currentYear]);

  if (viewMode === 'confirmed') {
    const confirmedReservation = reservations[reservations.length - 1];

    return (
      <div className="h-full flex flex-col items-center justify-center p-10 animate-in zoom-in-95 duration-500">
        <div className="bg-black text-white w-24 h-24 rounded-full flex items-center justify-center mb-10">
          <Icons.Check className="w-12 h-12" />
        </div>
        <h2 className="text-3xl md:text-5xl lg:text-6xl font-black mb-6 text-center">{t.confirmMsg}</h2>
        <div className="bg-gray-50 p-10 rounded-[40px] border border-gray-100 mb-12 w-full max-w-2xl text-center">
          <div className="space-y-4">
            <p className="text-2xl md:text-3xl font-bold">{confirmedReservation?.room}</p>
            <p className="text-lg md:text-xl font-medium text-gray-500">{confirmedReservation?.year}. {confirmedReservation?.month + 1}. {confirmedReservation?.date}</p>
            <div className="flex flex-wrap justify-center gap-3 mt-6">
              {confirmedReservation?.times.map(time => (
                <span key={time} className="px-4 py-2 bg-white rounded-full border border-gray-200 text-sm font-black">{time}</span>
              ))}
            </div>
          </div>
        </div>
        <div className="flex space-x-6">
          <button 
            onClick={() => { setViewMode('selection'); setSelectedTimes([]); }}
            className="px-8 lg:px-12 py-4 lg:py-5 bg-black text-white rounded-2xl font-black text-lg lg:text-xl hover:bg-white hover:text-black border-4 border-black transition-all shadow-2xl flex-1 max-w-[300px]"
          >
            {t.returnBtn}
          </button>
          <button 
            onClick={handleCancelLastReservation}
            className="px-8 lg:px-12 py-4 lg:py-5 bg-white text-black rounded-2xl font-black text-lg lg:text-xl hover:bg-black hover:text-white border-4 border-black transition-all shadow-2xl flex-1 max-w-[300px]"
          >
            {t.cancelBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col p-10 animate-in fade-in duration-500">
      <header className="flex justify-between items-center mb-10">
        <h2 className="text-4xl font-black uppercase tracking-tight">{t.title}</h2>
        <button onClick={onToggleLang} className="text-sm font-black transition-all flex items-center space-x-1 uppercase group">
          <span className={lang === 'EN' ? 'text-black' : 'text-gray-300'}>EN</span>
          <span className="text-gray-200">|</span>
          <span className={lang === 'KR' ? 'text-black' : 'text-gray-300'}>KR</span>
        </button>
      </header>

      <div className="flex flex-col lg:flex-row flex-1 lg:space-x-12 space-y-8 lg:space-y-0 overflow-y-auto lg:overflow-hidden pr-2">
        <div className="w-full lg:w-72 flex-shrink-0">
          <label className="text-[10px] text-gray-400 block mb-3 lg:mb-6 uppercase tracking-widest font-black">{t.selectRoom}</label>
          <div className="space-y-3 lg:space-y-4">
            {rooms.map(room => (
              <button 
                key={room.name}
                onClick={() => { setSelectedRoom(room.code); setSelectedRoomName(room.name); }}
                className={`w-full flex justify-between items-center py-4 lg:py-6 px-5 border-b border-gray-100 transition-all group rounded-2xl
                  ${selectedRoom === room.code ? 'bg-black text-white shadow-xl' : 'hover:bg-gray-50'}`}
              >
                <div className="flex flex-col items-start lg:px-2">
                  <span className={`text-lg lg:text-xl font-bold transition-colors ${selectedRoom === room.code ? 'text-white' : 'text-gray-300 group-hover:text-black'}`}>
                    {room.name}
                  </span>
                </div>
                {room.status === 'unavailable' ? (
                  <span className={`ml-4 lg:ml-0 text-[10px] px-3 py-1 rounded-full font-black uppercase ${selectedRoom === room.code ? 'bg-white/20 text-white' : 'bg-orange-50 text-orange-400'}`}>
                    {t.unavailable}
                  </span>
                ) : (
                  <span className={`ml-4 lg:ml-0 text-[10px] px-3 py-1 rounded-full font-black uppercase whitespace-nowrap ${selectedRoom === room.code ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-400'}`}>
                    {room.capacity}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:overflow-hidden">
           <div className="flex flex-col lg:flex-row lg:space-x-10 space-y-8 lg:space-y-0 mb-8 flex-1 lg:overflow-hidden p-[10px]">
              <div className="w-full lg:w-1/2 flex flex-col">
                <label className="text-[10px] text-gray-400 block mb-6 uppercase tracking-widest font-black">{t.meetingDate}</label>
                <div className="bg-white border border-gray-100 rounded-[30px] lg:rounded-[40px] p-6 shadow-2xl flex-1 flex flex-col min-h-[400px]">
                    <div className="flex justify-between items-center mb-6">
                      <span className="text-xl lg:text-2xl font-black">{getMonthDisplay()}</span>
                      <div className="flex space-x-4">
                        <Icons.ArrowUpRight 
                          className="w-5 h-5 -rotate-90 cursor-pointer hover:text-gray-400 transition-colors" 
                          onClick={handlePrevMonth}
                        />
                        <Icons.ArrowUpRight 
                          className="w-5 h-5 rotate-90 cursor-pointer hover:text-gray-400 transition-colors" 
                          onClick={handleNextMonth}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-7 gap-y-2 text-center flex-1 items-start">
                      {t.days.map(d => <span key={d} className="text-[10px] font-black text-gray-400 uppercase py-2">{d}</span>)}
                      {calendarDays.map((day, idx) => {
                        if (day === null) return <div key={`empty-${idx}`} />;
                        const fullyBooked = isDayFullyBooked(day);
                        return (
                          <button 
                            key={`day-${day}`} 
                            onClick={() => setSelectedDay(day)}
                            className={`w-9 h-9 mx-auto rounded-lg text-sm font-black transition-all flex items-center justify-center relative
                              ${selectedDay === day ? 'bg-black text-white shadow-xl' : 'hover:bg-gray-100'}
                              ${fullyBooked ? 'text-gray-300' : 'text-black'}
                            `}
                          >
                            {day}
                            {isDayReserved(day) && (
                              <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-blue-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                </div>
              </div>

              <div className="w-full lg:flex-1 flex flex-col">
                <label className="text-[10px] text-gray-400 block mb-6 uppercase tracking-widest font-black">{t.duration}</label>
                <div className="bg-white border border-gray-100 rounded-[30px] lg:rounded-[40px] overflow-hidden shadow-xl flex flex-col flex-1 h-full min-h-[400px]">
                    <div className="p-6 bg-gray-50 text-[10px] font-black text-gray-400 border-b border-gray-100 uppercase tracking-widest">Available Slots</div>
                    <div className="overflow-y-auto flex-1">
                      {timeSlots.map((slot, idx) => {
                        const { isBooked, deptName } = getSlotStatus(slot);
                        
                        return (
                          <button 
                            key={idx} 
                            onClick={() => !isBooked && handleTimeToggle(slot)}
                            disabled={isBooked}
                            className={`w-full text-left p-6 text-lg font-bold border-b border-gray-50 last:border-0 transition-all flex justify-between items-center
                              ${isBooked ? 'bg-gray-50 text-gray-300 cursor-not-allowed' : 
                                selectedTimes.includes(slot) ? 'bg-black text-white' : 'hover:bg-gray-50'}`}
                          >
                            <span>{slot}</span>
                            
                            {isBooked ? (
                                <span className="text-sm text-red-500 font-bold">{deptName}</span>
                            ) : (
                                selectedTimes.includes(slot) && <Icons.Check className="w-5 h-5" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                </div>
              </div>
           </div>

           {selectedDay && selectedTimes.length > 0 && (
             <div className="animate-in slide-in-from-bottom-4 fade-in duration-500 pb-10 mt-auto">
                <button 
                  onClick={handleReserve}
                  className="w-full bg-black text-white py-5 lg:py-6 rounded-[20px] lg:rounded-[30px] font-black text-xl hover:bg-white hover:text-black border-4 border-black transition-all shadow-2xl flex items-center justify-center group"
                >
                  {t.reserveBtn}
                  <Icons.ArrowUpRight className="w-6 h-6 lg:w-8 lg:h-8 ml-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                </button>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default CalendarView;