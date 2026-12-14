import { useTheme } from '../theme/ThemeProvider';
import { StyleSheet, Text, View } from 'react-native';
import { items, type ItemId } from '../data/shopCatalog';

export function ItemBadge({ item }: { item: ItemId }) {
  const { colors } = useTheme();
  return <View accessible={false} style={[styles.badge, { backgroundColor: colors.itemBackgrounds[item] }]}>
    <Text style={[styles.symbol, { color: colors.rewardIcon }]}>{items[item].symbol}</Text>
  </View>;
}

const styles = StyleSheet.create({
  badge: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  symbol: { fontSize: 18, lineHeight: 22, textAlign: 'center', includeFontPadding: false },
});
