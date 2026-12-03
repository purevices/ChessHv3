import assert from "node:assert/strict";
import test from "node:test";
import { searchLichessGames } from "./lichess.mjs";

const finished = {
  id: "q7ZvsdUF",
  status: "draw",
  variant: "standard",
  players: { white: { user: { name: "WhitePlayer" } }, black: { user: { name: "BlackPlayer" } } },
  pgn: '1. d4 d5 1/2-1/2',
};

test("imports a game link using only the public ID", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(finished));
  const [game] = await searchLichessGames(" https://lichess.org/q7ZvsdUFabcd/black#4 ");

  assert.equal(game.pgn, finished.pgn);
  assert.equal(game.white, "WhitePlayer");
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(new URL(url).pathname, "/game/export/q7ZvsdUF");
  assert.equal(options.headers.Accept, "application/json");
  assert.equal(options.credentials, "omit");
});

test("filters ongoing games and unsupported variants from player searches", async (t) => {
  const response = [
    { ...finished, status: "started" },
    { ...finished, status: undefined },
    { ...finished, variant: "chess960" },
    finished,
  ].map((game) => JSON.stringify(game)).join("\r\n");
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(response));

  const games = await searchLichessGames("WhitePlayer");
  assert.deepEqual(games.map((game) => game.id), [finished.id]);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(new URL(url).searchParams.get("ongoing"), "false");
  assert.equal(options.headers.Accept, "application/x-ndjson");
});

test("tries an eight-character ID when the matching username is missing", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url) => (
    url.includes("/api/games/user/") ? new Response(null, { status: 404 }) : Response.json(finished)
  ));

  assert.equal((await searchLichessGames(finished.id))[0].id, finished.id);
  assert.equal(fetch.mock.callCount(), 2);
});

test("rejects live games by URL and surfaces throttling without a retry", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ ...finished, status: "started" }));
  await assert.rejects(searchLichessGames(`https://lichess.org/${finished.id}`), /err\.lichessReviewUnavailable/);

  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 429 }));
  await assert.rejects(searchLichessGames(finished.id), /err\.lichessRate/);
  assert.equal(fetch.mock.callCount(), 1);
});

test("rejects links to other origins without making a request", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch");
  await assert.rejects(searchLichessGames(`https://lichess.org.example.com/${finished.id}`), /err\.lichessInput/);
  assert.equal(fetch.mock.callCount(), 0);
});
