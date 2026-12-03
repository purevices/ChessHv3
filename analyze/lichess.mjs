const origin = "https://lichess.org";
const gameId = /^[A-Za-z0-9]{8}$/;
const gamePath = /^\/([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(?:white|black))?\/?$/;
const finishedStatuses = new Set([
  "mate", "resign", "stalemate", "timeout", "draw", "outoftime", "cheat",
  "unknownFinish", "insufficientMaterialClaim", "variantEnd",
]);

function reviewable(game) {
  return finishedStatuses.has(game?.status)
    && (game.variant === "standard" || game.variant === "fromPosition")
    && typeof game.pgn === "string" && game.pgn.trim() !== "";
}

function reviewGame(game) {
  const playerName = (color) => game.players?.[color]?.user?.name ?? "Anonyme";
  return {
    id: game.id,
    source: "lichess",
    white: playerName("white"),
    black: playerName("black"),
    result: { white: "1-0", black: "0-1" }[game.winner] ?? "½-½",
    date: game.createdAt,
    pgn: game.pgn,
  };
}

async function request(path, accept, signal) {
  const response = await fetch(origin + path, {
    headers: { Accept: accept },
    credentials: "omit",
    signal,
  }).catch((cause) => { throw new Error("err.lichessNetwork", { cause }); });
  if (response.status === 404) return null;
  if (response.status === 429) throw new Error("err.lichessRate");
  if (!response.ok) {
    throw Object.assign(new Error("err.lichessStatus"), { vars: { status: response.status } });
  }
  return response;
}

async function searchGame(id, signal) {
  const path = `/game/export/${id}?pgnInJson=true&clocks=true&evals=false`;
  const response = await request(path, "application/json", signal);
  if (!response) return [];

  const game = await response.json();
  if (!reviewable(game)) throw new Error("err.lichessReviewUnavailable");
  return [reviewGame(game)];
}

export async function searchLichessGames(input, signal) {
  const query = input.trim();
  if (query.includes("/")) {
    const url = URL.parse(query);
    const id = url?.origin === origin && url.pathname.match(gamePath)?.[1];
    if (!id) throw new Error("err.lichessInput");
    return searchGame(id, signal);
  }

  if (!/^[A-Za-z0-9_-]{2,30}$/.test(query)) throw new Error("err.lichessInput");
  const path = `/api/games/user/${query}?max=50&pgnInJson=true&clocks=true&ongoing=false&finished=true&perfType=ultraBullet,bullet,blitz,rapid,classical,correspondence`;
  const response = await request(path, "application/x-ndjson", signal);
  if (response) {
    const games = (await response.text()).trim().split(/\r?\n/)
      .filter(Boolean).map((line) => JSON.parse(line)).filter(reviewable).map(reviewGame);
    if (games.length || !gameId.test(query)) return games;
  }

  if (gameId.test(query)) return searchGame(query, signal);
  throw new Error("err.playerNotFound");
}
