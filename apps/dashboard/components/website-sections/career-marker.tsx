import {
  BriefcaseBusiness,
  GraduationCap,
  HeartHandshake,
  Rocket,
} from 'lucide-react';

const icons = {
  work: BriefcaseBusiness,
  education: GraduationCap,
  startup: Rocket,
  milestone: HeartHandshake,
};

export function CareerMarker({
  kind = 'work',
  current = false,
  className,
}: {
  kind?: keyof typeof icons;
  current?: boolean;
  className?: string;
}) {
  const Icon = icons[kind];
  return (
    <Icon
      aria-hidden
      data-marker={kind}
      className={(className ?? 'size-5') + (current ? ' text-primary' : '')}
    />
  );
}
