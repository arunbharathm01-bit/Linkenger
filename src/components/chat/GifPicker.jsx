import { Loader2, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import Button from '../common/Button.jsx';

const GIPHY_API_KEY = import.meta.env.VITE_GIPHY_API_KEY;
const PAGE_SIZE = 18;

function getRecentSearches() {
  try {
    return JSON.parse(localStorage.getItem('linkenger-gif-searches') || '[]').slice(0, 6);
  } catch {
    return [];
  }
}

function saveRecentSearch(query) {
  if (!query) return;
  const recent = [query, ...getRecentSearches().filter((item) => item !== query)].slice(0, 6);
  localStorage.setItem('linkenger-gif-searches', JSON.stringify(recent));
}

function toGif(item) {
  return {
    id: item.id,
    title: item.title || 'GIF',
    preview: item.images?.fixed_width_small?.url || item.images?.preview_gif?.url,
    url: item.images?.original?.url || item.images?.fixed_width?.url,
  };
}

export default function GifPicker({ onConfirm, onClose }) {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState([]);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [recent, setRecent] = useState(getRecentSearches);

  async function load(nextOffset = 0, append = false, term = query) {
    if (!GIPHY_API_KEY) {
      setError('Add VITE_GIPHY_API_KEY to enable GIF search.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const endpoint = term.trim() ? 'search' : 'trending';
      const params = new URLSearchParams({ api_key: GIPHY_API_KEY, limit: String(PAGE_SIZE), offset: String(nextOffset), rating: 'pg-13' });
      if (term.trim()) params.set('q', term.trim());
      const response = await fetch(`https://api.giphy.com/v1/gifs/${endpoint}?${params}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'GIF search failed.');
      const nextGifs = (payload.data || []).map(toGif).filter((gif) => gif.url && gif.preview);
      setGifs((current) => append ? [...current, ...nextGifs] : nextGifs);
      setOffset(nextOffset + PAGE_SIZE);
    } catch (requestError) {
      setError(requestError.message || 'GIF search failed.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSelected(null);
      load(0, false, query);
      if (query.trim()) {
        saveRecentSearch(query.trim());
        setRecent(getRecentSearches());
      }
    }, query ? 350 : 0);
    return () => window.clearTimeout(timeout);
    // The loader is intentionally invoked only when the search term changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <section className="w-[min(92vw,34rem)] rounded-2xl border border-line bg-slate-950/95 p-3 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-2">
        <Search size={18} className="text-slate-400" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search GIFs" className="min-w-0 flex-1 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500" autoFocus />
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-white/8 hover:text-white" aria-label="Close GIF search"><X size={18} /></button>
      </div>
      {!query && recent.length ? <div className="mt-3 flex flex-wrap gap-2">{recent.map((item) => <button type="button" key={item} onClick={() => setQuery(item)} className="rounded-full bg-white/8 px-3 py-1 text-xs text-slate-300 hover:bg-white/12">{item}</button>)}</div> : null}
      {selected ? <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/5 p-2"><img src={selected.preview} alt={selected.title} className="h-20 w-28 rounded-lg object-cover" /><div className="min-w-0 flex-1"><p className="truncate text-sm text-slate-300">Ready to send this GIF?</p><Button className="mt-2" onClick={() => onConfirm(selected.url)}>Send GIF</Button></div></div> : null}
      {error ? <p className="mt-3 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p> : null}
      <div className="mt-3 grid max-h-80 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
        {gifs.map((gif) => <button type="button" key={gif.id} onClick={() => setSelected(gif)} className={`overflow-hidden rounded-xl border transition ${selected?.id === gif.id ? 'border-brand-400 ring-2 ring-brand-400/30' : 'border-transparent hover:border-line'}`}><img src={gif.preview} alt={gif.title} loading="lazy" className="h-24 w-full object-cover" /></button>)}
      </div>
      <div className="mt-3 flex justify-center">{loading ? <Loader2 size={20} className="animate-spin text-brand-400" /> : gifs.length ? <Button type="button" variant="ghost" onClick={() => load(offset, true)}>Load more</Button> : null}</div>
      <p className="mt-2 text-center text-[11px] text-slate-500">Powered by GIPHY</p>
    </section>
  );
}
