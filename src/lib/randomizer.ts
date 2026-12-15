/**
 * Court assignment randomizer.
 *
 * random mode: shuffle confirmed players and fill courts.
 * combo mode:  every *pair* must mix NTRP levels.
 *   - doubles: the pair is the two partners on a team.
 *   - singles: the pair is the two opponents on a court.
 *
 * Example: Smith 3.0, Doe 3.5, Jolley 3.5 -> Smith/Doe or Smith/Jolley are
 * valid combo pairs, Doe/Jolley is not.
 *
 * mixed mode: female and male pairs — every *pair* (same meaning as combo) is
 *   one female and one male player.
 *   A player with no recorded gender can fill either side of a pair. When the genders are
 *   too uneven, players sit out first; only if courts would otherwise go
 *   unfilled are same-gender pairs made, with a warning.
 *
 * Combo pairing is always possible when no single NTRP level makes up more
 * than half of the players on court. The algorithm (1) chooses who sits out
 * so that condition holds whenever it can, then (2) repeatedly takes a player
 * from the largest remaining level and pairs them with a random player from
 * any *other* level. Taking from the largest level keeps the condition true
 * after every step, so it never paints itself into a corner.
 */

export type RandomizerPlayer = { id: string; name: string; ntrp: number; gender?: "male" | "female" };
export type Format = "singles" | "doubles";
export type Mode = "random" | "combo" | "mixed";

export type CourtResult = { court: number; team1: RandomizerPlayer[]; team2: RandomizerPlayer[] };
export type RandomizerResult = {
  courts: CourtResult[];
  sittingOut: RandomizerPlayer[];
  warnings: string[];
};

type Rng = () => number;

const pick = <T,>(arr: T[], rng: Rng) => arr[Math.floor(rng() * arr.length)];

export function shuffle<T>(input: T[], rng: Rng = Math.random): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const levelKey = (p: RandomizerPlayer) => Number(p.ntrp).toFixed(1);

function groupByLevel(players: RandomizerPlayer[]) {
  const groups = new Map<string, RandomizerPlayer[]>();
  for (const p of players) {
    const k = levelKey(p);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p);
  }
  return groups;
}

/** Players in the largest level group (ties broken randomly). */
function largestGroup(players: RandomizerPlayer[], rng: Rng): RandomizerPlayer[] {
  const groups = [...groupByLevel(players).values()];
  const max = Math.max(...groups.map((g) => g.length));
  return pick(
    groups.filter((g) => g.length === max),
    rng,
  );
}

function maxLevelCount(players: RandomizerPlayer[]) {
  return Math.max(0, ...[...groupByLevel(players).values()].map((g) => g.length));
}

function remove<T>(arr: T[], item: T) {
  arr.splice(arr.indexOf(item), 1);
}

/** Choose who plays in combo mode, keeping the pool as level-balanced as possible. */
function chooseComboParticipants(players: RandomizerPlayer[], needed: number, rng: Rng) {
  const pool = shuffle(players, rng);
  const sittingOut: RandomizerPlayer[] = [];
  while (pool.length > needed) {
    // If one level is over half of the final lineup, someone from it must sit.
    const victim =
      maxLevelCount(pool) > needed / 2 ? pick(largestGroup(pool, rng), rng) : pick(pool, rng);
    remove(pool, victim);
    sittingOut.push(victim);
  }
  return { pool, sittingOut };
}

/** Pair everyone in `pool` so each pair has two different NTRP levels when possible. */
function comboPairs(pool: RandomizerPlayer[], rng: Rng) {
  const remaining = [...pool];
  const pairs: [RandomizerPlayer, RandomizerPlayer][] = [];
  let forcedSameLevel = 0;

  while (remaining.length >= 2) {
    const a = pick(largestGroup(remaining, rng), rng);
    remove(remaining, a);
    const others = remaining.filter((p) => levelKey(p) !== levelKey(a));
    let b: RandomizerPlayer;
    if (others.length > 0) {
      b = pick(others, rng);
    } else {
      b = pick(remaining, rng);
      forcedSameLevel++;
    }
    remove(remaining, b);
    pairs.push([a, b]);
  }
  return { pairs: shuffle(pairs, rng), forcedSameLevel };
}

/**
 * Choose who plays in mixed mode and pair them: each pair takes one player for its
 * "male" slot and one for its "female" slot. Slots are filled by that gender first,
 * then by players with no recorded gender, and only then by the other gender (a forced pair).
 */
