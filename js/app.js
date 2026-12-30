const city = { name: 'Санкт-Петербург', latitude: 59.9386, longitude: 30.3141 };
const refresh = document.querySelector('#refresh');
const statusText = document.querySelector('#status');
const errorText = document.querySelector('#weather-error');
const weather = document.querySelector('#weather');

function condition(code) {
  if (code === 0) return ['Ясно', 'sun'];
  if (code === 1) return ['Малооблачно', 'sun'];
  if (code === 2) return ['Переменная облачность', 'clouds'];
  if (code === 3) return ['Пасмурно', 'clouds'];
  if ([45, 48].includes(code)) return ['Туман', 'clouds'];
  if ([51, 53, 55, 56, 57].includes(code)) return ['Морось', 'rain'];
  if ([61, 63, 65, 66, 67].includes(code)) return ['Дождь', 'rain'];
  if ([80, 81, 82].includes(code)) return ['Ливень', 'rain'];
  if ([71, 73, 75, 77, 85, 86].includes(code)) return ['Снег', 'snow'];
  if ([95, 96, 99].includes(code)) return ['Гроза', 'storm'];
  return ['Нет данных', 'unknown'];
}

async function getWeather(place) {
  const params = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
    daily: 'weather_code,temperature_2m_min,temperature_2m_max',
    forecast_days: 3,
    wind_speed_unit: 'ms',
    timezone: 'auto'
  });

  const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, {
    cache: 'no-store',
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

function temperature(value) {
  return Math.round(value) + ' °C';
}

function showWeather(place, { current, daily }) {
  const values = [current.temperature_2m, current.apparent_temperature,
    current.relative_humidity_2m, current.wind_speed_10m, current.weather_code];
  for (let i = 0; i < 3; i++) {
    values.push(daily.temperature_2m_min[i], daily.temperature_2m_max[i], daily.weather_code[i]);
  }
  if (!values.every(Number.isFinite)) throw new Error('Неполный прогноз');

  const today = document.querySelector('#today');
  today.dateTime = daily.time[0];
  today.textContent = new Date(daily.time[0] + 'T12:00:00').toLocaleDateString('ru-RU', {
    weekday: 'long', day: 'numeric', month: 'long'
  });
  document.querySelector('#city-name').textContent = place.name;
  document.querySelector('#temperature').textContent = temperature(current.temperature_2m);
  document.querySelector('#condition').textContent = condition(current.weather_code)[0];
  document.querySelector('#feels-like').textContent = temperature(current.apparent_temperature);
  document.querySelector('#humidity').textContent = current.relative_humidity_2m + ' %';
  document.querySelector('#wind').textContent = current.wind_speed_10m + ' м/с';

  document.querySelectorAll('#forecast-days tr').forEach((row, i) => {
    const [label, icon] = condition(daily.weather_code[i]);
    row.cells[1].textContent = label;
    row.cells[1].className = icon;
    row.cells[2].textContent = temperature(daily.temperature_2m_min[i]);
    row.cells[3].textContent = temperature(daily.temperature_2m_max[i]);
  });
}

async function loadWeather() {
  refresh.disabled = true;
  errorText.hidden = true;
  statusText.textContent = 'Загружаем прогноз…';
  try {
    const data = await getWeather(city);
    showWeather(city, data);
    weather.hidden = false;
    statusText.textContent = 'Обновлено в ' + new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    statusText.textContent = '';
    errorText.textContent = weather.hidden
      ? 'Не удалось загрузить прогноз. Нажмите «Обновить», чтобы попробовать снова.'
      : 'Не удалось обновить прогноз. Показаны предыдущие данные.';
    errorText.hidden = false;
  } finally {
    refresh.disabled = false;
  }
}

refresh.addEventListener('click', loadWeather);
loadWeather();
