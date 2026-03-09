// Simple password-based authentication using localStorage

const AUTH_PASSWORD_KEY = 'app_password';
const AUTH_SESSION_KEY = 'app_session';

// Default password - can be changed by admin
const DEFAULT_PASSWORD = '123456';

// Get stored password or default
export function getStoredPassword(): string {
  return localStorage.getItem(AUTH_PASSWORD_KEY) || DEFAULT_PASSWORD;
}

// Set new password
export function setPassword(newPassword: string): void {
  localStorage.setItem(AUTH_PASSWORD_KEY, newPassword);
}

// Check if user is authenticated
export function isAuthenticated(): boolean {
  const session = localStorage.getItem(AUTH_SESSION_KEY);
  return session === 'authenticated';
}

// Login with password
export function login(password: string): boolean {
  const storedPassword = getStoredPassword();
  if (password === storedPassword) {
    localStorage.setItem(AUTH_SESSION_KEY, 'authenticated');
    return true;
  }
  return false;
}

// Logout
export function logout(): void {
  localStorage.removeItem(AUTH_SESSION_KEY);
}
