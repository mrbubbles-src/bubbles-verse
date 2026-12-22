import { ArrowRight01Icon, HugeiconsIcon } from '@bubbles/ui/lib/hugeicons';
import { Card, CardContent } from '@bubbles/ui/shadcn/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@bubbles/ui/shadcn/collapsible';

const VaultDetailsToggle = ({
  text,
  children,
}: {
  text?: string;
  children: React.ReactNode;
}) => {
  return (
    <Collapsible className="group/collapsible">
      <CollapsibleTrigger className="flex cursor-pointer place-items-center text-lg font-semibold transition-colors group-data-open/collapsible:text-primary">
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          strokeWidth={2}
          className="transition-transform duration-500 ease-in-out group-data-open/collapsible:rotate-90 motion-reduce:transition-none"
        />
        {text}
      </CollapsibleTrigger>
      <CollapsibleContent className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        <Card className="opacity-0 transition-opacity duration-500 ease-in-out group-data-open/collapsible:opacity-100 motion-reduce:transition-none">
          <CardContent className="text-lg">{children}</CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
};

export default VaultDetailsToggle;
