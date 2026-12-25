import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/stores/auth-store';

export type LegalSection = { heading: string; paragraphs: string[] };

/** Trang văn bản pháp lý công khai (xem được khi chưa đăng nhập; có link web để khai báo trên Google Play). */
export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: string; sections: LegalSection[] }) {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  return (
    <Screen>
      <Button
        title="‹ Quay lại"
        variant="outline"
        onPress={() => (router.canGoBack() ? router.back() : router.replace(signedIn ? '/' : '/login'))}
      />
      <ThemedText type="subtitle" style={styles.title}>
        {title}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        Cập nhật: {updated}
      </ThemedText>
      <ThemedText type="small">{intro}</ThemedText>
      {sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <ThemedText type="smallBold" style={styles.heading}>
            {s.heading}
          </ThemedText>
          {s.paragraphs.map((p, i) => (
            <ThemedText key={i} type="small">
              {p}
            </ThemedText>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { lineHeight: 38 },
  section: { gap: Spacing.one },
  heading: { fontSize: 16, marginTop: Spacing.two },
});
