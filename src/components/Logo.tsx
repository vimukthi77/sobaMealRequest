import React from 'react';

interface LogoProps extends React.SVGProps<SVGSVGElement> {}

export default function Logo({ className = '', ...props }: LogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <style>{`
        .chopsticks-container {
          animation: bobChopsticks 2.5s ease-in-out infinite;
          transform-origin: 75px 42px;
        }
        
        .steam {
          animation: riseSteam 3s ease-in-out infinite;
          transform-origin: 50% 50%;
        }
        
        .steam-1 {
          animation-delay: 0s;
        }
        
        .steam-2 {
          animation-delay: 1s;
        }
        
        .steam-3 {
          animation-delay: 2s;
        }
        
        .noodle-strand {
          transition: stroke 0.3s;
        }
        
        svg:hover .noodle-strand {
          stroke: #E9C46A;
        }
        
        @keyframes bobChopsticks {
          0%, 100% {
            transform: translateY(0) rotate(0deg);
          }
          50% {
            transform: translateY(-5px) rotate(-1.5deg);
          }
        }
        
        @keyframes riseSteam {
          0% {
            stroke-dasharray: 0 40;
            stroke-dashoffset: 0;
            opacity: 0;
            transform: translateY(4px) scaleX(0.9);
          }
          30% {
            opacity: 0.7;
            stroke-dasharray: 15 40;
          }
          100% {
            stroke-dasharray: 30 40;
            stroke-dashoffset: -35;
            opacity: 0;
            transform: translateY(-14px) scaleX(1.1);
          }
        }
      `}</style>

      {/* Steam lines rising up */}
      <path className="steam steam-1" d="M 42,55 Q 38,42 44,28" stroke="var(--accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path className="steam steam-2" d="M 58,55 Q 54,42 60,28" stroke="var(--accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path className="steam steam-3" d="M 74,55 Q 70,42 76,28" stroke="var(--accent)" strokeWidth="2.5" fill="none" strokeLinecap="round" />

      {/* Noodles looping inside the bowl */}
      <path className="noodle-strand" d="M 32,75 C 40,55 52,55 60,75" stroke="#E9C46A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path className="noodle-strand" d="M 45,75 C 55,50 68,50 78,75" stroke="#E9C46A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path className="noodle-strand" d="M 58,75 C 68,55 82,55 90,75" stroke="#E9C46A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path className="noodle-strand" d="M 28,75 C 38,62 82,62 92,75" stroke="#F4A261" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.95" />

      {/* Chopsticks and Lifted Noodles Group */}
      <g className="chopsticks-container">
        {/* Chopstick 1 */}
        <line x1="102" y1="20" x2="45" y2="70" stroke="var(--primary)" strokeWidth="4.5" strokeLinecap="round" />
        {/* Chopstick 2 */}
        <line x1="94" y1="14" x2="48" y2="76" stroke="var(--primary)" strokeWidth="4.5" strokeLinecap="round" />
        
        {/* Hanging/lifted noodle loops */}
        <path d="M 53,68 C 45,78 40,78 45,86 C 50,92 56,92 53,68" stroke="#E9C46A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M 49,72 C 38,82 34,82 39,90 C 44,96 50,96 49,72" stroke="#F4A261" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>

      {/* The Bowl Body (Burnt Orange with Dark rim) */}
      {/* Bowl Base */}
      <path d="M 46,98 L 74,98 L 71,104 L 49,104 Z" fill="var(--primary)" />
      
      {/* Bowl Bowl */}
      <path d="M 25,75 C 25,102 95,102 95,75 Z" fill="var(--accent)" />
      
      {/* Bowl Rim Stripe */}
      <path d="M 22,72 L 98,72 A 3,3 0 0 1 98,78 L 22,78 A 3,3 0 0 1 22,72 Z" fill="var(--primary)" />
    </svg>
  );
}
