// Ludo rules only: no drawing, no sound. Used by index.html and by the tests.
(function (L) {
  // Seats clockwise: 0 red (top left), 1 green (top right), 2 yellow (bottom right), 3 blue (bottom left)
  const TRACK = [];
  const run = (n, x, y, dx, dy) => { for (let i = 0; i < n; i++) TRACK.push([x + dx * i, y + dy * i]); };
  run(5, 1, 6, 1, 0); run(6, 6, 5, 0, -1); run(1, 7, 0, 0, 0);
  run(6, 8, 0, 0, 1); run(6, 9, 6, 1, 0); run(1, 14, 7, 0, 0);
  run(6, 14, 8, -1, 0); run(6, 8, 9, 0, 1); run(1, 7, 14, 0, 0);
  run(6, 6, 14, 0, -1); run(6, 5, 8, -1, 0); run(1, 0, 7, 0, 0); run(1, 0, 6, 0, 0);

  const LANES = [[1, 7, 1, 0], [7, 1, 0, 1], [13, 7, -1, 0], [7, 13, 0, -1]];
  const YARDS = [[0, 0], [9, 0], [9, 9], [0, 9]];
  const HOME = 56;        // finished
  const LAST_TRACK = 50;  // after this the token turns into its own lane
  const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

  // Position of a token: -1 in the yard, 0..50 on the track, 51..55 in the lane, 56 home
  const trackIndex = (seat, pos) => (pos < 0 || pos > LAST_TRACK ? -1 : (seat * 13 + pos) % 52);

  function cell(seat, pos, token) {
    if (pos < 0) {
      const [x, y] = YARDS[seat];
      return [x + (token % 2 ? 3.4 : 1.6), y + (token > 1 ? 3.4 : 1.6)];
    }
    if (pos <= LAST_TRACK) return TRACK[trackIndex(seat, pos)];
    const [x, y, dx, dy] = LANES[seat];
    const n = pos === HOME ? 4.95 : pos - 51;
    return [x + dx * n, y + dy * n];
  }

  function newGame(seats) {
    return {
      players: seats.map(s => ({ ...s, tokens: [-1, -1, -1, -1] })),
      turn: 0, sixes: 0, ranks: [], over: false,
    };
  }

  function target(pos, die) {
    if (pos < 0) return die === 6 ? 0 : null;
    return pos + die <= HOME && pos !== HOME ? pos + die : null;
  }

  function legalMoves(state, die, who = state.turn) {
    return state.players[who].tokens
      .map((pos, token) => ({ token, from: pos, to: target(pos, die) }))
      .filter(m => m.to !== null);
  }

  function victims(state, who, to) {
    const at = trackIndex(state.players[who].seat, to);
    if (at < 0 || SAFE.has(at)) return [];
    const out = [];
    state.players.forEach((p, i) => {
      if (i !== who) p.tokens.forEach((pos, t) => { if (trackIndex(p.seat, pos) === at) out.push({ player: i, token: t, from: pos }); });
    });
    return out;
  }

  // Counts sixes. Returns true when a third six in a row loses the turn.
  function noteRoll(state, die) {
    state.sixes = die === 6 ? state.sixes + 1 : 0;
    return state.sixes === 3;
  }

  function applyMove(state, move, die) {
    const me = state.players[state.turn];
    const captured = victims(state, state.turn, move.to);
    captured.forEach(v => { state.players[v.player].tokens[v.token] = -1; });
    me.tokens[move.token] = move.to;
    const reachedHome = move.to === HOME;
    const finished = me.tokens.every(p => p === HOME);
    if (finished) {
      state.ranks.push(state.turn);
      if (state.ranks.length === state.players.length - 1) {
        state.ranks.push(state.players.findIndex((_, i) => !state.ranks.includes(i)));
        state.over = true;
      }
    }
    return { captured, reachedHome, finished, again: !finished && (die === 6 || captured.length > 0 || reachedHome) };
  }

  function nextTurn(state) {
    state.sixes = 0;
    if (state.over) return;
    do state.turn = (state.turn + 1) % state.players.length; while (state.ranks.includes(state.turn));
  }

  // How many enemy tokens could hit this square with one roll
  function threats(state, who, pos) {
    const at = trackIndex(state.players[who].seat, pos);
    if (at < 0 || SAFE.has(at)) return 0;
    let n = 0;
    state.players.forEach((p, i) => {
      if (i === who || state.ranks.includes(i)) return;
      p.tokens.forEach(e => {
        for (let d = 1; e >= 0 && d <= 6; d++) if (e + d <= LAST_TRACK && trackIndex(p.seat, e + d) === at) n++;
      });
    });
    return n;
  }

  function chooseMove(state, moves) {
    const who = state.turn, seat = state.players[who].seat;
    const score = m => {
      let s = m.to * 0.15;
      victims(state, who, m.to).forEach(v => { s += 60 + v.from; });
      if (m.to === HOME) s += 55;
      if (m.from < 0) s += 45;
      if (m.from <= LAST_TRACK && m.to > LAST_TRACK && m.to !== HOME) s += 30;
      if (SAFE.has(trackIndex(seat, m.to))) s += 18;
      s += threats(state, who, m.from) * (8 + m.from * 0.4);
      s -= threats(state, who, m.to) * (8 + m.to * 0.4);
      return s;
    };
    return moves.reduce((best, m) => (score(m) > score(best) ? m : best));
  }

  Object.assign(L, { TRACK, LANES, YARDS, HOME, SAFE, trackIndex, cell, newGame, legalMoves, noteRoll, applyMove, nextTurn, chooseMove });
})(typeof module !== 'undefined' ? module.exports : (window.Ludo = {}));
