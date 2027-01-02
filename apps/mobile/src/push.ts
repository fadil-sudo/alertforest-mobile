// Push jarak jauh AlertForest: izin hanya saat tombol ditekan pengguna.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import type { UserPlace } from './location';

const FN = 'https://jbreprhampqevtjcnyxg.supabase.co/functions/v1/register-push';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true,
    shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export type PushState = 'aktif' | 'ditolak' | 'tidak-tersedia' | 'gagal';

// Dipanggil HANYA dari tombol "Aktifkan peringatan" yang ditekan pengguna.
export async function aktifkanPush(place: UserPlace): Promise<{ state: PushState; pesan: string }> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('peringatan-api', {
        name: 'Peringatan api', importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250], sound: 'default',
      });
    }
    const izin = await Notifications.requestPermissionsAsync();
    if (!izin.granted) return { state: 'ditolak', pesan: 'Izin notifikasi ditolak. Peringatan jarak jauh belum aktif.' };
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return { state: 'tidak-tersedia', pesan: 'Push jarak jauh butuh development build. Di Expo Go belum bisa.' };
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const res = await fetch(FN, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pushToken: token, platform: Platform.OS, lat: place.lat, lon: place.lon }),
    });
    if (!res.ok) return { state: 'gagal', pesan: 'Token belum tersimpan di server. Coba lagi nanti.' };
    return { state: 'aktif', pesan: 'Peringatan jarak jauh aktif untuk daerahmu.' };
  } catch {
    return { state: 'gagal', pesan: 'Push belum bisa diaktifkan di perangkat ini.' };
  }
}

// Notifikasi critical yang diketuk menyela langsung ke rute titik aman.
export function pasangPenanganPush(bukaRute: () => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const data: any = r.notification.request.content.data;
    if (data?.level === 'critical' || data?.route === '/critical') bukaRute();
  });
  return () => sub.remove();
}
