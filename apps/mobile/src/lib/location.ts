import * as Location from 'expo-location';

/** Lấy vị trí hiện tại (web dùng định vị của trình duyệt). Trả về null nếu người dùng từ chối. */
export async function getCurrentCoords(): Promise<{ lat: number; lng: number } | null> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return {
    lat: Math.round(pos.coords.latitude * 1e6) / 1e6,
    lng: Math.round(pos.coords.longitude * 1e6) / 1e6,
  };
}
