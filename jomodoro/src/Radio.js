import { useEffect, useRef, useState } from 'react';
import { LofiPlayer, STATIONS } from './lofi';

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
  // idle | playing | error
  const [status, setStatus] = useState('idle');
  const playerRef = useRef(null);

  // Sender und Lautstärke merken
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ station, volume }));
    } catch (e) {
      // z. B. privater Modus – dann eben nicht merken
    }
  }, [station, volume]);

  useEffect(() => {
    playerRef.current?.setVolume(volume);
  }, [volume]);

  // Beim Schließen der Seite die Musik beenden
  useEffect(() => () => playerRef.current?.stop(), []);

  const play = () => {
    try {
      if (!playerRef.current) playerRef.current = new LofiPlayer();
      playerRef.current.volume = volume;
      playerRef.current.start(STATIONS[station]);
      setStatus('playing');
    } catch (e) {
      setStatus('error');
    }
  };

  const stop = () => {
    playerRef.current?.stop();
    setStatus('idle');
  };

  const isOn = status === 'playing';

  const togglePlay = () => (isOn ? stop() : play());

  const nextStation = () => {
    const next = (station + 1) % STATIONS.length;
    setSettings((s) => ({ ...s, station: next }));
    if (isOn) playerRef.current.setStation(STATIONS[next]);
  };

  const current = STATIONS[station];

  return (
    <section className={`radio ${status}`} aria-label="Lofi-Radio">
      <button
        className="radio-play"
        onClick={togglePlay}
        title={isOn ? 'Musik aus (M)' : 'Musik an (M)'}
        aria-label={isOn ? 'Musik ausschalten' : 'Musik einschalten'}
        data-radio-toggle
      >
        {isOn ? '❚❚' : '▶'}
      </button>

      <button className="radio-station" onClick={nextStation} title="Nächste Stimmung">
        <span className="radio-name">
          {isOn && <span className="radio-eq" aria-hidden="true" />}
          {current.name}
        </span>
        <span className="radio-info">
          {status === 'error' ? 'Browser unterstützt kein Web Audio' : current.info}
        </span>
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
    </section>
  );
}

export default Radio;
