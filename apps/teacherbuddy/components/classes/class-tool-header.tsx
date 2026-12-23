import { Badge } from '@bubbles/ui/shadcn/badge';
import {
  CardDescription,
  CardHeader,
  CardTitle,
} from '@bubbles/ui/shadcn/card';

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
    <CardHeader className="flex flex-col gap-3 px-6 xl:px-8">
      <div className="flex flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-xl font-bold tracking-tight">
            {title}
          </CardTitle>
          <CardDescription className="text-base/relaxed">
            {description}
          </CardDescription>
        </div>
        <Badge
          variant="outline"
          className="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
          style={{
            backgroundColor: `color-mix(in oklch, ${accent} 10%, transparent)`,
            color: accent,
          }}>
          {countLabel}
        </Badge>
      </div>
      <ClassSelector compact />
    </CardHeader>
  );
}
