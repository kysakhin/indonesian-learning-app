import { 
  Home, 
  BookOpen, 
  Pencil, 
  BookMarked, 
  Send, 
  Code, 
  ChevronRight, 
  ChevronLeft, 
  Volume2, 
  LayoutGrid, 
  BookText, 
  BadgeCheck, 
  CircleCheck, 
  User, 
  Flame,
  CircleX,
  ArrowRight,
  Star,
  Trophy,
  type LucideIcon, 
  ClipboardPen
} from 'lucide-react-native';
import { StyleProp, ViewStyle } from 'react-native';

const MAPPING: Record<string, LucideIcon> = {
  'house.fill': Home,
  'book.fill': BookOpen,
  'pencil': Pencil,
  'character.book.closed.fill': BookMarked,
  'paperplane.fill': Send,
  'chevron.left.forwardslash.chevron.right': Code,
  'chevron.right': ChevronRight,
  'chevron.left': ChevronLeft,
  'speaker.wave.2.fill': Volume2,
  'speaker.wave.2': Volume2,
  'speaker.wave.3.fill': Volume2,
  'square.grid.2x2.fill': LayoutGrid,
  'text.book.closed.fill': BookText,
  'checkmark.seal.fill': BadgeCheck,
  'checkmark.circle.fill': CircleCheck,
  'person.fill': User,
  'questionmark.circle.fill': ClipboardPen,
  'flame.fill': Flame,
  'xmark.circle.fill': CircleX,
  'arrow.right': ArrowRight,
  'star.fill': Star,
  'trophy.fill': Trophy,
};

export type IconSymbolName = keyof typeof MAPPING;

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName | string;
  size?: number;
  color: string;
  style?: StyleProp<ViewStyle>;
}) {
  const IconComponent = MAPPING[name];
  if (!IconComponent) {
    console.warn(`Icon ${name} not found in MAPPING`);
    return null;
  }
  return <IconComponent color={color} size={size} style={style} />;
}
