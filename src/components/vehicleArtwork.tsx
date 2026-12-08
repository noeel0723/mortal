import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ImageSourcePropType } from 'react-native';
import type { AssetListing } from '../data/shops';
import { assetArt } from '../portraits/assetArt';
import { colors, radius } from '../theme/tokens';

const nativeCarImages: Record<string, ImageSourcePropType> = {
  'economy/honda-brio.png': require('../../assets/vehicles/economy/honda-brio.png'),
  'economy/honda-civic.png': require('../../assets/vehicles/economy/honda-civic.png'),
  'economy/toyota-agya.png': require('../../assets/vehicles/economy/toyota-agya.png'),
  'economy/toyota-corolla.png': require('../../assets/vehicles/economy/toyota-corolla.png'),
  'economy/toyota-yaris.png': require('../../assets/vehicles/economy/toyota-yaris.png'),
  'economy/volkswagen-golf.png': require('../../assets/vehicles/economy/volkswagen-golf.png'),
  'utility/ford-f-150.png': require('../../assets/vehicles/utility/ford-f-150.png'),
  'utility/honda-crv.png': require('../../assets/vehicles/utility/honda-crv.png'),
  'utility/jeep-wrangler.png': require('../../assets/vehicles/utility/jeep-wrangler.png'),
  'utility/toyota-avanza.png': require('../../assets/vehicles/utility/toyota-avanza.png'),
  'utility/toyota-fortuner.png': require('../../assets/vehicles/utility/toyota-fortuner.png'),
  'luxury/audi-a8.png': require('../../assets/vehicles/luxury/audi-a8.png'),
  'luxury/bentley-continental-gt.png': require('../../assets/vehicles/luxury/bentley-continental-gt.png'),
  'luxury/bmw-m3.png': require('../../assets/vehicles/luxury/bmw-m3.png'),
  'luxury/mercedes-benz-s-class.png': require('../../assets/vehicles/luxury/mercedes-benz-s-class.png'),
  'luxury/range-rover.png': require('../../assets/vehicles/luxury/range-rover.png'),
  'sports/ferrari-488.png': require('../../assets/vehicles/sports/ferrari-488.png'),
  'sports/ford-mustang.png': require('../../assets/vehicles/sports/ford-mustang.png'),
  'sports/lamborghini-aventador.png': require('../../assets/vehicles/sports/lamborghini-aventador.png'),
  'sports/mazda-mx-5.png': require('../../assets/vehicles/sports/mazda-mx-5.png'),
  'sports/nissan-gt-r.png': require('../../assets/vehicles/sports/nissan-gt-r.png'),
};

export function VehicleArtwork({ listing, large = false }: { listing: AssetListing; large?: boolean }) {
  const [fallback, setFallback] = useState(0);
  const assetSource = listing.assetPath ? nativeCarImages[listing.assetPath] : undefined;
  const source: ImageSourcePropType | undefined = fallback === 0 && assetSource
    ? assetSource
    : fallback <= 1 ? { uri: assetArt(listing) } : undefined;

  if (!source) {
    return <View style={[large ? styles.preview : styles.thumbnail, styles.missing]}>
      <Text style={styles.missingText}>No image</Text>
    </View>;
  }

  return <Image
    source={source}
    style={large ? styles.preview : styles.thumbnail}
    resizeMode="contain"
    accessible={large}
    accessibilityLabel={large ? listing.name : undefined}
    fadeDuration={0}
    onError={() => setFallback((current) => current + 1)}
  />;
}

const styles = StyleSheet.create({
  preview: { width: '100%', maxWidth: 260, aspectRatio: 1.5, alignSelf: 'center' },
  thumbnail: { width: 56, height: 42 },
  missing: { backgroundColor: colors.paper, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  missingText: { color: colors.muted, fontSize: 11 },
});
