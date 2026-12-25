import { readFileSync } from "node:fs";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, test } from "vitest";
import { downloadFeed, FeedError, parseFeed, safeUrl, splitSummary, toPlainText } from "./feed";
import { isCheckDue, lastCheckFailed, planSync } from "./plan-sync";

const event = (lines: string) => `BEGIN:VEVENT\r\n${lines.trim().split("\n").join("\r\n")}\r\nEND:VEVENT\r\n`;
const calendar = (...events: string[]) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events.map(event).join("")}END:VCALENDAR\r\n`;

describe("reading the feed", () => {
  test("the made-up feed gives five assignments and skips the calendar event", () => {
    const { items, unreadable } = parseFeed(readFileSync("e2e/fixtures/canvas.ics", "utf8"));
    expect(unreadable).toBe(0);
    expect(items).toHaveLength(5);
    expect(items[0]).toEqual({
      uid: "event-assignment-9001", title: "Homework 7: Supply and demand", course: "Economics 101", dueDate: "2027-02-16",
      url: "https://canvas.example.test/courses/1/assignments/9001",
      description: "Answer questions 1 to 12. Show every step of your work, including the graphs, and explain each answer in one or two full sentences.\n\nLate work loses points.",
    });
    expect(items[2].description).toBe("Read the prompt & reply to two people.");
  });
  test("anything that is not a whole calendar fails", () => {
    const whole = calendar("UID:event-assignment-1\nDTSTART;VALUE=DATE:20270216\nSUMMARY:A [B]");
    for (const bad of ["", "<!doctype html><p>Sign in</p>", whole.slice(0, -20), "BEGIN:VCARD\r\nVERSION:3.0\r\nEND:VCARD\r\n"]) {
      expect(() => parseFeed(bad)).toThrow(FeedError);
    }
    expect(parseFeed(calendar())).toEqual({ items: [], unreadable: 0 });
  });
  test("a time in UTC becomes the date in Los Angeles", () => {
    expect(parseFeed(calendar("UID:event-assignment-1\nDTSTART:20270217T075900Z\nSUMMARY:A [B]")).items[0].dueDate).toBe("2027-02-16");
  });
  test("items without an id or a real date are counted, and one id appears once", () => {
    const feed = parseFeed(calendar(
      "DTSTART;VALUE=DATE:20270216\nSUMMARY:No id [B]", "UID:event-assignment-2\nSUMMARY:No date [B]",
      "UID:event-assignment-3\nDTSTART;VALUE=DATE:20270216\nSUMMARY:Old [B]", "UID:event-assignment-3\nDTSTART;VALUE=DATE:20270217\nSUMMARY:New [B]"));
    expect(feed.unreadable).toBe(2);
    expect(feed.items).toMatchObject([{ title: "New", dueDate: "2027-02-17", url: null, description: "" }]);
  });
  test("unsafe links are dropped", () => {
    expect(parseFeed(calendar("UID:event-assignment-1\nDTSTART;VALUE=DATE:20270216\nSUMMARY:A [B]\nURL:javascript:alert(1)")).items[0].url).toBeNull();
    expect(["javascript:alert(1)", "data:text/html,x", "not a link", "", null].map(safeUrl)).toEqual([null, null, null, null, null]);
    expect(safeUrl("https://canvas.example.test/a#b")).toBe("https://canvas.example.test/a#b");
  });
  test("title and course", () => {
    expect(splitSummary("Essay [draft] [English 110]")).toEqual({ title: "Essay [draft]", course: "English 110" });
    expect(splitSummary("Lab 2 [Biology [Honors] 7]")).toEqual({ title: "Lab 2", course: "Biology [Honors] 7" });
    expect(splitSummary("No course")).toEqual({ title: "No course", course: "" });
    expect(splitSummary("odd ] ending]")).toEqual({ title: "odd ] ending]", course: "" });
    expect(splitSummary("[Math]")).toEqual({ title: "Untitled assignment", course: "Math" });
  });
  test("HTML becomes plain text", () => {
    expect(toPlainText("<p>One&nbsp;&amp; two</p><ul><li>a</li><li>b</li></ul><style>p{}</style><script>alert(1)</script>")).toBe("One & two\n\n- a\n- b");
    expect(toPlainText("<script>never closed")).toBe("");
    expect(toPlainText("if x < 3 and y > 2")).toBe("if x < 3 and y > 2");
    expect(toPlainText("&amp;lt;b&amp;gt; &#39;&#x27;&#0;&unknown;")).toBe("&lt;b&gt; ''&unknown;");
    expect(toPlainText("a\u0000b\r\nc")).toBe("ab\nc");
  });
});

describe("downloading the feed", () => {
  const secret = "very-private-token";
  let stop = () => {};
  afterEach(() => stop());
  async function serve(listener: RequestListener) {
    const server = createServer(listener).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    stop = () => { server.closeAllConnections(); server.close(); };
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}/${secret}.ics`;
  }
  const limits = { timeoutMs: 300, maxBytes: 1000 };
  async function reasonFor(address: string) {
    const error = await downloadFeed(address, limits).then(() => null, (e: unknown) => e);
    expect(error).toBeInstanceOf(FeedError);
    const { message, stack, cause, reason } = error as FeedError;
    expect(`${message}${stack}${cause}`).not.toContain(secret);
    return reason;
  }
  test("returns the text, also when a letter is split between two pieces", async () => {
    const bytes = Buffer.from("Café");
    const url = await serve((_, res) => { res.write(bytes.subarray(0, 4)); setTimeout(() => res.end(bytes.subarray(4)), 20); });
    expect(await downloadFeed(url, limits)).toBe("Café");
  });
  test("an error page, a slow answer, a stalled answer and a huge one all fail without naming the address", async () => {
    expect(await reasonFor(await serve((_, res) => { res.statusCode = 500; res.end("no"); }))).toBe("status");
    stop();
    expect(await reasonFor(await serve(() => {}))).toBe("timeout");
    stop();
    expect(await reasonFor(await serve((_, res) => { res.write("BEGIN"); }))).toBe("timeout");
    stop();
    expect(await reasonFor(await serve((_, res) => { res.end("x".repeat(5000)); }))).toBe("size");
  });
  test("a wrong address fails without naming it", async () => {
    expect(await reasonFor(`not an address ${secret}`)).toBe("address");
    expect(await reasonFor(`file:///${secret}`)).toBe("address");
    expect(await reasonFor(`http://127.0.0.1:1/${secret}`)).toBe("network");
  });
});

