import { FrequencyEnum } from 'types';

/**
 * Advances a date by the number of periods defined by the frequency.
 * Does not mutate the original date — always returns a new instance.
 */
export function addByFrequency(date: Date, frequency: FrequencyEnum, count: number): Date {
  const d = new Date(date);
  switch (frequency) {
    case FrequencyEnum.Daily:
      d.setDate(d.getDate() + count);
      break;
    case FrequencyEnum.Weekly:
      d.setDate(d.getDate() + count * 7);
      break;
    case FrequencyEnum.Monthly:
      d.setMonth(d.getMonth() + count);
      break;
    case FrequencyEnum.Yearly:
      d.setFullYear(d.getFullYear() + count);
      break;
  }
  return d;
}
