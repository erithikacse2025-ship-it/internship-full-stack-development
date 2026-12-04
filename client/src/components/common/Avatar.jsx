import { getInitials } from '../../utils/formatters';

const SIZE_CLASSES = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-20 w-20 text-xl',
};

const BG_PALETTE = [
  'bg-blue-600',
  'bg-indigo-600',
  'bg-slate-700',
  'bg-sky-600',
  'bg-cyan-700',
  'bg-navy-800 bg-slate-800',
];

function getColorClass(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return BG_PALETTE[Math.abs(hash) % BG_PALETTE.length];
}

export default function Avatar({ user, name, src, size = 'md', className = '' }) {
  const displayName = user?.name || name || 'User';
  const avatarSrc = user?.avatar || src;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (avatarSrc) {
    return (
      <img
        src={avatarSrc}
        alt={displayName}
        className={`${sizeClass} rounded-full object-cover ring-2 ring-white shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      title={displayName}
      className={`${sizeClass} ${getColorClass(
        displayName
      )} rounded-full flex items-center justify-center font-semibold text-white ring-2 ring-white shrink-0 select-none ${className}`}
    >
      {getInitials(displayName)}
    </div>
  );
}
