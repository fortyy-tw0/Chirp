import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { Platform, type TextStyle } from 'react-native';

type Face = Pick<TextStyle, 'fontFamily' | 'fontWeight'>;
export type Faces = Record<'regular' | 'semi' | 'bold' | 'heavy', Face>;
/** Apple devices already have San Francisco. Apple does not license it for others, so Android and other browsers get Inter. */
const apple = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform);
export const files: Record<string, number | string> = apple ? {} : { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold };
const face = (fontFamily: string, fontWeight: TextStyle['fontWeight']): Face => (apple ? { fontFamily: 'system-ui, -apple-system', fontWeight } : { fontFamily });
export const font: Faces = { regular: face('Inter_400Regular', '400'), semi: face('Inter_500Medium', '500'), bold: face('Inter_600SemiBold', '600'), heavy: face('Inter_700Bold', '700') };
