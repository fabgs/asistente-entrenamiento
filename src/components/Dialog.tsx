import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '@/theme';
import { getBottomInset, onBottomInset } from './layers';
import { AppText, Button, Icon, TextField, useArmed, type IconName } from './ui';

export interface DialogButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
  /**
   * Instead of `onPress`, for what takes seconds and replaces what is on screen (bringing a copy):
   * the dialog stays, with a spinner and `text` and no way out, until `work` ends.
   */
  busy?: { text: string; work: () => Promise<void> };
}

export interface SheetAction {
  text: string;
  icon?: IconName;
  destructive?: boolean;
  onPress: () => void;
}

interface Prompt {
  title: string;
  message?: string;
  value: string;
  placeholder?: string;
  maxLength?: number;
  /** Hides what is typed (a password). */
  secure?: boolean;
  /** The number pad, and a unit inside the field («m»). */
  keyboard?: 'text' | 'number';
  suffix?: string;
  /** Rewrites what is typed as it is typed (the bars of a date). */
  format?: (text: string) => string;
  /** Why the text cannot be accepted, said under the field when confirming; null accepts it. */
  validate?: (text: string) => string | null;
  /** Another way to answer, under the field («Elegir con la rueda»): closes the prompt, which resolves null, and gets what was typed. */
  other?: { text: string; icon?: IconName; onPress: (typed: string) => void };
  confirm: string;
  resolve: (text: string | null) => void;
}

type Request =
  | { kind: 'dialog'; title: string; message?: string; buttons: DialogButton[] }
  | { kind: 'sheet'; title?: string; actions: SheetAction[] }
  | ({ kind: 'prompt' } & Prompt);

let present: ((request: Request | null) => void) | null = null;

/**
 * Same arguments as `Alert.alert`, but drawn with the app's own look by <DialogHost /> (mounted
 * once in the root layout). Only to confirm what cannot be undone. Tapping outside or Back counts as
 * the 'cancel' button.
 */
export function showDialog(title: string, message?: string, buttons: DialogButton[] = [{ text: 'Vale' }]): void {
  present?.({ kind: 'dialog', title, message, buttons });
}

/** The ⋮ menu: occasional and destructive actions, from the bottom. */
export function showActions(actions: SheetAction[], title?: string): void {
  present?.({ kind: 'sheet', title, actions });
}

/**
 * A dialog with one text field (a title, a name), in the top third so the keyboard does not cover
 * it. Resolves with the text, or null if cancelled.
 */
export function showPrompt(
  title: string,
  options: {
    value: string;
    message?: string;
    placeholder?: string;
    maxLength?: number;
    secure?: boolean;
    keyboard?: 'text' | 'number';
    suffix?: string;
    format?: (text: string) => string;
    validate?: (text: string) => string | null;
    other?: Prompt['other'];
    confirm?: string;
  },
): Promise<string | null> {
  return new Promise((resolve) => {
    if (!present) return resolve(null);
    present({ kind: 'prompt', title, confirm: options.confirm ?? 'Guardar', resolve, ...options });
  });
}

let presentBusy: ((text: string | null) => void) | null = null;

/**
 * For what takes seconds right after something that is not a dialog (a file picked, 1.8.9): the
 * card of a `busy` button, over everything and with no way out, until `work` ends. Not a Modal:
 * iOS may refuse to present one while the system's file picker is still closing.
 */
export async function showBusy<T>(text: string, work: () => Promise<T>): Promise<T> {
  presentBusy?.(text);
  try {
    // Two frames for the card to be on screen before work that holds the JavaScript (parsing a GPX).
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return await work();
  } finally {
    presentBusy?.(null);
  }
}

/** Draws `showBusy`; mounted once in the root layout, after the stack, so it covers the header too. */
export function BusyHost() {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    presentBusy = setText;
    return () => {
      presentBusy = null;
    };
  }, []);
  useEffect(() => {
    if (text === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [text]);

  if (text === null) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.backdrop]} accessibilityViewIsModal>
      <View style={[styles.dialog, styles.working]} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.primary} size="large" />
        <AppText variant="rowTitle" style={styles.workingText}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

interface Snack {
  text: string;
  action?: { label: string; onPress: () => void };
  key: number;
}

let presentSnack: ((snack: Snack) => void) | null = null;
let snackKey = 0;

/** A short message at the bottom (4 s, 5 s with an action such as «Deshacer»), above the BottomBar. */
export function showSnackbar(text: string, action?: Snack['action']): void {
  presentSnack?.({ text, action, key: ++snackKey });
}

