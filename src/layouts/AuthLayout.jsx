import { Link, Outlet } from 'react-router-dom';

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500 font-black text-white">C</span>
          <span className="text-2xl font-black text-white">Chatsite</span>
        </Link>
        <Outlet />
      </div>
    </div>
  );
}
