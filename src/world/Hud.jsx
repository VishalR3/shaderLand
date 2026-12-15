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

export default function Hud({ world }) {
  const [game, setGame] = useState({});
  const [touch, setTouch] = useState(false);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [minute, setMinute] = useState(() => Math.floor(world.hour * 60));
  const [weather, setWeather] = useState(world.weather);
  const [running, setRunning] = useState(world.running);
  useEffect(() => {
    const timer = setInterval(() => {
      setMinute(Math.floor(world.hour * 60));
      const { target, player } = world;
      setGame({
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
      if (event.code === "KeyH" && !event.repeat) setHidden((h) => !h);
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
    <aside>
      <header>
        <small>Shaderland</small>
        {game.zone || "Meadow"}
        <div className="progress glass">
          <strong>{game.score || 0} pts</strong> · {game.found?.length || 0}/3
          species
          <div>{game.found?.join(" · ") || "Hunt 3 different species"}</div>
        </div>
      </header>
      <div className="feedback">
        {game.message && <div className="glass">{game.message}</div>}
        {game.target && <div className="glass">{game.target}</div>}
        {game.power != null && <meter min="0" max="100" value={game.power} />}
      </div>
      <button
        className="glass touch"
        aria-pressed={touch}
        onClick={() => setTouch((world.touchAim = !touch))}
      >
        {touch ? "Orbit" : "Bow"}
      </button>
      <div
        className="controls"
        onPointerUp={(e) => e.target.closest("button, input")?.blur()}
      >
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
          <b>W A S D</b> Move <b>Shift</b> Run <b>Right drag</b> Orbit{" "}
          <b>Hold left</b> Draw · Release to fire <b>Scroll</b> Zoom <b>H</b>{" "}
          Hide
        </span>
        <span>
          Drag left to move ·{" "}
          {touch ? "Hold right to aim" : "Drag right to look"}
        </span>
      </footer>
    </aside>
  );
}
