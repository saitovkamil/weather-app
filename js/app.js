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
  const nearby = place.local && cities.find(item => {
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
  let index = places.indexOf(place);
  if (index === -1) index = addPlace(place);
  locationSelect.value = String(index);
  savePlaces(place);
  cancelSearch();
  picker.open = false;
  cityError.hidden = true;
  input.value = '';
  weather.hidden = true;
  loadWeather();
}

const locationSelect = document.querySelector('#location');
const places = [];
const storageKey = 'weather-app.places.v1';
let timer;
let searchId = 0;

function addPlace(place) {
  const index = places.push(place) - 1;
  locationSelect.add(new Option(place.label || place.name, String(index)));
  return index;
}

cities.forEach(addPlace);
locationSelect.addEventListener('change', () => choosePlace(places[locationSelect.value]));

function placeKey(place) {
  return place.local ? 'local' : place.latitude + ',' + place.longitude;
}

function savePlaces(selected) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      added: places.slice(cities.length),
      selected: placeKey(selected)
    }));
  } catch {
    // При отключённом хранилище выбор доступен до закрытия страницы.
  }
}

function restorePlaces() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!Array.isArray(saved?.added)) return;
    for (const item of saved.added) {
      if (!item || typeof item.name !== 'string' || !item.name.trim() ||
          !Number.isFinite(item.latitude) || Math.abs(item.latitude) > 90 ||
          !Number.isFinite(item.longitude) || Math.abs(item.longitude) > 180) continue;

      const { name, latitude, longitude, id, label, local } = item;
      const place = { name, latitude, longitude, id, label, local: local === true };
      if (!places.some(p => placeKey(p) === placeKey(place))) addPlace(place);
    }
    return places.find(p => placeKey(p) === saved.selected);
  } catch {
    return undefined;
  }
}

function cancelSearch() {
  clearTimeout(timer);
  searchId++;
  suggestions.replaceChildren();
  cityError.hidden = true;
}

function searchError(message) {
  cityError.textContent = message;
  cityError.hidden = false;
}

function showSuggestions(matches) {
  suggestions.replaceChildren();
  for (const place of matches) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = place.label || place.name;
    button.addEventListener('click', () => choosePlace(place));
    suggestions.append(button);
  }
}

async function searchCities(submit) {
  cancelSearch();
  const id = searchId;
  const query = input.value.trim().toLowerCase();
  const known = places.filter(p => !p.local && p.name.toLowerCase().startsWith(query));
  const exact = known.filter(p => p.name.toLowerCase() === query);
  if (submit && exact.length === 1) return choosePlace(exact[0]);
  showSuggestions(known);
  if (query.length < 2) {
    if (submit) searchError('Введите хотя бы две буквы.');
    return;
  }
  try {
    const params = new URLSearchParams({ name: query, language: 'ru', count: 10 });
    const response = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + params,
      { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (id !== searchId) return;
    const matches = [...known];
    for (const item of data.results || []) {
      if (!item.feature_code?.startsWith('PPL')) continue;
      const { name, latitude, longitude, admin1, country } = item;
      if (matches.some(p => p.id === item.id || (p.name === name &&
          Math.abs(p.latitude - latitude) < 0.1 && Math.abs(p.longitude - longitude) < 0.1))) continue;
      matches.push({ id: item.id, name, latitude, longitude,
        label: [...new Set([name, admin1, country].filter(Boolean))].join(', ') });
    }
    const found = matches.filter(p => p.name.toLowerCase() === query);
    if (submit && found.length === 1) return choosePlace(found[0]);
    showSuggestions(matches);
    if (!matches.length) searchError('Город не найден. Проверьте название.');
    else if (submit) searchError('Выберите город из списка ниже.');
  } catch {
    if (id === searchId) searchError('Поиск недоступен. Выберите город из списка или повторите позже.');
  }
}

input.addEventListener('input', () => {
  cancelSearch();
  if (input.value.trim()) timer = setTimeout(() => searchCities(false), 300);
});

form.addEventListener('submit', event => {
  event.preventDefault();
  searchCities(true);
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
    const currentPlace = {
      name: 'Текущее местоположение', local: true,
      latitude: Number(coords.latitude.toFixed(2)),
      longitude: Number(coords.longitude.toFixed(2))
    };
    if (input.value.trim()) {
      addPlace(currentPlace);
      statusText.textContent = 'Местоположение доступно в списке.';
    } else {
      choosePlace(currentPlace);
    }
  }, manualEntry, { timeout: 10000 });
}

refresh.addEventListener('click', loadWeather);
const lastPlace = restorePlaces();
if (lastPlace) choosePlace(lastPlace);
else locate();
