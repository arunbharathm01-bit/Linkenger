import { useEffect, useRef, useState } from 'react';
import { FileUp, Gift, Image, Mic, Send, Smile, X } from 'lucide-react';
import Button from '../common/Button.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import { uploadAttachment } from '../../services/storageService';
import { notify } from '../common/Toast';

export default function ChatInput({ roomId, user, disabled, replyTo, editing, onCancelReply, onSend, onEdit, onTyping }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    setText(editing?.text || '');
  }, [editing]);

  useEffect(() => {
    if (!onTyping || !text) return undefined;
    onTyping(true);
    const id = window.setTimeout(() => onTyping(false), 1200);
    return () => window.clearTimeout(id);
  }, [text, onTyping]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!text.trim() && !files.length) return;
    try {
      setUploading(true);
      if (editing) {
        await onEdit(editing.id, text);
      } else {
        const attachments = await Promise.all(
          files.map(async (file) => ({
            name: file.name,
            type: file.type,
            url: await uploadAttachment(roomId, user.uid, file),
          })),
        );
        await onSend(text, attachments);
      }
      setText('');
      setFiles([]);
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-t border-line bg-slate-950/55 p-3">
      {replyTo || editing ? (
        <div className="mb-2 flex items-center justify-between rounded-xl bg-white/6 px-3 py-2 text-sm text-slate-300">
          <span>{editing ? 'Editing message' : `Replying to ${replyTo.authorName}`}</span>
          <button type="button" onClick={onCancelReply}><X size={16} /></button>
        </div>
      ) : null}
      {files.length ? <div className="mb-2 text-xs text-slate-400">{files.length} attachment selected</div> : null}
      <div className="relative flex items-end gap-2">
        {emojiOpen ? <div className="absolute bottom-14 left-0 z-20"><EmojiPicker onSelect={(emoji) => setText((item) => `${item}${emoji}`)} /></div> : null}
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" onClick={() => setEmojiOpen((item) => !item)} aria-label="Emoji picker"><Smile size={18} /></Button>
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" onClick={() => fileRef.current?.click()} aria-label="Upload image"><Image size={18} /></Button>
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" onClick={() => fileRef.current?.click()} aria-label="Upload file"><FileUp size={18} /></Button>
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" onClick={() => notify.info('GIF search can be connected to Giphy or Tenor.')} aria-label="GIF"><Gift size={18} /></Button>
        <textarea
          className="field max-h-40 min-h-11 flex-1 resize-none py-3"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={disabled ? 'Muted users cannot send messages' : 'Message this room'}
          disabled={disabled}
          rows={1}
        />
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" onClick={() => notify.info('Voice messages are ready for backend media processing.')} aria-label="Voice"><Mic size={18} /></Button>
        <Button type="submit" isLoading={uploading} disabled={disabled} className="h-11 w-11 px-0" aria-label="Send"><Send size={18} /></Button>
        <input ref={fileRef} type="file" multiple hidden onChange={(event) => setFiles(Array.from(event.target.files || []))} />
      </div>
    </form>
  );
}
