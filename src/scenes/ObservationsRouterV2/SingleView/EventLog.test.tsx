import React from 'react';

import { rstest } from '@rstest/core';
import * as webComponents from '@terraware/web-components' with { rstest: 'importActual' };
import { screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import {
  BiomassQuadratSpeciesSubjectPayload,
  BiomassSpeciesSubjectPayload,
  EventLogEntryPayload,
  RecordedTreeSubjectPayload,
} from 'src/queries/generated/events';
import strings from 'src/strings';
import {
  captureRequests,
  dialogTitled,
  mockError,
  mockGet,
  mockPost,
  renderWithProviders,
  server,
} from 'src/test-utils';

import EventLog from './EventLog';

// jsdom cannot play Mux streams; expose the player inputs while exercising the real query and dialog.
rstest.mock('@mux/mux-player-react', () => ({
  default: ({ playbackId, playbackToken }: { playbackId: string; playbackToken: string }) => (
    <div data-testid='video-player' data-playback-id={playbackId} data-playback-token={playbackToken} />
  ),
}));

// The external photo carousel relies on browser APIs unavailable in jsdom.
rstest.mock('@terraware/web-components', () => ({
  ...webComponents,
  ViewPhotosDialog: ({ photos, title }: { photos: { url: string }[]; title: string }) => (
    <div role='dialog' aria-label={title}>
      <img src={photos[0].url} alt={title} />
    </div>
  ),
}));

const STREAM_URL = '/api/v1/tracking/observations/1/plots/2/media/7592/stream';
const mediaEvent = (
  mediaKind: 'Photo' | 'Video',
  fileId: number,
  action: EventLogEntryPayload['action'] = { type: 'Created', fields: [] },
  isOriginal = false
): EventLogEntryPayload => ({
  eventId: 1,
  action,
  subject: {
    type: 'ObservationPlotMedia',
    mediaKind,
    fileId,
    isOriginal,
    observationId: 1,
    monitoringPlotId: 2,
    plantingSiteId: 3,
    fullText: `${mediaKind} ${fileId}`,
    shortText: mediaKind,
  },
  timestamp: '2026-06-15T12:00:00Z',
  userId: 1,
  userName: 'Jennifer Yim',
});

type PlotSpecies = { scientificName?: string; totalDead: number; totalExisting: number; totalLive: number };

const renderHistory = async (
  events = [mediaEvent('Video', 7592)],
  plotSpecies: PlotSpecies[] = [],
  { plotFound = true, completedTime }: { plotFound?: boolean; completedTime?: string } = {}
) => {
  mockGet('/api/v1/species', { species: [] });
  mockPost('/api/v1/events/list', { events });
  // The replay starts from these, so they have to agree with the history the events describe.
  mockGet('/api/v1/tracking/observations/1/results', {
    observation: {
      observationId: 1,
      plantingSiteId: 3,
      isAdHoc: false,
      strata: [
        {
          substrata: [
            {
              monitoringPlots: [
                {
                  monitoringPlotId: plotFound ? 2 : 999,
                  completedTime,
                  species: plotSpecies.map(({ scientificName, ...totals }) => ({
                    certainty: scientificName ? 'Other' : 'Unknown',
                    speciesName: scientificName,
                    ...totals,
                  })),
                },
              ],
            },
          ],
        },
      ],
    },
  });
  const rendered = renderWithProviders(<EventLog observationId={1} plotId={2} />);
  await rendered.user.click(await screen.findByRole('button', { name: strings.CHANGE_HISTORY }));
  return rendered;
};

/** Plant counts in the order the fixtures list them: existing, live, dead. */
type Counts = [number, number, number];

const speciesCountEvent = (
  speciesName: string | undefined,
  fieldName: string,
  changedFrom: string,
  changedTo: string,
  timestamp: string
): EventLogEntryPayload => ({
  eventId: 1,
  action: { type: 'FieldUpdated', fieldKey: fieldName, fieldName, changedFrom: [changedFrom], changedTo: [changedTo] },
  subject: {
    type: 'MonitoringSpecies',
    scientificName: speciesName,
    monitoringPlotId: 2,
    observationId: 1,
    plantingSiteId: 3,
    fullText: `Species ${speciesName ?? 'Unknown'}`,
    // The API sends just the word "Species" here, so it cannot stand in for the name.
    shortText: 'Species',
  },
  timestamp,
  userId: 1,
  userName: 'Jennifer Yim',
});

/** A plot's history, oldest edit first. The API reports only the counts that changed. */
const speciesHistory = (...edits: { from: Counts; name?: string; to: Counts }[]) => {
  const events: EventLogEntryPayload[] = [];
  const bySpecies = new Map<string, PlotSpecies>();
  edits.forEach(({ from, name, to }, editIndex) => {
    const timestamp = `2026-06-15T12:00:00.${String(editIndex).padStart(3, '0')}Z`;
    [
      { name: 'existing count', position: 0 },
      { name: 'live count', position: 1 },
      { name: 'dead count', position: 2 },
    ].forEach(({ name: fieldName, position }) => {
      if (from[position] !== to[position]) {
        events.push(speciesCountEvent(name, fieldName, String(from[position]), String(to[position]), timestamp));
      }
    });
    bySpecies.set(name ?? 'unknown', {
      scientificName: name,
      totalExisting: to[0],
      totalLive: to[1],
      totalDead: to[2],
    });
  });
  return { events, plotSpecies: [...bySpecies.values()] };
};

const countsText = (...counts: [string, number][]) =>
  counts
    .map(([label, value]) => strings.formatString(strings.EVENT_SPECIES_COUNT, label, String(value)) as string)
    .join(strings.LIST_SEPARATOR);

describe('Observation EventLog species changes', () => {
  it('reports an add that left a count at zero as the species being added', async () => {
    // The real-world shape: pre-existing stays 0, so the edit reports only two counts.
    const { events, plotSpecies } = speciesHistory({ name: 'Vigna owahuensis', from: [0, 0, 0], to: [0, 2, 1] });
    await renderHistory(events, plotSpecies);

    expect(
      screen.getByText(
        strings.formatString(
          strings.EVENT_SPECIES_ADDED,
          'Vigna owahuensis',
          countsText(['Live count', 2], ['Dead count', 1])
        ) as string
      )
    ).toBeInTheDocument();
    // The individual count lines are replaced by the one message, not shown alongside it.
    expect(screen.queryByText(/live count/)).not.toBeInTheDocument();
  });

  it('reports an edit that emptied the species as it being removed', async () => {
    const { events, plotSpecies } = speciesHistory(
      { name: 'Dracaena acuminata', from: [0, 0, 0], to: [2, 6, 1] },
      { name: 'Dracaena acuminata', from: [2, 6, 1], to: [0, 0, 0] }
    );
    await renderHistory(events, plotSpecies);

    expect(
      screen.getByText(
        strings.formatString(
          strings.EVENT_SPECIES_REMOVED,
          'Dracaena acuminata',
          countsText(['Existing count', 2], ['Live count', 6], ['Dead count', 1])
        ) as string
      )
    ).toBeInTheDocument();
  });

  it('reports a removal next to an addition of the same counts as the species being changed', async () => {
    const { events, plotSpecies } = speciesHistory(
      { name: 'Duosperma angolense', from: [0, 0, 0], to: [2, 6, 1] },
      { name: 'Duosperma angolense', from: [2, 6, 1], to: [0, 0, 0] },
      { name: 'Abutilon eremitopetalum', from: [0, 0, 0], to: [2, 6, 1] }
    );
    await renderHistory(events, plotSpecies);

    expect(
      screen.getByText(
        strings.formatString(
          strings.EVENT_SPECIES_CHANGED,
          'Duosperma angolense',
          'Abutilon eremitopetalum',
          countsText(['Existing count', 2], ['Live count', 6], ['Dead count', 1])
        ) as string
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        strings.formatString(
          strings.EVENT_SPECIES_REMOVED,
          'Duosperma angolense',
          countsText(['Existing count', 2], ['Live count', 6], ['Dead count', 1])
        ) as string
      )
    ).not.toBeInTheDocument();
  });

  it('names the plot unknown species the way the plant count table does', async () => {
    // An unknown species carries neither a name nor an id.
    const { events, plotSpecies } = speciesHistory(
      { from: [0, 0, 0], to: [2, 6, 1] },
      { from: [2, 6, 1], to: [0, 0, 0] }
    );
    await renderHistory(events, plotSpecies);

    expect(
      screen.getByText(
        strings.formatString(
          strings.EVENT_SPECIES_REMOVED,
          strings.UNKNOWN,
          countsText(['Existing count', 2], ['Live count', 6], ['Dead count', 1])
        ) as string
      )
    ).toBeInTheDocument();
  });

  it('describes nothing until the plot counts the replay starts from are available', async () => {
    const { events } = speciesHistory({ name: 'Acacia koa', from: [0, 10, 0], to: [0, 7, 0] });
    await renderHistory(events, [], { plotFound: false });
    expect(
      screen.queryByText(new RegExp(strings.EVENT_SPECIES_REMOVED.replace(/\{\d\}/g, '.*')))
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(new RegExp(strings.EVENT_SPECIES_ADDED.replace(/\{\d\}/g, '.*')))
    ).not.toBeInTheDocument();
    expect(screen.getAllByText(/live count/).length).toBeGreaterThan(0);
  });
});

/** When the plot was marked complete; the trees it was submitted with are recorded just before this. */
const PLOT_COMPLETED_TIME = '2026-06-15T12:00:00Z';
const DURING_SUBMISSION = '2026-06-15T11:59:59Z';
const AFTER_SUBMISSION = '2026-06-16T09:00:00Z';

const recordedTreeSubject = (treeNumber: number): RecordedTreeSubjectPayload => ({
  type: 'RecordedTree',
  fullText: `Tree ${treeNumber}`,
  shortText: 'Tree',
  treeGrowthForm: 'Tree',
  treeNumber,
  trunkNumber: 1,
  recordedTreeId: 120 + treeNumber,
  observationId: 1,
  monitoringPlotId: 2,
  plantingSiteId: 3,
});

describe('Observation EventLog trees and shrubs', () => {
  it.each([
    {
      fullText: 'Tree 1',
      shortText: 'Tree',
      treeGrowthForm: 'Tree',
      treeNumber: 1,
      trunkNumber: 1,
      fieldName: 'DBH',
      expectedLabel: 'Tree 1 DBH',
    },
    {
      fullText: 'Tree 1_2',
      shortText: 'Tree',
      treeGrowthForm: 'Trunk',
      treeNumber: 1,
      trunkNumber: 2,
      fieldName: 'tree crown diameter',
      expectedLabel: 'Tree 1_2 crown diameter',
    },
    {
      fullText: 'Shrub 2',
      shortText: 'Shrub',
      treeGrowthForm: 'Shrub',
      treeNumber: 2,
      trunkNumber: 1,
      fieldName: 'Shrub Diameter',
      expectedLabel: 'Shrub 2 Diameter',
    },
  ] satisfies (Pick<
    RecordedTreeSubjectPayload,
    'fullText' | 'shortText' | 'treeGrowthForm' | 'treeNumber' | 'trunkNumber'
  > & {
    fieldName: string;
    expectedLabel: string;
  })[])('identifies $fullText when its $fieldName changes', async ({ fieldName, expectedLabel, ...subject }) => {
    await renderHistory([
      {
        eventId: 1,
        action: {
          type: 'FieldUpdated',
          fieldKey: fieldName,
          fieldName,
          changedFrom: ['1,500'],
          changedTo: ['1,499'],
        },
        subject: {
          type: 'RecordedTree',
          ...subject,
          recordedTreeId: 123,
          observationId: 1,
          monitoringPlotId: 2,
          plantingSiteId: 3,
        },
        timestamp: '2026-06-15T12:00:00Z',
        userId: 1,
        userName: 'Jennifer Yim',
      },
    ]);

    expect(screen.getByText(expectedLabel)).toBeInTheDocument();
    expect(screen.getByText('1,500')).toBeInTheDocument();
    expect(screen.getByText('1,499')).toBeInTheDocument();
  });

  it('shows a tree added to the plot after it was submitted', async () => {
    await renderHistory([createdEvent(recordedTreeSubject(5), AFTER_SUBMISSION)], [], {
      completedTime: PLOT_COMPLETED_TIME,
    });

    expect(screen.getByText(addedText('Tree 5'))).toBeInTheDocument();
  });

  it('leaves the trees recorded by the original submission out of the log', async () => {
    await renderHistory([createdEvent(recordedTreeSubject(5), DURING_SUBMISSION)], [], {
      completedTime: PLOT_COMPLETED_TIME,
    });

    expect(screen.queryByText(/Tree 5/)).not.toBeInTheDocument();
  });

  it('shows only the tree added after submission when the submitted trees are in the log too', async () => {
    await renderHistory(
      [
        createdEvent(recordedTreeSubject(1), DURING_SUBMISSION),
        createdEvent(recordedTreeSubject(2), DURING_SUBMISSION),
        createdEvent(recordedTreeSubject(3), AFTER_SUBMISSION),
      ],
      [],
      { completedTime: PLOT_COMPLETED_TIME }
    );

    expect(screen.getByText(addedText('Tree 3'))).toBeInTheDocument();
    expect(screen.queryByText(/Tree 1/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tree 2/)).not.toBeInTheDocument();
  });

  it('reports a tree taken out of the plot as removed rather than deleted', async () => {
    await renderHistory([deletedEvent(recordedTreeSubject(5), AFTER_SUBMISSION)], [], {
      completedTime: PLOT_COMPLETED_TIME,
    });

    expect(screen.getByText(removedText('Tree 5'))).toBeInTheDocument();
    expect(screen.queryByText(deletedText('Tree 5'))).not.toBeInTheDocument();
  });

  it('leaves trees out of the log while the plot has no submission time to compare against', async () => {
    await renderHistory([createdEvent(recordedTreeSubject(5), AFTER_SUBMISSION)]);

    expect(screen.queryByText(/Tree 5/)).not.toBeInTheDocument();
  });
});

describe('Observation EventLog media', () => {
  it('preserves photo numbers and opens the photo viewer while leaving deleted and original media unlinked', async () => {
    const { user } = await renderHistory([
      mediaEvent('Photo', 7599),
      mediaEvent('Photo', 7590, { type: 'Deleted' }),
      mediaEvent('Photo', 7591, { type: 'Created', fields: [] }, true),
    ]);

    expect(screen.getByText('Photo 7590 deleted')).toBeInTheDocument();
    expect(screen.queryByText('Photo 7591 added')).not.toBeInTheDocument();
    await user.click(screen.getByText('Photo 7599 added'));
    expect(await screen.findByRole('dialog', { name: strings.PHOTOS })).toBeInTheDocument();
    expect(document.querySelector('img[src*="/observations/1/plots/2/photos/7599"]')).toBeInTheDocument();
  });

  it.each(['oldest first', 'newest first'])(
    'shows a deleted-video message without requesting a stream with events %s',
    async (order) => {
      const added = mediaEvent('Video', 7590);
      const deleted = { ...mediaEvent('Video', 7590, { type: 'Deleted' }), timestamp: '2026-06-16T12:00:00Z' };
      const events = [added, deleted, mediaEvent('Video', 7592)];
      const deletedStreamRequests = captureRequests('get', STREAM_URL.replace('/7592/', '/7590/'));
      mockGet(STREAM_URL, { playbackId: 'live-video', playbackToken: 'live-token' });
      const { user } = await renderHistory(order === 'oldest first' ? events : [...events].reverse());

      expect(screen.getByText('Video 7590 deleted').closest('button, a')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Video 7590 added' }));
      const deletedVideoDialog = dialogTitled('Video 7590');
      expect(within(deletedVideoDialog).getByText(strings.VIDEO_HAS_BEEN_DELETED)).toBeInTheDocument();
      expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
      await user.click(within(deletedVideoDialog).getByRole('button'));
      expect(screen.queryByText('Video 7590')).not.toBeInTheDocument();
      expect(deletedStreamRequests).toHaveLength(0);

      await user.click(screen.getByRole('button', { name: 'Video 7592 added' }));
      expect(dialogTitled('Video 7592')).toBeInTheDocument();
      expect(await screen.findByTestId('video-player')).toHaveAttribute('data-playback-id', 'live-video');
    }
  );

  it('shows loading, plays the selected numbered video, and closes its titled dialog', async () => {
    let resolveStream: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
      resolveStream = resolve;
    });
    server.use(
      http.get(STREAM_URL, async () => {
        await pending;
        return HttpResponse.json({ status: 'ok', playbackId: 'playback-7592', playbackToken: 'token-7592' });
      })
    );
    const { user } = await renderHistory();
    expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
    await user.click(screen.getByText('Video 7592 added'));
    const dialog = dialogTitled('Video 7592');
    expect(dialog).toHaveClass('dialog-box--large');
    expect(await within(dialog).findByRole('progressbar')).toBeInTheDocument();
    resolveStream?.();
    const player = await screen.findByTestId('video-player');
    expect(player).toHaveAttribute('data-playback-id', 'playback-7592');
    expect(player).toHaveAttribute('data-playback-token', 'token-7592');
    await user.click(within(dialogTitled('Video 7592')).getByRole('button'));
    expect(screen.queryByText('Video 7592')).not.toBeInTheDocument();
    expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
  });

  it.each([412, 404])('shows the appropriate message for stream error %s', async (status) => {
    mockError('get', STREAM_URL, status);
    const { user } = await renderHistory();
    await user.click(screen.getByText('Video 7592 added'));
    expect(
      await screen.findByText(status === 412 ? strings.VIDEO_PROCESSING : strings.GENERIC_ERROR)
    ).toBeInTheDocument();
    expect(screen.queryByTestId('video-player')).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByText('Video 7592')).not.toBeInTheDocument();
    expect(
      screen.queryByText(status === 412 ? strings.VIDEO_PROCESSING : strings.GENERIC_ERROR)
    ).not.toBeInTheDocument();
  });
});

