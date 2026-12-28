import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';

type Operation = 'configurePasskey' | 'configureTotp' | 'configureRecoveryCodes' | 'reauthenticate';

const useSecurityPopup = (onRefresh: () => Promise<void>) => {
  const { pathname, search } = useLocation();
  const [fallback, setFallback] = useState<string>();
  const [activeOperation, setActiveOperation] = useState<Operation>();
  const active = useRef<{ popup: Window; finish: () => void; cleanup: () => void } | null>(null);

  useEffect(() => () => active.current?.cleanup(), []);

  const open = (operation: Operation, trigger?: HTMLButtonElement, onFinish?: () => void) => {
    if (active.current && !active.current.popup.closed) {
      active.current.popup.focus();
      return;
    }
    active.current?.finish();
    const params = new URLSearchParams(operation === 'reauthenticate' ? { reauthenticate: 'true' } : { operation });
    params.set('returnTo', pathname + search);
    const url = `/api/oauth2/authorization/keycloak?${params}`;
    const id = crypto.randomUUID();
    const popup = window.open(`${url}&popup=${id}`, '_blank', 'popup,width=520,height=760');
    if (!popup) {
      setFallback(url);
      return;
    }
    popup.opener = null;
    setFallback(undefined);
    setActiveOperation(operation);

    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(id) : undefined;
    const finish = () => {
      cleanup();
      setActiveOperation(undefined);
      void onRefresh().then(() => {
        onFinish?.();
        // Wait for React to re-enable the button after refreshing the security settings.
        window.requestAnimationFrame(() => {
          if (!active.current) {
            trigger?.focus();
          }
        });
      });
    };
    // Closing the window during recovery setup skips the callback but can leave TOTP enrolled.
    const checkClosed = () => {
      if (popup.closed) {
        finish();
      }
    };
    const timer = window.setInterval(checkClosed, 500);
    const cleanup = () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkClosed);
      channel?.close();
      active.current = null;
    };
    active.current = { popup, finish, cleanup };
    window.addEventListener('focus', checkClosed);
    if (channel) {
      channel.onmessage = (event) => {
        if (event.data === 'complete') {
          finish();
        }
      };
    }
  };

  return { open, fallback, activeOperation, clearFallback: () => setFallback(undefined) };
};

export default useSecurityPopup;
