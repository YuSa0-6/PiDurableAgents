export type ActiveHours = {
  readonly startHour: number;
  readonly endHour: number;
  readonly offsetMinutes: number;
};

export const BOT_HOURS: ActiveHours = { startHour: 7, endHour: 23, offsetMinutes: 540 };

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function localHour(at: number, offsetMinutes: number): number {
  const shifted = at + offsetMinutes * 60 * 1000;
  return Math.floor((((shifted % DAY_MS) + DAY_MS) % DAY_MS) / HOUR_MS);
}

export function isActiveHour(at: number, hours: ActiveHours): boolean {
  const hour = localHour(at, hours.offsetMinutes);
  return hour >= hours.startHour && hour < hours.endHour;
}
