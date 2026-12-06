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
  username: z.string().min(2).max(18).regex(/^[a-z0-9_]+$/, 'Use 2–18 lowercase letters, numbers, or underscores.'),
  bio: z.string().max(220),
  country: z.string().max(60),
  theme: z.string(),
});

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/*';

function acceptImage(file, label) {
  if (!file) return null;
  if (!file.type?.startsWith('image/')) {
    notify.error(`${label} must be an image file.`);
    return null;
  }
  return file;
}

export default function EditProfile() {
  const { user } = useAuth();
  const [avatar, setAvatar] = useState(null);
  const [cover, setCover] = useState(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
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
        <Input label="Avatar" type="file" accept={IMAGE_ACCEPT} onChange={(event) => setAvatar(acceptImage(event.target.files?.[0], 'Avatar'))} />
        <Input label="Cover image" type="file" accept={IMAGE_ACCEPT} onChange={(event) => setCover(acceptImage(event.target.files?.[0], 'Cover image'))} />
        <Input label="Username" error={errors.username?.message} {...register('username')} />
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Bio</span><textarea className="field min-h-28" {...register('bio')} /></label>
        <Input label="Country" error={errors.country?.message} {...register('country')} />
        <label className="block space-y-2"><span className="text-sm font-medium text-slate-300">Theme</span><select className="field" {...register('theme')}><option value="dark">Dark</option><option value="midnight">Midnight</option><option value="ocean">Ocean</option></select></label>
        <Button isLoading={isSubmitting}>Save</Button>
      </form>
    </div>
  );
}
