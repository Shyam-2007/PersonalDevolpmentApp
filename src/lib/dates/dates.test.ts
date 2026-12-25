import { describe, expect, test } from "vitest";
import { addDays, clock, dateOf, daysBetween, duration, instantAt, minutesOf, weekStart } from ".";

describe("dates in Los Angeles", () => {
  test("late evening is still today, although it is tomorrow in UTC", () => {
    expect(dateOf("2027-02-13T07:30:00Z")).toBe("2027-02-12");
    expect(minutesOf("2027-02-13T07:30:00Z")).toBe(23 * 60 + 30);
  });
  test("days are counted across a daylight saving change", () => {
    expect(addDays("2027-03-13", 2)).toBe("2027-03-15");
    expect(daysBetween("2027-03-13", "2027-03-15")).toBe(2);
  });
  test("a clock time becomes the right instant in winter and summer", () => {
    expect(instantAt("2027-02-12", "22:30").toISOString()).toBe("2027-02-13T06:30:00.000Z");
    expect(instantAt("2027-07-01", "06:30").toISOString()).toBe("2027-07-01T13:30:00.000Z");
    expect(instantAt("2027-03-14", "09:00").toISOString()).toBe("2027-03-14T16:00:00.000Z");
  });
  test("weeks start on Monday", () => {
    expect(weekStart("2027-02-14")).toBe("2027-02-08");
    expect(weekStart("2027-02-15")).toBe("2027-02-15");
  });
  test("clock and duration text", () => {
    expect([clock(0), clock(490), clock(720), clock(1320)]).toEqual(["12 AM", "8:10 AM", "12 PM", "10 PM"]);
    expect([duration(90), duration(45), duration(120), duration(0)]).toEqual(["1h 30m", "45m", "2h", "0m"]);
  });
});
