import mixpanel from 'mixpanel-browser';

import { addProductAreaToEvent } from './productArea';

let initialized = false;

export const getMixpanel = () => (initialized ? mixpanel : undefined);

export const initializeMixpanel = () => {
  const token = import.meta.env.PUBLIC_MIXPANEL_TOKEN;
  if (!initialized && token) {
    mixpanel.init(token, {
      opt_out_persistence_by_default: true,
      opt_out_tracking_by_default: true,
      track_pageview: 'url-with-path',
      hooks: {
        before_send_events: addProductAreaToEvent,
      },
    });
    initialized = true;
  }
};
