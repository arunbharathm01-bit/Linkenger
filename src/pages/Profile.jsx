import { useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Avatar from '../components/common/Avatar.jsx';
import Badge from '../components/common/Badge.jsx';
import Button from '../components/common/Button.jsx';
import EditProfileModal from '../components/profile/EditProfileModal.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { presenceStatus } from '../lib/presence';
import { watchPublicUser } from '../services/userService';

export default function Profile() {
  const { uid } = useParams();
  const { user } = useAuth();
  const [profile, setProfile] = useState(user);
  const [editOpen, setEditOpen] = useState(false);
  const targetUid = uid || user?.uid;

  useEffect(() => {
    if (!uid) {
      setProfile(user);
      return undefined;
    }
    return watchPublicUser(targetUid, setProfile);
  }, [targetUid, uid, user]);

  return (
    <div className="glass rounded-3xl p-6">
      <div className="h-48 rounded-3xl bg-gradient-to-r from-brand-500/40 to-teal-400/20" style={profile?.coverURL ? { backgroundImage: `url(${profile.coverURL})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined} />
      <div className="-mt-10 flex flex-wrap items-end justify-between gap-3 px-4">
        <div className="flex items-end gap-4">
          <Avatar src={profile?.photoURL} name={profile?.username || profile?.displayName} size="lg" status={presenceStatus(profile)} />
          <div className="pb-2">
            <h1 className="text-3xl font-black text-white">{profile?.username || profile?.displayName}</h1>
            <p className="text-slate-400">{profile?.country || 'Earth'}</p>
          </div>
        </div>
        {targetUid === user.uid ? <Button onClick={() => setEditOpen(true)}>Edit Profile</Button> : null}
      </div>
      <p className="mt-4 max-w-3xl text-slate-300">{profile?.bio}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge>{profile?.role}</Badge>
        <Badge tone={presenceStatus(profile) === 'online' ? 'green' : presenceStatus(profile) === 'offline' ? 'slate' : 'amber'}>{presenceStatus(profile)}</Badge>
        <Badge tone="slate">{profile?.friends?.length ?? '—'} friends</Badge>
        <Badge tone="slate">{profile?.rooms?.length ?? '—'} rooms</Badge>
      </div>
      <EditProfileModal open={editOpen} user={user} onClose={() => setEditOpen(false)} />
    </div>
  );
}
