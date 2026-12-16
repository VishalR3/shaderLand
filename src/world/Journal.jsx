import { useReducer, useState } from "react";
import { accept, claim, jobs, missionText, offers, ready } from "./contracts";
import {
  capacity,
  consume,
  craft,
  deposit,
  prices,
  recipes,
  relics,
  saveCamp,
  sell,
  slots,
  withdraw,
} from "./supplies";
import { label } from "./expedition";

export default function Journal({ world: w, go }) {
  const camp = w.mode === "camp";
  const [tab, setTab] = useState(camp ? "Contracts" : "Pack");
  const [, redraw] = useReducer((n) => n + 1, 0);
  const [note, setNote] = useState("");
  const tabs = camp
    ? ["Contracts", "Pack", "Chest", "Workshop", "Collection"]
    : ["Pack", "Contracts", "Collection"];
  function action(fn, success = "", fail = "Pack full") {
    const result = fn();
    if (w.persist) w.persist();
    else if (camp) saveCamp(w);
    setNote(result === false ? fail : success);
    redraw();
  }
  const list = tab === "Chest" ? w.vault : w.bag;
  const atCapacity = slots(w.bag) >= capacity(w);
  const current = w.mission;
  const board = camp ? offers(w) : [];
  return (
    <main className="menu keys journal">
      <div className="sheet glass">
        <div className="row">
          <small>{camp ? "Camp / Safe zone" : "Field journal"}</small>
          <button onClick={() => go("play")}>Back to world ×</button>
        </div>
        <div className="row">
          <h2>{tab}</h2>
          <b>
            {w.coins} coins · {slots(w.bag)}/{capacity(w)} slots
          </b>
        </div>
        <div className="tabs">
          <button onClick={() => go(camp ? "town" : "atlas")}>
            {camp ? "Settlement ↗" : "Atlas ↗"}
          </button>
          {tabs.map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => {
                setTab(name);
                setNote("");
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === "Contracts" && (
          <>
            <p>
              {camp
                ? "Rested and score secured. Take one contract and return to any camp for payment."
                : "Visit a camp to accept a job or collect your reward."}
            </p>
            {current && (
              <article>
                <div>
                  <strong>{missionText(w)}</strong>
                  <p>
                    {jobs[current.id].detail}{" "}
                    {current.id === "roam" && [...current.seen].join(" · ")}
                  </p>
                </div>
                {camp &&
                  (ready(w) ? (
                    <button
                      className="primary"
                      onClick={() =>
                        action(() => claim(w), "Paid · Supplies sent to chest")
                      }
                    >
                      Claim reward
                    </button>
                  ) : (
                    <button
                      onClick={() =>
                        action(() => {
                          w.mission = null;
                        }, "Contract abandoned")
                      }
                    >
                      Abandon
                    </button>
                  ))}
              </article>
            )}
            {board
              .filter((id) => id !== current?.id)
              .map((id) => (
                <article key={id}>
                  <div>
                    <strong>{jobs[id].title}</strong>
                    <p>{jobs[id].detail}</p>
                    <em>
                      {jobs[id].reward} coins + {jobs[id].bonus}
                    </em>
                  </div>
                  <button
                    disabled={!!current}
                    onClick={() =>
                      action(() => accept(w, id), "Contract accepted")
                    }
                  >
                    Accept
                  </button>
                </article>
              ))}
            {!camp && !current && (
              <p>No active contract. Follow the camp marker to find work.</p>
            )}
            <p>{w.completed.length} of 6 contract types completed</p>
          </>
        )}
        {["Pack", "Chest"].includes(tab) && (
          <>
            <p>
              {tab === "Chest"
                ? "All camps share this chest. Withdraw or trade one item at a time."
                : "Each slot holds five of one item. Defeat costs all carried supplies. Store them at camp."}
            </p>
            {camp && tab === "Pack" && (
              <button
                className="primary"
                disabled={!Object.keys(list).length}
                onClick={() =>
                  action(
                    () => Object.keys(w.bag).forEach((k) => deposit(w, k)),
                    "All items secured",
                  )
                }
              >
                Store everything
              </button>
            )}
            {!Object.keys(list).length && (
              <p>
                {tab === "Pack"
                  ? "Approach a glowing pickup and press " +
                    label(w.keys.collect) +
                    ". Green is herb, amber is wood and violet is a rare gem."
                  : "Nothing stored yet."}
              </p>
            )}
            {Object.entries(list).map(([key, n]) => (
              <article key={key}>
                <div>
                  <strong>
                    {key} × {n}
                  </strong>
                  <p>
                    {key === "Food"
                      ? "Health + stamina"
                      : key === "Salve"
                        ? "Restores 55 health"
                        : key === "Artifact"
                          ? "Trade or build a kitchen"
                          : relics.includes(key)
                            ? "Store for collection"
                            : "Crafting material"}
                  </p>
                </div>
                {tab === "Chest" ? (
                  <>
                    <button
                      disabled={atCapacity && !(w.bag[key] % 5)}
                      onClick={() =>
                        action(() => withdraw(w, key), "Moved one to pack")
                      }
                    >
                      Take
                    </button>
                    <button
                      onClick={() => action(() => sell(w, key), "Sold " + key)}
                    >
                      Sell · {prices[key]}
                    </button>
                  </>
                ) : (
                  <>
                    {["Salve", "Food"].includes(key) && (
                      <button
                        disabled={
                          w.hp >= 100 && (key === "Salve" || w.stamina >= 100)
                        }
                        onClick={() =>
                          action(() => consume(w, key), "Used " + key)
                        }
                      >
                        Use
                      </button>
                    )}
                    {camp && (
                      <button
                        onClick={() =>
                          action(() => deposit(w, key), "Secured " + key)
                        }
                      >
                        Store all
                      </button>
                    )}
                  </>
                )}
              </article>
            ))}
            <p>
              Health {w.hp} · Stamina {Math.floor(w.stamina)}
            </p>
          </>
        )}
        {tab === "Workshop" && (
          <>
            <p>
              Build with materials from your pack and chest. Equipment is
              applied automatically.
            </p>
            {recipes.map((r) => (
              <article key={r.name}>
                <div>
                  <strong>{r.name}</strong>
                  <p>{r.note}</p>
                  <em>
                    {Object.entries(r.cost)
                      .map(([k, n]) => n + " " + k)
                      .join(" + ")}
                  </em>
                </div>
                <button
                  disabled={w.gear.includes(r.name)}
                  onClick={() =>
                    action(
                      () => craft(w, r),
                      r.name === "Salve" ? "Salve stored" : "Upgrade equipped",
                      "Missing supplies",
                    )
                  }
                >
                  {w.gear.includes(r.name) ? "Built" : "Craft"}
                </button>
              </article>
            ))}
          </>
        )}
        {tab === "Collection" && (
          <>
            <p>
              Store a gem from each habitat for a 150 coin bonus. The collection
              stays complete even after trading.
            </p>
            {relics.map((r) => (
              <article key={r}>
                <strong>{r}</strong>
                <em>
                  {w.collection.includes(r) ? "Collected" : "Undiscovered"}
                </em>
              </article>
            ))}
            <p>
              From spawn, head across the lake to Frostwood. Pinewood is west
              and Savanna is east. Travel south for Autumn Grove in the west and
              Badlands in the east.
            </p>
            <p>Equipment · {w.gear.join(", ") || "None yet"}</p>
          </>
        )}
        <div className="notice" role="status">
          {w.saveError ? "Storage unavailable · Session only" : note}
        </div>
      </div>
    </main>
  );
}
