import { act, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import useStickyPlantingSiteId from 'src/hooks/useStickyPlantingSiteId';
import { buildOrganization, captureRequests, mockGet, renderWithProviders, server } from 'src/test-utils';

const ORGANIZATION_ID = 7;
const PREFERENCE_NAME = 'plants.dashboard.lastPlantingSite';
const PREFERENCES_URL = '/api/v1/users/me/preferences';

type Snapshot = { isRestoring: boolean; selectedPlantingSiteId: number | 'all' };

const describeSnapshot = ({ isRestoring, selectedPlantingSiteId }: Snapshot) =>
  `${isRestoring ? 'restoring' : 'restored'}:${selectedPlantingSiteId}`;

const Harness = ({ renders }: { renders: Snapshot[] }) => {
  const { isRestoring, selectPlantingSite, selectedPlantingSiteId } = useStickyPlantingSiteId(PREFERENCE_NAME);
  const snapshot = { isRestoring, selectedPlantingSiteId };
  renders.push(snapshot);
  return (
    <>
      <div>{describeSnapshot(snapshot)}</div>
      <button onClick={() => selectPlantingSite(2)}>Select site 2</button>
    </>
  );
};

// Holds the preferences response until the test releases it, so the loading phase is observable.
const mockPreferencesHeldUntilReleased = (preferences: Record<string, unknown>) => {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  const organizationIds: (string | null)[] = [];

  server.use(
    http.get(PREFERENCES_URL, async ({ request }) => {
      organizationIds.push(new URL(request.url).searchParams.get('organizationId'));
      await released;
      return HttpResponse.json({ status: 'ok', preferences });
    })
  );

  return { organizationIds, release };
};

const renderHarness = () => {
  const renders: Snapshot[] = [];
  renderWithProviders(<Harness renders={renders} />, {
    organization: { selectedOrganization: buildOrganization({ id: ORGANIZATION_ID }) },
  });
  return renders;
};

describe('useStickyPlantingSiteId', () => {
  it('reports restoring with the placeholder selection until the stored site is applied', async () => {
    const { organizationIds, release } = mockPreferencesHeldUntilReleased({
      [PREFERENCE_NAME]: { plantingSiteId: 3 },
    });

    renderHarness();

    await waitFor(() => expect(organizationIds).toEqual([`${ORGANIZATION_ID}`]));
    expect(screen.getByText('restoring:all')).toBeInTheDocument();

    release();

    expect(await screen.findByText('restored:3')).toBeInTheDocument();
  });

  it('never reports restored while still showing the placeholder selection', async () => {
    const { release } = mockPreferencesHeldUntilReleased({ [PREFERENCE_NAME]: { plantingSiteId: 3 } });

    const renders = renderHarness();
    release();
    await screen.findByText('restored:3');

    // A consumer that falls back to a default when the selection is invalid would act on a
    // "restored, all" render and overwrite the stored site.
    expect(renders.map(describeSnapshot)).not.toContain('restored:all');
  });

  it('finishes restoring on all sites when no site is stored', async () => {
    const { release } = mockPreferencesHeldUntilReleased({});

    renderHarness();
    expect(screen.getByText('restoring:all')).toBeInTheDocument();

    release();

    expect(await screen.findByText('restored:all')).toBeInTheDocument();
  });

  it('restores the legacy -1 value as all sites', async () => {
    const { release } = mockPreferencesHeldUntilReleased({ [PREFERENCE_NAME]: { plantingSiteId: -1 } });

    renderHarness();
    release();

    expect(await screen.findByText('restored:all')).toBeInTheDocument();
  });

  it('does not save preferences merely by restoring', async () => {
    const { release } = mockPreferencesHeldUntilReleased({ [PREFERENCE_NAME]: { plantingSiteId: 3 } });
    const puts = captureRequests('put', PREFERENCES_URL);

    renderHarness();
    release();
    await screen.findByText('restored:3');
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(puts).toHaveLength(0);
  });

  it('keeps the new site selected when the save fetches the previous site before writing', async () => {
    const preferences = { [PREFERENCE_NAME]: { plantingSiteId: 1 } };
    mockGet(PREFERENCES_URL, { preferences });
    const renders: Snapshot[] = [];
    const { user } = renderWithProviders(<Harness renders={renders} />, {
      organization: { selectedOrganization: buildOrganization({ id: ORGANIZATION_ID }) },
    });
    await screen.findByText('restored:1');

    const releasePut = Promise.withResolvers<void>();
    const puts: Request[] = [];
    mockGet(PREFERENCES_URL, { preferences: { ...preferences, anotherPreference: true } });
    server.use(
      http.put(PREFERENCES_URL, async ({ request }) => {
        puts.push(request);
        await releasePut.promise;
        return HttpResponse.json({ status: 'ok' });
      })
    );

    try {
      await user.click(screen.getByRole('button', { name: 'Select site 2' }));
      await act(async () => {
        await waitFor(() => expect(puts).toHaveLength(1));
      });

      expect(screen.getByText('restored:2')).toBeInTheDocument();
      const selections = renders.map(describeSnapshot);
      expect(selections.slice(selections.indexOf('restored:2') + 1)).not.toContain('restored:1');
    } finally {
      releasePut.resolve();
    }
  });
});
