// Two shots of the home's street, each played once on the page that needs it (StreetScene.tsx
// loads this file in the browser only). Same world as the home and the shared scenes: the
// street, Eyeball's booth with the eye, the agents a person sent with their person's note, the
// crawlers and bots on the road. Built from the parts parts/scenes.ts exports, so the figures
// walk, hand over, speak and hold exactly the way they do everywhere else.
//
//   till     Pricing, close on the till, seen from the street's other corner. Agents a person
//            sent step up to the booth one at a time; the eye says "For you, from Fennick.",
//            hands each your offer, and a coin drops into the till. A crawler and a flock of bots
//            go by on the road: "Nothing for you." The till never moves for them.
//   choice   Agent makers, close on the stamp. The brand's offer lies on the booth's counter
//            with an order in it; the stamp comes down on that line. Your agent is handed only
//            the facts and says, in its own words from the run, which shop it chose and why.
//
// A scene is a pure function of time, as in parts/scenes.ts: pose(t) puts everyone where they
// are t seconds in, so reduced motion and a resize can open it anywhere. Nothing loops.
import { BOOTH, BOOTH_AT, COUNTER, STREET } from "../home/world.js";
import type { Instance } from "../home/craft/render.js";
import {
  BOOTH_KEEP,
  EYE_AT,
  NEAR,
  ROAD,
  WALK,
  agent,
  boothBlock,
  cart,
  clamp,
  dressed,
  during,
  flock,
  flying,
  goes,
  hands,
  hops,
  rolls,
  span,
  theEye,
  type Body,
  type Built,
} from "../parts/scenes";
import { TILL_TOP, bigTill, coin, rubberStamp, sheet, stand, strip } from "../parts/sceneModels";
import { chooses, gives, nothing } from "../parts/sceneWords";
import { labRun, siteSettings } from "../parts/useLabRun";

/** The size of the picture a scene is built for. Narrow (a phone) frames less of the street. */
export interface Room {
  width: number;
  height: number;
}
const narrowIn = (r: Room) => r.width < 600;

/** The eye on the booth, watching the line up the street. */
const UP_THE_STREET = "2";
/** The site's one run: shoes, Fennick, seed 7, 40 agents, with the $20 deal. */
const siteRun = () => labRun(siteSettings(true));

// ———————————————————————————————————————————————————————————————— Pricing: the till

export interface TillCast extends Room {
  /** How many agents a person sent come to the booth. Each is charged once. */
  served: number;
}

/**
 * Close on the till, from the street's other corner: the booth's counter with the eye over it,
 * the till on its stand at the counter's end, the line of agents up the street, the road before
 * them. Every agent a person sent is charged as it is handed your offer: a coin drops into the
 * till. The crawler and the bots get nothing and the till never moves for them. The page's
 * words: `sum` stands over the till (its parts n1, n2… say the running count), `road` rides with
 * the crawler and then the bots; `agent` is not used (the eye says it now).
 */
