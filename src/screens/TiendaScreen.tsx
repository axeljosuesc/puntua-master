import { useState } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shop } from '../data/puntuaVisualMock';
import { Action, C, S, Section, VisualModal, VisualPage } from '../components/PuntuaVisualUI';
import type { ShopItem } from '../types/puntuaVisual';

const symbols: Record<string, string> = {
  fifty: '½', hint: '✦', swap: '↔', streak: '◇', xp: '×2', common: '▣', special: '▣', superior: '▣',
};

export default function TiendaScreen() {
  const [item, setItem] = useState<ShopItem>();
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const available = Math.min(width - left - right, 660) - 24;
  const columns = Math.max(1, Math.min(3, Math.floor((available + 6) / (101 * fontScale))));
  const cardWidth = (available - 6 * (columns - 1) - 1) / columns;

  return (
    <VisualPage title="Tienda">
      {(['comodin', 'cofre'] as const).map(category => (
        <View key={category} style={{ gap: 5 }}>
          <Section title={category === 'comodin' ? 'Comodines' : 'Cofres'} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {shop.filter(product => product.category === category).map(product => (
              <View key={product.id} style={[S.panel, { width: cardWidth, borderTopWidth: 2, borderColor: product.accent }]}>
                <Text accessible={false} style={[S.strong, { color: C.violet }]}>{symbols[product.id]}</Text>
                <Text style={[S.strong, { flexGrow: 1 }]}>{product.title}</Text>
                <Text style={[S.small, { color: C.lime }]}>{product.price} Sucres</Text>
                <Action label="Comprar" onPress={() => setItem(product)} />
              </View>
            ))}
          </View>
        </View>
      ))}
      <View style={[S.row, { flexWrap: 'wrap' }]}>
        <Section title="Personalización" />
        <Text style={S.small}>Próximamente</Text>
      </View>
      <VisualModal title={item?.title ?? 'Detalles'} visible={!!item} onClose={() => setItem(undefined)}>
        <Text style={S.body}>{item?.description}</Text>
        <Text style={S.body}>Compra disponible próximamente.</Text>
      </VisualModal>
    </VisualPage>
  );
}
