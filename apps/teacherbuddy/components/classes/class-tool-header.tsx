import { Badge } from '@bubbles/ui/shadcn/badge';
import { CardHeader } from '@bubbles/ui/shadcn/card';

import ClassSelector from '@/components/classes/class-selector';

type ClassToolHeaderProps = {
  title: string;
  description: string;
  countLabel: string;
  accent: 'var(--chart-2)' | 'var(--chart-4)';
};

/** Show the tool's current participant count alongside the class it acts on. */
export function ClassToolHeader({
  title,
  description,
  countLabel,
  accent,
}: ClassToolHeaderProps) {
  return (
    <CardHeader className="flex flex-wrap items-end justify-between gap-3">
      <h1 className="sr-only">{title}</h1>
      <p className="sr-only">{description}</p>
      <ClassSelector compact />
      <Badge
        variant="secondary"
        className="mb-1.5 px-2 py-1 text-sm font-medium"
        style={{
          backgroundColor: `color-mix(in oklch, ${accent} 10%, transparent)`,
          color: `color-mix(in oklch, ${accent} 52%, var(--foreground))`,
        }}>
        {countLabel}
      </Badge>
    </CardHeader>
  );
}
