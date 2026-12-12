'use client';

import { Button } from '@bubbles/ui/shadcn/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@bubbles/ui/shadcn/form';
import { Input } from '@bubbles/ui/shadcn/input';
import { SubmitHandler, useForm } from 'react-hook-form';

import Spinner from '@/components/ui/loading/spinner';
import { IInputs } from '@/types/types';

/** Show a local login error without printing sensitive responses in the browser. */

const LoginForm = () => {
  const form = useForm<IInputs>({
    defaultValues: { username: '', password: '' },
  });
  const {
    control,
    handleSubmit,
    setError,
    formState: { isSubmitting, errors },
  } = form;

  const onSubmit: SubmitHandler<IInputs> = async (data) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok && res.redirected) {
        window.location.assign('/admin/dashboard');
        return;
      }
      setError('root', {
        message:
          res.status === 401
            ? 'Benutzername oder Passwort ist falsch.'
            : 'Anmeldung zurzeit nicht möglich.',
      });
    } catch {
      setError('root', { message: 'Anmeldung zurzeit nicht möglich.' });
    }
  };

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex w-full flex-col gap-4 md:max-w-sm">
        <FormField
          control={control}
          name="username"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-lg">Username</FormLabel>
              <FormControl>
                <Input placeholder="Username" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name="password"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-lg">Passwort</FormLabel>
              <FormControl>
                <Input type="password" placeholder="Passwort" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {errors.root?.message && <p role="alert">{errors.root.message}</p>}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="flex h-12 w-36 items-center justify-center place-self-start font-bold">
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <Spinner />
              <span>Logging in...</span>
            </span>
          ) : (
            'Login'
          )}
        </Button>
      </form>
    </Form>
  );
};

export default LoginForm;
