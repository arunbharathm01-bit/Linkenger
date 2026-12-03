import { useEffect, useRef, useState } from 'react';
import { Gift, Image, Mic, Plus, Send, Smile, X } from 'lucide-react';
import Button from '../common/Button.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import GifPicker from './GifPicker.jsx';
import { uploadAttachment } from '../../services/storageService';
import { notify } from '../common/Toast';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export default function ChatInput({ roomId, user, disabled, active = true, disabledPlaceholder, replyTo, editing, onCancelReply, onSend, onEdit, onTyping }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(false);
  const typingRef = useRef(false);
  const lastMessageRef = useRef({ key: '', sentAt: 0 });

  useEffect(() => {
    setText(editing?.text || '');
  }, [editing]);

  useEffect(() => {
    if (!onTyping) return undefined;
    if (disabled || !text.trim()) {
      if (typingRef.current) {
        typingRef.current = false;
        onTyping(false);
      }
      return undefined;
    }
    if (!typingRef.current) {
      typingRef.current = true;
      onTyping(true);
    }
    const id = window.setTimeout(() => {
      typingRef.current = false;
      onTyping(false);
    }, 1200);
    return () => window.clearTimeout(id);
  }, [text, onTyping, disabled]);

  useEffect(() => {
    setText('');
    setFiles([]);
    setEmojiOpen(false);
    setToolsOpen(false);
    setUploadOpen(false);
    setUploadError('');
    typingRef.current = false;
    onTyping?.(false);
    // Changing rooms must not carry an unsent message or typing state into the next chat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  useEffect(() => {
    if (!active || disabled) return;
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [active, disabled, roomId]);

  function addImages(nextFiles) {
    const selected = Array.from(nextFiles || []);
    const images = selected.filter((file) => file.type?.startsWith('image/'));
    if (images.length !== selected.length) {
      const message = 'Only image files can be uploaded.';
      setUploadError(message);
      setUploadOpen(true);
      notify.error(message);
      return false;
    }
    const oversized = images.find((file) => file.size > MAX_FILE_SIZE);
    if (oversized) {
      const message = `${oversized.name || 'That file'} is too large. Max file size: 5 MB.`;
      setUploadError(message);
      setUploadOpen(true);
      notify.error(message);
      return false;
    }
    setFiles(images.slice(0, 4));
    setUploadError('');
    return true;
  }

  async function sendGif(url) {
    if (disabled || isSubmitting || sendingRef.current || !user) return;
    const key = `gif:${url}:${replyTo?.id || ''}`;
    if (lastMessageRef.current.key === key && Date.now() - lastMessageRef.current.sentAt < 1500) return;
    try {
      sendingRef.current = true;
      setIsSubmitting(true);
      await onSend('', [url]);
      lastMessageRef.current = { key, sentAt: Date.now() };
      setGifOpen(false);
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message || 'Unable to send GIF.');
    } finally {
      sendingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (disabled || isSubmitting || sendingRef.current || !user || (!text.trim() && !files.length)) return;
    const draftText = text;
    const selectedFiles = files;
    const oversized = selectedFiles.find((file) => file.size > MAX_FILE_SIZE);
    if (oversized) {
      const message = `${oversized.name || 'That file'} is too large. Max file size: 5 MB.`;
      setUploadError(message);
      setUploadOpen(true);
      notify.error(message);
      return;
    }
    try {
      sendingRef.current = true;
      setIsSubmitting(true);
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
      setUploadError('');
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message);
    } finally {
      sendingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!disabled && !isSubmitting && !editing && addImages(event.dataTransfer.files)) setUploadOpen(false); }} className="border-t border-[#262626] bg-[#1c1c1c] p-2 sm:p-3">
      {replyTo || editing ? (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[#262626] bg-[#222222] px-3 py-1.5 text-xs text-slate-300">
          <div className="min-w-0">
            <span className="block truncate font-semibold text-[#dedede]">{editing ? 'Editing message' : `Replying to ${replyTo.authorName}`}</span>
            {!editing && replyTo?.text ? <span className="block truncate text-[11px] text-[#8e8e8e]">{replyTo.text}</span> : null}
          </div>
          <button type="button" onClick={onCancelReply} aria-label="Cancel reply"><X size={15} /></button>
        </div>
      ) : null}
      {files.length ? <div className="mb-2 text-xs text-slate-400">{files.length} image{files.length === 1 ? '' : 's'} selected — drag more images here to replace them.</div> : null}
      <div className="relative flex items-center gap-1.5">
        {emojiOpen ? <div className="absolute bottom-12 left-0 z-20"><EmojiPicker onSelect={(emoji) => setText((item) => `${item}${emoji}`)} /></div> : null}
        {gifOpen ? <div className="absolute bottom-12 left-0 z-30"><GifPicker onConfirm={sendGif} onClose={() => setGifOpen(false)} /></div> : null}
        {toolsOpen ? (
          <div className="absolute bottom-12 left-0 z-20 flex gap-1 rounded-lg border border-[#262626] bg-[#222222] p-1 shadow-xl">
            <button type="button" className="grid h-9 w-9 place-items-center rounded-md text-[#29b6f6] hover:bg-white/5" onClick={() => { setToolsOpen(false); setUploadOpen(true); }} aria-label="Upload file"><Image size={18} /></button>
            <button type="button" className="grid h-9 w-9 place-items-center rounded-md text-[#29b6f6] hover:bg-white/5" onClick={() => { setToolsOpen(false); setGifOpen(true); }} aria-label="Search GIFs"><Gift size={18} /></button>
          </div>
        ) : null}
        {uploadOpen ? (
          <div className="absolute bottom-12 left-0 z-30 w-[min(18rem,calc(100vw-2rem))] rounded-xl border border-[#262626] bg-[#1c1c1c] p-3 shadow-2xl" role="dialog" aria-label="Upload file">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-white">Upload file</p>
              <button type="button" className="grid h-7 w-7 place-items-center rounded-md text-[#8e8e8e] hover:bg-white/5 hover:text-white" onClick={() => { setUploadOpen(false); setUploadError(''); }} aria-label="Close upload"><X size={15} /></button>
            </div>
            <p className="mt-1 text-xs text-[#8e8e8e]">Max file size: 5 MB</p>
            <button type="button" className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-[#3a3a3a] bg-[#222222] px-3 py-3 text-sm text-[#dedede] transition hover:border-[#29b6f6] hover:text-white" onClick={() => fileRef.current?.click()}>
              <Image size={17} /> Choose image
            </button>
            {uploadError ? <p className="mt-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-xs text-rose-200">{uploadError}</p> : null}
            {files.length ? <p className="mt-2 text-xs text-[#8e8e8e]">{files.length} file{files.length === 1 ? '' : 's'} ready to send.</p> : null}
          </div>
        ) : null}
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#29b6f6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || isSubmitting || Boolean(editing)} onClick={() => setToolsOpen((item) => !item)} aria-label="Add an attachment"><Plus size={21} /></button>
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#29b6f6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || isSubmitting} onClick={() => setEmojiOpen((item) => !item)} aria-label="Emoji picker"><Smile size={20} /></button>
        <input
          ref={inputRef}
          className="h-10 min-w-0 flex-1 rounded-full border border-[#262626] bg-[#222222] px-4 text-sm text-slate-100 outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={disabled ? (disabledPlaceholder || 'Muted users cannot send messages') : 'Type here...'}
          disabled={disabled || isSubmitting}
        />
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-[#29b6f6] disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || isSubmitting} onClick={() => notify.info('Voice messages need a media-processing backend.')} aria-label="Voice"><Mic size={19} /></button>
        <Button type="submit" isLoading={isSubmitting} disabled={disabled || isSubmitting} className="h-10 w-10 shrink-0 rounded-full px-0" aria-label="Send"><Send size={18} /></Button>
        <input ref={fileRef} type="file" accept="image/*" multiple hidden disabled={disabled || isSubmitting || Boolean(editing)} onChange={(event) => { if (addImages(event.target.files)) setUploadOpen(false); event.target.value = ''; }} />
      </div>
    </form>
  );
}
