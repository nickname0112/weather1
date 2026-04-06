import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, MapPin, Wind, Droplets, Sun, Moon, Cloud, 
  CloudRain, CloudSnow, CloudLightning, CloudFog, Thermometer, Loader2, RefreshCw, Sparkles
} from 'lucide-react';

// WMO 날씨 코드를 한국어 설명과 아이콘으로 매핑하는 함수
const getWeatherInfo = (code, isDay) => {
  const info = {
    0: { text: '맑음', icon: isDay ? Sun : Moon },
    1: { text: '대체로 맑음', icon: isDay ? Cloud : Cloud },
    2: { text: '약간 흐림', icon: Cloud },
    3: { text: '흐림', icon: Cloud },
    45: { text: '안개', icon: CloudFog },
    48: { text: '짙은 안개', icon: CloudFog },
    51: { text: '가벼운 이슬비', icon: CloudRain },
    53: { text: '이슬비', icon: CloudRain },
    55: { text: '강한 이슬비', icon: CloudRain },
    56: { text: '가벼운 어는 이슬비', icon: CloudRain },
    57: { text: '강한 어는 이슬비', icon: CloudRain },
    61: { text: '가벼운 비', icon: CloudRain },
    63: { text: '비', icon: CloudRain },
    65: { text: '강한 비', icon: CloudRain },
    66: { text: '가벼운 어는 비', icon: CloudRain },
    67: { text: '강한 어는 비', icon: CloudRain },
    71: { text: '가벼운 눈', icon: CloudSnow },
    73: { text: '눈', icon: CloudSnow },
    75: { text: '강한 눈', icon: CloudSnow },
    77: { text: '싸락눈', icon: CloudSnow },
    80: { text: '가벼운 소나기', icon: CloudRain },
    81: { text: '소나기', icon: CloudRain },
    82: { text: '강한 소나기', icon: CloudRain },
    85: { text: '가벼운 눈보라', icon: CloudSnow },
    86: { text: '강한 눈보라', icon: CloudSnow },
    95: { text: '뇌우', icon: CloudLightning },
    96: { text: '가벼운 우박을 동반한 뇌우', icon: CloudLightning },
    99: { text: '강한 우박을 동반한 뇌우', icon: CloudLightning },
  };
  return info[code] || { text: '알 수 없음', icon: Cloud };
};

