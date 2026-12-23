const TOKEN_KEY = 'devops-queue:token';
const CURRENT_KEY = 'devops-queue:current';
const REJECTED_STATUSES = new Set([401, 403, 404]);

const byId = (id) => document.getElementById(id);

export const isRejected = (error) => REJECTED_STATUSES.has(error.status);

export const savedToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const forgetToken = () => localStorage.removeItem(TOKEN_KEY);

export const currentNumber = () => Number(localStorage.getItem(CURRENT_KEY)) || null;
export const forgetCurrent = () => localStorage.removeItem(CURRENT_KEY);
export const saveCurrent = (number) => localStorage.setItem(CURRENT_KEY, number);

export function showMessage(text, isFailure = false) {
  byId('card-message').textContent = text;
  byId('card-message').classList.toggle('failed', isFailure);
}

export function showCard(isOpen) {
  byId('devops-card').hidden = !isOpen;
  byId('open-card').hidden = isOpen;
  byId('open-card').setAttribute('aria-expanded', String(isOpen));
}

export function showLocked() {
  byId('unlock-form').hidden = false;
  byId('desk').hidden = true;
}

export function showDesk(requests) {
  const current = requests.find((request) => request.number === currentNumber());
  const next = requests.find((request) => !request.helped);
  const currentLink = byId('current-number');

  byId('unlock-form').hidden = true;
  byId('desk').hidden = false;
  currentLink.textContent = current ? `#${current.number}` : '–';
  if (current) currentLink.href = current.url;
  else currentLink.removeAttribute('href');
  byId('next-number').textContent = next ? `#${next.number}` : '–';
  byId('pull').disabled = !next;

  if (!next) showMessage('Nobody is waiting.');
  else if (current) showMessage(`Pull finishes #${current.number} and takes #${next.number}.`);
  else showMessage(`Pull takes #${next.number}.`);
}

export function setBusy(isBusy) {
  for (const button of document.querySelectorAll('#devops-card button, #helping button')) button.disabled = isBusy;
}
