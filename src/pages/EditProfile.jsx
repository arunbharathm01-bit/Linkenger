import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { notify } from '../components/common/Toast';
import { useAuth } from '../contexts/AuthContext.jsx';
import { updateProfile } from '../services/userService';
import { uploadAvatar, uploadCover } from '../services/storageService';

const schema = z.object({
  displayName: z.string().min(2),
  username: z.string().min(2).regex(/^[a-z0-9_]+$/),
  bio: z.string().max(220),
  country: z.string().max(60),
  theme: z.string(),
});

export default function EditProfile() {
  const { user } = useAuth();
  const [avatar, setAvatar] = useState(null);
  const [cover, setCover] = useState(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: user.displayName,
      username: user.username,
      bio: user.bio,
      country: user.country,
      theme: user.theme || 'dark',
    },
  });
  async function submit(values) {
    try {
      const [photoURL, coverURL] = await Promise.all([
        avatar ? uploadAvatar(user.uid, avatar) : Promise.resolve(undefined),
        cover ? uploadCover(user.uid, cover) : Promise.resolve(undefined),
      ]);
      await updateProfile(user.uid, { ...values, ...(photoURL ? { photoURL } : {}), ...(coverURL ? { coverURL } : {}) });
      notify.success('Profile saved.');
    } catch (error) {
      notify.error(error.message || 'Unable to save the profile.');
    }
  }
  return (
    <div className="glass mx-auto max-w-2xl rounded-3xl p-6">
      <h1 className="text-2xl font-bold text-white">Edit Profile</h1>
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Input label="Avatar" type="file" accept="image/*" onChange={(event) => setAvatar(event.target.files?.[0])} />
        <Input label="Cover image" type="file" accept="image/*" onChange={(event) => setCover(event.target.files?.[0])} />
        <Input label="Display name" error={errors.displayName?.message} {...register('displayName')} />
        <Input label="Username" error={errors.username?.message} {...register('username')} />
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Bio</span><textarea className="field min-h-28" {...register('bio')} /></label>
        <Input label="Country" error={errors.country?.message} {...register('country')} />
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Theme</span><select className="field" {...register('theme')}><option value="dark">Dark</option><option value="midnight">Midnight</option><option value="ocean">Ocean</option></select></label>
        <Button isLoading={isSubmitting}>Save</Button>
      </form>
    </div>
  );
}
