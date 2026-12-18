import { Pressable, StyleSheet, Text, View } from 'react-native';

const GOLD = '#F59E0B';

/** Hiển thị số sao (làm tròn 0,5). */
export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <Text accessibilityLabel={`${value} trên 5 sao`} style={{ fontSize: size, color: GOLD, letterSpacing: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => (value >= i - 0.25 ? '★' : value >= i - 0.75 ? '⯪' : '☆')).join('')}
    </Text>
  );
}

/** Chọn số sao khi đánh giá. */
export function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const labels = ['Rất tệ', 'Tệ', 'Tạm được', 'Tốt', 'Tuyệt vời'];
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          onPress={() => onChange(i)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel={`${i} sao, ${labels[i - 1]}`}
          accessibilityState={{ selected: value === i }}>
          <Text style={[styles.star, { color: i <= value ? GOLD : '#C9CFCB' }]}>★</Text>
        </Pressable>
      ))}
      {value ? <Text style={styles.label}>{labels[value - 1]}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  star: { fontSize: 34, lineHeight: 40 },
  label: { marginLeft: 8, fontSize: 14, fontWeight: 600, color: GOLD },
});
