import { collection, limit, onSnapshot, orderBy, query, updateDoc, doc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useRealtimeSubscription } from '../../hooks/useCollection';
import Button from '../../components/common/Button.jsx';

function watchReports(callback) {
  const q = query(collection(db, 'reports'), orderBy('createdAt', 'desc'), limit(80));
  return onSnapshot(q, (snapshot) => callback(snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))));
}

export default function Reports() {
  const { data: reports } = useRealtimeSubscription((setData) => watchReports(setData), []);
  return (
    <div className="glass rounded-3xl p-5">
      <h1 className="text-2xl font-bold text-white">Reports</h1>
      <div className="mt-5 space-y-3">
        {reports.map((report) => (
          <div key={report.id} className="surface rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-semibold text-white">{report.reason || 'Report'}</p><p className="text-sm text-slate-400">{report.details || report.messageId}</p></div>
              <Button variant="secondary" onClick={() => updateDoc(doc(db, 'reports', report.id), { status: 'resolved' })}>Resolve</Button>
            </div>
          </div>
        ))}
        {!reports.length ? <p className="text-slate-400">No reports.</p> : null}
      </div>
    </div>
  );
}
