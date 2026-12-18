import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { Radius } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { buildMapHtml, MAP_MESSAGE_PREFIX, type MapProps } from '@/lib/map-html';

/** Bản đồ OpenStreetMap trên Android/iOS (WebView). Bản web: osm-map.web.tsx */
export function OsmMap(props: MapProps) {
  const theme = useTheme();
  const { markers, user, zoom, onSelect, height = 320 } = props;
  const html = useMemo(() => buildMapHtml({ markers, user, zoom }), [markers, user, zoom]);

  return (
    <View style={[styles.box, { height, borderColor: theme.border }]}>
      <WebView
        originWhitelist={['*']}
        source={{ html }}
        style={styles.web}
        nestedScrollEnabled
        onMessage={(e) => {
          const msg = e.nativeEvent.data;
          if (msg.startsWith(MAP_MESSAGE_PREFIX)) onSelect?.(msg.slice(MAP_MESSAGE_PREFIX.length));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  web: { flex: 1 },
});
