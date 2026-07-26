import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/common/Button.jsx';
import SearchBar from '../components/common/SearchBar.jsx';
import { notify } from '../components/common/Toast';
import UserCard from '../components/users/UserCard.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { findOrCreatePrivateChat } from '../services/chatService';
import { acceptFriendRequest, sendFriendRequest, updateFriendRequest, watchFriendRequests } from '../services/notificationService';
import { fetchUsersByIds, searchUsers, unblockUser } from '../services/userService';

export default function Friends() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [requests, setRequests] = useState([]);
  const [friends, setFriends] = useState([]);
  const [blocked, setBlocked] = useState([]);
  const debounced = useDebouncedValue(term);

  useEffect(() => watchFriendRequests(user.uid, setRequests), [user.uid]);
  useEffect(() => {
    searchUsers(debounced).then((items) => setResults(items.filter((item) => item.uid !== user.uid)));
  }, [debounced, user.uid]);
  useEffect(() => {
    fetchUsersByIds(user?.friends).then(setFriends);
  }, [user?.friends]);
  useEffect(() => {
    fetchUsersByIds(user?.blocked).then(setBlocked);
  }, [user?.blocked]);

  async function addFriend(target) {
    await sendFriendRequest(user, target.uid);
    notify.success('Friend request sent.');
  }

  async function messageUser(target) {
    const chatId = await findOrCreatePrivateChat(user, target);
    navigate(`/app/private/${chatId}`);
  }

  async function handleUnblock(target) {
    await unblockUser(user.uid, target.uid);
    notify.success('User unblocked.');
  }

  const friendIds = new Set(user?.friends || []);

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
      <section className="glass rounded-3xl p-5">
        <h1 className="text-2xl font-bold text-white">Friends</h1>
        <p className="mt-1 text-sm text-slate-400">{friends.length} connected</p>
        <div className="mt-4 grid gap-3">
          {friends.length ? friends.map((friend) => (
            <UserCard
              key={friend.uid}
              user={friend}
              actionLabel="Message"
              onAction={messageUser}
            />
          )) : <p className="text-slate-400">No friends yet. Search for people to connect with.</p>}
        </div>
        <h2 className="mt-8 font-bold text-white">Blocked Users</h2>
        <div className="mt-3 grid gap-3">
          {blocked.length ? blocked.map((blockedUser) => (
            <UserCard
              key={blockedUser.uid}
              user={blockedUser}
              actionLabel="Unblock"
              onAction={handleUnblock}
            />
          )) : <p className="text-sm text-slate-500">No blocked users.</p>}
        </div>
      </section>
      <aside className="space-y-5">
        <section className="glass rounded-3xl p-5">
          <h2 className="font-bold text-white">Pending Requests</h2>
          <div className="mt-3 space-y-2">
            {requests.length ? requests.map((request) => (
              <div key={request.id} className="surface rounded-2xl p-3">
                <p className="text-sm text-slate-200">{request.fromName}</p>
                <div className="mt-2 flex gap-2">
                  <Button onClick={() => acceptFriendRequest(request)}>Accept</Button>
                  <Button variant="ghost" onClick={() => updateFriendRequest(request.id, 'rejected')}>Reject</Button>
                </div>
              </div>
            )) : <p className="text-sm text-slate-500">No pending requests.</p>}
          </div>
        </section>
        <section className="glass rounded-3xl p-5">
          <h2 className="font-bold text-white">Search Users</h2>
          <div className="mt-3"><SearchBar value={term} onChange={setTerm} placeholder="Find people" /></div>
          <div className="mt-3 space-y-2">
            {results.map((item) => (
              <UserCard
                key={item.uid}
                user={item}
                actionLabel={friendIds.has(item.uid) ? 'Message' : 'Add'}
                onAction={friendIds.has(item.uid) ? messageUser : addFriend}
              />
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
