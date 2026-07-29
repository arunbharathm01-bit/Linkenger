import { Link, Outlet } from 'react-router-dom';
import BrandLogo from '../components/common/BrandLogo.jsx';

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex justify-center"><BrandLogo /></Link>
        <Outlet />
      </div>
    </div>
  );
}
