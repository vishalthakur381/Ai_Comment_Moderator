import { motion } from 'framer-motion';

export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Warm Amber Gold Orb (#FDE68A at 25% opacity) */}
      <motion.div
        animate={{
          x: [0, 18, -10, 0],
          y: [0, -20, 12, 0],
          scale: [1, 1.05, 0.98, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -top-28 -left-24 h-[520px] w-[520px] rounded-full blur-[110px]"
        style={{ backgroundColor: 'rgba(253, 230, 138, 0.25)' }}
      />

      {/* Soft Indigo Orb (#E0E7FF at 30% opacity) */}
      <motion.div
        animate={{
          x: [0, -20, 12, 0],
          y: [0, 18, -14, 0],
          scale: [1, 0.97, 1.05, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-[14%] -right-24 h-[560px] w-[560px] rounded-full blur-[120px]"
        style={{ backgroundColor: 'rgba(224, 231, 255, 0.30)' }}
      />

      {/* Secondary Warm Amber Orb lower-left */}
      <motion.div
        animate={{
          x: [0, -14, 16, 0],
          y: [0, 14, -18, 0],
          scale: [1, 1.04, 0.98, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute bottom-[12%] left-[10%] h-[420px] w-[420px] rounded-full blur-[115px]"
        style={{ backgroundColor: 'rgba(253, 230, 138, 0.25)' }}
      />

      {/* Secondary Soft Indigo Orb bottom-right */}
      <motion.div
        animate={{
          x: [0, 16, -14, 0],
          y: [0, -16, 14, 0],
          scale: [1, 0.98, 1.04, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -bottom-24 right-[14%] h-[460px] w-[460px] rounded-full blur-[120px]"
        style={{ backgroundColor: 'rgba(224, 231, 255, 0.30)' }}
      />
    </div>
  );
}
