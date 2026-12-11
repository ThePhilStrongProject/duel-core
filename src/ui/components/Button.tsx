import type { ButtonHTMLAttributes } from 'react';

type Variant = 'plain' | 'key' | 'inverse' | 'token' | 'row';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

/** Every clickable thing is a real button: hover and focus show inverse video. */
export function Button({ variant = 'plain', className, type = 'button', ...rest }: Props) {
  const classes = ['btn', variant === 'plain' ? '' : `btn--${variant}`, className ?? ''].filter(Boolean).join(' ');
  return <button type={type} className={classes} {...rest} />;
}
