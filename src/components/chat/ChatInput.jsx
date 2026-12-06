import { useEffect, useRef, useState } from 'react';
import { Gift, Image, Mic, Plus, Send, Smile, X } from 'lucide-react';
import Button from '../common/Button.jsx';
import EmojiPicker from './EmojiPicker.jsx';
import GifPicker from './GifPicker.jsx';
import { uploadAttachment, uploadAudio } from '../../services/storageService';
import { notify } from '../common/Toast';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Number(totalSeconds) || 0);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function ChatInput({ roomId, user, disabled, active = true, placeholder, replyTo, editing, onCancelReply, onSend, onEdit, onTyping }) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState('');
  const fileRef = useRef(null);
  const inputRef = useRef(null);
  const sendingRef = useRef(false);
  const typingRef = useRef(false);
  const lastMessageRef = useRef({ key: '', sentAt: 0 });
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const startedAtRef = useRef(0);
  const cancelRecordingRef = useRef(false);
  const recordingRef = useRef(false);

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
    if (recordingRef.current) stopRecording(true);
    setText('');
    setFiles([]);
    setEmojiOpen(false);
    setToolsOpen(false);
    setUploadOpen(false);
    setUploadError('');
    setRecordError('');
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

  useEffect(() => () => {
    cancelRecordingRef.current = true;
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    cleanupRecorder();
  }, []);

  function cleanupRecorder() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    chunksRef.current = [];
    recordingRef.current = false;
    setRecording(false);
  }

  async function sendVoice(blob, durationSec, mimeType) {
    try {
      setIsSubmitting(true);
      const extension = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
      const file = new File([blob], `voice-${Date.now()}.${extension}`, { type: mimeType });
      const audioUrl = await uploadAudio(roomId || 'direct-messages', user.uid, file);
      await onSend('', [], { audioUrl, durationSec, fileSize: file.size });
      setRecordError('');
      onCancelReply?.();
    } catch (error) {
      notify.error(error.message || 'Unable to send the voice message.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function startRecording() {
    if (disabled || isSubmitting || editing || recordingRef.current || !user?.uid) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof window.MediaRecorder === 'undefined') {
      const message = 'Voice recording is not supported in this browser.';
      setRecordError(message);
      notify.error(message);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mimeType = candidates.find((type) => window.MediaRecorder.isTypeSupported?.(type)) || '';
      const recorder = new window.MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];
      cancelRecordingRef.current = false;
      startedAtRef.current = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data?.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        const cancelled = cancelRecordingRef.current;
        const chunks = chunksRef.current;
        const type = recorder.mimeType || mimeType || 'audio/webm';
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        cleanupRecorder();
        if (cancelled) return;
        const blob = new Blob(chunks, { type });
        if (!blob.size) {
          const message = 'No audio was captured. Please try again.';
          setRecordError(message);
          notify.error(message);
          return;
        }
        if (blob.size > MAX_FILE_SIZE) {
          const message = 'Recording is too large. Max file size: 5 MB.';
          setRecordError(message);
          notify.error(message);
          return;
        }
        await sendVoice(blob, durationSec, type);
      };

      recorder.start();
      recordingRef.current = true;
      setRecording(true);
      setRecordSeconds(0);
      setRecordError('');
      timerRef.current = window.setInterval(() => setRecordSeconds((value) => value + 1), 1000);
    } catch (error) {
      cleanupRecorder();
      const message = error?.name === 'NotAllowedError' || error?.name === 'SecurityError'
        ? 'Microphone permission was denied. Allow microphone access and try again.'
        : error?.name === 'NotFoundError'
          ? 'No microphone was found on this device.'
          : 'Unable to start voice recording. Please try again.';
      setRecordError(message);
      notify.error(message);
    }
  }

  function stopRecording(cancel) {
    cancelRecordingRef.current = cancel;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
      return;
    }
    cleanupRecorder();
  }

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
    if (recordingRef.current) return;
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
    <form onSubmit={handleSubmit} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (!disabled && !isSubmitting && !editing && !recording && addImages(event.dataTransfer.files)) setUploadOpen(false); }} className="shrink-0 border-t border-[#262626] bg-[#1c1c1c] p-2 sm:p-3">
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
      {recordError ? <p className="mb-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200">{recordError}</p> : null}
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
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#29b6f6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || isSubmitting || Boolean(editing) || recording} onClick={() => setToolsOpen((item) => !item)} aria-label="Add an attachment"><Plus size={21} /></button>
        <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#29b6f6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || isSubmitting || recording} onClick={() => setEmojiOpen((item) => !item)} aria-label="Emoji picker"><Smile size={20} /></button>
        {recording ? (
          <>
            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-rose-500/40 bg-[#222222] px-4 text-sm text-rose-200">
              <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-rose-500" />
              <span className="truncate">Recording {formatDuration(recordSeconds)}</span>
              <span className="ml-auto hidden text-[11px] text-[#8e8e8e] sm:inline">Max 5 MB</span>
            </div>
            <button type="button" onClick={() => stopRecording(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-rose-300 transition hover:bg-rose-500/10" aria-label="Cancel recording"><X size={19} /></button>
            <button type="button" onClick={() => stopRecording(false)} disabled={isSubmitting} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#29b6f6] text-[#141414] transition hover:bg-[#4fc3f7] disabled:opacity-50" aria-label="Send voice message"><Send size={18} /></button>
          </>
        ) : (
          <>
            <input
              ref={inputRef}
              className="h-10 min-w-0 flex-1 rounded-full border border-[#262626] bg-[#222222] px-4 text-sm text-slate-100 outline-none placeholder:text-[#8e8e8e] focus:border-[#29b6f6]"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={placeholder || (disabled ? 'Muted users cannot send messages' : 'Type here...')}
              disabled={disabled || isSubmitting}
            />
            <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[#8e8e8e] transition hover:bg-white/5 hover:text-[#29b6f6] disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || isSubmitting} onClick={startRecording} aria-label="Record voice message"><Mic size={19} /></button>
            <Button type="submit" isLoading={isSubmitting} disabled={disabled || isSubmitting} className="h-10 w-10 shrink-0 rounded-full px-0" aria-label="Send"><Send size={18} /></Button>
          </>
        )}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/*" multiple hidden disabled={disabled || isSubmitting || Boolean(editing)} onChange={(event) => { if (addImages(event.target.files)) setUploadOpen(false); event.target.value = ''; }} />
      </div>
    </form>
  );
}
