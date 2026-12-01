import { Link } from 'react-router-dom';
import Button from '../components/common/Button.jsx';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="glass max-w-md rounded-3xl p-8 text-center">
        <h1 className="text-5xl font-black text-white">404</h1>
        <p className="mt-3 text-slate-400">That page does not exist.</p>
        <Link to="/app/chat/main"><Button className="mt-6">Go to Main Room</Button></Link>
      </div>
    </div>
  );
}
