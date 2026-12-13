import { StyleSheet, Text, View } from 'react-native';
import { items, type ItemId } from '../data/shopCatalog';
import { prisma } from '../prisma';

const backgrounds: Record<ItemId, string> = {
  fifty_fifty: '#E4DFEC', skip_question: '#F6DCCF', streak_protection: '#D8E4F4',
  xp_boost_2: '#E6D9F7', xp_boost_3: '#F8E7B5',
};

export function ItemBadge({ item }: { item: ItemId }) {
  return <View accessible={false} style={[styles.badge, { backgroundColor: backgrounds[item] }]}>
    <Text style={styles.symbol}>{items[item].symbol}</Text>
  </View>;
}

const styles = StyleSheet.create({
  badge: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  symbol: { color: prisma.obsidian, fontSize: 18, lineHeight: 22, textAlign: 'center', includeFontPadding: false },
});
