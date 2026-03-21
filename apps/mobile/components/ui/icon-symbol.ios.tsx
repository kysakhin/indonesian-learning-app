import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { SymbolView, SymbolViewProps, SymbolWeight } from 'expo-symbols';
import { ComponentProps } from 'react';
import { OpaqueColorValue, StyleProp, ViewStyle, type TextStyle } from 'react-native';

type IconMapping = Record<string, ComponentProps<typeof MaterialIcons>['name']>;

const MAPPING = {
  'house.fill': 'home',
  'book.fill': 'menu-book',
  'pencil': 'edit',
  'character.book.closed.fill': 'spellcheck',
  'paperplane.fill': 'send',
  'chevron.left.forwardslash.chevron.right': 'code',
  'chevron.right': 'chevron-right',
  'chevron.left': 'chevron-left',
  'speaker.wave.2.fill': 'volume-up',
  'speaker.wave.2': 'volume-up',
  'speaker.wave.3.fill': 'volume-up',
  'checkmark.circle.fill': 'check-circle',
  'xmark.circle.fill': 'cancel',
  'checkmark.seal.fill': 'verified',
} as IconMapping;

function getSymbolName(name: SymbolViewProps['name']): string {
  if (typeof name === 'string') return name;
  return name?.ios ?? name?.android ?? name?.web ?? 'questionmark';
}

export function IconSymbol({
  name,
  size = 24,
  color,
  style,
  weight = 'regular',
}: {
  name: SymbolViewProps['name'];
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<any>;
  weight?: SymbolWeight;
}) {
  const symbolName = getSymbolName(name);

  // Some iOS/runtime combinations can expose SymbolView as undefined.
  if (!SymbolView) {
    return (
      <MaterialIcons
        color={color as string}
        size={size}
        name={MAPPING[symbolName] ?? 'help-outline'}
        style={style as StyleProp<TextStyle>}
      />
    );
  }

  return (
    <SymbolView
      weight={weight}
      tintColor={color as string}
      resizeMode="scaleAspectFit"
      name={name}
      style={[
        {
          width: size,
          height: size,
        },
        style,
      ]}
    />
  );
}
