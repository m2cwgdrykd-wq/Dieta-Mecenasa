import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { Alert } from './alert';

/**
 * Wybór zdjęcia z galerii lub aparatu i skopiowanie go do trwałego katalogu aplikacji
 * (pliki tymczasowe pickera mogą zostać usunięte przez system).
 */
export async function pickPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Brak uprawnień', source === 'camera' ? 'Zezwól na dostęp do aparatu w ustawieniach telefonu.' : 'Zezwól na dostęp do zdjęć w ustawieniach telefonu.');
    return null;
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.7 };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const uri = res.assets[0].uri;
  if (Platform.OS === 'web') return uri;
  try {
    const dir = new Directory(Paths.document, 'photos');
    if (!dir.exists) dir.create({ intermediates: true });
    const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
    const dest = new File(dir, `meal-${Date.now()}.${ext}`);
    new File(uri).copySync(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}

export function deletePhoto(uri: string | null | undefined) {
  if (!uri || Platform.OS === 'web' || !uri.includes('/photos/')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // ignorujemy – plik mógł już nie istnieć
  }
}
