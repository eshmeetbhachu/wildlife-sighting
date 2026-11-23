const sizes = {
  sm: 'size-7 text-xs',
  lg: 'size-16 text-2xl',
};

// a circle with the first letter of the username until profile photos exist
export function Avatar({ username, size = 'sm' }: { username: string; size?: keyof typeof sizes }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent uppercase ${sizes[size]}`}
    >
      {username[0]}
    </span>
  );
}
