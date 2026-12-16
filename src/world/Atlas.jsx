import { useEffect, useRef, useReducer, useState } from "react";
import { abilities } from "./traversal";
import { companionTypes, summon } from "./ecosystem";
import { eventTypes, startEvent } from "./events";
import { distance, label } from "./expedition";
import { biome, zones } from "./biomes";
import { height } from "./terrain";
import {
  activate,
  build,
  buildings,
  built,
  chapters,
  charms,
  circuit,
  grant,
  harvest,
  portal,
  powered,
  recruit,
  rotate,
  spend,
} from "./frontier";

const tabs = [
  "Map",
  "Magic",
  "Friends",
  "Events",
  "Charms",
  "Settlement",
  "Archive",
];
function Chart({ world: w, mark }) {
  const canvas = useRef();
  const p = w.player;
  const here = [...w.sites, ...w.giants];
  useEffect(() => {
    const c = canvas.current.getContext("2d");
    const colors = [
      "#628563",
      "#385e50",
      "#bf995c",
      "#aac3bf",
      "#9d644d",
      "#ac7848",
    ];
    for (let z = -120; z < 120; z += 2)
      for (let x = -120; x < 120; x += 2) {
        const X = x + p.x,
          Z = z + p.z;
        c.fillStyle =
          height(X, Z) < w.waterLevel
            ? "#33617a"
            : colors[zones.indexOf(biome(X, Z))];
        c.fillRect((x + 120) * 2, (z + 120) * 2, 4, 4);
      }
    c.save();
    c.translate(240, 240);
    c.strokeStyle = "#fff4";
    c.lineWidth = 1;
    for (const r of [80, 160, 240]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.textAlign = "center";
    c.font = "bold 17px system-ui";
    c.shadowBlur = 4;
    c.shadowColor = "#081e18";
    function dot(s, t, color) {
      c.fillStyle = color;
      c.fillText(t, 2 * (s.x - p.x), 2 * (s.z - p.z) + 5);
    }
    const markets = Object.values(w.towns).filter(
      (t) => built(t, "Market") && t.workers.includes("Trader"),
    );
    if (markets.length > 1) {
      c.save();
      c.setLineDash([6, 5]);
      c.strokeStyle = "#ffda86";
      c.lineWidth = 2;
      c.beginPath();
      for (const t of markets) c.lineTo(2 * (t.x - p.x), 2 * (t.z - p.z));
      c.closePath();
      c.stroke();
      c.restore();
    }
    for (const s of w.sites)
      dot(
        s,
        { Camp: "▲", Ruins: "◇", Lookout: "◎" }[s.kind],
        w.charted[s.id] ? "#ffdc80" : "white",
      );
    for (const g of w.giants) dot(g, "★", "#ffabb1");
    if (w.effects.vision || w.companion === "owl")
      for (const a of w.animals) if (a?.hp) dot(a.position, "•", "#befaff");
    if (w.pins) dot(w.pins, "✚", "#fd8b45");
    c.fillStyle = "white";
    c.fillText("N", 0, -213);
    c.rotate(-w.heading);
    c.fillStyle = "#ffe18b";
    c.beginPath();
    c.moveTo(0, -14);
    c.lineTo(-8, 9);
    c.lineTo(0, 5);
    c.lineTo(8, 9);
    c.fill();
    c.restore();
  }, [w, p, w.pins]);
  return (
    <div className="chart">
      <canvas
        width="480"
        height="480"
        ref={canvas}
        aria-label="Pin a location on the local map"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          mark({
            x: p.x + 240 * ((e.clientX - r.left) / r.width - 0.5),
            z: p.z + 240 * ((e.clientY - r.top) / r.height - 0.5),
            kind: "Waypoint",
          });
        }}
      />
      <div>
        <strong>
          {biome(p.x, p.z)} · {Math.round(p.x)}, {Math.round(p.z)}
        </strong>
        <p>
          Tap to pin a waypoint. Each ring marks 40 m. Gold marks surveyed
          sites. Dotted lines show trade routes.
        </p>
        <p>▲ Camp · ◇ Ruins · ◎ Lookout · ★ Giant</p>
        {w.pins && (
          <button className="primary" onClick={() => mark(null)}>
            Clear pin · {Math.round(distance(p, w.pins))} m
          </button>
        )}
        {here
          .sort((a, b) => distance(a, p) - distance(b, p))
          .slice(0, 5)
          .map((s) => (
            <button
              className="destination"
              key={s.id}
              onClick={() => mark({ ...s, kind: s.name || s.kind })}
            >
              {s.name || s.kind} · {biome(s.x, s.z)}{" "}
              <b>{Math.round(distance(s, p))} m</b>
            </button>
          ))}
      </div>
    </div>
  );
}
function Machine({ world: w, action }) {
  const site = w.nearest;
  const [tiles, setTiles] = useState(() => circuit(site));
  const live = powered(tiles);
  const index = w.archive.indexOf(site.id);
  if (index >= 0)
    return (
      <>
        <h2>Engine restored</h2>
        <p>{chapters[index % chapters.length]}</p>
        <b>500 points · 1 Artifact · 3 Stardust · Charm secured</b>
      </>
    );
  return (
    <>
      <h2>Below the ruins</h2>
      <p>
        Rotate the conduits to power every chamber from the west entrance to the
        east exit.
      </p>
      <div className="machine">
        {tiles.map((mask, i) => (
          <button
            key={i}
            aria-label={"Rotate chamber " + (i + 1)}
            aria-pressed={live.has(i)}
            onClick={() => {
              const next = tiles.slice();
              next[i] = rotate(mask);
              setTiles(next);
              if (activate(w, site, next)) action();
            }}
          >
            {[0, 1, 2, 3].map((_, d) =>
              mask & (1 << d) ? (
                <i key={d} style={{ transform: "rotate(" + d * 90 + "deg)" }} />
              ) : null,
            )}
          </button>
        ))}
      </div>
      <b>{live.size} / 9 powered</b>
    </>
  );
}
export default function Atlas({ world: w, go }) {
  const [tab, select] = useState(
    w.mode === "vault" ? "Engine" : w.mode === "town" ? "Settlement" : "Map",
  );
  const [slot, setSlot] = useState(0);
  const [note, setNote] = useState("");
  const [, redraw] = useReducer((n) => n + 1, 0);
  const town =
    w.camp && distance(w.camp, w.player) < 7 ? w.towns[w.camp.id] : null;
  function action(text = "") {
    w.persist();
    setNote(text);
    redraw();
  }
  const mark = (site) => {
    w.pins = site;
    action(site ? "Follow the compass in the field" : "");
  };
  const stock = (key) => (w.vault[key] || 0) + (w.bag[key] || 0);
  return (
    <main className="menu keys journal atlas">
      <div className="sheet glass">
        <div className="row">
          <small>Field atlas / {tab}</small>
          <button onClick={() => go("play")}>Back to world ×</button>
        </div>
        <div className="tabs">
          {tabs.map((name) => (
            <button
              key={name}
              aria-pressed={name === tab}
              onClick={() => {
                select(name);
                setNote("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === "Map" && <Chart world={w} mark={mark} />}
        {tab === "Engine" && <Machine world={w} action={action} />}
        {tab === "Magic" && (
          <>
            <p>Pick a slot, then a spell. Cooldowns continue after swapping.</p>
            <div className="tabs">
              {w.slots.map((id, i) => (
                <button
                  key={i}
                  aria-pressed={slot === i}
                  onClick={() => setSlot(i)}
                >
                  {label(w.keys["spell" + (i + 1)])} ·{" "}
                  {abilities.find((a) => a.id === id).name}
                </button>
              ))}
            </div>
            {abilities.map((a) => (
              <article key={a.id}>
                <div>
                  <strong>{a.name}</strong>
                  <p>{a.description}</p>
                </div>
                <button
                  disabled={w.slots[slot] === a.id}
                  onClick={() => {
                    const old = w.slots.indexOf(a.id);
                    if (old >= 0) w.slots[old] = w.slots[slot];
                    w.slots[slot] = a.id;
                    action(a.name + " equipped");
                  }}
                >
                  {w.slots.includes(a.id)
                    ? "Slot " + (w.slots.indexOf(a.id) + 1)
                    : "Equip"}
                </button>
              </article>
            ))}
          </>
        )}
        {tab === "Friends" && (
          <>
            <p>
              Approach a wild companion and press {label(w.keys.befriend)} with
              Food in your pack. Travel together to grow your bond.
            </p>
            {companionTypes.map((a) => (
              <article key={a.id}>
                <div>
                  <strong>{a.name}</strong>
                  <p>{a.description}</p>
                </div>
                {w.friends[a.id] ? (
                  <>
                    <b>{Math.floor(w.friends[a.id].bond)} bond</b>
                    <button
                      onClick={() => {
                        summon(w, w.companion === a.id ? null : a.id);
                        action(w.message);
                      }}
                    >
                      {w.companion === a.id ? "Rest" : "Summon"}
                    </button>
                  </>
                ) : (
                  <em>Wild</em>
                )}
              </article>
            ))}
          </>
        )}
        {tab === "Events" && (
          <>
            <p>
              {w.event
                ? "Now playing · " + w.event.name
                : "Next event in " +
                  Math.ceil(w.nextEvent - w.time) +
                  " s"}{" "}
              · {w.legends.size}/7 giants met. Calling an event replaces the
              current one.
            </p>
            {eventTypes.map((e) => (
              <article key={e.id}>
                <div>
                  <strong>{e.name}</strong>{" "}
                  <b>
                    {w.legends.has(e.giant) ? "✓ " : ""}
                    {e.giant}
                  </b>
                  <p>{e.description}</p>
                </div>
                <button
                  onClick={() => {
                    startEvent(w, e.id);
                    go("play");
                  }}
                >
                  Call
                </button>
              </article>
            ))}
          </>
        )}
        {tab === "Charms" && (
          <>
            <p>
              Each stack adds power. Meet giants and restore ruins to earn
              charms, or spend 3 Stardust to choose one. You have{" "}
              {stock("Stardust")}.
            </p>
            {charms.map(([id, name, description], i) => (
              <article key={id}>
                <div>
                  <strong>
                    {name} ×{w.perks[id]}
                  </strong>
                  <p>{description}</p>
                </div>
                <button
                  disabled={stock("Stardust") < 3}
                  onClick={() => {
                    if (spend(w, "Stardust", 3)) {
                      grant(w, i);
                      action(w.message);
                    }
                  }}
                >
                  Forge
                </button>
              </article>
            ))}
          </>
        )}
        {tab === "Settlement" &&
          (!town ? (
            <>
              <p>
                Visit a camp to build, hire workers and travel between portals.
              </p>
              {w.camp && (
                <button
                  className="primary"
                  onClick={() => {
                    mark(w.camp);
                    go("play");
                  }}
                >
                  Pin nearest camp
                </button>
              )}
            </>
          ) : (
            <>
              <p>
                Camp {town.id} · {stock("Wood")} Wood · {stock("Food")} Food ·
                Supplies come from your pack and chest.
              </p>
              {built(town, "Garden") && (
                <button
                  className="primary"
                  disabled={town.growth < 60}
                  onClick={() => {
                    harvest(w, town);
                    action("3 Food and 2 Herbs sent to chest");
                  }}
                >
                  Harvest · {Math.floor((town.growth / 60) * 100)}%
                </button>
              )}
              {built(town, "Portal") &&
                Object.values(w.towns)
                  .filter((t) => t !== town && built(t, "Portal"))
                  .map((t) => (
                    <button
                      className="primary"
                      key={t.id}
                      onClick={() => {
                        if (portal(w, t)) go("play");
                      }}
                    >
                      Travel · {biome(t.x, t.z)} {t.id}
                    </button>
                  ))}
              {buildings.map(([kind, cost, desc]) => (
                <article key={kind}>
                  <div>
                    <strong>{kind}</strong>
                    <p>{desc}</p>
                  </div>
                  <button
                    disabled={built(town, kind) || stock("Wood") < cost}
                    onClick={() =>
                      action(
                        build(w, town, kind)
                          ? kind + " built"
                          : "No suitable plot",
                      )
                    }
                  >
                    {built(town, kind) ? "Built" : cost + " Wood"}
                  </button>
                </article>
              ))}
              {["Grower", "Artisan", "Trader"].map((job, i) => (
                <article key={job}>
                  <div>
                    {job} · {["Garden", "Workshop", "Market"][i]}
                  </div>
                  <button
                    disabled={town.workers.includes(job) || stock("Food") < 2}
                    onClick={() => {
                      recruit(w, town, job);
                      action(job + " recruited");
                    }}
                  >
                    {town.workers.includes(job) ? "Resident" : "Hire · 2 Food"}
                  </button>
                </article>
              ))}
            </>
          ))}
        {tab === "Archive" && (
          <>
            <p>Travel coat</p>
            <div className="tabs">
              {["Amber", "Ocean", "Violet", "Scarlet"].map((name, i) => (
                <button
                  key={name}
                  aria-pressed={w.outfit === i}
                  onClick={() => {
                    w.outfit = i;
                    action();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <strong>Underground engines · {w.archive.length} restored</strong>
            <p>
              Light both pads at a ruin with quick footsteps, Echo or an Aurora.
              Press {label(w.keys.interact)} beneath the arch to enter.
            </p>
            {chapters.slice(0, w.archive.length).map((text, i) => (
              <article key={i}>{text}</article>
            ))}
            <p>
              Field photos · The most recent photograph hangs in your cabin.
            </p>
            {w.photos.map((url, i) => (
              <img key={i} src={url} width="48%" alt="Expedition memory" />
            ))}
          </>
        )}
        <div className="notice" role="status">
          {w.runError || w.saveError ? "Local save unavailable" : note}
        </div>
      </div>
    </main>
  );
}
