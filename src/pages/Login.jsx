import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { FcGoogle } from 'react-icons/fc';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { notify } from '../components/common/Toast';
import { loginWithEmail, signInWithGoogle } from '../services/authService';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  remember: z.boolean().default(true),
});

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema), defaultValues: { remember: true } });
  const banned = location.state?.reason === 'banned';

  async function submit(values) {
    try {
      await loginWithEmail(values);
      navigate(location.state?.from?.pathname || '/app/chat/main', { replace: true });
    } catch (error) {
      notify.error(error.message);
    }
  }

  async function google() {
    try {
      await signInWithGoogle(true);
      navigate('/app/chat/main', { replace: true });
    } catch (error) {
      notify.error(error.message);
    }
  }

  return (
    <div className="glass rounded-3xl p-6">
      <h1 className="text-2xl font-bold text-white">Welcome back</h1>
      {banned ? <p className="mt-2 rounded-xl bg-rose-500/10 p-3 text-sm text-rose-300">This account is banned.</p> : null}
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Input label="Password" type="password" error={errors.password?.message} {...register('password')} />
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-300"><input type="checkbox" {...register('remember')} /> Remember me</label>
          <Link to="/forgot-password" className="text-brand-400">Forgot password?</Link>
        </div>
        <Button className="w-full" isLoading={isSubmitting}>Login</Button>
      </form>
      <Button variant="secondary" className="mt-3 w-full" onClick={google}><FcGoogle /> Continue with Google</Button>
      <p className="mt-5 text-center text-sm text-slate-400">New here? <Link to="/register" className="text-brand-400">Create an account</Link></p>
    </div>
  );
}
