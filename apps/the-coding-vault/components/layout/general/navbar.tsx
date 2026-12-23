import { LanguageSwitch } from '@bubbles/ui/components/language';
import { SidebarTrigger } from '@bubbles/ui/shadcn/sidebar';

import { ThemeToggle } from '@/components/ui/theme-toggle';

const Navbar = () => {
  return (
    <nav className="sticky top-2 z-50 flex w-full items-center justify-between rounded-md bg-sidebar px-2 py-4 shadow-md">
      <aside className="flex items-center space-x-4">
        <SidebarTrigger />
      </aside>
      <aside className="flex items-center space-x-4">
        <LanguageSwitch />
        <ThemeToggle />
      </aside>
    </nav>
  );
};

export default Navbar;
