let timer;

export function showToast(message, isError = false) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.classList.toggle('error', isError);
  element.classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => element.classList.remove('show'), 2100);
}