export function SnackbarHost() {
  const [snack, setSnack] = useState<Snack | null>(null);
  const [barHeight, setBarHeight] = useState(getBottomInset);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    presentSnack = setSnack;
    const off = onBottomInset(setBarHeight);
    return () => {
      presentSnack = null;
      off();
    };
  }, []);
  useEffect(() => {
    if (!snack) return;
    const timer = setTimeout(() => setSnack(null), snack.action ? 5000 : 4000);
    return () => clearTimeout(timer);
  }, [snack]);
  // The action waits 600 ms: the second tap of a double tap on the button below must not undo.
  const armed = useArmed(snack?.key);

  if (!snack) return null;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.snackLayer, { bottom: barHeight > 0 ? barHeight + spacing.md : insets.bottom + spacing.lg }]}>
      <View style={styles.snack} accessibilityLiveRegion="polite">
        <AppText variant="bodySm" style={{ flex: 1 }}>
          {snack.text}
        </AppText>
        {snack.action ? (
          <Pressable
            hitSlop={12}
            disabled={!armed}
            onPress={() => {
              setSnack(null);
              snack.action!.onPress();
            }}>
            <AppText variant="bodySm" weight="700" style={{ color: colors.primary }}>
              {snack.action.label}
            </AppText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function DialogHost() {
  const [request, setRequest] = useState<Request | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  /** What a `busy` button is doing; the dialog cannot be left meanwhile. */
  const [working, setWorking] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    present = (r) => {
      if (r?.kind === 'prompt') setText(r.value);
      setError(null);
      setWorking(null);
      setRequest(r);
    };
    return () => {
      present = null;
    };
  }, []);

  if (!request) return null;

  if (request.kind === 'sheet') {
    const choose = (action?: SheetAction) => {
      setRequest(null);
      action?.onPress();
    };
    return (
      <Modal transparent visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => choose()}>
        <Pressable style={styles.sheetBackdrop} onPress={() => choose()}>
          <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
            {request.title ? (
              <AppText variant="heading" style={styles.sheetTitle}>
                {request.title}
              </AppText>
            ) : null}
            {request.actions.map((a) => (
              <Pressable
                key={a.text}
                onPress={() => choose(a)}
                accessibilityRole="button"
                android_ripple={{ color: colors.pressed }}
                style={styles.action}>
                {a.icon ? <Icon name={a.icon} size={24} color={a.destructive ? colors.danger : colors.text} /> : null}
                <AppText variant="rowTitle" style={a.destructive ? { color: colors.danger } : undefined}>
                  {a.text}
                </AppText>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  if (request.kind === 'prompt') {
    const finish = (value: string | null) => {
      const problem = value === null ? null : (request.validate?.(value) ?? null);
      if (problem) {
        setError(problem);
        return;
      }
      setRequest(null);
      request.resolve(value);
    };
    return (
      <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => finish(null)}>
        <Pressable style={[styles.backdrop, styles.top, { paddingTop: insets.top + spacing.xxl }]} onPress={() => finish(null)}>
          <Pressable style={styles.dialog}>
            <AppText variant="headerTitle">{request.title}</AppText>
            {request.message ? <AppText variant="secondary">{request.message}</AppText> : null}
            <TextField
              value={text}
              onChangeText={(next) => {
                setError(null);
                setText(request.format ? request.format(next) : next);
              }}
              error={error ?? undefined}
              placeholder={request.placeholder}
              maxLength={request.maxLength}
              secure={request.secure}
              keyboard={request.keyboard}
              suffix={request.suffix}
              autoFocus
            />
            {request.other ? (
              <Button
                kind="text"
                icon={request.other.icon}
                title={request.other.text}
                style={{ alignSelf: 'flex-start' }}
                onPress={() => {
                  const { other } = request;
                  setRequest(null);
                  // Before resolving: whoever asked knows by then that the answer comes the other way.
                  other?.onPress(text);
                  request.resolve(null);
                }}
              />
            ) : null}
            <View style={styles.buttons}>
              <Button title={request.confirm} onPress={() => finish(text)} />
              <Button kind="secondary" title="Cancelar" onPress={() => finish(null)} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  }

  const cancel = request.buttons.find((b) => b.style === 'cancel');
  const actions = request.buttons.filter((b) => b.style !== 'cancel');
  // Main action first, the destructive one after it, cancel last.
  const ordered = [
    ...actions.filter((b) => b.style !== 'destructive'),
    ...actions.filter((b) => b.style === 'destructive'),
  ];
  const close = (button?: DialogButton) => {
    if (working !== null) return;
    if (button?.busy) {
      // The same dialog (and the same Modal: iOS does not open one while another closes) until it ends.
      setWorking(button.busy.text);
      void button.busy
        .work()
        .catch(() => undefined)
        .finally(() => {
          setWorking(null);
          setRequest((current) => (current === request ? null : current));
        });
      return;
    }
    setRequest(null);
    button?.onPress?.();
  };

  if (working !== null) {
    return (
      <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
        <View style={styles.backdrop}>
          <View style={[styles.dialog, styles.working]} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.primary} size="large" />
            <AppText variant="rowTitle" style={styles.workingText}>
              {working}
            </AppText>
          </View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={() => close(cancel)}>
      <Pressable style={styles.backdrop} onPress={() => close(cancel)}>
        <Pressable style={styles.dialog}>
          <AppText variant="headerTitle">{request.title}</AppText>
          {request.message ? (
            <AppText variant="bodySm" style={{ color: colors.muted }}>
              {request.message}
            </AppText>
          ) : null}
          <View style={styles.buttons}>
            {ordered.map((b, i) => (
              <Button
                key={b.text}
                title={b.text}
                kind={b.style === 'destructive' ? 'tonalDanger' : i === 0 ? 'primary' : 'secondary'}
                onPress={() => close(b)}
              />
            ))}
            {cancel ? <Button kind="secondary" title={cancel.text} onPress={() => close(cancel)} /> : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'center', padding: spacing.lg },
  top: { justifyContent: 'flex-start' },
  dialog: { backgroundColor: colors.card, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md },
  buttons: { gap: spacing.sm, marginTop: spacing.sm },
  working: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xxl },
  workingText: { textAlign: 'center' },
  sheetBackdrop: { flex: 1, backgroundColor: colors.scrim, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingTop: spacing.sm },
  sheetTitle: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, minHeight: 56, paddingHorizontal: spacing.lg },
  snackLayer: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  snack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
});
