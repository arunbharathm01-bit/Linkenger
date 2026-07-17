import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import Button from '../components/common/Button.jsx';
import Input from '../components/common/Input.jsx';
import { notify } from '../components/common/Toast';
import { resetPassword } from '../services/authService';

const schema = z.object({ email: z.string().email() });

export default function ForgotPassword() {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) });
  async function submit({ email }) {
    await resetPassword(email);
    notify.success('Password reset email sent.');
  }
  return (
    <div className="glass rounded-3xl p-6">
      <h1 className="text-2xl font-bold text-white">Reset password</h1>
      <form onSubmit={handleSubmit(submit)} className="mt-6 space-y-4">
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Button className="w-full" isLoading={isSubmitting}>Send reset link</Button>
      </form>
      <Link to="/login" className="mt-5 block text-center text-sm text-brand-400">Back to login</Link>
    </div>
  );
}
