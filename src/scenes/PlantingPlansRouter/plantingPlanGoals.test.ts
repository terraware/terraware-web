import { PlantingSitePayload, StratumResponsePayload } from 'src/queries/generated/plantingSites';

import { plantsForArea, siteDensity, siteGoalPlants, stratumDensity, stratumPlants } from './plantingPlanGoals';

const stratum = (overrides: Partial<StratumResponsePayload>): StratumResponsePayload => ({
  id: 1,
  name: 'Zone',
  areaHa: 1,
  boundary: { type: 'MultiPolygon', coordinates: [] },
  boundaryModifiedTime: '2025-01-01T00:00:00Z',
  initialPlantingDensity: 0,
  numPermanentPlots: 0,
  numTemporaryPlots: 0,
  plotCounts: [],
  substrata: [],
  ...overrides,
});

const site = (overrides: Partial<PlantingSitePayload>): PlantingSitePayload => ({
  id: 1,
  name: 'Site',
  organizationId: 1,
  defaultPlotPrecisionLevel: 'Low',
  adHocPlots: [],
  ...overrides,
});

describe('planting plan goals', () => {
  it('multiplies area by the selected density and rounds the result', () => {
    const zone = stratum({ areaHa: 1.25, initialPlantingDensity: 10, targetPlantDensity: 6 });

    expect(stratumDensity(zone, 'initial')).toBe(10);
    expect(stratumDensity(zone, 'target')).toBe(6);
    expect(stratumPlants(zone, 'initial')).toBe(13);
    expect(stratumPlants(zone, 'target')).toBe(8);
    expect(plantsForArea(2, undefined)).toBeUndefined();
  });

  it('adds individually rounded stratum goals and calculates density using site area', () => {
    const plantingSite = site({
      areaHa: 3,
      strata: [
        stratum({ id: 1, areaHa: 0.5, initialPlantingDensity: 1, targetPlantDensity: 5 }),
        stratum({ id: 2, areaHa: 0.5, initialPlantingDensity: 1, targetPlantDensity: 5 }),
        stratum({ id: 3, areaHa: 2, initialPlantingDensity: 2 }),
      ],
    });

    expect(siteGoalPlants(plantingSite, 'initial')).toBe(6);
    expect(siteGoalPlants(plantingSite, 'target')).toBe(6);
    expect(siteDensity(plantingSite, 'initial')).toBe(2);
    expect(siteDensity(plantingSite, 'target')).toBe(2);
  });

  it('distinguishes missing density from zero and requires a nonzero site area for site density', () => {
    const zone = stratum({ areaHa: 2, initialPlantingDensity: 0 });
    const plantingSite = site({ areaHa: 2, strata: [zone] });

    expect(stratumPlants(zone, 'target')).toBeUndefined();
    expect(siteGoalPlants(plantingSite, 'target')).toBeUndefined();
    expect(siteDensity(plantingSite, 'target')).toBeUndefined();
    expect(siteGoalPlants(plantingSite, 'initial')).toBe(0);
    expect(siteDensity(plantingSite, 'initial')).toBe(0);
    expect(siteGoalPlants(site({}), 'initial')).toBeUndefined();
    expect(siteDensity(site({ strata: [zone] }), 'initial')).toBeUndefined();
    expect(siteDensity(site({ areaHa: 0, strata: [zone] }), 'initial')).toBeUndefined();
  });

  it('rounds the site density derived from the total plants', () => {
    const plantingSite = site({ areaHa: 4, strata: [stratum({ areaHa: 1, initialPlantingDensity: 7 })] });

    expect(siteGoalPlants(plantingSite, 'initial')).toBe(7);
    expect(siteDensity(plantingSite, 'initial')).toBe(2);
  });
});
