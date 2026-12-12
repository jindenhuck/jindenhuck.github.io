import { useEffect, useRef, useState } from 'react';

// Werbefreie Internet-Radiosender von SomaFM (https://somafm.com).
// Die Streams dürfen in eigene Player eingebunden werden, SomaFM bittet
// nur um einen Hinweis bzw. Link – der steht im Player.
const STATIONS = [
  {
    name: 'Fluid',
    info: 'Instrumental Hip-Hop',
    url: 'https://ice2.somafm.com/fluid-128-mp3',
    page: 'https://somafm.com/fluid/',
  },
  {
    name: 'Groove Salad',
    info: 'Chill & Downtempo',
    url: 'https://ice2.somafm.com/groovesalad-128-mp3',
    page: 'https://somafm.com/groovesalad/',
  },
  {
    name: 'Drone Zone',
    info: 'Ambient zum Abtauchen',
    url: 'https://ice2.somafm.com/dronezone-128-mp3',
    page: 'https://somafm.com/dronezone/',
  },
];

const STORAGE_KEY = 'jomodoro-radio';

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return {
      station: Math.min(Math.max(saved?.station ?? 0, 0), STATIONS.length - 1),
      volume: typeof saved?.volume === 'number' ? saved.volume : 0.6,
    };
  } catch (e) {
    return { station: 0, volume: 0.6 };
  }
}

function Radio() {
  const [{ station, volume }, setSettings] = useState(loadSettings);
  // idle | loading | playing | error
  const [status, setStatus] = useState('idle');
  const audioRef = useRef(null);

  // Lautstärke und Sender merken
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ station, volume }));
    } catch (e) {
      // z. B. privater Modus – dann eben nicht merken
    }
  }, [station, volume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Beim Schließen der Seite den Stream sauber beenden
  useEffect(() => () => audioRef.current?.pause(), []);

  const play = (index) => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'none';
      audio.addEventListener('playing', () => setStatus('playing'));
      audio.addEventListener('waiting', () => setStatus('loading'));
      audio.addEventListener('error', () => setStatus('error'));
      audioRef.current = audio;
    }
    audio.volume = volume;
    // Live-Stream: immer frisch verbinden, damit es nach einer Pause "live" weitergeht
    audio.src = STATIONS[index].url;
    setStatus('loading');
    audio.play().catch(() => setStatus('error'));
  };

  const stop = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    setStatus('idle');
  };

  const isOn = status === 'playing' || status === 'loading';

  const togglePlay = () => (isOn ? stop() : play(station));

  const nextStation = () => {
    const next = (station + 1) % STATIONS.length;
    setSettings((s) => ({ ...s, station: next }));
    if (isOn) play(next);
  };

  const current = STATIONS[station];
  const statusText = {
    idle: current.info,
    loading: 'verbinde …',
    playing: current.info,
    error: 'nicht erreichbar',
  }[status];

  return (
    <section className={`radio ${status}`} aria-label="Lofi-Radio">
      <button
        className="radio-play"
        onClick={togglePlay}
        title={isOn ? 'Radio aus (M)' : 'Radio an (M)'}
        aria-label={isOn ? 'Radio ausschalten' : 'Radio einschalten'}
        data-radio-toggle
      >
        {isOn ? '❚❚' : '▶'}
      </button>

      <button className="radio-station" onClick={nextStation} title="Nächster Sender">
        <span className="radio-name">
          {status === 'playing' && <span className="radio-eq" aria-hidden="true" />}
          {current.name}
        </span>
        <span className="radio-info">{statusText}</span>
      </button>

      <input
        className="radio-volume"
        type="range"
        min="0"
        max="1"
        step="0.05"
        value={volume}
        onChange={(e) => setSettings((s) => ({ ...s, volume: Number(e.target.value) }))}
        aria-label="Lautstärke"
        title="Lautstärke"
      />

      <a
        className="radio-credit"
        href={current.page}
        target="_blank"
        rel="noopener noreferrer"
        title={`${current.name} auf SomaFM`}
      >
        SomaFM
      </a>
    </section>
  );
}

export default Radio;
