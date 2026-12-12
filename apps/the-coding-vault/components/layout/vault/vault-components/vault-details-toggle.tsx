import { Card, CardContent } from '@bubbles/ui/shadcn/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';
import { ArrowRight01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';

const VaultDetailsToggle = ({
  text,
  children,
}: {
  text?: string;
  children: React.ReactNode;
}) => {
  return (
    <Collapsible className="group/collapsible">
      <CollapsibleTrigger className="group-data-open/collapsible:text-primary flex cursor-pointer place-items-center text-lg font-semibold transition-colors">
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          strokeWidth={2}
          className="transition-transform motion-reduce:transition-none duration-500 ease-in-out group-data-open/collapsible:rotate-90"
        />
        {text}
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden h-[var(--collapsible-panel-height)] transition-[height] duration-200 ease-out data-starting-style:h-0 data-ending-style:h-0 motion-reduce:transition-none">
        <Card className="opacity-0 transition-opacity motion-reduce:transition-none duration-500 ease-in-out group-data-open/collapsible:opacity-100">
          <CardContent className="text-lg">{children}</CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default VaultDetailsToggle;
