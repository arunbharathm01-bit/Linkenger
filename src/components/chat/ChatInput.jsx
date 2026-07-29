import { useEffect, useRef, useState } from 'react';
import { Gift, Image, Mic, Send, Smile, X } from 'lucide-react';
import Button from '../common/Button.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import GifPicker from './GifPicker.jsx';
import { uploadAttachment } from '../../services/storageService';
import { notify } from '../common/Toast';

export default function ChatInput({ roomId, user, disabled, replyTo, editing, onCancelReply, onSend, onEdit, onTyping }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    setText(editing?.text || '');
  }, [editing]);

  useEffect(() => {
    if (disabled) {
      onTyping?.(false);
      return;
    }
    if (!onTyping) return undefined;
    if (!text.trim()) {
      onTyping(false);
      return undefined;
    }
    onTyping(true);
    const id = window.setTimeout(() => onTyping(false), 1200);
    return () => window.clearTimeout(id);
  }, [text, onTyping, disabled]);

  useEffect(() => {
    setText('');
    setFiles([]);
    setEmojiOpen(false);
    onTyping?.(false);
    // Changing rooms must not carry an unsent message or typing state into the next chat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  function addImages(nextFiles) {
    const images = Array.from(nextFiles || []).filter((file) => file.type?.startsWith('image/'));
    if (images.length !== (nextFiles?.length || 0)) notify.error('Only image files can be uploaded.');
    setFiles(images.slice(0, 4));
  }

  async function sendGif(url) {
    if (disabled || uploading || !user) return;
    try {
      setUploading(true);
      await onSend('', [url]);
      setGifOpen(false);
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message || 'Unable to send GIF.');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (disabled || uploading || !user || (!text.trim() && !files.length)) return;
    try {
      setUploading(true);
      if (editing) {
        await onEdit(editing.id, text);
      } else {
        const attachments = await Promise.all(files.map((file) => uploadAttachment(roomId, user.uid, file)));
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
    <form onSubmit={handleSubmit} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!disabled && !uploading && !editing) addImages(event.dataTransfer.files); }} className="border-t border-line bg-slate-950/55 p-3">
      {replyTo || editing ? (
        <div className="mb-2 flex items-center justify-between rounded-xl bg-white/6 px-3 py-2 text-sm text-slate-300">
          <span>{editing ? 'Editing message' : `Replying to ${replyTo.authorName}`}</span>
          <button type="button" onClick={onCancelReply}><X size={16} /></button>
        </div>
      ) : null}
      {files.length ? <div className="mb-2 text-xs text-slate-400">{files.length} image{files.length === 1 ? '' : 's'} selected — drag more images here to replace them.</div> : null}
      <div className="relative flex flex-wrap items-end gap-2 sm:flex-nowrap">
        {emojiOpen ? <div className="absolute bottom-14 left-0 z-20"><EmojiPicker onSelect={(emoji) => setText((item) => `${item}${emoji}`)} /></div> : null}
        {gifOpen ? <div className="absolute bottom-14 left-0 z-30"><GifPicker onConfirm={sendGif} onClose={() => setGifOpen(false)} /></div> : null}
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" disabled={disabled || uploading} onClick={() => setEmojiOpen((item) => !item)} aria-label="Emoji picker"><Smile size={20} /></Button>
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" disabled={disabled || uploading || Boolean(editing)} onClick={() => fileRef.current?.click()} aria-label="Upload image"><Image size={20} /></Button>
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" disabled={disabled || uploading || Boolean(editing)} onClick={() => setGifOpen((item) => !item)} aria-label="Search GIFs"><Gift size={20} /></Button>
        <textarea
          className="field order-first max-h-40 min-h-11 w-full flex-none resize-none py-3 sm:order-none sm:w-auto sm:flex-1"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={disabled ? 'Muted users cannot send messages' : 'Message this room'}
          disabled={disabled || uploading}
          rows={1}
        />
        <Button type="button" variant="ghost" className="h-11 w-11 px-0" disabled={disabled || uploading} onClick={() => notify.info('Voice messages need a media-processing backend.')} aria-label="Voice"><Mic size={20} /></Button>
        <Button type="submit" isLoading={uploading} disabled={disabled} className="h-11 w-11 px-0" aria-label="Send"><Send size={20} /></Button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden disabled={disabled || uploading || Boolean(editing)} onChange={(event) => { addImages(event.target.files); event.target.value = ''; }} />
      </div>
    </form>
  );
}
