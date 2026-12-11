export const getAvailableToSchedule = (allocated: number, scheduled: number): number =>
  Math.max(0, allocated - scheduled);
