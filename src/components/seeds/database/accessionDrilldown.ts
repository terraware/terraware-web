import { isAccessionState } from 'src/types/Accession';
import { FieldNodePayload, SearchCriteria } from 'src/types/Search';

export const attentionFields = ['stalled', 'aging', 'uncounted', 'missingSpecies'] as const;
export type AttentionField = (typeof attentionFields)[number];

const isAttentionField = (value: string | null): value is AttentionField =>
  attentionFields.some((field) => field === value);

const getId = (params: URLSearchParams, key: string) => {
  const value = params.get(key);
  return value && /^[1-9]\d*$/.test(value) ? value : undefined;
};

export const getAccessionDrilldown = (params: URLSearchParams) => {
  const projectId = getId(params, 'projectId');
  const noProject = !projectId && params.get('noProject') === 'true';
  const stageParam = params.get('stage');
  const stage = isAccessionState(stageParam) ? stageParam : undefined;
  const attentionParam = params.get('attention');
  const attention = isAttentionField(attentionParam) ? attentionParam : undefined;
  const speciesId = params.get('activeOnly') === 'true' ? getId(params, 'speciesId') : undefined;
  const facilityId =
    projectId ||
    noProject ||
    stage ||
    attention ||
    speciesId ||
    params.get('dashboard') === 'true' ||
    params.get('tab') === 'bySpecies'
      ? getId(params, 'facilityId')
      : undefined;
  const criteria: SearchCriteria = {};
  const exact = (field: string, value: string | null): FieldNodePayload => ({
    operation: 'field',
    field,
    type: 'Exact',
    values: [value],
  });
  if (projectId || noProject) {
    criteria.project = exact('project_id', projectId ?? null);
  }
  if (facilityId) {
    criteria.facility = exact('facility_id', facilityId);
  }
  if (stage) {
    criteria.stage = exact('state(raw)', stage);
  }
  if (attention) {
    criteria.attention = exact(`${attention}(raw)`, 'true');
  }
  if (speciesId) {
    criteria.species = exact('species_id', speciesId);
    criteria.active = { operation: 'not', child: exact('state(raw)', 'Used Up') };
  }
  return { criteria, projectId, noProject, stage, attention, facilityId, speciesId };
};
