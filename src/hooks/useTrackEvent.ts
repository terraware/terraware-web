import { useCallback } from 'react';

import { MIXPANEL_EVENTS, MixpanelEventPropertyMap } from 'src/mixpanelEvents';
import { useOrganization } from 'src/providers';
import { getMixpanel } from 'src/utils/mixpanel';
import { getProductArea } from 'src/utils/productArea';

// For events listed in MixpanelEventPropertyMap, properties are required and
// type-checked against the event's declared shape. For events not listed there
// (legacy events, or events whose shape is still being designed), properties are
// optional and untyped.
export type TrackEventFn = <E extends MIXPANEL_EVENTS>(
  ...args: E extends keyof MixpanelEventPropertyMap
    ? [event: E, properties: MixpanelEventPropertyMap[E]]
    : [event: E, properties?: Record<string, unknown>]
) => void;

// Wraps mixpanel.track() with the organization context every event should carry,
// so call sites only need to pass event-specific properties. Returns a stable
// callback safe to include in useEffect / useCallback dependency arrays.
//
// The SDK enforces analytics consent, and there's no client without a token.
export const useTrackEvent = (): TrackEventFn => {
  const { selectedOrganization } = useOrganization();

  return useCallback(
    (event: MIXPANEL_EVENTS, properties?: Record<string, unknown>) => {
      getMixpanel()?.track(event, {
        organization_id: selectedOrganization?.id,
        organization_role: selectedOrganization?.role,
        // Set at track time because the SDK skips before_send_events for queued events it recovers after a page
        // reload. Callers can override it (e.g. an abandonment fired after navigating away).
        product_area: getProductArea(window.location.pathname),
        ...properties,
      });
    },
    [selectedOrganization]
  ) as TrackEventFn;
};
