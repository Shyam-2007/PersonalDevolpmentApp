import { readFileSync } from "node:fs";
import ICAL from "ical.js";
import { expect, test } from "vitest";

test("the made-up Canvas feed is a valid calendar with wrapped lines", () => {
  const calendar = new ICAL.Component(ICAL.parse(readFileSync("e2e/fixtures/canvas.ics", "utf8")));
  const events = calendar.getAllSubcomponents("vevent").map((e) => new ICAL.Event(e));
  expect(events).toHaveLength(6);
  expect(events[0].description).toContain("explain each answer in one or two full sentences.");
  expect(events[0].startDate.isDate).toBe(true);
});
