import React from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router';

import { createBrowserRouter as createDatadogRouter } from '@datadog/browser-rum-react/react-router-v7';
import { ThemeProvider } from '@mui/material';

import App from './App';
import AppError from './AppError';
import { APP_PATHS } from './constants';
import './index.css';
import reportWebVitals from './reportWebVitals';
import LearnMore from './scenes/LearnMore';
import { resumeDemoLogin } from './scenes/MyAccountRouter/accountSecurityDemo';
import setupRum, { canEnableRum } from './setupRum';
import strings from './strings';
import theme from './theme';

if (canEnableRum()) {
  setupRum();
}

const routes = [
  {
    path: APP_PATHS.ERROR,
    element: (
      <ThemeProvider theme={theme}>
        <AppError />
      </ThemeProvider>
    ),
  },
  {
    // logged-out learn more site
    path: APP_PATHS.LEARN_MORE,
    element: (
      <ThemeProvider theme={theme}>
        <LearnMore />
      </ThemeProvider>
    ),
  },
  {
    path: '*',
    element: (
      <ThemeProvider theme={theme}>
        <App />
      </ThemeProvider>
    ),
  },
];

const router = canEnableRum() ? createDatadogRouter(routes) : createBrowserRouter(routes);

const root = createRoot(document.getElementById('root')!);

if (!resumeDemoLogin()) {
  root.render(
    // Note: If you are testing the document producer preview locally, you will need to remove <React.StrictMode>
    // In strict mode, React performs all useEffect statements twice to look for potential code smell issues. This
    // causes the document producer preview to break since two new windows are created, which messes with the mounting
    // of the HTML which is later parsed by PagedJS
    // <React.StrictMode>
    <React.Suspense fallback={strings.LOADING}>
      <RouterProvider router={router} />
    </React.Suspense>
    // </React.StrictMode>
  );
}

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
