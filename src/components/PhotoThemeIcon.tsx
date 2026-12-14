import React from 'react';
import {
  Activity,
  Baby,
  Bath,
  Camera,
  Droplets,
  Milk,
  Moon,
  Pill,
  Star,
  Thermometer,
  Utensils,
} from 'lucide-react';
import { PhotoThemeKey } from '../utils/photoEntries';

export const PhotoThemeIcon: React.FC<{ themeKey: PhotoThemeKey; className?: string }> = ({
  themeKey,
  className = 'w-3.5 h-3.5',
}) => {
  switch (themeKey) {
    case 'milk':
      return <Milk className={className} />;
    case 'bath':
      return <Bath className={className} />;
    case 'sleep':
      return <Moon className={className} />;
    case 'solid':
      return <Utensils className={className} />;
    case 'milestone':
      return <Star className={className} />;
    case 'diaper':
      return <Baby className={className} />;
    case 'temperature':
      return <Thermometer className={className} />;
    case 'medicine':
      return <Pill className={className} />;
    case 'symptom':
      return <Activity className={className} />;
    case 'pump':
      return <Droplets className={className} />;
    case 'photo':
    default:
      return <Camera className={className} />;
  }
};
