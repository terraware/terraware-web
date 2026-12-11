export const scheduledPlantingDateSpeciesFields = [
  'scheduledDates.scheduledDateSpecies.species_id',
  'scheduledDates.scheduledDateSpecies.quantity(raw)',
];

export type ScheduledPlantingDateSearch = {
  scheduledDateSpecies?: { species_id: string; 'quantity(raw)': string }[];
};

export const sumScheduledQuantitiesBySpecies = (scheduledDates: ScheduledPlantingDateSearch[] = []) => {
  const quantities = new Map<number, number>();
  for (const date of scheduledDates) {
    for (const entry of date.scheduledDateSpecies ?? []) {
      const speciesId = Number(entry.species_id);
      quantities.set(speciesId, (quantities.get(speciesId) ?? 0) + Number(entry['quantity(raw)']));
    }
  }
  return quantities;
};
