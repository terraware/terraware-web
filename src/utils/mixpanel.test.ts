import { rs } from '@rstest/core';

const { sdk } = rs.hoisted(() => ({ sdk: { init: rs.fn() } }));
rs.mock('mixpanel-browser', () => ({ default: sdk }));

const loadMixpanel = () => {
  rs.resetModules();
  return import('./mixpanel');
};

describe('initializeMixpanel', () => {
  beforeEach(() => {
    sdk.init.mockReset();
  });

  afterEach(() => {
    rs.unstubAllEnvs();
  });

  it('leaves analytics disabled without a project token', async () => {
    rs.stubEnv('PUBLIC_MIXPANEL_TOKEN', undefined);
    const { getMixpanel, initializeMixpanel } = await loadMixpanel();

    initializeMixpanel();

    expect(getMixpanel()).toBeUndefined();
    expect(sdk.init).not.toHaveBeenCalled();
  });

  it('initializes the browser SDK once with opt-out defaults and SPA pageview attribution', async () => {
    rs.stubEnv('PUBLIC_MIXPANEL_TOKEN', 'project-token');
    const { getMixpanel, initializeMixpanel } = await loadMixpanel();

    initializeMixpanel();
    initializeMixpanel();

    expect(getMixpanel()).toBe(sdk);
    expect(sdk.init.mock.calls).toEqual([
      [
        'project-token',
        {
          opt_out_persistence_by_default: true,
          opt_out_tracking_by_default: true,
          track_pageview: 'url-with-path',
          hooks: { before_send_events: expect.any(Function) },
        },
      ],
    ]);
    const hook = sdk.init.mock.calls[0][1].hooks.before_send_events;
    expect(hook({ event: '$mp_web_page_view', properties: { current_url_path: '/inventory' } })).toEqual({
      event: '$mp_web_page_view',
      properties: { current_url_path: '/inventory', product_area: 'Nursery' },
    });
  });

  it('does not expose a client if initialization fails', async () => {
    rs.stubEnv('PUBLIC_MIXPANEL_TOKEN', 'project-token');
    sdk.init.mockImplementationOnce(() => {
      throw new Error('Mixpanel failed to initialize');
    });
    const { getMixpanel, initializeMixpanel } = await loadMixpanel();

    expect(initializeMixpanel).toThrow('Mixpanel failed to initialize');
    expect(getMixpanel()).toBeUndefined();
  });
});
