import React from 'react';

export default function AmbientCanvas() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          'linear-gradient(135deg, #EADBC8 0%, #F4EFE6 42%, #D7E5DC 78%, #B8D0C4 100%)',
      }}
    >
      {/* Ultra-fine architectural grid overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(6, 78, 59, 0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(6, 78, 59, 0.03) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Slow-drifting radial ambient light orbs */}
      <div
        className="ambient-orb ambient-orb-1 absolute -top-28 -left-24 h-[480px] w-[480px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(247, 214, 170, 0.55) 0%, rgba(247, 214, 170, 0) 70%)',
        }}
      />
      <div
        className="ambient-orb ambient-orb-2 absolute top-1/4 -right-24 h-[520px] w-[520px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(167, 215, 192, 0.52) 0%, rgba(167, 215, 192, 0) 70%)',
        }}
      />
      <div
        className="ambient-orb ambient-orb-3 absolute -bottom-32 left-1/3 h-[540px] w-[540px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 245, 224, 0.6) 0%, rgba(255, 245, 224, 0) 70%)',
        }}
      />
    </div>
  );
}
