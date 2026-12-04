import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { FcGoogle } from 'react-icons/fc';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { notify } from '../components/common/Toast';
import { registerWithEmail, signInWithGoogle } from '../services/authService';

const schema = z.object({
  username: z.string().min(2).max(18).regex(/^[a-z0-9_]+$/, 'Use 2–18 lowercase letters, numbers, or underscores.'),
  email: z.string().email(),
  password: z.string().min(6),
});

export default function Register() {
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });

  async function submit(values) {
    try {
      await registerWithEmail(values);
      navigate('/app/chat/main', { replace: true });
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
      <h1 className="text-2xl font-bold text-white">Create your account</h1>
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Input label="Username" error={errors.username?.message} {...register('username')} />
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Input label="Password" type="password" error={errors.password?.message} {...register('password')} />
        <Button className="w-full" isLoading={isSubmitting}>Register</Button>
      </form>
      <Button variant="secondary" className="mt-3 w-full" onClick={google}><FcGoogle /> Continue with Google</Button>
      <p className="mt-5 text-center text-sm text-slate-400">Already have an account? <Link to="/login" className="text-brand-400">Login</Link></p>
    </div>
  );
}
