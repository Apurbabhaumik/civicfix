export default function Button({ children, isLoading, variant = 'primary', className = '', ...props }) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-semibold text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60';

  const variants = {
    primary: 'bg-ink text-paper hover:bg-ink-soft',
    amber: 'bg-amber text-ink hover:bg-amber/90',
    outline: 'border border-ink text-ink hover:bg-ink hover:text-paper',
    ghost: 'text-ink-soft hover:text-ink underline underline-offset-4',
  };

  return (
    <button className={`${base} ${variants[variant]} ${className}`} disabled={isLoading || props.disabled} {...props}>
      {isLoading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