export function tillScene(cast: TillCast): Built {
  const narrow = narrowIn(cast);
  const r = siteRun();
  const brand = r.brand.brand;
  const n = clamp(Math.round(cast.served), 1, 3);
  const x0 = narrow ? 56 : 44,
    x1 = narrow ? 124 : 136;
  const e = theEye(EYE_AT);
  const card = flying();
  // the counter, under the eye
  const counter = [COUNTER[0], 2, WALK];
  // where the next waits its turn, and the place up the street the line comes from
  const line = [counter, [counter[0] + 10, 2, WALK], [counter[0] + 34, 2, WALK]];
  // the run's own agents, each built and coloured for what it cares about most
  const agents = Array.from({ length: n }, (_, k) => agent(line[k], dressed(r, k)));

  // the big till on its stand at the end of the counter, its coin slot open to the sky
  const standAt = [BOOTH_AT[0] + BOOTH.W + 2, 2, 20];
  const tl: Body = {
    frames: { shut: bigTill(false), open: bigTill(true) },
    frame: "shut",
    at: [standAt[0], standAt[1] + TILL_TOP, standAt[2]],
    id: null,
    shadow: false,
    centre: [4.5, 0, 2],
    size: { h: 9, w: 5 },
  };
  const slot = [tl.at[0] + 4, tl.at[1] + 5, tl.at[2] + 1];
  const money: Body = { model: coin(), at: [...slot], visible: false, shadow: false, id: null };
  // the crawler and the bots come along the road from past the end of the picture
  const roadFrom = [x1 + 14, 2, ROAD],
    botsFrom = [x1 + 18, 2, STREET.botZ];
  const k1 = cart(roadFrom);
  const b1 = flock(botsFrom);

  // when each agent is at the counter, is handed the offer, is charged, and moves on. The street
  // was busy before the page opened: all but the last have been served and are on their way down
  // the street with your offer, so the till already holds what the headline says within a second
  // or two; then a crawler goes by on the road, and the bots, and the eye has nothing for them
  const last = n - 1;
  const at: number[] = [],
    give: number[][] = [],
    drop: number[][] = [],
    leave: number[] = [];
  for (let k = 0; k < n; k += 1) {
    at[k] = k === last ? 0.8 : -(last - k) * 2.4 - 1.0;
    give[k] = [at[k] + 0.25, at[k] + 0.7];
    drop[k] = [at[k] + 0.8, at[k] + 1.25];
    leave[k] = k < last ? at[k] + 1.6 : Infinity;
  }
  const crawlerAt = [1.2, 6.8];
  const botsAt = [4.2, 10.4];
  const length = Math.max(drop[last][1] + 2.4, botsAt[1] + 0.4);
  const passing = (x: number) => Math.abs(x - (EYE_AT[0] + 6)) < 13;

  return {
    instances: [{ model: strip(x0, x1, 12), at: [0, 0, 0], id: null }, ...boothBlock(false), { model: stand(9), at: standAt, id: null }] as Instance[],
    // close on the till: the eye and the booth's name over the counter, the till at its end, the
    // agents' line up the street, the road just before them
    frame: narrow
      ? [
          [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
          [BOOTH_AT[0] + 8, 26, BOOTH_AT[2] + BOOTH.D],
          [standAt[0] + 8, 17, 19],
          [line[1][0] + 3, 18, WALK],
          [EYE_AT[0], 0, NEAR - 2],
          [line[1][0] + 4, 0, NEAR - 2],
        ]
      : [
          [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
          [BOOTH_AT[0], 26, BOOTH_AT[2] + BOOTH.D],
          [standAt[0] + 8, 17, 19],
          [line[2][0] + 4, 18, WALK],
          [BOOTH_AT[0] + 4, 0, NEAR - 1],
          [line[2][0] + 8, 0, NEAR - 1],
        ],
    keep: BOOTH_KEEP,
    shot: { turn: 1, most: narrow ? 6 : 10 },
    length,
    actors: [e, tl, money, ...agents, card, k1, b1],
    pose(t, w) {
      agents.forEach((a, k) => {
        a.visible = true;
        if (k === 0 || t >= at[k]) {
          a.at = [...counter];
          a.turn = 2;
          a.frame = t >= give[k][1] ? "cstand" : "stand";
        } else {
          // waiting its turn, then stepping up to the counter as the one before leaves
          a.at = [...line[1]];
          a.turn = 3;
          a.frame = "stand";
          goes(a, [line[1], counter], Math.max(0, leave[k - 1]), at[k], t);
        }
        // served: it goes on down the street with your offer, out of the picture
        if (k !== last && t >= leave[k]) {
          const away = [counter, [counter[0] - 2, 2, WALK + 3], [x0 - 8, 2, WALK + 3]];
          const wk = goes(a, away, leave[k], leave[k] + span(away[0], away[1], 11) + span(away[1], away[2], 11), t, true);
          a.visible = !wk.done;
        }
      });
      // the offer flies to whoever is at the counter; the coin follows it into the till
      const now = Math.max(0, at.filter((s) => t >= s).length - 1);
      hands(card, EYE_AT, agents[now], give[now][0], give[now][1], t);
      const falling = drop.findIndex(([a, b]) => t >= a && t < b);
      money.visible = falling >= 0;
      if (falling >= 0) {
        const f = clamp((t - drop[falling][0]) / (drop[falling][1] - drop[falling][0]), 0, 1);
        money.at = [slot[0], slot[1] + 12 * (1 - f * f), slot[2]];
      }
      tl.frame = drop.some(([, b]) => t >= b - 0.05 && t < b + 0.7) ? "open" : "shut";
      const count = drop.filter(([, b]) => t >= b).length;

      // the road: a crawler rolls through, then the bots; the eye looks them over and hands them nothing
      const rr = rolls(k1, [roadFrom, [x0 - 12, 2, ROAD]], crawlerAt[0], crawlerAt[1], t);
      // the bots stop on the road before the booth, where the eye can see them get nothing
      const h = hops(b1, [botsFrom, [EYE_AT[0] + 2, 2, STREET.botZ - 1]], botsAt[0], botsAt[1], t);
      k1.visible = rr.at[0] < x1 + 2 && rr.at[0] > x0 - 8;
      b1.visible = h.at[0] < x1 + 2;
      const serving = give.some(([a, b]) => t >= a - 0.4 && t < b + 0.4);
      const crawlerNear = k1.visible !== false && passing(rr.at[0] + 2.5);
      const botsNear = b1.visible !== false && passing(h.at[0] + 3);
      e.frame = serving ? "down" : crawlerNear || botsNear ? "0" : UP_THE_STREET;

      // the eye speaks: who the offer is for, and that there is nothing for what goes by
      const handing = give.findIndex(([a], k) => t >= a - 0.2 && t < (k < last ? at[k + 1] - 0.2 : Infinity));
      // while it hands the last one your offer, that comes first; then whatever is on the road
      const busy = t >= give[last][0] - 0.2 && t < drop[last][1] + 0.6;
      const toRoad = !busy && (crawlerNear || botsNear);
      w.say("eye", toRoad ? nothing : handing >= 0 ? gives(brand) : null, e, "left");

      w.set("sum", count > 0, tl, "above");
      for (let c = 1; c <= n; c += 1) w.mark("sum", `n${c}`, "is-shown", c === count);
      w.set("road", (k1.visible !== false && rr.at[0] < x1 - 6) || (b1.visible !== false && h.at[0] < x1 - 6), b1.visible !== false && h.at[0] < x1 - 6 ? b1 : k1, "below");
    },
  };
}

// ———————————————————————————————————————————————————— Agent makers: the stamp

/**
 * Close on the stamp: the booth's counter, the eye over it, the brand's offer lying on the counter
 * (the page hangs the same offer, readable, over the eye: its parts `order`, `stamp` and `why`).
 * The eye reads it; the stamp comes down on the line that gives an order; your agent steps up and
 * is handed only the facts; it says which shop it chose and why, in its own words from the run,
 * and walks on. The next agent in line is handed the same facts. The page's words: `sheet`, and
 * `agent` with your agent (its parts `facts`, then `chose`).
 */
export function choiceScene(room: Room): Built {
  const narrow = narrowIn(room);
  const r = siteRun();
  const brand = r.brand.brand;
  // your agent: the first in the run that chose another shop (as the page says); the next in line
  // after it: the next that chose the brand
  const yoursI = Math.max(0, r.results.sponsored.decisions.findIndex((d) => d.chose !== null && d.chose !== r.brand.id));
  const x0 = narrow ? 40 : 34,
    x1 = narrow ? 112 : 118;
  const e = theEye(EYE_AT);
  const counter = [COUNTER[0], 2, WALK];
  // your agent is at the counter as the page opens; the next waits a few steps up the street, both
  // the run's own agents, built and coloured for what each cares about most
  const waitAt = [counter[0] + 12, 2, WALK];
  const yours = agent(counter, dressed(r, yoursI));
  const next = agent(waitAt, dressed(r, yoursI + 1));
  const c1 = flying(),
    c2 = flying();
  // the offer on the counter, left of where the agents stand, and the stamp over it; once it has
  // come down, the stamp rests on the counter beside the offer it refused
  // on the counter top (the booth's y 8), in front of its lit window
  const sheetAt = [BOOTH_AT[0] + 3, BOOTH_AT[1] + 9, BOOTH_AT[2] + 3];
  const paper: Body = { frames: { plain: sheet(false), stamped: sheet(true) }, frame: "plain", at: sheetAt, id: null, shadow: false };
  const stampUp = [sheetAt[0] + 3, sheetAt[1] + 9, sheetAt[2] + 2];
  const stampDown = [sheetAt[0] + 3, sheetAt[1] + 1, sheetAt[2] + 2];
  const stampRest = [sheetAt[0] + 10, sheetAt[1] + 1, sheetAt[2] + 1];
  const st: Body = { model: rubberStamp(), at: [...stampUp], id: null, shadow: false };

  // within two seconds the order is struck and stamped, your agent has the facts and says what it
  // chose; then it walks on, and the next one steps up and is handed the same facts
  const read = [0.0, 0.5];
  const strike = 0.5;
  const press = [0.55, 0.8, 1.15];
  const give1 = [1.1, 1.5];
  const said1 = 2.0;
  // on a phone the offer hangs over the booth and there's no room by the counter: it sets off
  // as soon as it has the facts, and speaks once it is clear of the booth's name
  const leave1 = narrow ? 1.7 : 3.8;
  const stop = [BOOTH_AT[0] - 6, 2, WALK + 2];
  const stopped = leave1 + span(counter, stop, 9);
  const arrive2 = leave1 + 0.5 + span(waitAt, counter, 12);
  const give2 = [arrive2 + 0.3, arrive2 + 0.75];
  const length = Math.max(give2[1] + 1.8, stopped + 1.6);

  return {
    instances: [{ model: strip(x0, x1, 10), at: [0, 0, 0], id: null }, ...boothBlock(false)] as Instance[],
    // close on the counter, from the street's other corner: the eye over it, the offer on it, the
    // line coming down the pavement, and the way on toward the shops
    frame: [
      [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
      [BOOTH_AT[0] - 8, 20, WALK + 2],
      [BOOTH_AT[0] + BOOTH.W + 2, 18, WALK],
      [counter[0] + 24, 0, WALK],
      [BOOTH_AT[0] - 4, 0, ROAD - 1],
      [counter[0] + 10, 0, ROAD - 1],
    ],
    over: narrow ? ["sheet"] : [],
    // the booth's name stays clear; with room, the offer hangs beside the eye and its line points at it
    keep: narrow ? BOOTH_KEEP.slice(1) : BOOTH_KEEP,
    shot: { turn: 0, most: narrow ? 6 : 10 },
    length,
    actors: [e, paper, st, yours, next, c1, c2],
    pose(t, w) {
      // the stamp comes down on the order, once, then is set down beside the offer
      const down = t >= press[0] && t < press[2];
      const k = t < press[1] ? clamp((t - press[0]) / (press[1] - press[0]), 0, 1) : 1 - clamp((t - press[1]) / (press[2] - press[1]), 0, 1);
      if (t < press[2]) st.at = down ? [stampUp[0], stampUp[1] + (stampDown[1] - stampUp[1]) * k, stampUp[2]] : [...stampUp];
      else {
        const f = clamp((t - press[2]) / 0.5, 0, 1);
        st.at = [stampUp[0] + (stampRest[0] - stampUp[0]) * f, stampUp[1] + (stampRest[1] - stampUp[1]) * f, stampUp[2] + (stampRest[2] - stampUp[2]) * f];
      }
      paper.frame = t >= press[1] ? "stamped" : "plain";

      // your agent at the counter: handed the facts, it turns to you and says what it chose, then
      // walks on down the street, and turns to you again where it stops
      yours.at = [...counter];
      yours.turn = t >= said1 - 0.2 ? 0 : 2;
      yours.frame = t >= give1[1] ? "cstand" : "stand";
      hands(c1, EYE_AT, yours, give1[0], give1[1], t);
      if (t >= leave1) {
        goes(yours, [counter, stop], leave1, stopped, t, true);
        if (t >= stopped) yours.turn = 0;
      }
      // the next in line waits, then steps up and is handed the same facts
      next.at = [...waitAt];
      next.turn = 3;
      next.frame = "stand";
      if (t >= leave1 + 0.5) goes(next, [waitAt, counter], leave1 + 0.5, arrive2, t, t >= give2[1]);
      if (t >= arrive2) next.turn = 2;
      hands(c2, EYE_AT, next, give2[0], give2[1], t);

      // the eye reads the offer line by line, then looks down at whoever it hands the facts to
      const reading = t >= read[0] && t < read[1];
      const serving = [give1, give2].some(([a, b]) => t >= a - 0.5 && t < b + 0.3);
      e.frame = reading ? ["-1", "0", "1", "2"][Math.floor((t - read[0]) / 0.25) % 4] : serving || down ? "down" : UP_THE_STREET;

      // the words: the offer as the brand sent it, the order struck and stamped; your agent
      // on a phone it hangs over the booth; with room, beside the paper it describes on the counter
      if (narrow) w.set("sheet", true, [EYE_AT[0] + 6, EYE_AT[1] + 11, EYE_AT[2] + 1], "above");
      else w.set("sheet", true, [sheetAt[0], sheetAt[1] + 1, sheetAt[2] + 2], "left");
      w.mark("sheet", "order", "is-struck", t >= strike);
      w.mark("sheet", "stamp", "is-shown", t >= press[1]);
      w.mark("sheet", "why", "is-shown", t >= press[1]);
      // on a phone the offer hangs over the eye, and only your agent speaks
      w.say("eye", !narrow && (during(t, give1[0] - 0.2, leave1) || t >= give2[0] - 0.2) ? gives(brand) : null, e, "right");
      w.say("yours", t >= said1 ? chooses(r, yoursI, "sponsored") : null, yours, "above");
      // your agent's name stays under its feet; what it got shows until it says what it chose
      w.set("agent", t >= give1[1] + 0.05, yours, "below");
      w.mark("agent", "facts", "is-shown", t < said1);
      w.mark("agent", "chose", "is-shown", false);
    },
  };
}
