'use client';

import { DropdownMenuItem } from '@bubbles/ui/shadcn/dropdown-menu';
import { toast } from 'sonner';

/** Leave the current page only after the logout endpoint has cleared the session. */
async function signOut() {
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      redirect: 'error',
    });
    if (response.ok) {
      window.location.replace('/');
      return;
    }
  } catch {
    // Stay on the current page when the server could not confirm the logout.
  }
  toast.error('Abmeldung zurzeit nicht möglich.');
}

/** Render a keyboard-accessible sign-out action inside either Vault user menu. */
export function LogoutButton() {
  return (
    <DropdownMenuItem variant="destructive" onClick={signOut}>
      Logout
    </DropdownMenuItem>
  );
}
