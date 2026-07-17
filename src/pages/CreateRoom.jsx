import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { notify } from '../components/common/Toast';
import { useAuth } from '../contexts/AuthContext.jsx';
import { createRoom } from '../services/roomService';

const schema = z.object({
  name: z.string().min(2),
  description: z.string().min(8),
  visibility: z.enum(['public', 'private']),
});

export default function CreateRoom() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { visibility: 'public' } });
  async function submit(values) {
    const room = await createRoom({ owner: user, ...values });
    notify.success('Room created.');
    navigate(`/app/chat/${room.id}`);
  }
  return (
    <div className="glass mx-auto max-w-2xl rounded-3xl p-6">
      <h1 className="text-2xl font-bold text-white">Create Room</h1>
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Input label="Room name" error={errors.name?.message} {...register('name')} />
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Description</span><textarea className="field min-h-28" {...register('description')} /></label>
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Visibility</span><select className="field" {...register('visibility')}><option value="public">Public</option><option value="private">Private</option></select></label>
        <Button isLoading={isSubmitting}>Create</Button>
      </form>
    </div>
  );
}
