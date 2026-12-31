import { describe, expect, it } from '@rstest/core';
import { waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api } from 'src/queries/generated/species';
import { makeStore } from 'src/redux/store';
import { server } from 'src/test-utils/msw/server';

describe('species problem cache invalidation', () => {
  it.each(['ignore', 'accept'] as const)(
    'refreshes the species and lists after %s without refetching the problem',
    async (action) => {
      const { acceptProblemSuggestion, deleteProblem, getSpecies, getSpeciesProblem, listSpecies } = api.endpoints;
      const id = 7;
      const problemId = 3;
      const problemUrl = `/api/v1/species/problems/${problemId}`;
      const problem = { id: problemId, field: 'Scientific Name', type: 'Name Misspelled' };
      const args = { speciesId: id, organizationId: 1 };
      const requests = { list: 0, species: 0, other: 0, problem: 0 };
      let removed = false;
      const species = () => ({ id, scientificName: 'Example', problems: removed ? [] : [problem] });
      server.use(
        http.get('/api/v1/species', () => {
          requests.list++;
          return HttpResponse.json({ status: 'ok', species: [species()] });
        }),
        http.get(`/api/v1/species/${id}`, () => {
          requests.species++;
          return HttpResponse.json({ status: 'ok', species: species() });
        }),
        http.get(`/api/v1/species/${id + 1}`, () => {
          requests.other++;
          return HttpResponse.json({ status: 'ok', species: { id: id + 1, problems: [] } });
        }),
        http.get(problemUrl, () => {
          requests.problem++;
          return removed
            ? HttpResponse.json({ status: 'error' }, { status: 404 })
            : HttpResponse.json({ status: 'ok', problem });
        }),
        http.delete(problemUrl, () => {
          removed = true;
          return HttpResponse.json({ status: 'ok' });
        }),
        http.post(problemUrl, () => {
          removed = true;
          return HttpResponse.json({ status: 'ok', species: species() });
        })
      );
      const store = makeStore();
      await Promise.all([
        store.dispatch(getSpecies.initiate(args)).unwrap(),
        store.dispatch(getSpecies.initiate({ ...args, speciesId: id + 1 })).unwrap(),
        store.dispatch(listSpecies.initiate({ organizationId: 1 })).unwrap(),
        store.dispatch(getSpeciesProblem.initiate(problemId)).unwrap(),
      ]);
      const mutation = action === 'ignore' ? deleteProblem : acceptProblemSuggestion;
      await store.dispatch(mutation.initiate(problemId)).unwrap();

      await waitFor(() => expect(getSpecies.select(args)(store.getState()).data?.species.problems).toEqual([]));
      await Promise.all(store.dispatch(api.util.getRunningQueriesThunk()));
      expect(listSpecies.select({ organizationId: 1 })(store.getState()).data?.species[0]?.problems).toEqual([]);
      expect(requests).toEqual({ list: 2, species: 2, other: 1, problem: 1 });
    }
  );
});
