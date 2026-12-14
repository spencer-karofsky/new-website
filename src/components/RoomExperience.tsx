"use client";

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoomScene, LIDAR_MODE, type Pick, type RoomHandle } from "./room/RoomScene";
import { BIO, CONTACT, FACTS, NAME, PROJECTS, TAGLINE, TOUR, TOUR_STORY, type SceneKey } from "./room/data";
import RoboticsVisualization from "./RoboticsVisualization";
import MLVisualization from "./MLVisualization";
import SWEVisualization from "./SWEVisualization";
import "./RoomExperience.css";

const SCENES: Record<SceneKey, () => React.ReactElement> = {
  robotics: () => <RoboticsVisualization />,
  ml: () => <MLVisualization />,
  swe: () => <SWEVisualization />,
};

export default function RoomExperience() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<RoomHandle | null>(null);
  const [phase, setPhase] = useState<"intro" | "room">("intro");
  const [pick, setPick] = useState<Pick>(null);
  const [index, setIndex] = useState(false);
  const [split, setSplitState] = useState(0);
  const [tour, setTour] = useState<number | null>(null);
  const [welcome, setWelcome] = useState(false);
  const welcomed = useRef(false);
  // the story greets you as soon as you're in the room
  useEffect(() => {
    if (phase === "room" && !welcomed.current) {
      welcomed.current = true;
      setWelcome(true);
    }
    if (phase === "intro") welcomed.current = false;
  }, [phase]);
  // anything else you open puts the story away
  useEffect(() => {
    if (pick || tour !== null || index) setWelcome(false);
  }, [pick, tour, index]);

  // the tour: the camera visits each stop, a caption follows, and it moves on by itself
  useEffect(() => {
    if (tour === null) return;
    const stop = TOUR[tour];
    sceneRef.current?.look(stop);
    const id = window.setTimeout(() => {
      if (tour + 1 < TOUR.length) setTour(tour + 1);
      else {
        setTour(null);
        sceneRef.current?.look(null);
      }
    }, 7000);
    return () => window.clearTimeout(id);
  }, [tour]);
  const endTour = useCallback(() => {
    setTour(null);
    sceneRef.current?.look(null);
  }, []);
  // opening anything ends the tour
  useEffect(() => {
    if (pick && pick.kind !== "fact") setTour(null);
  }, [pick]);
  const dragging = useRef(false);
  const setSplit = useCallback((f: number) => {
    const v = Math.min(1, Math.max(0, f));
    setSplitState(v);
    sceneRef.current?.setSplit(v);
  }, []);

  // when the room first resolves, the divider slides in to show there is color behind the cloud
  useEffect(() => {
    if (phase !== "room" || !LIDAR_MODE) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return setSplit(0.06);
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      if (dragging.current) return;
      const t = (now - t0) / 1000;
      const up = Math.min(1, Math.max(0, (t - 0.6) / 1.1));
      const down = Math.min(1, Math.max(0, (t - 2.3) / 1.2));
      const e = (x: number) => x * x * (3 - 2 * x);
      setSplit(0.42 * e(up) - (0.42 - 0.06) * e(down));
      if (t < 3.6) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase, setSplit]);

  const onDrag = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    setSplit(e.clientX / window.innerWidth);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const label = labelRef.current;
    if (!canvas || !label) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const handle = createRoomScene(canvas, {
      reduced,
      label,
      onSelect: setPick,
      onPhase: setPhase,
      debug: (() => {
        const q = new URLSearchParams(window.location.search);
        return q.has("at") ? { at: Number(q.get("at")), freeze: q.has("freeze"), hover: q.get("hover") ?? undefined } : undefined;
      })(),
    });
    sceneRef.current = handle;
    const lk = new URLSearchParams(window.location.search).get("look");
    if (lk) setTimeout(() => handle.look({ kind: lk === "story" ? "story" : "project", id: lk }), 100);
    return () => handle.dispose();
  }, []);

  const close = useCallback(() => {
    setPick(null);
    sceneRef.current?.home();
  }, []);
  const go = useCallback((p: Pick) => {
    setIndex(false);
    sceneRef.current?.select(p);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (welcome) setWelcome(false);
        else if (tour !== null) endTour();
        else if (index) setIndex(false);
        else if (pick) close();
      } else if (phase === "intro" && (e.key === " " || e.key === "Enter")) sceneRef.current?.skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pick, index, phase, close, tour, endTour, welcome]);

  const project = pick?.kind === "project" ? PROJECTS.find((p) => p.id === pick.id) : undefined;
  const fact = pick?.kind === "fact" ? FACTS.find((f) => f.id === pick.id) : undefined;
  const Scene = project?.scene ? SCENES[project.scene] : null;
  const ready = phase === "room";

  return (
    <div className="room">
      <canvas ref={canvasRef} className="room-canvas" aria-label="A childhood bedroom at night, rebuilt as a lidar point cloud. Projects around the room glow; select one to open it." />
      <div className="room-vignette" aria-hidden="true" />
      <div className="room-fade" aria-hidden="true" />
      <div ref={labelRef} className="room-label" aria-hidden="true" />

      <header className={`room-head ${ready ? "is-on" : ""}`}>
        <h1>{NAME}</h1>
        <p>{TAGLINE}</p>
        <nav className="room-contact" aria-label="Contact">
          {CONTACT.map((c) => (
            <a key={c.href} href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              {c.label}
            </a>
          ))}
        </nav>
      </header>

      <nav className={`room-nav ${ready && tour === null && !(project || pick?.kind === "story") ? "is-on" : ""}`}>
        <button
          type="button"
          className="is-primary"
          onClick={() => {
            setIndex(false);
            setPick(null);
            setTour(0);
          }}
        >
          Take the tour
        </button>
        <button type="button" onClick={() => setIndex((v) => !v)} aria-expanded={index}>
          {index ? "Close" : "Index"}
        </button>
        <button type="button" onClick={() => go({ kind: "story", id: "story" })}>
          About
        </button>
        <button
          type="button"
          onClick={() => {
            setPick(null);
            sceneRef.current?.replay();
          }}
        >
          Replay
        </button>
      </nav>

      <p className={`room-hint ${ready && !pick && tour === null && !welcome ? "is-on" : ""}`}>
        {LIDAR_MODE
          ? "Everything that glows is something I built. Drag the line to see the room in color."
          : "Everything with a glow over it is something I built. Take the tour, or start with the nightlight."}
      </p>

      {welcome && (
        <section className="room-welcome" aria-label="About me">
          <h2>{BIO.title}</h2>
          {BIO.paragraphs.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <div className="room-tour-row">
            <button type="button" className="is-primary" onClick={() => setTour(0)}>
              Take the tour
            </button>
            <button type="button" onClick={() => setWelcome(false)}>
              Explore the room
            </button>
          </div>
        </section>
      )}

      {tour !== null && <TourCard step={tour} onBack={() => setTour(Math.max(0, tour - 1))} onNext={() => (tour + 1 < TOUR.length ? setTour(tour + 1) : endTour())} onOpen={() => go(TOUR[tour])} onEnd={endTour} />}

      {LIDAR_MODE && ready && !(project || pick?.kind === "story") && (
        <div className="room-split" style={{ left: `${split * 100}%` }}>
          <span className="room-split-tag is-color">color</span>
          <span className="room-split-tag is-lidar">lidar</span>
          <button
            type="button"
            className="room-split-handle"
            role="slider"
            aria-label="Drag between the color render and the lidar point cloud"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(split * 100)}
            onPointerDown={(e) => {
              dragging.current = true;
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={onDrag}
            onPointerUp={() => (dragging.current = false)}
            onPointerCancel={() => (dragging.current = false)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setSplit(split - 0.05);
              if (e.key === "ArrowRight") setSplit(split + 0.05);
            }}
          >
            <span aria-hidden="true">‹ ›</span>
          </button>
        </div>
      )}

      {phase === "intro" && (
        <button type="button" className="room-skip" onClick={() => sceneRef.current?.skip()}>
          Skip intro
        </button>
      )}

      {index && (
        <div className="room-index" role="dialog" aria-label="All projects">
          <ul>
            {PROJECTS.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => go({ kind: "project", id: p.id })}>
                  <span>{p.title}</span>
                  <small>{p.status}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <aside className={`room-panel ${project || pick?.kind === "story" ? "is-open" : ""}`} aria-hidden={!(project || pick?.kind === "story")}>
        <button type="button" className="room-close" onClick={close} aria-label="Back to the room">
          ×
        </button>
        {project && (
          <article key={project.id}>
            <p className="room-status">{project.status}</p>
            <h2>{project.title}</h2>
            <p className="room-summary">{project.summary}</p>
            {Scene && (
              <div className="room-scene">
                <Scene />
              </div>
            )}
            {project.body.map((t) => (
              <p key={t}>{t}</p>
            ))}
            <ul className="room-tags">
              {project.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {project.links?.map((l) => (
              <a key={l.href} className="room-link" href={l.href} target="_blank" rel="noreferrer">
                {l.label} ↗
              </a>
            ))}
            {project.related.length > 0 && (
              <div className="room-related">
                <p>Branched into</p>
                {project.related.map((r) => {
                  const rp = PROJECTS.find((x) => x.id === r);
                  return rp ? (
                    <button type="button" key={r} onClick={() => go({ kind: "project", id: r })}>
                      {rp.title}
                    </button>
                  ) : null;
                })}
              </div>
            )}
          </article>
        )}
        {pick?.kind === "story" && (
          <article>
            <p className="room-status">About me</p>
            <h2>{BIO.title}</h2>
            {BIO.paragraphs.map((t) => (
              <p key={t} className="room-bio">
                {t}
              </p>
            ))}
            <p className="room-aside">There are a few more things hidden around the room. Look for the small sparks.</p>
          </article>
        )}
      </aside>

      {fact && (
        <div className="room-fact" role="status">
          <p className="room-status">Found {fact.where}</p>
          <p>{fact.text}</p>
          <button type="button" onClick={() => setPick(null)}>
            Keep looking
          </button>
        </div>
      )}
    </div>
  );
}

function TourCard({ step, onBack, onNext, onOpen, onEnd }: { step: number; onBack: () => void; onNext: () => void; onOpen: () => void; onEnd: () => void }) {
  const stop = TOUR[step];
  const p = stop.kind === "project" ? PROJECTS.find((x) => x.id === stop.id) : undefined;
  const f = stop.kind === "fact" ? FACTS.find((x) => x.id === stop.id) : undefined;
  const title = p ? p.title : stop.kind === "story" ? BIO.title : "One more thing";
  const text = p ? p.summary : stop.kind === "story" ? TOUR_STORY : (f?.text ?? "");
  const last = step === TOUR.length - 1;
  return (
    <div className="room-tour" role="region" aria-label="Guided tour" aria-live="polite">
      <div className="room-tour-bar" key={step} />
      <p className="room-status">
        Tour, {step + 1} of {TOUR.length}
      </p>
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="room-tour-row">
        <button type="button" onClick={onBack} disabled={step === 0}>
          Back
        </button>
        <button type="button" onClick={onNext}>
          {last ? "Finish" : "Next"}
        </button>
        {stop.kind !== "fact" && (
          <button type="button" className="is-primary" onClick={onOpen}>
            {stop.kind === "story" ? "Read it" : "Open"}
          </button>
        )}
        <button type="button" className="room-tour-end" onClick={onEnd}>
          End tour
        </button>
      </div>
    </div>
  );
}
