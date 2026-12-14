import React from 'react';
import {
  Crosshair,
  Flame,
  Gamepad2,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';

interface GameIconProps {
  iconKey: string;
  className?: string;
}

export const GameIcon: React.FC<GameIconProps> = ({ iconKey, className = 'w-5 h-5' }) => {
  switch (iconKey) {
    case 'flame':
      return <Flame className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'swords':
      return <Swords className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    default:
      return <Gamepad2 className={className} />;
  }
};