const createdEvent = (
  subject: EventLogEntryPayload['subject'],
  timestamp = '2026-06-15T12:00:00Z'
): EventLogEntryPayload => ({
  eventId: 1,
  action: { type: 'Created', fields: [] },
  subject,
  timestamp,
  userId: 1,
  userName: 'Jennifer Yim',
});

const quadratSpeciesSubject = (scientificName: string): BiomassQuadratSpeciesSubjectPayload => ({
  type: 'BiomassQuadratSpecies',
  position: 'SouthwestCorner',
  scientificName,
  monitoringPlotId: 2,
  observationId: 1,
  plantingSiteId: 3,
  fullText: `Southwest quadrat species ${scientificName}`,
  shortText: 'Species',
});

const biomassSpeciesSubject = (scientificName: string): BiomassSpeciesSubjectPayload => ({
  type: 'BiomassSpecies',
  scientificName,
  monitoringPlotId: 2,
  observationId: 1,
  plantingSiteId: 3,
  fullText: `Species ${scientificName}`,
  shortText: 'Species',
});

const deletedEvent = (
  subject: EventLogEntryPayload['subject'],
  timestamp = '2026-06-15T12:00:00Z'
): EventLogEntryPayload => ({
  eventId: 1,
  action: { type: 'Deleted' },
  subject,
  timestamp,
  userId: 1,
  userName: 'Jennifer Yim',
});

