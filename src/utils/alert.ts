import { Alert as RNAlert, Platform, type AlertButton } from 'react-native';

/**
 * Alert działający także w przeglądarce (w react-native-web Alert.alert nic nie robi).
 * Na telefonie: natywne okno. W przeglądarce: kolejne pytania window.confirm –
 * najpierw opcje bezpieczne, potem „niszczące”; odmowa wszystkich = Anuluj.
 */
function alert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    RNAlert.alert(title, message, buttons);
    return;
  }
  const text = message ? `${title}\n\n${message}` : title;
  const actions = (buttons ?? []).filter((b) => b.style !== 'cancel');
  if (actions.length === 0) {
    window.alert(text);
    (buttons ?? [])[0]?.onPress?.();
    return;
  }
  if (actions.length === 1) {
    if (window.confirm(`${text}\n\n→ ${actions[0].text}?`)) actions[0].onPress?.();
    return;
  }
  const ordered = [...actions.filter((b) => b.style !== 'destructive'), ...actions.filter((b) => b.style === 'destructive')];
  for (const b of ordered) {
    if (window.confirm(`${text}\n\n→ ${b.text}?  (OK = tak, Anuluj = inne opcje)`)) {
      b.onPress?.();
      return;
    }
  }
}

export const Alert = { alert };
