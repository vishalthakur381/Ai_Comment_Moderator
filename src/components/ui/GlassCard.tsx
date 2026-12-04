import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { EASE_LUXE } from '../../utils/motion';

interface GlassCardProps {
  children: ReactNode;
  variant?: 'primary' | 'elevated';
  interactive?: boolean;
  className?: string;
}

export function GlassCard({
  children,
  variant = 'primary',
  interactive = false,
  className = '',
}: GlassCardProps) {
  const variantClass = variant === 'elevated' ? 'glass-elevated' : 'glass-card';

  if (interactive) {
    return (
      <motion.div
        whileHover={{
          y: -2,
          boxShadow:
            'inset 0 1px 0 0 rgba(255, 255, 255, 0.95), 0 16px 44px rgba(120, 100, 80, 0.12)',
          borderColor: 'rgba(180, 168, 155, 0.72)',
        }}
        transition={{ duration: 0.22, ease: EASE_LUXE }}
        className={`${variantClass} rounded-2xl transition-colors ${className}`}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div className={`${variantClass} rounded-2xl ${className}`}>
      {children}
    </div>
  );
}

interface StatusBadgeProps {
  variant: 'safe' | 'review' | 'toxic';
  children: ReactNode;
  className?: string;
}

export function StatusBadge({
  variant,
  children,
  className = '',
}: StatusBadgeProps) {
  const badgeClass =
    variant === 'safe'
      ? 'badge-safe'
      : variant === 'review'
        ? 'badge-review'
        : 'badge-toxic';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-tight ${badgeClass} ${className}`}
    >
      {children}
    </span>
  );
}