export default function App() {
  const [weather, setWeather] = useState(null);
  const [locationName, setLocationName] = useState('위치 확인 중...');
  const [searchQuery, setSearchQuery] = useState('');
  const [coords, setCoords] = useState(null);
  const [unit, setUnit] = useState('C'); // 'C' or 'F'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  
  // AI 추천 관련 상태 추가
  const [aiRecommendation, setAiRecommendation] = useState(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // 좌표로 날씨 데이터를 가져오는 함수
  const fetchWeather = useCallback(async (lat, lon, name) => {
    setLoading(true);
    setError(null);
    try {
      // Open-Meteo API 호출 (현재 날씨)
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const response = await fetch(url);
      
      if (!response.ok) throw new Error('날씨 데이터를 불러오는데 실패했습니다.');
      
      const data = await response.json();
      setWeather(data.current);
      setCoords({ lat, lon });
      if (name) setLocationName(name);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // 역지오코딩: 좌표로 지역 이름 가져오기
  const getLocationName = async (lat, lon) => {
    try {
      const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`);
      const data = await res.json();
      return data.city || data.locality || data.principalSubdivision || '알 수 없는 위치';
    } catch (e) {
      return '현재 위치';
    }
  };

  // 브라우저 위치 정보 가져오기
  const getCurrentLocation = useCallback(() => {
    setLoading(true);
    if (!navigator.geolocation) {
      setError('이 브라우저에서는 위치 정보를 지원하지 않습니다.');
      // 서울을 기본값으로 사용
      fetchWeather(37.5665, 126.9780, '서울');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const name = await getLocationName(latitude, longitude);
        fetchWeather(latitude, longitude, name);
      },
      (err) => {
        console.warn('위치 권한 거부됨, 서울 날씨를 기본으로 표시합니다.', err);
        fetchWeather(37.5665, 126.9780, '서울');
      },
      { timeout: 10000 }
    );
  }, [fetchWeather]);

  // 도시 이름으로 검색
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError(null);
    try {
      // OpenStreetMap Nominatim API 사용 (한글 및 다국어 검색 지원 강화)
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=1&accept-language=ko`);
      const data = await res.json();

      if (!data || data.length === 0) {
        throw new Error('도시를 찾을 수 없습니다.');
      }

      const { lat, lon, name, display_name } = data[0];
      
      // 화면에 표시할 이름: name 속성이 없으면 display_name의 첫 번째 부분 사용
      const locationTitle = name || display_name.split(',')[0];
      
      fetchWeather(parseFloat(lat), parseFloat(lon), locationTitle);
      setSearchQuery('');
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  // 초기 로드 시 위치 정보 가져오기
  useEffect(() => {
    getCurrentLocation();
  }, [getCurrentLocation]);

  // 10분마다 자동 업데이트 (600,000ms)
  useEffect(() => {
    if (!coords) return;
    
    const intervalId = setInterval(() => {
      console.log('10분 자동 업데이트 실행...');
      fetchWeather(coords.lat, coords.lon, locationName);
    }, 10 * 60 * 1000);

    return () => clearInterval(intervalId);
  }, [coords, locationName, fetchWeather]);

  // AI 옷차림 추천 가져오기 (날씨 데이터가 업데이트될 때마다 실행)
  useEffect(() => {
    if (!weather || !locationName) return;

    const fetchAiRecommendation = async () => {
      setIsAiLoading(true);
      setAiRecommendation(null);
      
      const weatherText = getWeatherInfo(weather.weather_code, weather.is_day).text;
      const prompt = `현재 ${locationName}의 날씨는 ${weatherText}, 체감 온도는 ${weather.apparent_temperature}도, 습도는 ${weather.relative_humidity_2m}%, 풍속은 ${weather.wind_speed_10m}km/h입니다. 이 날씨에 외출할 때 입기 좋은 옷차림과 챙겨야 할 아이템(우산 등)을 2~3문장으로 다정하게 추천해주세요.`;

      // 서버 통신 및 재시도 로직
      const fetchWithRetry = async () => {
        let delay = 1000;
        for (let i = 0; i < 3; i++) { // 로컬 서버 통신이므로 재시도 횟수를 3회로 조정
          try {
            // 백엔드 서버(localhost:5000)로 프롬프트 전송
            const res = await fetch('http://localhost:5000/api/recommend-clothing', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ prompt })
            });
            
            if (!res.ok) throw new Error('서버 응답 에러');
            return await res.json();
          } catch (err) {
            if (i === 2) throw err; // 3번 실패 시 에러 던짐
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2;
          }
        }
      };

      try {
        const data = await fetchWithRetry();
        // 백엔드(server.js)에서 보내주는 키 이름(recommendation)에 맞게 변경
        setAiRecommendation(data.recommendation || "옷차림 추천을 불러올 수 없습니다.");
      } catch (err) {
        setAiRecommendation("현재 AI 옷차림 추천 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.");
      } finally {
        setIsAiLoading(false);
      }
    };

    fetchAiRecommendation();
  }, [weather, locationName]);

  // 온도 변환 로직
  const getDisplayTemp = (tempC) => {
    if (unit === 'F') {
      return Math.round((tempC * 9/5) + 32);
    }
    return Math.round(tempC);
  };

  // 배경 색상 동적 결정 (낮/밤 및 날씨 상태 기반)
  const getBgGradient = () => {
    if (!weather) return 'from-blue-400 to-blue-600';
    if (weather.is_day === 0) return 'from-gray-800 to-gray-900'; // 밤
    
    // 낮인 경우 날씨에 따라
    if (weather.weather_code <= 3) return 'from-blue-400 to-blue-600'; // 맑음/흐림
    if (weather.weather_code >= 60 && weather.weather_code <= 67) return 'from-gray-500 to-gray-700'; // 비
    if (weather.weather_code >= 71 && weather.weather_code <= 77) return 'from-blue-200 to-gray-300'; // 눈
    return 'from-blue-500 to-indigo-600'; // 기본
  };

  return (
    <div className={`min-h-screen flex items-center justify-center p-4 bg-gradient-to-br ${getBgGradient()} transition-colors duration-1000`}>
      <div className="bg-white/10 backdrop-blur-lg border border-white/20 shadow-2xl rounded-3xl w-full max-w-md overflow-hidden text-white">
        
        {/* 헤더 및 검색 바 */}
        <div className="p-6 pb-0">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="도시 이름 검색 (예: 서울, Paris)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/20 border border-white/30 rounded-full py-2 pl-4 pr-10 text-white placeholder-white/70 focus:outline-none focus:ring-2 focus:ring-white/50 transition-all"
              />
              <button type="submit" className="absolute right-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white">
                <Search size={18} />
              </button>
            </div>
            <button 
              type="button" 
              onClick={getCurrentLocation}
              className="bg-white/20 hover:bg-white/30 p-2.5 border border-white/30 rounded-full transition-colors flex items-center justify-center"
              title="내 위치 사용"
            >
              <MapPin size={18} />
            </button>
          </form>

          {/* 에러 메시지 */}
          {error && (
            <div className="mt-4 p-3 bg-red-500/50 border border-red-500/50 rounded-xl text-sm text-center">
              {error}
            </div>
          )}
        </div>

        {/* 날씨 정보 표시 영역 */}
        <div className="p-6 flex flex-col items-center">
          {loading && !weather ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="animate-spin mb-4" size={40} />
              <p>날씨 정보를 불러오는 중...</p>
            </div>
          ) : weather ? (
            <>
              {/* 지역 이름 */}
              <h2 className="text-3xl font-bold tracking-tight text-center mt-2 flex items-center justify-center gap-2">
                {locationName.replace(', ', '\n')}
              </h2>
              <p className="text-sm text-white/70 mt-1 flex items-center gap-1">
                <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
                업데이트: {lastUpdated.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
              </p>

              {/* 날씨 아이콘 및 온도 */}
              <div className="mt-8 mb-6 flex flex-col items-center">
                {React.createElement(getWeatherInfo(weather.weather_code, weather.is_day).icon, { 
                  size: 96, 
                  strokeWidth: 1.5,
                  className: "drop-shadow-lg mb-4"
                })}
                
                <div className="flex items-start">
                  <span className="text-7xl font-bold tracking-tighter">
                    {getDisplayTemp(weather.temperature_2m)}
                  </span>
                  <div className="flex flex-col mt-2 ml-2">
                    <button 
                      onClick={() => setUnit('C')}
                      className={`text-xl font-medium transition-colors ${unit === 'C' ? 'text-white' : 'text-white/40 hover:text-white/70'}`}
                    >
                      °C
                    </button>
                    <div className="w-full h-px bg-white/30 my-0.5"></div>
                    <button 
                      onClick={() => setUnit('F')}
                      className={`text-xl font-medium transition-colors ${unit === 'F' ? 'text-white' : 'text-white/40 hover:text-white/70'}`}
                    >
                      °F
                    </button>
                  </div>
                </div>
                
                <p className="text-xl font-medium mt-2">
                  {getWeatherInfo(weather.weather_code, weather.is_day).text}
                </p>
              </div>

              {/* 세부 정보 (체감온도, 습도, 풍속) */}
              <div className="w-full grid grid-cols-3 gap-3 bg-black/10 rounded-2xl p-4 border border-white/10">
                <div className="flex flex-col items-center justify-center text-center">
                  <Thermometer size={20} className="mb-2 text-white/80" />
                  <span className="text-xs text-white/70 mb-1">체감 온도</span>
                  <span className="font-semibold text-lg">{getDisplayTemp(weather.apparent_temperature)}°</span>
                </div>
                
                <div className="flex flex-col items-center justify-center text-center border-x border-white/10">
                  <Droplets size={20} className="mb-2 text-white/80" />
                  <span className="text-xs text-white/70 mb-1">습도</span>
                  <span className="font-semibold text-lg">{weather.relative_humidity_2m}%</span>
                </div>
                
                <div className="flex flex-col items-center justify-center text-center">
                  <Wind size={20} className="mb-2 text-white/80" />
                  <span className="text-xs text-white/70 mb-1">풍속</span>
                  <span className="font-semibold text-lg">{weather.wind_speed_10m} <span className="text-xs font-normal">km/h</span></span>
                </div>
              </div>

              {/* AI 옷차림 추천 영역 */}
              <div className="w-full mt-4 bg-white/10 rounded-2xl p-4 border border-white/20 relative overflow-hidden">
                <div className="flex items-center gap-2 mb-2 text-yellow-300">
                  <Sparkles size={18} />
                  <span className="font-semibold text-sm">AI 옷차림 추천</span>
                </div>
                {isAiLoading ? (
                  <div className="flex items-center gap-3 text-white/80 text-sm py-3 px-2">
                    <Loader2 size={16} className="animate-spin text-yellow-300" />
                    <span>Gemini가 날씨를 분석하여 옷차림을 고민하고 있어요...</span>
                  </div>
                ) : (
                  <p className="text-sm text-white/95 leading-relaxed whitespace-pre-wrap px-1">
                    {aiRecommendation}
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="py-20 text-center text-white/70">
              데이터를 표시할 수 없습니다.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}