function mixedPairs(players: RandomizerPlayer[], pairCount: number, rng: Rng) {
  const men = shuffle(players.filter((p) => p.gender === "male"), rng);
  const women = shuffle(players.filter((p) => p.gender === "female"), rng);
  const flex = shuffle(players.filter((p) => p.gender !== "male" && p.gender !== "female"), rng);

  const menSlots = men.splice(0, pairCount);
  const womenSlots = women.splice(0, pairCount);
  // Fill short slots from players with no recorded gender, alternating sides so neither hogs them.
  while ((menSlots.length < pairCount || womenSlots.length < pairCount) && flex.length) {
    const side = menSlots.length <= womenSlots.length ? menSlots : womenSlots;
    side.push(flex.shift()!);
  }
  // Still short: borrow from the other gender's surplus (same-gender pairs).
  let forced = 0;
  while (menSlots.length < pairCount && women.length) {
    menSlots.push(women.shift()!);
    forced++;
  }
  while (womenSlots.length < pairCount && men.length) {
    womenSlots.push(men.shift()!);
    forced++;
  }

  const a = shuffle(menSlots, rng);
  const b = shuffle(womenSlots, rng);
  const pairs = a.map((p, i) => [p, b[i]] as [RandomizerPlayer, RandomizerPlayer]);
  const playing = new Set([...a, ...b]);
  return { pairs, sittingOut: players.filter((p) => !playing.has(p)), forcedSameGender: forced };
}

export function randomizeCourts(
  players: RandomizerPlayer[],
  opts: { format: Format; courts: number; mode: Mode; rng?: Rng },
): RandomizerResult {
  const rng = opts.rng ?? Math.random;
  const perCourt = opts.format === "singles" ? 2 : 4;
  const usableCourts = Math.min(opts.courts, Math.floor(players.length / perCourt));
  const needed = usableCourts * perCourt;
  const warnings: string[] = [];

  if (usableCourts === 0) {
    return {
      courts: [],
      sittingOut: [...players],
      warnings: [`Need at least ${perCourt} confirmed players for one ${opts.format} court.`],
    };
  }
  if (usableCourts < opts.courts) {
    warnings.push(
      `Only enough confirmed players to fill ${usableCourts} of ${opts.courts} courts.`,
    );
  }

  const courts: CourtResult[] = [];
  let sittingOut: RandomizerPlayer[];

  if (opts.mode === "random") {
    const shuffled = shuffle(players, rng);
    const playing = shuffled.slice(0, needed);
    sittingOut = shuffled.slice(needed);
    for (let c = 0; c < usableCourts; c++) {
      const group = playing.slice(c * perCourt, (c + 1) * perCourt);
      const half = perCourt / 2;
      courts.push({ court: c + 1, team1: group.slice(0, half), team2: group.slice(half) });
    }
  } else {
    let pairs: [RandomizerPlayer, RandomizerPlayer][];
    if (opts.mode === "mixed") {
      const mixed = mixedPairs(players, needed / 2, rng);
      pairs = mixed.pairs;
      sittingOut = mixed.sittingOut;
      if (mixed.forcedSameGender > 0) {
        warnings.push(
          `${mixed.forcedSameGender} pair${mixed.forcedSameGender === 1 ? "" : "s"} couldn't be mixed — not enough players of each gender to fill the courts.`,
        );
      }
    } else {
      const chosen = chooseComboParticipants(players, needed, rng);
      sittingOut = chosen.sittingOut;
      const combo = comboPairs(chosen.pool, rng);
      pairs = combo.pairs;
      if (combo.forcedSameLevel > 0) {
        warnings.push(
          `${combo.forcedSameLevel} pair${combo.forcedSameLevel === 1 ? "" : "s"} had to share a rating — one rating makes up more than half the players.`,
        );
      }
    }
    if (opts.format === "singles") {
      pairs.forEach(([a, b], i) => courts.push({ court: i + 1, team1: [a], team2: [b] }));
    } else {
      for (let c = 0; c < usableCourts; c++) {
        courts.push({ court: c + 1, team1: pairs[c * 2], team2: pairs[c * 2 + 1] });
      }
    }
  }

  if (sittingOut.length > 0) {
    warnings.push(
      `${sittingOut.length} player${sittingOut.length === 1 ? "" : "s"} sitting out this round.`,
    );
  }

  return { courts, sittingOut, warnings };
}
