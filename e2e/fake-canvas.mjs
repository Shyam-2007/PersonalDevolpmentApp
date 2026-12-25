import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

// Stands in for the private Canvas calendar feed during tests. Everything in it is made up.
createServer(async (_request, response) => {
  response.setHeader("content-type", "text/calendar; charset=utf-8");
  response.end(await readFile(new URL("./fixtures/canvas.ics", import.meta.url)));
}).listen(Number(process.argv[2]), "127.0.0.1");
