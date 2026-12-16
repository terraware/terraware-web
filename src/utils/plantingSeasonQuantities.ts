export const getSchedulingBalance = (allocated: number, scheduled: number): number => allocated - scheduled;

export const getAvailableToSchedule = (allocated: number, scheduled: number): number =>
  Math.max(0, getSchedulingBalance(allocated, scheduled));