const addedText = (fullText: string) => strings.formatString(strings.EVENT_ADDED, fullText) as string;

const removedText = (fullText: string) => strings.formatString(strings.EVENT_REMOVED, fullText) as string;

const deletedText = (fullText: string) => strings.formatString(strings.EVENT_DELETED, fullText) as string;

describe('Observation EventLog biomass species', () => {
  it('shows a species added to a quadrat after the observation was submitted', async () => {
    await renderHistory([createdEvent(quadratSpeciesSubject('Artemisia californica'))]);

    expect(screen.getByText(addedText('Southwest quadrat species Artemisia californica'))).toBeInTheDocument();
  });

  it('leaves the species recorded by the original biomass submission out of the log', async () => {
    await renderHistory([
      createdEvent(biomassSpeciesSubject('Rhizophora mangle')),
      createdEvent(quadratSpeciesSubject('Artemisia californica')),
    ]);

    expect(screen.queryByText(addedText('Species Rhizophora mangle'))).not.toBeInTheDocument();
    expect(screen.queryByText(/Rhizophora mangle/)).not.toBeInTheDocument();
    expect(screen.getByText(addedText('Southwest quadrat species Artemisia californica'))).toBeInTheDocument();
  });

  it('reports removing a species from a quadrat once, naming the quadrat', async () => {
    await renderHistory([
      deletedEvent(quadratSpeciesSubject('Aa achalensis')),
      deletedEvent(biomassSpeciesSubject('Aa achalensis')),
    ]);

    expect(screen.getByText(removedText('Southwest quadrat species Aa achalensis'))).toBeInTheDocument();
    expect(screen.queryByText(removedText('Species Aa achalensis'))).not.toBeInTheDocument();
  });

  it('shows a species removed from the additional invasive and threatened list', async () => {
    await renderHistory([deletedEvent(biomassSpeciesSubject('Aa achalensis'))]);

    expect(screen.getByText(removedText('Species Aa achalensis'))).toBeInTheDocument();
  });

  it('shows a species deletion logged beside a quadrat removal of a different species', async () => {
    await renderHistory([
      deletedEvent(quadratSpeciesSubject('Aa achalensis')),
      deletedEvent(biomassSpeciesSubject('Rhizophora mangle')),
    ]);

    expect(screen.getByText(removedText('Southwest quadrat species Aa achalensis'))).toBeInTheDocument();
    expect(screen.getByText(removedText('Species Rhizophora mangle'))).toBeInTheDocument();
  });
});
