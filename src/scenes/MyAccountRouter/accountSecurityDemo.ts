import { APP_PATHS, LOGIN_LINK } from 'src/constants';

// Temporary Vercel demo. This browser state is never proof of authentication.
const LOGOUT_STARTED_KEY = 'accountSecurityDemo.logoutStarted';
const LOGIN_STARTED_KEY = 'accountSecurityDemo.loginStarted';
const CONFIRMED_KEY = 'accountSecurityDemo.confirmed';
const FIVE_MINUTES_MS = 5 * 60 * 1000;
const RETURN_PATH: string = APP_PATHS.MY_ACCOUNT_SECURITY;

export const isAccountSecurityDemoEnabled = () => import.meta.env.PUBLIC_ACCOUNT_SECURITY_DEMO !== 'false';

const isRecent = (key: string) => {
  const timestamp = Number(sessionStorage.getItem(key));
  const age = Date.now() - timestamp;
  return timestamp > 0 && age >= 0 && age < FIVE_MINUTES_MS;
};

export const getDemoSecurity = () => ({
  canChangePassword: true,
  reauthenticationRequired: !isRecent(CONFIRMED_KEY),
});

export const startDemoReauthentication = () => {
  sessionStorage.removeItem(CONFIRMED_KEY);
  sessionStorage.removeItem(LOGIN_STARTED_KEY);
  sessionStorage.setItem(LOGOUT_STARTED_KEY, String(Date.now()));
  window.location.href = '/sso/logout';
};

export const resumeDemoLogin = () => {
  if (!isAccountSecurityDemoEnabled()) {
    return false;
  }

  if (window.location.pathname === RETURN_PATH && isRecent(LOGIN_STARTED_KEY)) {
    sessionStorage.removeItem(LOGIN_STARTED_KEY);
    sessionStorage.setItem(CONFIRMED_KEY, String(Date.now()));
    return false;
  }

  if (window.location.pathname !== '/' || !isRecent(LOGOUT_STARTED_KEY)) {
    return false;
  }

  sessionStorage.removeItem(LOGOUT_STARTED_KEY);
  sessionStorage.setItem(LOGIN_STARTED_KEY, String(Date.now()));
  const destination = new URL(RETURN_PATH, window.location.origin);
  window.location.href = `${LOGIN_LINK}?redirect=${encodeURIComponent(destination.href)}`;
  return true;
};

export const simulatePasswordChange = async (passwordLength: number) => {
  await new Promise<void>((resolve) => setTimeout(resolve, 350));
  if (!isRecent(CONFIRMED_KEY)) {
    return new Response(null, { status: 409 });
  }
  if (passwordLength < 8) {
    return Response.json({ error: { message: 'Invalid password: minimum length is 8 characters.' } }, { status: 400 });
  }
  return new Response(null, { status: 204 });
};
