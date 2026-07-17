const emojis = ['😀', '😂', '😍', '🔥', '💙', '👍', '🎉', '😮', '😎', '😭', '👏', '✨'];

export default function EmojiPicker({ onSelect }) {
  return (
    <div className="surface grid grid-cols-6 gap-1 rounded-xl p-2">
      {emojis.map((emoji) => (
        <button key={emoji} type="button" onClick={() => onSelect(emoji)} className="grid h-9 w-9 place-items-center rounded-lg text-lg transition hover:bg-white/10">
          {emoji}
        </button>
      ))}
    </div>
  );
}
