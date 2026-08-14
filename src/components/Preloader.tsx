import React from 'react';

interface PreloaderProps {
  text?: string;
}

export default function Preloader({ text = 'Preparing your dashboard...' }: PreloaderProps) {
  return (
    <div className="preloader-overlay">
      <div className="preloader-spinner">
        {/* Glowing Spinner Rings */}
        <div className="spinner-ring"></div>
        <div className="spinner-ring-inner"></div>

        {/* Spaghetti Plate SVG */}
        <div className="animated-spaghetti-plate">
          <svg viewBox="0 0 64 64" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Steam lines */}
            <path
              className="spaghetti-steam"
              d="M26 12 Q28 6 30 12 T34 12"
              stroke="#D4A373"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              className="spaghetti-steam"
              d="M32 10 Q34 4 36 10 T40 10"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              className="spaghetti-steam"
              d="M20 14 Q22 8 24 14 T28 14"
              stroke="#FFFFFF"
              strokeWidth="1.5"
              strokeLinecap="round"
            />

            {/* Plate Base */}
            <ellipse cx="32" cy="46" rx="24" ry="8" fill="#E5E7EB" />
            <ellipse cx="32" cy="44" rx="20" ry="6" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth="1" />
            <ellipse cx="32" cy="44" rx="16" ry="4.5" fill="#F3F4F6" />

            {/* Spaghetti Nest (overlapping curves) */}
            <path
              d="M20 42 C20 34, 44 34, 44 42 C44 46, 20 46, 20 42 Z"
              stroke="#FCD34D"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M22 43 C22 36, 42 36, 42 43 C42 45, 22 45, 22 43 Z"
              stroke="#F59E0B"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M24 41 C24 38, 40 38, 40 41 Z"
              stroke="#D4A373"
              strokeWidth="3"
              fill="none"
            />

            {/* Red Sauce Block */}
            <path
              d="M28 39 C28 36, 36 36, 36 39 C36 41, 28 41, 28 39 Z"
              fill="#EF4444"
            />
            
            {/* Basil Leaf */}
            <path
              d="M30 36 C28 35, 29 33, 31 34 C33 35, 32 37, 30 36 Z"
              fill="#10B981"
            />
          </svg>
        </div>
      </div>
      
      {/* Pulsing Loading Text */}
      <div className="preloader-text">{text}</div>
    </div>
  );
}
