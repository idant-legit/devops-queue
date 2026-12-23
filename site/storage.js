const DESK_TOKEN_KEY = 'devops-queue:token';
const TEAM_TOKEN_KEY = 'devops-queue:team-token';
const CURRENT_KEY = 'devops-queue:current';

export const savedToken = () => localStorage.getItem(DESK_TOKEN_KEY);
export const saveToken = (token) => localStorage.setItem(DESK_TOKEN_KEY, token);
export const forgetToken = () => localStorage.removeItem(DESK_TOKEN_KEY);

export const savedTeamToken = () => localStorage.getItem(TEAM_TOKEN_KEY);
export const saveTeamToken = (token) => localStorage.setItem(TEAM_TOKEN_KEY, token);
export const forgetTeamToken = () => localStorage.removeItem(TEAM_TOKEN_KEY);

export const currentNumber = () => Number(localStorage.getItem(CURRENT_KEY)) || null;
export const saveCurrent = (number) => localStorage.setItem(CURRENT_KEY, number);
export const forgetCurrent = () => localStorage.removeItem(CURRENT_KEY);
