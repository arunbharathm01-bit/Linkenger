import { useEffect, useState } from 'react';
import Button from '../components/common/Button.jsx';
import SearchBar from '../components/common/SearchBar.jsx';
import { notify } from '../components/common/Toast';
import UserCard from '../components/users/UserCard.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { acceptFriendRequest, sendFriendRequest, updateFriendRequest, watchFriendRequests } from '../services/notificationService';
import { searchUsers } from '../services/userService';

export default function Friends() {
  const { user } = useAuth();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState([]);
  const [requests, setRequests] = useState([]);
  const debounced = useDebouncedValue(term);

  useEffect(() => watchFriendRequests(user.uid, setRequests), [user.uid]);
  useEffect(() => {
    searchUsers(debounced).then((items) => setResults(items.filter((item) => item.uid !== user.uid)));
  }, [debounced, user.uid]);

  async function addFriend(target) {
    await sendFriendRequest(user, target.uid);
    notify.success('Friend request sent.');
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_0.8fr]">
      <section className="glass rounded-3xl p-5">
        <h1 className="text-2xl font-bold text-white">Friends</h1>
        <div className="mt-4 grid gap-3">
          {(user.friends || []).length ? user.friends.map((friendUid) => <div key={friendUid} className="surface rounded-2xl p-3 text-slate-300">{friendUid}</div>) : <p className="text-slate-400">No friends yet.</p>}
        </div>
        <h2 className="mt-8 font-bold text-white">Blocked Users</h2>
        <div className="mt-3 grid gap-3">{(user.blocked || []).map((blockedUid) => <div key={blockedUid} className="surface rounded-2xl p-3 text-slate-300">{blockedUid}</div>)}</div>
      </section>
      <aside className="space-y-5">
        <section className="glass rounded-3xl p-5">
          <h2 className="font-bold text-white">Pending Requests</h2>
          <div className="mt-3 space-y-2">
            {requests.map((request) => (
              <div key={request.id} className="surface rounded-2xl p-3">
                <p className="text-sm text-slate-200">{request.fromName}</p>
                <div className="mt-2 flex gap-2">
                  <Button onClick={() => acceptFriendRequest(request)}>Accept</Button>
                  <Button variant="ghost" onClick={() => updateFriendRequest(request.id, 'rejected')}>Reject</Button>
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="glass rounded-3xl p-5">
          <h2 className="font-bold text-white">Search Users</h2>
          <div className="mt-3"><SearchBar value={term} onChange={setTerm} placeholder="Find people" /></div>
          <div className="mt-3 space-y-2">
            {results.map((item) => <UserCard key={item.uid} user={item} actionLabel="Add" onAction={addFriend} />)}
          </div>
        </section>
      </aside>
    </div>
  );
}
