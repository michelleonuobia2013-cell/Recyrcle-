import React, { useEffect, useState } from 'react';
import { RecyrcleLogo } from './RecyrcleLogo';

interface LoadingScreenProps {
  onComplete: () => void;
}

const STAGES = [
  'Surveying the 1945 estate blueprints...',
  'Generating masonry, oak & mirror surfaces...',
  'Calibrating spatial audio & stair acoustics...',
  'Awakening the household schedules...',
  'Unsealing Door 316...',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    let current = 1;
    const interval = window.setInterval(() => {
      current += Math.floor(4 + Math.random() * 9);
      if (current >= 100) {
        setProgress(100);
        window.clearInterval(interval);
        window.setTimeout(onComplete, 260);
      } else {
        setProgress(current);
      }
    }, 65);
    return () => window.clearInterval(interval);
  }, [onComplete]);

  const stageIndex = Math.min(STAGES.length - 1, Math.floor((progress / 100) * STAGES.length));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0e0d] text-[#e6e1d6] px-6"
      data-testid="loading-screen"
    >
      <div className="film-grain fixed inset-0" />
      <div className="relative z-10 flex flex-col items-center max-w-md w-full text-center">
        <div className="animate-candle-flicker mb-10">
          <RecyrcleLogo />
        </div>

        <div className="w-full border border-[#e6e1d6]/15 bg-[#121716] p-1">
          <div
            className="h-1.5 bg-[#8c1d1d] transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-4 flex items-center justify-between w-full text-xs text-[#9aa09b]">
          <span>{STAGES[stageIndex]}</span>
          <span className="font-mono-tabular text-[#e6e1d6]">{progress}%</span>
        </div>
      </div>
    </div>
  );
};
