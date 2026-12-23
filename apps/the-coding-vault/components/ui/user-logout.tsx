'use client';

import { DropdownMenuItem } from '@bubbles/ui/shadcn/dropdown-menu';
import { toast } from 'sonner';

import { useCopy } from '@/i18n/client';

/** Leave the current page only after the logout endpoint has cleared the session. */
async function signOut(home: string, failure: string) {
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      redirect: 'error',
    });
    if (response.ok) {
      window.location.replace(home);
      return;
    }
  } catch {
    // Stay on the current page when the server could not confirm the logout.
  }
  toast.error(failure);
}

/** Render a keyboard-accessible sign-out action inside either Vault user menu. */
export function LogoutButton() {
  const { t, href } = useCopy();

  return (
    <DropdownMenuItem
      variant="destructive"
      onClick={() => signOut(href(), t('Abmeldung zurzeit nicht möglich.'))}>
      {t('Abmelden')}
    </DropdownMenuItem>
  );
}
