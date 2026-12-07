import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * What the keyboard covers of a scroll that reaches the bottom of the screen, to leave as much room
 * after its content. iOS only: Android shrinks the window, iOS draws the keyboard on top, and the
 * last rows of a list could not be scrolled to (1.8.5). 0 on Android and with the keyboard away.
 *
 * It is room in the content and not `automaticallyAdjustKeyboardInsets` (1.8.5), which also moves
 * the scroll each time the keyboard comes or goes: it sets the position again through `scrollTo`,
 * whose limits do not count the inset of the see-through header (at rest the position is minus its
 * height, out of range for it), and the search field ended under the header or well below it (seen
 * by the user on the iPhone, 1.8.6).
 */
export function useKeyboardSpace(): number {
  const [height, setHeight] = useState(0);
  // The scroll already keeps clear of the home indicator, which the keyboard covers too.
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const shown = Keyboard.addListener('keyboardWillShow', (event) => setHeight(event.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardWillHide', () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return Math.max(0, height - bottom);
}
