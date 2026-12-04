import { FileText, Mic, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

function formatDuration(value) {
  const seconds = Math.max(0, Math.round(Number(value) || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function VoiceMessageCard({ src, durationSec, className = '' }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(false);
  }, [src]);

  async function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        setPlaying(false);
      }
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggle}
        className={`flex h-[84px] w-[220px] max-w-full items-center gap-3 rounded-xl border px-3 text-left transition ${playing ? 'border-[#29b6f6] bg-[#29b6f6]/10 shadow-[0_0_0_1px_rgba(41,182,246,0.25)]' : 'border-[#2b2b2b] bg-[#1f1f1f] hover:border-[#3a3a3a] hover:bg-[#242424]'}`}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
      >
        <span className="grid h-11 w-9 shrink-0 place-items-center rounded-md bg-[#2d2d2d] text-[#f0f0f0]">
          <FileText size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="rounded bg-[#29b6f6] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide text-[#0c0c0c]">MP3</span>
            <span className="text-[11px] font-semibold text-[#b8b8b8]">{formatDuration(durationSec)}</span>
          </span>
          <span className="mt-1.5 flex items-center gap-1 text-[10px] text-[#8e8e8e]">
            <Mic size={11} />
            Voice message
          </span>
        </span>
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${playing ? 'bg-[#29b6f6] text-[#0c0c0c]' : 'bg-white/8 text-[#dedede]'}`}>
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </span>
      </button>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
        className="hidden"
      />
    </div>
  );
}
