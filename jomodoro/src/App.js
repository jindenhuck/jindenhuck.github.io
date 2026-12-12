import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';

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

  // Tastatur: Leertaste = Start/Pause, R = Zurücksetzen
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'BUTTON' || e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'r' || e.key === 'R') {
        reset();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const total = secondsFor(mode);
  const progress = 1 - secondsLeft / total;
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  const roundInCycle = completedFocus % ROUNDS_UNTIL_LONG_BREAK;

  return (
    <div className={`App mode-${mode}`}>
      <main className="card">
        <h1>jomodoro</h1>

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
        </nav>

        <div className="timer">
          <svg viewBox="0 0 280 280" className="ring" aria-hidden="true">
            <circle className="ring-track" cx="140" cy="140" r={radius} />
            <circle
              className="ring-progress"
              cx="140"
              cy="140"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
            />
          </svg>
          <div className="time" role="timer" aria-live="off">
            {formatTime(secondsLeft)}
          </div>
          <div className="phase-label">{MODES[mode].label}</div>
        </div>

        <div className="controls">
          <button className="button secondary" onClick={reset}>
            Zurücksetzen
          </button>
          <button className="button primary" onClick={toggle}>
            {running ? 'Pause' : 'Start'}
          </button>
          <button className="button secondary" onClick={() => finishPhase(false)}>
            Überspringen
          </button>
        </div>

        <div className="rounds">
          <div className="dots" aria-label={`Runde ${roundInCycle + 1} von ${ROUNDS_UNTIL_LONG_BREAK}`}>
            {Array.from({ length: ROUNDS_UNTIL_LONG_BREAK }, (_, i) => (
              <span key={i} className={`dot ${i < roundInCycle ? 'filled' : ''}`} />
            ))}
          </div>
          <p>
            <span>
              {completedFocus} Fokus-{completedFocus === 1 ? 'Runde' : 'Runden'} geschafft
            </span>
            {completedFocus > 0 && (
              <button className="link" onClick={resetAll}>
                neu anfangen
              </button>
            )}
          </p>
        </div>

        <p className="hint">Leertaste: Start/Pause · R: Zurücksetzen</p>
      </main>
    </div>
  );
}

export default App;
