import { useEffect, useState } from "react";
import { bindings, label } from "./expedition";

const actions = {
  forward: "Move forward",
  back: "Move back",
  left: "Move left",
  right: "Move right",
  sprint: "Sprint",
  orbitLeft: "Look left",
  orbitRight: "Look right",
  reverse: "Turn 180°",
  look: "Hold for free look",
  bow: "Draw / stow bow",
  interact: "Camp / explore",
  ride: "Ride / dismount",
  atlas: "Open atlas",
  jump: "Jump / glide / climb",
  grapple: "Grapple",
  cycle: "Switch mount",
  befriend: "Befriend animal",
  spell1: "Ability 1",
  spell2: "Ability 2",
  spell3: "Ability 3",
  pack: "Backpack",
  collect: "Gather supplies",
  photo: "Photo mode",
  hide: "Hide HUD",
  mute: "Mute",
};

function Keybindings({ world, back }) {
  const [selected, select] = useState(null);
  const [error, setError] = useState("");
  const [keys, setKeys] = useState(world.keys);
  function change(next) {
    setKeys((world.keys = next));
    select(null);
    setError("");
  }
  useEffect(() => {
    if (!selected) return;
    function capture(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === "Escape") {
        select(null);
        setError("");
        return;
      }
      if (!/^(Key[A-Z]|Digit[0-9]|Space|ShiftLeft)$/.test(e.code)) {
        setError("Use a letter, digit, Space or left Shift.");
        return;
      }
      const other = Object.keys(keys).find((k) => keys[k] === e.code);
      const next = { ...keys };
      if (other) next[other] = keys[selected];
      next[selected] = e.code;
      setKeys((world.keys = next));
      select(null);
      setError("");
    }
    window.addEventListener("keydown", capture, true);
    return () => window.removeEventListener("keydown", capture, true);
  }, [keys, selected, world]);
  return (
    <div className="sheet glass">
      <small>Wildlands / Controls</small>
      <h2>Keybindings</h2>
      <p>
        {error ||
          (selected
            ? "Press a key or Esc to cancel."
            : "Select an action to change it. Assigned keys swap automatically.")}
      </p>
      <div className="bindings">
        {Object.entries(actions).map(([id, name]) => (
          <button
            key={id}
            aria-pressed={selected === id}
            onClick={() => {
              select(id);
              setError("");
            }}
          >
            {name}
            <kbd>{selected === id ? "…" : label(keys[id])}</kbd>
          </button>
        ))}
      </div>
      <p>
        Drag to orbit with the bow stowed. With it drawn, hold the free-look key
        and swipe, or use the look keys. While aiming, move to either edge to
        keep turning. Hold left click to charge, release to fire. Scroll
        sideways to orbit, vertically to zoom.
      </p>
      <div className="row">
        <button onClick={() => change({ ...bindings })}>
          Restore defaults
        </button>
        <button className="primary" onClick={back}>
          Back
        </button>
      </div>
    </div>
  );
}

function Photo({ world, exit }) {
  const [hide, setHide] = useState(false);
  const [focus, setFocus] = useState(world.focus || 0);
  const [grid, setGrid] = useState(false);
  return (
    <div className="photo">
      {grid && <div className="thirds" />}
      <div className="glass strip">
        <label>
          Field of view{" "}
          <input
            aria-label="Field of view"
            type="range"
            min="25"
            max="85"
            defaultValue={world.fov}
            onChange={(e) => (world.fov = Number(e.target.value))}
          />
        </label>
        <label>
          Focus {focus ? focus + " m" : "off"}{" "}
          <input
            aria-label="Focus distance"
            type="range"
            min="0"
            max="40"
            step=".5"
            value={focus}
            onChange={(e) => setFocus((world.focus = Number(e.target.value)))}
          />
        </label>
        <button aria-pressed={grid} onClick={() => setGrid(!grid)}>
          Grid
        </button>
        <button onClick={() => setHide((world.hidePlayer = !hide))}>
          {hide ? "Show player" : "Hide player"}
        </button>
        <button className="primary" onClick={() => (world.savePhoto = true)}>
          Save PNG
        </button>
        <button onClick={exit}>Exit</button>
      </div>
    </div>
  );
}

export default function Menu({ world, mode, go }) {
  const [volume, setVolume] = useState(world.volume);
  if (mode === "photo") return <Photo world={world} exit={() => go("play")} />;
  return (
    <main className={"menu " + mode}>
      {mode === "keys" ? (
        <Keybindings
          world={world}
          back={() => go(world.begun ? "pause" : "home")}
        />
      ) : (
        <div className="menuBody">
          <small>
            Shaderland / {world.begun ? "Expedition paused" : "Field edition"}
          </small>
          <h1>Wildlands</h1>
          <p>
            {world.begun
              ? "Your expedition is on hold."
              : "Befriend wild creatures, build a settlement and follow the giants. Open the atlas to begin."}
          </p>
          <nav>
            <button className="primary" onClick={() => go("play")}>
              {world.begun
                ? "Resume"
                : world.resuming
                  ? "Continue expedition"
                  : "Start expedition"}{" "}
              <span>→</span>
            </button>
            <button onClick={() => go("keys")}>
              Keybindings <span>↗</span>
            </button>
            {world.begun && (
              <button onClick={() => go("photo")}>
                Photo mode <kbd>{label(world.keys.photo)}</kbd>
              </button>
            )}
          </nav>
          <label className="volume">
            Spatial audio{" "}
            <input
              aria-label="Spatial audio volume"
              type="range"
              min="0"
              max="100"
              value={Math.round(volume * 100)}
              onChange={(e) => {
                world.muted = false;
                setVolume((world.volume = Number(e.target.value) / 100));
              }}
            />{" "}
            {Math.round(volume * 100)}%
          </label>
        </div>
      )}
    </main>
  );
}
