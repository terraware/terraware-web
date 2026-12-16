import { InventoryPlanningSeasonSearch, aggregateInventoryPlanningRows } from './inventoryPlanning';

const season = (overrides: Partial<InventoryPlanningSeasonSearch>): InventoryPlanningSeasonSearch => ({
  id: '1',
  name: 'First season',
  startDate: '2025-01-01',
  endDate: '2025-06-01',
  status: 'Active',
  plantingSite_id: '10',
  plantingSite_name: 'North site',
  ...overrides,
});

describe('aggregateInventoryPlanningRows', () => {
  it('combines repeated targets, allocations, and withdrawals across seasons and sorts the results', () => {
    const rows = aggregateInventoryPlanningRows(
      [
        season({
          id: '2',
          name: 'Later season',
          startDate: '2026-01-01',
          endDate: '2026-06-01',
          status: 'Upcoming',
          plantingSite_id: '20',
          plantingSite_name: 'South site',
          speciesTargets: [
            { species_id: '1', species_scientificName: 'Zebra', species_commonName: 'Z', 'quantity(raw)': '30' },
            { species_id: '1', species_scientificName: 'Zebra', 'quantity(raw)': '20' },
            { species_id: '2', species_scientificName: 'Acacia', 'quantity(raw)': '5' },
          ],
          allocatedSpecies: [{ species_id: '1', 'quantity(raw)': '12' }],
          scheduledDates: [{ scheduledDateSpecies: [{ species_id: '1', 'quantity(raw)': '15' }] }],
          withdrawals: [
            { batchWithdrawals_batch_species_id: '1', 'batchWithdrawals_readyQuantityWithdrawn(raw)': '7' },
            { batchWithdrawals_batch_species_id: '1', 'batchWithdrawals_readyQuantityWithdrawn(raw)': '3' },
            { batchWithdrawals_batch_species_id: '2', 'batchWithdrawals_readyQuantityWithdrawn(raw)': '9' },
          ],
        }),
        season({
          speciesTargets: [{ species_id: '1', species_scientificName: 'Zebra', 'quantity(raw)': '25' }],
          allocatedSpecies: [{ species_id: '1', 'quantity(raw)': '8' }],
          scheduledDates: [{ scheduledDateSpecies: [{ species_id: '1', 'quantity(raw)': '3' }] }],
        }),
      ],
      { 1: 100 }
    );

    expect(rows).toEqual([
      {
        speciesId: 2,
        scientificName: 'Acacia',
        commonName: undefined,
        available: 0,
        target: 0,
        allocated: 0,
        availableToSchedule: 0,
        seasons: [
          {
            plantingSeasonId: 2,
            plantingSeasonName: 'Later season',
            plantingSiteId: 20,
            plantingSiteName: 'South site',
            startDate: '2026-01-01',
            endDate: '2026-06-01',
            status: 'Upcoming',
            target: 0,
            allocated: 0,
            scheduled: 0,
            availableToSchedule: 0,
          },
        ],
      },
      {
        speciesId: 1,
        scientificName: 'Zebra',
        commonName: 'Z',
        available: 100,
        target: 65,
        allocated: 20,
        availableToSchedule: 2,
        seasons: [
          {
            plantingSeasonId: 1,
            plantingSeasonName: 'First season',
            plantingSiteId: 10,
            plantingSiteName: 'North site',
            startDate: '2025-01-01',
            endDate: '2025-06-01',
            status: 'Active',
            target: 25,
            allocated: 8,
            scheduled: 3,
            availableToSchedule: 5,
          },
          {
            plantingSeasonId: 2,
            plantingSeasonName: 'Later season',
            plantingSiteId: 20,
            plantingSiteName: 'South site',
            startDate: '2026-01-01',
            endDate: '2026-06-01',
            status: 'Upcoming',
            target: 40,
            allocated: 12,
            scheduled: 15,
            availableToSchedule: -3,
          },
        ],
      },
    ]);
  });

  it('includes allocation-only species and replaces a fallback name when a later season supplies one', () => {
    const rows = aggregateInventoryPlanningRows(
      [
        season({
          allocatedSpecies: [
            { species_id: '3', 'quantity(raw)': '4' },
            { species_id: '4', 'quantity(raw)': '6' },
          ],
        }),
        season({
          id: '2',
          startDate: '2026-01-01',
          speciesTargets: [
            {
              species_id: '3',
              species_scientificName: 'Birch',
              species_commonName: 'Birch tree',
              'quantity(raw)': '10',
            },
          ],
        }),
      ],
      { 3: 9, 99: 50 }
    );

    expect(
      rows.map(({ speciesId, scientificName, commonName, available, target, allocated }) => ({
        speciesId,
        scientificName,
        commonName,
        available,
        target,
        allocated,
      }))
    ).toEqual([
      { speciesId: 4, scientificName: '#4', commonName: undefined, available: 0, target: 0, allocated: 6 },
      { speciesId: 3, scientificName: 'Birch', commonName: 'Birch tree', available: 9, target: 10, allocated: 4 },
    ]);
    expect(rows[1].seasons.map(({ target, allocated }) => ({ target, allocated }))).toEqual([
      { target: 0, allocated: 4 },
      { target: 10, allocated: 0 },
    ]);
  });

  it('returns no rows for no seasons', () => {
    expect(aggregateInventoryPlanningRows([], { 1: 10 })).toEqual([]);
  });
});
