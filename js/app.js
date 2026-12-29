const today = document.querySelector('#today');
const now = new Date();

today.dateTime = now.toISOString();
today.textContent = now.toLocaleDateString('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
