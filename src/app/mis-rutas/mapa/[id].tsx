import { useLocalSearchParams } from 'expo-router';
import { MapExplorer } from '@/components/MapExplorer';
import { EmptyState, Loading } from '@/components/ui';
import { getRoute } from '@/db/repositories/routes';
import { useLoader } from '@/hooks/data';

/**
 * A saved route full screen (1.8.9), walked or not (a GPX from Wikiloc): the same interactive map
 * as a walk's, with 2D/3D and satellite, without the chart (a route keeps no times).
 */
export default function SavedRouteMapScreen() {
  const { id, modo } = useLocalSearchParams<{ id: string; modo?: string }>();
  const { data: route } = useLoader((db) => getRoute(db, Number(id)));

  if (route === undefined) return <Loading />;
  if (route === null) return <EmptyState icon="map-marker-off-outline" title="No se encontró esta ruta" text="Puede que se borrara." />;
  return <MapExplorer segments={route.segments} initialMode={modo === '3d' ? '3d' : undefined} />;
}
