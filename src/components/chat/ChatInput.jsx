import { useEffect, useRef, useState } from 'react';
import { Gift, Image, Mic, Plus, Send, Smile, X } from 'lucide-react';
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
  const [toolsOpen, setToolsOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const submittingRef = useRef(false);
  const lastMessageRef = useRef({ key: '', sentAt: 0 });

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
      setToolsOpen(false);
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
    if (disabled || uploading || submittingRef.current || !user) return;
    const key = `gif:${url}:${replyTo?.id || ''}`;
    if (lastMessageRef.current.key === key && Date.now() - lastMessageRef.current.sentAt < 1500) return;
    try {
      submittingRef.current = true;
      setUploading(true);
      await onSend('', [url]);
      lastMessageRef.current = { key, sentAt: Date.now() };
      setGifOpen(false);
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message || 'Unable to send GIF.');
    } finally {
      submittingRef.current = false;
      setUploading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (disabled || uploading || submittingRef.current || !user || (!text.trim() && !files.length)) return;
    const draftText = text;
    const selectedFiles = files;
    try {
      submittingRef.current = true;
      setUploading(true);
      if (editing) {
        await onEdit(editing.id, draftText);
      } else {
        const sendWithAttachments = async (attachments) => {
          const key = `${draftText.trim()}\u0000${attachments.join('\u0001')}\u0000${replyTo?.id || ''}`;
          if (lastMessageRef.current.key === key && Date.now() - lastMessageRef.current.sentAt < 1500) return false;
          await onSend(draftText, attachments);
          lastMessageRef.current = { key, sentAt: Date.now() };
          return true;
        };

        if (selectedFiles.length) {
          const attachments = await Promise.all(selectedFiles.map((file) => uploadAttachment(roomId, user.uid, file)));
          if (!(await sendWithAttachments(attachments))) return;
        } else if (!(await sendWithAttachments([]))) {
          return;
        }
      }
      // Clear only after the Firestore write has been acknowledged.
      setText('');
      setFiles([]);
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message);
    } finally {
      submittingRef.current = false;
      setUploading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!disabled && !uploading && !editing) addImages(event.dataTransfer.files); }} className="border-t border-[#262626] bg-[#1c1c1c] p-2 sm:p-3">
      {replyTo || editing ? (
        <div className="mb-2 flex items-center justify-between rounded-lg border border-[#262626] bg-[#222222] px-3 py-2 text-sm text-slate-300">
          <span>{editing ? 'Editing message' : `Replying to ${replyTo.authorName}`}</span>
          <button type="button" onClick={onCancelReply}><X size={16} /></button>
        </div>
      ) : null}
      {files.length ? <div className="mb-2 text-xs text-slate-400">{files.length} image{files.length === 1 ? '' : 's'} selected — drag more images here to replace them.</div> : null}
      <div className="relative flex items-center gap-1.5">
        {emojiOpen ? <div className="absolute bottom-12 left-0 z-20"><EmojiPicker onSelect={(emoji) => setText((item) => `${item}${emoji}`)} /></div> : null}
        {gifOpen ? <div className="absolute bottom-12 left-0 z-30"><GifPicker onConfirm={sendGif} onClose={() => setGifOpen(false)} /></div> : null}
        {toolsOpen ? (
          <div className="absolute bottom-12 left-0 z-20 flex gap-1 rounded-lg border border-[#262626] bg-[#222222] p-1 shadow-xl">
            <button type="button" className="grid h-9 w-9 place-items-center rounded-md text-[#29b6f6] hover:bg-white/5" onClick={() => { setToolsOpen(false); fileRef.current?.click(); }} aria-label="Upload image"><Image size={18} /></button>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-md text-[#29b6f6] hover:bg-white/5" onClick={() => { setToolsOpen(false); setGifOpen(true); }} aria-label="Search GIFs"><Gift size={18} /></button>
          </div>
        ) : null}
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#29b6f6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || uploading || Boolean(editing)} onClick={() => setToolsOpen((item) => !item)} aria-label="Add an attachment"><Plus size={21} /></button>
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#29b6f6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || uploading} onClick={() => setEmojiOpen((item) => !item)} aria-label="Emoji picker"><Smile size={20} /></button>
        <input
          className="h-10 min-w-0 flex-1 rounded-full border border-[#262626] bg-[#222222] px-4 text-sm text-slate-100 outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={disabled ? 'Muted users cannot send messages' : 'Type here...'}
          disabled={disabled || uploading}
        />
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-[#29b6f6] disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || uploading} onClick={() => notify.info('Voice messages need a media-processing backend.')} aria-label="Voice"><Mic size={19} /></button>
        <Button type="submit" isLoading={uploading} disabled={disabled || uploading} className="h-10 w-10 shrink-0 rounded-full px-0" aria-label="Send"><Send size={18} /></Button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden disabled={disabled || uploading || Boolean(editing)} onChange={(event) => { addImages(event.target.files); event.target.value = ''; }} />
      </div>
    </form>
  );
}
