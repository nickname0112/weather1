import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  Loader2,
  MapPin,
  Moon,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import './App.css';

const DEFAULT_LOCATION = {
  name: '서울',
  lat: 37.5665,
  lon: 126.978,
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:5000';

const weatherCodeMap = {
  0: { text: '맑음', icon: Sun },
  1: { text: '대체로 맑음', icon: Sun },
  2: { text: '부분적으로 흐림', icon: Cloud },
  3: { text: '흐림', icon: Cloud },
  45: { text: '안개', icon: CloudFog },
  48: { text: '짙은 안개', icon: CloudFog },
  51: { text: '약한 이슬비', icon: CloudRain },
  53: { text: '이슬비', icon: CloudRain },
  55: { text: '강한 이슬비', icon: CloudRain },
  56: { text: '약한 어는 이슬비', icon: CloudRain },
  57: { text: '강한 어는 이슬비', icon: CloudRain },
  61: { text: '약한 비', icon: CloudRain },
  63: { text: '비', icon: CloudRain },
  65: { text: '강한 비', icon: CloudRain },
  66: { text: '약한 어는 비', icon: CloudRain },
  67: { text: '강한 어는 비', icon: CloudRain },
  71: { text: '약한 눈', icon: CloudSnow },
  73: { text: '눈', icon: CloudSnow },
  75: { text: '강한 눈', icon: CloudSnow },
  77: { text: '싸락눈', icon: CloudSnow },
  80: { text: '약한 소나기', icon: CloudRain },
  81: { text: '소나기', icon: CloudRain },
  82: { text: '강한 소나기', icon: CloudRain },
  85: { text: '약한 눈 소나기', icon: CloudSnow },
  86: { text: '강한 눈 소나기', icon: CloudSnow },
  95: { text: '뇌우', icon: CloudLightning },
  96: { text: '약한 우박을 동반한 뇌우', icon: CloudLightning },
  99: { text: '강한 우박을 동반한 뇌우', icon: CloudLightning },
};

function getWeatherInfo(code, isDay) {
  if (code === 0 || code === 1) {
    return {
      text: weatherCodeMap[code].text,
      icon: isDay ? Sun : Moon,
    };
  }

  return weatherCodeMap[code] || { text: '정보 없음', icon: Cloud };
}

function toFahrenheit(tempCelsius) {
  return Math.round((tempCelsius * 9) / 5 + 32);
}

function getGradientClass(weather) {
  if (!weather) return 'sky-day';
  if (weather.is_day === 0) return 'sky-night';
  if (weather.weather_code >= 60 && weather.weather_code <= 67) return 'sky-rain';
  if (weather.weather_code >= 71 && weather.weather_code <= 86) return 'sky-snow';
  if (weather.weather_code >= 95) return 'sky-storm';
  return 'sky-day';
}

export default function App() {
  const [weather, setWeather] = useState(null);
  const [locationName, setLocationName] = useState('위치를 확인하는 중...');
  const [searchQuery, setSearchQuery] = useState('');
  const [coords, setCoords] = useState(null);
  const [unit, setUnit] = useState('C');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [aiRecommendation, setAiRecommendation] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const weatherInfo = useMemo(() => {
    if (!weather) return { text: '-', icon: Cloud };
    return getWeatherInfo(weather.weather_code, weather.is_day);
  }, [weather]);

  const displayTemp = (tempCelsius) => {
    if (unit === 'F') return toFahrenheit(tempCelsius);
    return Math.round(tempCelsius);
  };

  const fetchWeather = useCallback(async (lat, lon, name) => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&timezone=auto`,
      );

      if (!response.ok) {
        throw new Error('날씨 정보를 불러오지 못했습니다.');
      }

      const data = await response.json();
      setWeather(data.current);
      setCoords({ lat, lon });
      setLocationName(name);
      setLastUpdated(new Date());
    } catch (fetchError) {
      setError(fetchError.message || '날씨 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  const getLocationName = useCallback(async (lat, lon) => {
    try {
      const response = await fetch(
        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ko`,
      );
      const data = await response.json();
      return data.city || data.locality || data.principalSubdivision || '현재 위치';
    } catch {
      return '현재 위치';
    }
  }, []);

  const loadDefaultLocation = useCallback(async () => {
    await fetchWeather(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon, DEFAULT_LOCATION.name);
  }, [fetchWeather]);

  const getCurrentLocation = useCallback(() => {
    setLoading(true);
    setError('');

    if (!navigator.geolocation) {
      setError('이 브라우저에서는 위치 정보를 지원하지 않습니다. 서울 기준으로 보여드릴게요.');
      loadDefaultLocation();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        const name = await getLocationName(latitude, longitude);
        await fetchWeather(latitude, longitude, name);
      },
      async () => {
        setError('위치 권한을 확인할 수 없어 서울 날씨를 대신 보여드립니다.');
        await loadDefaultLocation();
      },
      { timeout: 10000 },
    );
  }, [fetchWeather, getLocationName, loadDefaultLocation]);

  const handleSearch = async (event) => {
    event.preventDefault();

    if (!searchQuery.trim()) return;

    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=1&accept-language=ko`,
      );
      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('검색한 도시를 찾지 못했습니다.');
      }

      const { lat, lon, name, display_name: displayName } = data[0];
      const nextName = name || displayName.split(',')[0];

      await fetchWeather(Number(lat), Number(lon), nextName);
      setSearchQuery('');
    } catch (searchError) {
      setError(searchError.message || '도시를 검색하지 못했습니다.');
      setLoading(false);
    }
  };

  useEffect(() => {
    getCurrentLocation();
  }, [getCurrentLocation]);

  useEffect(() => {
    if (!coords) return undefined;

    const intervalId = window.setInterval(() => {
      fetchWeather(coords.lat, coords.lon, locationName);
    }, 10 * 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, [coords, fetchWeather, locationName]);

  useEffect(() => {
    if (!weather || !locationName) return;

    const fetchRecommendation = async () => {
      setIsAiLoading(true);

      try {
        const prompt = `현재 ${locationName}의 날씨는 ${weatherInfo.text}입니다. 기온은 ${weather.temperature_2m}도, 체감 온도는 ${weather.apparent_temperature}도, 습도는 ${weather.relative_humidity_2m}%, 풍속은 ${weather.wind_speed_10m}km/h입니다. 오늘 입기 좋은 옷차림과 챙기면 좋은 아이템을 한국어로 2~3문장으로 추천해 주세요.`;

        const response = await fetch(`${API_BASE_URL}/api/recommend-clothing`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || 'AI 추천을 불러오지 못했습니다.');
        }

        setAiRecommendation(data.recommendation || 'AI 추천 결과가 비어 있습니다.');
      } catch (recommendationError) {
        setAiRecommendation(
          recommendationError.message || 'AI 추천 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
        );
      } finally {
        setIsAiLoading(false);
      }
    };

    fetchRecommendation();
  }, [locationName, weather, weatherInfo.text]);

  const WeatherIcon = weatherInfo.icon;

  return (
    <div className={`app-shell ${getGradientClass(weather)}`}>
      <main className="weather-card">
        <section className="search-row">
          <form className="search-form" onSubmit={handleSearch}>
            <label className="sr-only" htmlFor="city-search">
              도시 검색
            </label>
            <input
              id="city-search"
              type="text"
              placeholder="도시 이름 검색"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            <button className="icon-button" type="submit" aria-label="검색">
              <Search size={18} />
            </button>
          </form>
          <button className="icon-button secondary" type="button" onClick={getCurrentLocation}>
            <MapPin size={18} />
            <span>현재 위치</span>
          </button>
        </section>

        {error ? <p className="error-banner">{error}</p> : null}

        <section className="hero-panel">
          {loading && !weather ? (
            <div className="loading-panel">
              <Loader2 className="spin" size={40} />
              <p>날씨 정보를 불러오는 중입니다.</p>
            </div>
          ) : weather ? (
            <>
              <div className="location-line">
                <h1>{locationName}</h1>
                <p>
                  <RefreshCw className={loading ? 'spin' : ''} size={14} />
                  업데이트 {lastUpdated?.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>

              <div className="temp-block">
                <WeatherIcon size={88} strokeWidth={1.5} />
                <div className="temp-value">
                  <strong>{displayTemp(weather.temperature_2m)}</strong>
                  <div className="unit-switch">
                    <button
                      className={unit === 'C' ? 'active' : ''}
                      type="button"
                      onClick={() => setUnit('C')}
                    >
                      °C
                    </button>
                    <button
                      className={unit === 'F' ? 'active' : ''}
                      type="button"
                      onClick={() => setUnit('F')}
                    >
                      °F
                    </button>
                  </div>
                </div>
                <p className="weather-text">{weatherInfo.text}</p>
              </div>

              <div className="stats-grid">
                <article>
                  <Thermometer size={20} />
                  <span>체감 온도</span>
                  <strong>{displayTemp(weather.apparent_temperature)}°</strong>
                </article>
                <article>
                  <Droplets size={20} />
                  <span>습도</span>
                  <strong>{weather.relative_humidity_2m}%</strong>
                </article>
                <article>
                  <Wind size={20} />
                  <span>풍속</span>
                  <strong>{weather.wind_speed_10m} km/h</strong>
                </article>
              </div>

              <section className="ai-panel">
                <div className="ai-title">
                  <Sparkles size={18} />
                  <span>AI 옷차림 추천</span>
                </div>
                {isAiLoading ? (
                  <div className="ai-loading">
                    <Loader2 className="spin" size={16} />
                    <p>Gemini가 오늘 날씨에 맞는 옷차림을 정리하고 있습니다.</p>
                  </div>
                ) : (
                  <p className="ai-copy">{aiRecommendation}</p>
                )}
              </section>
            </>
          ) : (
            <div className="loading-panel">
              <p>표시할 날씨 정보가 없습니다.</p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
