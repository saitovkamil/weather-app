const cities = [
  { name: 'Санкт-Петербург', latitude: 59.9386, longitude: 30.3141, photo: 'petersburg.jpg' },
  { name: 'Москва', latitude: 55.7558, longitude: 37.6173, photo: 'moscow.png' },
  { name: 'Казань', latitude: 55.7961, longitude: 49.1064, photo: 'kazan.png' },
  { name: 'Екатеринбург', latitude: 56.8389, longitude: 60.6057, photo: 'ekaterinburg.png' },
  { name: 'Новосибирск', latitude: 55.0302, longitude: 82.9204, photo: 'novosibirsk.png' },
  { name: 'Сочи', latitude: 43.5855, longitude: 39.7231, photo: 'sochi.png' }
];
let city;
const form = document.querySelector('#city-form');
const input = document.querySelector('#city');
const cityError = document.querySelector('#city-error');
const picker = document.querySelector('#add-city');
const suggestions = document.querySelector('#suggestions');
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
  const place = city;
  if (!place) return;
  refresh.disabled = true;
  errorText.hidden = true;
  statusText.textContent = 'Загружаем прогноз…';
  try {
    const data = await getWeather(place);
    if (place !== city) return;
    showWeather(place, data);
    weather.hidden = false;
    statusText.textContent = 'Обновлено в ' + new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit', minute: '2-digit'
    });
  } catch {
    if (place !== city) return;
    statusText.textContent = '';
    errorText.textContent = weather.hidden
      ? 'Не удалось загрузить прогноз. Нажмите «Обновить», чтобы попробовать снова.'
      : 'Не удалось обновить прогноз. Показаны предыдущие данные.';
    errorText.hidden = false;
  } finally {
    if (place === city) refresh.disabled = false;
  }
}

function updatePhoto(place) {
  const photo = document.querySelector('#city-photo');
  const nearby = cities.find(item => {
    const dy = (item.latitude - place.latitude) * 111;
    const dx = (item.longitude - place.longitude) * 111 * Math.cos(place.latitude * Math.PI / 180);
    return Math.hypot(dx, dy) < 25;
  });
  const file = place.photo || nearby?.photo;
  photo.hidden = !file;
  if (file) photo.src = 'images/' + file;
  else photo.removeAttribute('src');
}

function choosePlace(place) {
  city = { ...place };
  updatePhoto(city);
  document.querySelector('#location').options[0].textContent = city.name;
  picker.open = false;
  cityError.hidden = true;
  input.value = '';
  weather.hidden = true;
  loadWeather();
}

for (const place of cities) {
  suggestions.append(new Option(place.name, place.name));
}

input.addEventListener('input', () => {
  cityError.hidden = true;
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = input.value.trim().toLowerCase();
  const place = cities.find(item => item.name.toLowerCase() === name);
  if (!place) {
    cityError.textContent = 'Выберите город из списка подсказок.';
    cityError.hidden = false;
    return;
  }
  choosePlace(place);
});

function manualEntry() {
  if (city) return;
  statusText.textContent = 'Геолокация недоступна. Выберите город вручную.';
  picker.open = true;
  input.focus();
}

function locate() {
  if (!navigator.geolocation) return manualEntry();
  statusText.textContent = 'Определяем местоположение…';
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (city) return;
    choosePlace({
      name: 'Текущее местоположение',
      latitude: Number(coords.latitude.toFixed(2)),
      longitude: Number(coords.longitude.toFixed(2))
    });
  }, manualEntry, { timeout: 10000 });
}

refresh.addEventListener('click', loadWeather);
locate();
