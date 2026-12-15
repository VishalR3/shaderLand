import { missionText, ready } from "./contracts";
import { gather } from "./forage";
import { capacity, slots } from "./supplies";
import { distance, label } from "./expedition";
import { biome } from "./habitat";
import { useEffect, useState } from "react";

const paths = {
  Clear:
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4",
  Moon: "M20 15a9 9 0 1 1-11-11 9 9 0 0 0 11 11Z",
  Rain: "M6 15a4 4 0 1 1 0-8 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 18 15 M9 14l-2 5m6-3-2 5m6-7-2 5",
  Storm:
    "M6 15a4 4 0 1 1 0-8 6 6 0 0 1 11.5 1A3.5 3.5 0 0 1 18 15 M13 11l-4 6h5l-4 6",
  Settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
};
function icon(name) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}

export default function Hud({ world, go }) {
  const [game, setGame] = useState({});
  const k = world.keys;
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [minute, setMinute] = useState(() => Math.floor(world.hour * 60));
  const [weather, setWeather] = useState(world.weather);
  const [running, setRunning] = useState(world.running);
  useEffect(() => {
    const timer = setInterval(() => {
      setMinute(Math.floor(world.hour * 60));
      const { target, player } = world;
      let s = world.nearest;
      if (s && distance(player, s) > 5) {
        if (ready(world) || !world.mission) s = world.camp || s;
        else if (world.mission.id === "explore") {
          s =
            world.sites
              .filter(
                (site) =>
                  site.kind === "Ruins" && !world.mission.seen.has(site.id),
              )
              .sort((a, b) => distance(player, a) - distance(player, b))[0] ||
            s;
        }
      }
      const d = s ? distance(player, s) : Infinity;
      const angle = s
        ? Math.atan2(s.x - player.x, player.z - s.z) + world.heading
        : 0;
      const arrow = ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
        ((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8
      ];
      setGame({
        pickup: world.pickup?.key,
        mounted: world.mounted,
        mission: missionText(world),
        slots: slots(world.bag),
        hp: world.hp,
        stamina: world.stamina,
        hurt: world.time - world.hitAt < 0.4,
        safe: world.safe,
        muted: world.muted,
        equipped: world.equipped,
        danger: world.animals.some((a) => a?.hp && a.alert > world.time),
        near: d <= 5,
        site:
          s &&
          (d <= 5
            ? s.kind === "Camp"
              ? "Camp · Rest & contracts"
              : "Explore " + s.kind
            : arrow + " " + s.kind + " · " + Math.round(d) + " m"),
        zone: biome(player.x, player.z),
        score: world.score,
        found: [...world.found],
        power: world.draw === null ? null : Math.round(world.charge * 100),
        message: world.time < world.until ? world.message : "",
        target: target?.hp ? target.kind.name + " · " + target.hp + " HP" : "",
      });
    }, 80);
    function key(event) {
      if (event.key === "Escape") setOpen(false);
      if (event.code === world.keys.hide && !event.repeat) setHidden((h) => !h);
    }
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
    };
  }, [world]);
  if (hidden) return null;
  const pad = (value) => String(value).padStart(2, "0");
  const night = minute < 360 || minute >= 1080;
  return (
    <aside className={game.hurt ? "hurt" : ""}>
      <header>
        <small>Shaderland</small>
        {game.zone || "Meadow"}
        <div className="progress glass">
          <div className="stat">
            Health <meter min="0" max="100" value={game.hp ?? 100} />
            {game.hp ?? 100}
          </div>
          <div className="stat energy">
            Stamina <meter min="0" max="100" value={game.stamina ?? 100} />
            {Math.ceil(game.stamina ?? 100)}
          </div>
          <div>
            {game.slots || 0}/{capacity(world)} slots · {world.coins} coins
          </div>
          <strong>{game.score || 0} pts</strong> · {game.found?.length || 0}/3
          species
          <div>{game.found?.join(" · ") || "Hunt 3 different species"}</div>
          {game.mission && <div className="contract-line">{game.mission}</div>}
        </div>
      </header>
      <div className="feedback">
        {game.safe ? (
          <div className="glass">Camp · Safe zone</div>
        ) : (
          game.danger && <div className="glass danger">Predator nearby</div>
        )}
        {game.pickup && (
          <button
            className="glass marker"
            onClick={(e) => {
              gather(world);
              e.currentTarget.blur();
            }}
          >
            {label(k.collect)} · Gather {game.pickup}
          </button>
        )}
        {game.site && (
          <button
            className="glass marker"
            disabled={!game.near}
            onClick={(e) => {
              world.useSite();
              e.currentTarget.blur();
            }}
          >
            {game.near && label(k.interact) + " · "}
            {game.site}
          </button>
        )}
        {game.message && <div className="glass">{game.message}</div>}
        {game.target && <div className="glass">{game.target}</div>}
        {game.power != null && <meter min="0" max="100" value={game.power} />}
      </div>
      <div
        className="controls"
        onPointerUp={(e) => e.target.closest("button, input")?.blur()}
      >
        <div className="actions">
          <button className="glass" onClick={() => go("pause")}>
            Menu
          </button>
          <button
            className="glass"
            onClick={(e) => {
              world.toggleBow();
              e.currentTarget.blur();
            }}
          >
            {game.equipped ? "Stow" : "Draw"} bow · {label(k.bow)}
          </button>
          <button
            className="glass"
            aria-label="Mute spatial audio"
            aria-pressed={game.muted}
            onClick={(e) => {
              world.muted = !world.muted;
              e.currentTarget.blur();
            }}
          >
            {game.muted ? "Muted" : "Sound"}
          </button>
        </div>
        <div className="actions">
          <button className="glass" onClick={() => go("pack")}>
            Pack · {label(k.pack)}
          </button>
          <button
            className="glass"
            onClick={(e) => {
              world.toggleRide();
              e.currentTarget.blur();
            }}
          >
            {game.mounted ? "Dismount" : "Ride"} · {label(k.ride)}
          </button>
        </div>
        <button
          className="glass toggle"
          aria-label="Time and weather"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {icon(weather === "Clear" && night ? "Moon" : weather)}
          {pad(Math.floor(minute / 60))}:{pad(minute % 60)}
          <span />
          {icon("Settings")}
        </button>
        {open && (
          <section className="glass">
            <div className="row">
              <label htmlFor="hour">Time of day</label>
              <button onClick={() => setRunning((world.running = !running))}>
                {running ? "Pause" : "Resume"}
              </button>
            </div>
            <input
              id="hour"
              type="range"
              min="0"
              max="1439"
              value={minute}
              onChange={(event) => {
                world.hour = Number(event.target.value) / 60;
                setMinute(Number(event.target.value));
              }}
            />
            <div>Weather</div>
            <div className="row modes">
              {["Clear", "Rain", "Storm"].map((mode) => (
                <button
                  key={mode}
                  aria-pressed={weather === mode}
                  onClick={() => setWeather((world.weather = mode))}
                >
                  {icon(mode)}
                  {mode}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      <footer className="glass">
        <span>
          <b>{[k.forward, k.left, k.back, k.right].map(label).join("")}</b> Move
          <b>{label(k.look)} + swipe</b> Look
          <b>
            {label(k.orbitLeft)} / {label(k.orbitRight)}
          </b>{" "}
          Orbit
          <b>{label(k.reverse)}</b> Turn 180°
          <b>{label(k.photo)}</b> Photo
          <b>{game.equipped ? "Hold click" : "Drag"}</b>{" "}
          {game.equipped ? "Charge" : "Orbit"}
        </span>
        <span>
          Drag left to move ·{" "}
          {game.equipped ? "Hold right to aim" : "Drag right to look"}
        </span>
      </footer>
    </aside>
  );
}
