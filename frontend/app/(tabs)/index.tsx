import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { IndoorMapViewer } from '../../src/components/IndoorMapViewer';
import { FloorSelector } from '../../src/components/FloorSelector';
import { LocationStatus } from '../../src/components/LocationStatus';
import { EmptyState } from '../../src/components/EmptyState';
import { ListSkeleton } from '../../src/components/SkeletonLoader';
import { useAppStore, Building, Floor, POI, QRCode, Beacon } from '../../src/store/appStore';
import { buildingApi, floorApi, poiApi, qrCodeApi, beaconApi } from '../../src/services/api';

export default function MapScreen() {
  const router = useRouter();
  const {
    selectedBuilding,
    selectedFloor,
    selectedDestination,
    userLocation,
    locationMode,
    setSelectedBuilding,
    setSelectedFloor,
    setSelectedDestination,
    clearLocation,
  } = useAppStore();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [pois, setPois] = useState<POI[]>([]);
  const [qrCodes, setQRCodes] = useState<QRCode[]>([]);
  const [beacons, setBeacons] = useState<Beacon[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDestinations, setShowDestinations] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const buildingsData = await buildingApi.getAll();
      setBuildings(buildingsData);

      // If no building selected and we have buildings, select the first one
      if (!selectedBuilding && buildingsData.length > 0) {
        setSelectedBuilding(buildingsData[0]);
      }
    } catch (error) {
      console.error('Error loading buildings:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedBuilding, setSelectedBuilding]);

  const loadFloors = useCallback(async () => {
    if (!selectedBuilding) {
      setFloors([]);
      return;
    }

    try {
      const floorsData = await floorApi.getAll(selectedBuilding.id);
      setFloors(floorsData);

      // If no floor selected and we have floors, select the first one
      if (!selectedFloor && floorsData.length > 0) {
        setSelectedFloor(floorsData[0]);
      } else if (selectedFloor && !floorsData.find(f => f.id === selectedFloor.id)) {
        // If selected floor no longer exists, select first floor
        setSelectedFloor(floorsData.length > 0 ? floorsData[0] : null);
      }
    } catch (error) {
      console.error('Error loading floors:', error);
    }
  }, [selectedBuilding, selectedFloor, setSelectedFloor]);

  const loadFloorData = useCallback(async () => {
    if (!selectedFloor) {
      setPois([]);
      setQRCodes([]);
      setBeacons([]);
      return;
    }

    try {
      const [poisData, qrData, beaconData] = await Promise.all([
        poiApi.getAll(undefined, selectedFloor.id),
        qrCodeApi.getAll(undefined, selectedFloor.id),
        beaconApi.getAll(undefined, selectedFloor.id),
      ]);
      setPois(poisData);
      setQRCodes(qrData);
      setBeacons(beaconData);
    } catch (error) {
      console.error('Error loading floor data:', error);
    }
  }, [selectedFloor]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadFloors();
  }, [loadFloors]);

  useEffect(() => {
    loadFloorData();
  }, [loadFloorData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    await loadFloors();
    await loadFloorData();
    setRefreshing(false);
  };

  const handleSelectDestination = (poi: POI) => {
    setSelectedDestination(poi);
    setShowDestinations(false);
  };

  const handleClearDestination = () => {
    setSelectedDestination(null);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.content}>
          <ListSkeleton count={3} />
        </View>
      </SafeAreaView>
    );
  }

  if (buildings.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <EmptyState
          icon="business-outline"
          title="No Buildings"
          message="Add a building to start setting up indoor navigation."
          actionLabel="Add Building"
          onAction={() => router.push('/(tabs)/buildings')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#4A90FF"
          />
        }
      >
        {/* Building Selector */}
        <View style={styles.buildingSelector}>
          <TouchableOpacity
            style={styles.buildingButton}
            onPress={() => {
              Alert.alert(
                'Select Building',
                undefined,
                buildings.map((b) => ({
                  text: b.name,
                  onPress: () => setSelectedBuilding(b),
                }))
              );
            }}
          >
            <Ionicons name="business" size={20} color="#4A90FF" />
            <Text style={styles.buildingName}>
              {selectedBuilding?.name || 'Select Building'}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#888" />
          </TouchableOpacity>
        </View>

        {/* Floor Selector */}
        <FloorSelector
          floors={floors}
          selectedFloor={selectedFloor}
          onSelectFloor={setSelectedFloor}
        />

        {/* Location Status */}
        <LocationStatus
          userLocation={userLocation}
          locationMode={locationMode}
          buildingName={selectedBuilding?.name}
          floorName={selectedFloor?.name}
          onClear={clearLocation}
        />

        {/* Indoor Map */}
        {selectedFloor ? (
          <View style={styles.mapSection}>
            <IndoorMapViewer
              mapImage={selectedFloor.map_image}
              mapWidth={selectedFloor.width}
              mapHeight={selectedFloor.height}
              userLocation={
                userLocation?.floor_id === selectedFloor.id ? userLocation : null
              }
              destination={
                selectedDestination?.floor_id === selectedFloor.id
                  ? selectedDestination
                  : null
              }
              pois={pois}
              qrCodes={qrCodes}
              beacons={beacons}
            />
          </View>
        ) : (
          <EmptyState
            icon="map-outline"
            title="No Floors"
            message="Add floors to this building to view the indoor map."
            actionLabel="Manage Floors"
            onAction={() =>
              selectedBuilding &&
              router.push(`/building/${selectedBuilding.id}`)
            }
          />
        )}

        {/* Destination Selector */}
        {selectedFloor && pois.length > 0 && (
          <View style={styles.destinationSection}>
            <TouchableOpacity
              style={styles.destinationButton}
              onPress={() => setShowDestinations(!showDestinations)}
            >
              <View style={styles.destinationLeft}>
                <Ionicons name="flag-outline" size={20} color="#FF6B6B" />
                <Text style={styles.destinationText}>
                  {selectedDestination
                    ? selectedDestination.name
                    : 'Select Destination'}
                </Text>
              </View>
              {selectedDestination ? (
                <TouchableOpacity onPress={handleClearDestination}>
                  <Ionicons name="close-circle" size={24} color="#FF6B6B" />
                </TouchableOpacity>
              ) : (
                <Ionicons
                  name={showDestinations ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#888"
                />
              )}
            </TouchableOpacity>

            {showDestinations && (
              <View style={styles.destinationList}>
                {pois.map((poi) => (
                  <TouchableOpacity
                    key={poi.id}
                    style={styles.destinationItem}
                    onPress={() => handleSelectDestination(poi)}
                  >
                    <Ionicons
                      name={getCategoryIcon(poi.category)}
                      size={20}
                      color="#4ECDC4"
                    />
                    <View style={styles.destinationItemInfo}>
                      <Text style={styles.destinationItemName}>{poi.name}</Text>
                      <Text style={styles.destinationItemCategory}>
                        {poi.category}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Map Legend */}
        <View style={styles.legend}>
          <Text style={styles.legendTitle}>Map Legend</Text>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#4A90FF' }]} />
              <Text style={styles.legendText}>Your Location</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FF6B6B' }]} />
              <Text style={styles.legendText}>Destination</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#4ECDC4' }]} />
              <Text style={styles.legendText}>Points of Interest</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#FFE66D', borderRadius: 2 }]} />
              <Text style={styles.legendText}>QR Codes</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#A78BFA' }]} />
              <Text style={styles.legendText}>Beacons</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function getCategoryIcon(category: string): keyof typeof Ionicons.glyphMap {
  switch (category) {
    case 'room':
      return 'cube-outline';
    case 'elevator':
      return 'swap-vertical-outline';
    case 'stairs':
      return 'trending-up-outline';
    case 'restroom':
      return 'man-outline';
    case 'exit':
      return 'exit-outline';
    default:
      return 'location-outline';
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1a',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  buildingSelector: {
    marginBottom: 12,
  },
  buildingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  buildingName: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  mapSection: {
    height: 400,
    marginBottom: 16,
  },
  destinationSection: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  destinationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  destinationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  destinationText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
  },
  destinationList: {
    borderTopWidth: 1,
    borderTopColor: '#252542',
  },
  destinationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#252542',
  },
  destinationItemInfo: {
    flex: 1,
  },
  destinationItemName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  destinationItemCategory: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  legend: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 12,
  },
  legendTitle: {
    color: '#888',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  legendItems: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    color: '#aaa',
    fontSize: 11,
  },
});
