import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router-dom';
import { z } from 'zod';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { notify } from '../components/common/Toast';
import { getRoom, updateRoom } from '../services/roomService';
import { uploadRoomBanner } from '../services/storageService';

const schema = z.object({ name: z.string().min(2), description: z.string().min(8), visibility: z.enum(['public', 'private']) });

export default function RoomSettings() {
  const { roomId } = useParams();
  const [file, setFile] = useState(null);
  const { register, handleSubmit, reset, formState: { isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  useEffect(() => { getRoom(roomId).then((room) => reset(room)); }, [roomId, reset]);
  async function submit(values) {
    try {
      const bannerURL = file ? await uploadRoomBanner(roomId, file) : undefined;
      await updateRoom(roomId, { ...values, ...(bannerURL ? { bannerURL } : {}) });
      notify.success('Room updated.');
    } catch (error) {
      notify.error(error.message || 'Unable to update the room.');
    }
  }
  return (
    <div className="glass mx-auto max-w-2xl rounded-3xl p-6">
      <h1 className="text-2xl font-bold text-white">Room Settings</h1>
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Input label="Name" {...register('name')} />
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Description</span><textarea className="field min-h-28" {...register('description')} /></label>
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Visibility</span><select className="field" {...register('visibility')}><option value="public">Public</option><option value="private">Private</option></select></label>
        <Input label="Room banner" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/*" onChange={(event) => { const next = event.target.files?.[0]; if (next && !next.type?.startsWith('image/')) { notify.error('Please select an image file.'); setFile(null); return; } setFile(next); }} />
        <Button isLoading={isSubmitting}>Save</Button>
      </form>
    </div>
  );
}
