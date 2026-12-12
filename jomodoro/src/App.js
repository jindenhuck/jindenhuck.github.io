import { useCallback, useEffect, useRef, useState } from 'react';
import '@fontsource/press-start-2p';
import './App.css';
import Radio from './Radio';
import runde0 from './assets/runde_0.gif';
import runde1 from './assets/runde_1.gif';
import runde2 from './assets/runde_2.gif';
import runde3 from './assets/runde_3.gif';
import runde4 from './assets/runde_4.gif';

// Bilder mit 0–4 Tomaten auf der Fensterbank
const SCENES = [runde0, runde1, runde2, runde3, runde4];

// Alle Bilder vorladen, damit der Wechsel nach einer Runde nicht flackert
SCENES.forEach((src) => {
  const img = new Image();
  img.src = src;
});

// Dauer der Phasen in Minuten
const MODES = {
  focus: { label: 'Fokus', minutes: 25 },
  short: { label: 'Kurze Pause', minutes: 5 },
  long: { label: 'Lange Pause', minutes: 15 },
};

// Nach so vielen Fokus-Runden kommt eine lange Pause
const ROUNDS_UNTIL_LONG_BREAK = 4;

const secondsFor = (mode) => MODES[mode].minutes * 60;

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// Kurzer Signalton über die Web Audio API (keine Audiodatei nötig)
function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    [0, 0.25, 0.5].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === 2 ? 880 : 660;
      const start = ctx.currentTime + offset;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch (e) {
    // Kein Audio verfügbar – dann eben still
  }
}

function App() {
  const [mode, setMode] = useState('focus');
  const [secondsLeft, setSecondsLeft] = useState(secondsFor('focus'));
  const [running, setRunning] = useState(false);
  const [completedFocus, setCompletedFocus] = useState(0);
  // Zeitpunkt, an dem die laufende Phase endet. So bleibt der Timer genau,
  // auch wenn der Browser-Tab im Hintergrund gedrosselt wird.
  const endTimeRef = useRef(null);

  const switchTo = useCallback((nextMode) => {
    setMode(nextMode);
    setSecondsLeft(secondsFor(nextMode));
    setRunning(false);
    endTimeRef.current = null;
  }, []);

  // Phase beenden und automatisch zur nächsten wechseln
  const finishPhase = useCallback(
    (withSound) => {
      if (withSound) playChime();
      if (mode === 'focus') {
        const done = completedFocus + 1;
        setCompletedFocus(done);
        switchTo(done % ROUNDS_UNTIL_LONG_BREAK === 0 ? 'long' : 'short');
      } else {
        switchTo('focus');
      }
    },
    [mode, completedFocus, switchTo]
  );

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.round((endTimeRef.current - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) finishPhase(true);
    };
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [running, finishPhase]);

  // Restzeit im Browser-Tab anzeigen
  useEffect(() => {
    document.title = `${formatTime(secondsLeft)} · ${MODES[mode].label} – jomodoro`;
  }, [secondsLeft, mode]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      endTimeRef.current = null;
    } else {
      endTimeRef.current = Date.now() + secondsLeft * 1000;
      setRunning(true);
    }
  };

  const reset = () => switchTo(mode);

  const resetAll = () => {
    setCompletedFocus(0);
    switchTo('focus');
  };

  // Echter Browser-Vollbildmodus (nicht überall verfügbar, z. B. nicht auf dem iPhone)
  const canFullscreen =
    typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    if (!canFullscreen) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  // Tastatur: Leertaste = Start/Pause, R = Zurücksetzen, F = Vollbild
  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') {
        // Auf Knöpfen, Links und dem Regler macht die Leertaste schon selbst etwas
        if (['BUTTON', 'INPUT', 'A'].includes(e.target.tagName)) return;
        e.preventDefault();
        toggle();
      } else if (e.key === 'r' || e.key === 'R') {
        reset();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        document.querySelector('[data-radio-toggle]')?.click();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Tomaten auf der Fensterbank: geschaffte Runden im aktuellen 4er-Block.
  // In der langen Pause bleiben alle vier sichtbar.
  const roundInCycle = completedFocus % ROUNDS_UNTIL_LONG_BREAK;
  const tomatoes =
    mode === 'long' && completedFocus > 0 && roundInCycle === 0
      ? ROUNDS_UNTIL_LONG_BREAK
      : roundInCycle;
  const progress = 1 - secondsLeft / secondsFor(mode);

  return (
    <div className={`App mode-${mode}`}>
      {/* Bühne im Bildformat 9:16, immer bildschirmhoch. Auf schmalen Handys
          wird seitlich etwas abgeschnitten, auf breiten Bildschirmen setzt der
          Hintergrund das Zimmer nach links und rechts fort. */}
      <main className="stage">
        <img
          src={SCENES[tomatoes]}
          className="scene-img"
          alt={`Gemütliches Zimmer bei Nacht, ${tomatoes} von ${ROUNDS_UNTIL_LONG_BREAK} Tomaten auf der Fensterbank`}
        />

        <nav className="tabs" aria-label="Phase wählen">
          {Object.entries(MODES).map(([key, { label }]) => (
            <button
              key={key}
              className={`tab ${mode === key ? 'active' : ''}`}
              onClick={() => switchTo(key)}
            >
              {label}
            </button>
          ))}
          {canFullscreen && (
            <button
              className="tab fullscreen-toggle"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Vollbild beenden (F)' : 'Vollbild (F)'}
              aria-label={isFullscreen ? 'Vollbild beenden' : 'Vollbild'}
            >
              {isFullscreen ? '⤡' : '⤢'}
            </button>
          )}
        </nav>

        <Radio />

        <div className="display">
          <div className="phase-label">{MODES[mode].label}</div>
          <div className="time" role="timer" aria-live="off">
            {formatTime(secondsLeft)}
          </div>
          <div className="bar" aria-hidden="true">
            <div className="bar-fill" style={{ width: `${progress * 100}%` }} />
          </div>

          <div className="controls">
            <button className="button secondary" onClick={reset} title="Zurücksetzen (R)">
              Reset
            </button>
            <button className="button primary" onClick={toggle} title="Start/Pause (Leertaste)">
              {running ? 'Pause' : 'Start'}
            </button>
            <button className="button secondary" onClick={() => finishPhase(false)} title="Überspringen">
              Weiter
            </button>
          </div>

          <p className="rounds">
            <span>
              {completedFocus} {completedFocus === 1 ? 'Runde' : 'Runden'} geschafft
            </span>
            {completedFocus > 0 && (
              <button className="link" onClick={resetAll}>
                neu anfangen
              </button>
            )}
          </p>
        </div>
      </main>

    </div>
  );
}

export default App;
