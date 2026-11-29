import { describe, expect, it } from "vite-plus/test";
import { BOT_HOURS, isActiveHour } from "./active-hours";

const HOUR_MS = 60 * 60 * 1000;
const JST_0700_NOV_27 = 1_795_730_400_000;

describe("isActiveHour", () => {
  it("starts at 7:00 Japan time", () => {
    expect(isActiveHour(JST_0700_NOV_27, BOT_HOURS)).toBe(true);
    expect(isActiveHour(JST_0700_NOV_27 - 60_000, BOT_HOURS)).toBe(false);
  });

  it("ends before 23:00 Japan time", () => {
    expect(isActiveHour(JST_0700_NOV_27 + 15.5 * HOUR_MS, BOT_HOURS)).toBe(true);
    expect(isActiveHour(JST_0700_NOV_27 + 16 * HOUR_MS, BOT_HOURS)).toBe(false);
  });

  it("lets an hourly cron through 16 times a day", () => {
    const hours = Array.from({ length: 24 }, (_, h) => JST_0700_NOV_27 + h * HOUR_MS);
    expect(hours.filter((at) => isActiveHour(at, BOT_HOURS))).toHaveLength(16);
  });
});