describe("what a check changes", () => {
  const today = "2027-02-12";
  const item = { uid: "event-assignment-1", title: "Quiz", course: "Math", dueDate: "2027-02-16", url: null, description: "" };
  const row = { id: "1", feed_uid: item.uid, title: "Quiz", course: "Math", due_date: "2027-02-16", url: null, description: "" };
  test("the same feed twice changes nothing", () => {
    expect(planSync([item], [], today).added).toEqual([item]);
    expect(planSync([item], [row], today)).toEqual({ added: [], changed: [], tooOld: 0 });
  });
  test("each changed field is found", () => {
    for (const change of [{ title: "New" }, { course: "Art" }, { dueDate: "2027-02-20" }, { url: "https://a.test/" }, { description: "x" }]) {
      expect(planSync([{ ...item, ...change }], [row], today).changed).toEqual([{ id: "1", item: { ...item, ...change } }]);
    }
  });
  test("an item missing from the feed is left alone", () => {
    expect(planSync([], [row], today)).toEqual({ added: [], changed: [], tooOld: 0 });
  });
  test("new items more than a week past due are left out, known ones are still updated", () => {
    expect(planSync([{ ...item, dueDate: "2027-02-05" }], [], today).added).toHaveLength(1);
    expect(planSync([{ ...item, dueDate: "2027-02-04" }], [], today)).toEqual({ added: [], changed: [], tooOld: 1 });
    expect(planSync([{ ...item, dueDate: "2027-02-04" }], [row], today).changed).toHaveLength(1);
  });
  test("checks by itself after six hours, and waits a little after a failure", () => {
    const now = new Date("2027-02-12T20:00:00Z");
    const due = (last_synced_at: string | null, last_sync_failed_at: string | null) => isCheckDue({ last_synced_at, last_sync_failed_at }, now);
    expect(due(null, null)).toBe(true);
    expect(due("2027-02-12T14:00:00Z", null)).toBe(false);
    expect(due("2027-02-12T13:59:00Z", null)).toBe(true);
    expect(due("2027-02-12T13:00:00Z", "2027-02-12T19:50:00Z")).toBe(false);
    expect(due("2027-02-12T13:00:00Z", "2027-02-12T19:40:00Z")).toBe(true);
    expect(lastCheckFailed({ last_synced_at: "2027-02-12T13:00:00+00:00", last_sync_failed_at: "2027-02-12T19:40:00+00:00" })).toBe(true);
    expect(lastCheckFailed({ last_synced_at: "2027-02-12T13:00:00+00:00", last_sync_failed_at: null })).toBe(false);
  });
});
