import { Pause, Play, Plus, Radio, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal.jsx';

const STORAGE_KEY = 'linkenger.radio.stations';

function readStations() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((station) => station && typeof station.url === 'string')
      .map((station) => ({ id: station.id || `${station.name}-${station.url}`, name: String(station.name || 'Station'), url: station.url }));
  } catch {
    return [];
  }
}

function writeStations(stations) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stations));
  } catch {
    // Storage can be unavailable in private mode; playback still works.
  }
}

export default function MusicPlayer() {
  const [open, setOpen] = useState(false);
  const [stations, setStations] = useState(readStations);
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [activeId, setActiveId] = useState('');
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const audioRef = useRef(null);

  const activeStation = stations.find((station) => station.id === activeId) || null;

  useEffect(() => () => {
    audioRef.current?.pause();
  }, []);

  function saveStation(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (!trimmedName) {
      setError('Enter a station name.');
      return;
    }
    if (!/^https?:\/\//i.test(trimmedUrl)) {
      setError('Enter a valid http(s) stream URL.');
      return;
    }
    const station = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: trimmedName, url: trimmedUrl };
    const next = [...stations, station];
    setStations(next);
    writeStations(next);
    setActiveId(station.id);
    setName('');
    setUrl('');
    setError('');
  }

  function removeStation(id) {
    const next = stations.filter((station) => station.id !== id);
    setStations(next);
    writeStations(next);
    if (activeId === id) {
      audioRef.current?.pause();
      setActiveId('');
      setPlaying(false);
    }
  }

  async function toggleStation(station) {
    const audio = audioRef.current;
    if (!audio) return;
    setError('');

    if (activeId === station.id && playing) {
      audio.pause();
      setPlaying(false);
      return;
    }

    if (activeId !== station.id || audio.src !== station.url) {
      audio.pause();
      audio.src = station.url;
      audio.load();
      setActiveId(station.id);
    }

    try {
      await audio.play();
      setPlaying(true);
    } catch (playError) {
      setPlaying(false);
      setError(
        playError?.name === 'NotAllowedError'
          ? 'Press play again to allow audio in this browser.'
          : 'This stream could not be played. Check the URL or the station CORS/stream status.',
      );
    }
  }

  function handleAudioError() {
    setPlaying(false);
    setError('The stream is offline, blocked, or uses an unsupported format.');
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-[#262626] bg-[#222222] px-2.5 py-1.5 text-xs font-semibold text-[#dedede] transition hover:border-[#29b6f6] hover:text-[#29b6f6]"
        aria-label="Open FM radio"
      >
        <Radio size={15} className="text-[#29b6f6]" />
        Music
        {playing ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> : null}
      </button>

      <audio ref={audioRef} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={handleAudioError} />

      <Modal open={open} onClose={() => setOpen(false)} title="Music · FM Radio">
        <div className="space-y-4">
          <div className="rounded-xl border border-[#262626] bg-[#1c1c1c] p-3">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-[#29b6f6]/15 text-[#29b6f6]"><Radio size={19} /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{activeStation?.name || 'No station selected'}</p>
                <p className="truncate text-xs text-[#8e8e8e]">{activeStation?.url || 'Add a live stream to start listening.'}</p>
              </div>
              {activeStation ? (
                <button type="button" onClick={() => toggleStation(activeStation)} className="grid h-10 w-10 place-items-center rounded-full bg-[#29b6f6] text-[#141414]" aria-label={playing ? 'Pause radio' : 'Play radio'}>
                  {playing ? <Pause size={17} /> : <Play size={17} />}
                </button>
              ) : null}
            </div>
            {error ? <p className="mt-3 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200">{error}</p> : null}
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto">
            {stations.map((station) => (
              <div key={station.id} className={`flex items-center gap-2 rounded-lg border px-2 py-2 ${activeId === station.id ? 'border-[#29b6f6]/40 bg-[#29b6f6]/10' : 'border-[#262626] bg-[#1f1f1f]'}`}>
                <button type="button" onClick={() => toggleStation(station)} className="grid h-8 w-8 place-items-center rounded-full bg-[#222222] text-[#29b6f6]" aria-label={`Play ${station.name}`}>
                  {activeId === station.id && playing ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#ededed]">{station.name}</span>
                  <span className="block truncate text-[11px] text-[#8e8e8e]">{station.url}</span>
                </span>
                <button type="button" onClick={() => removeStation(station.id)} className="grid h-8 w-8 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-rose-300" aria-label={`Remove ${station.name}`}><Trash2 size={14} /></button>
              </div>
            ))}
            {!stations.length ? <p className="py-6 text-center text-sm text-[#8e8e8e]">No saved stations yet.</p> : null}
          </div>

          <form onSubmit={saveStation} className="space-y-2 border-t border-[#262626] pt-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#8e8e8e]">Add station</p>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Station name" className="h-10 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]" />
            <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://stream.example.com/live.mp3" className="h-10 w-full rounded-lg border border-[#262626] bg-[#222222] px-3 text-sm text-white outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]" />
            <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#29b6f6] py-2.5 text-sm font-bold text-[#141414]"><Plus size={16} /> Save station</button>
          </form>
        </div>
      </Modal>
    </>
  );
}
