import React, { useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  Image,
  Platform,
} from 'react-native';
import {
  GestureHandlerRootView,
  GestureDetector,
  Gesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { POI, UserLocation, QRCode, Beacon } from '../store/appStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface IndoorMapViewerProps {
  mapImage?: string;
  mapWidth: number;
  mapHeight: number;
  userLocation?: UserLocation | null;
  destination?: POI | null;
  pois?: POI[];
  qrCodes?: QRCode[];
  beacons?: Beacon[];
  onPoiPress?: (poi: POI) => void;
  showMarkers?: boolean;
}

export const IndoorMapViewer: React.FC<IndoorMapViewerProps> = ({
  mapImage,
  mapWidth,
  mapHeight,
  userLocation,
  destination,
  pois = [],
  qrCodes = [],
  beacons = [],
  onPoiPress,
  showMarkers = true,
}) => {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  const MIN_SCALE = 0.5;
  const MAX_SCALE = 4;

  // Calculate aspect ratio to fit map in view
  const containerWidth = SCREEN_WIDTH - 32;
  const containerHeight = SCREEN_HEIGHT * 0.5;
  const aspectRatio = mapWidth / mapHeight;
  const containerAspectRatio = containerWidth / containerHeight;
  
  let displayWidth, displayHeight;
  if (aspectRatio > containerAspectRatio) {
    displayWidth = containerWidth;
    displayHeight = containerWidth / aspectRatio;
  } else {
    displayHeight = containerHeight;
    displayWidth = containerHeight * aspectRatio;
  }

  // Pinch gesture for zoom
  const pinchGesture = Gesture.Pinch()
    .onUpdate((event) => {
      const newScale = savedScale.value * event.scale;
      scale.value = Math.min(Math.max(newScale, MIN_SCALE), MAX_SCALE);
    })
    .onEnd(() => {
      savedScale.value = scale.value;
    });

  // Pan gesture for dragging
  const panGesture = Gesture.Pan()
    .onUpdate((event) => {
      translateX.value = savedTranslateX.value + event.translationX;
      translateY.value = savedTranslateY.value + event.translationY;
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  // Double tap to zoom
  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      if (scale.value > 1.5) {
        // Zoom out
        scale.value = withSpring(1);
        savedScale.value = 1;
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      } else {
        // Zoom in to tap location
        scale.value = withSpring(2.5);
        savedScale.value = 2.5;
      }
    });

  // Compose gestures
  const composedGesture = Gesture.Simultaneous(
    pinchGesture,
    panGesture,
    doubleTapGesture
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  // Convert map coordinates to display coordinates
  const toDisplayCoords = (x: number, y: number) => {
    return {
      x: (x / mapWidth) * displayWidth,
      y: (y / mapHeight) * displayHeight,
    };
  };

  const renderUserMarker = () => {
    if (!userLocation) return null;
    const coords = toDisplayCoords(userLocation.x, userLocation.y);
    return (
      <View
        style={[
          styles.marker,
          styles.userMarker,
          { left: coords.x - 12, top: coords.y - 12 },
        ]}
      >
        <View style={styles.userMarkerInner} />
        <View style={styles.userMarkerPulse} />
      </View>
    );
  };

  const renderDestinationMarker = () => {
    if (!destination) return null;
    const coords = toDisplayCoords(destination.x, destination.y);
    return (
      <View
        style={[
          styles.marker,
          styles.destinationMarker,
          { left: coords.x - 12, top: coords.y - 24 },
        ]}
      />
    );
  };

  const renderPOIMarkers = () => {
    if (!showMarkers) return null;
    return pois.map((poi) => {
      if (destination && poi.id === destination.id) return null;
      const coords = toDisplayCoords(poi.x, poi.y);
      return (
        <View
          key={poi.id}
          style={[
            styles.marker,
            styles.poiMarker,
            { left: coords.x - 8, top: coords.y - 8 },
          ]}
        />
      );
    });
  };

  const renderQRMarkers = () => {
    if (!showMarkers) return null;
    return qrCodes.map((qr) => {
      const coords = toDisplayCoords(qr.x, qr.y);
      return (
        <View
          key={qr.id}
          style={[
            styles.marker,
            styles.qrMarker,
            { left: coords.x - 6, top: coords.y - 6 },
          ]}
        />
      );
    });
  };

  const renderBeaconMarkers = () => {
    if (!showMarkers) return null;
    return beacons.map((beacon) => {
      const coords = toDisplayCoords(beacon.x, beacon.y);
      return (
        <View
          key={beacon.id}
          style={[
            styles.marker,
            styles.beaconMarker,
            { left: coords.x - 6, top: coords.y - 6 },
          ]}
        />
      );
    });
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[styles.mapContainer, animatedStyle]}>
          {mapImage ? (
            <Image
              source={{ uri: mapImage }}
              style={[styles.mapImage, { width: displayWidth, height: displayHeight }]}
              resizeMode="contain"
            />
          ) : (
            <View style={[styles.placeholderMap, { width: displayWidth, height: displayHeight }]}>
              <View style={styles.gridOverlay}>
                {Array.from({ length: 10 }).map((_, i) => (
                  <View key={`h-${i}`} style={[styles.gridLine, styles.gridLineHorizontal, { top: `${i * 10}%` }]} />
                ))}
                {Array.from({ length: 10 }).map((_, i) => (
                  <View key={`v-${i}`} style={[styles.gridLine, styles.gridLineVertical, { left: `${i * 10}%` }]} />
                ))}
              </View>
            </View>
          )}
          {renderQRMarkers()}
          {renderBeaconMarkers()}
          {renderPOIMarkers()}
          {renderDestinationMarker()}
          {renderUserMarker()}
        </Animated.View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
  },
  mapContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapImage: {
    borderRadius: 8,
  },
  placeholderMap: {
    backgroundColor: '#252542',
    borderRadius: 8,
    overflow: 'hidden',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  gridLineHorizontal: {
    left: 0,
    right: 0,
    height: 1,
  },
  gridLineVertical: {
    top: 0,
    bottom: 0,
    width: 1,
  },
  marker: {
    position: 'absolute',
    zIndex: 10,
  },
  userMarker: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMarkerInner: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#4A90FF',
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  userMarkerPulse: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(74, 144, 255, 0.3)',
  },
  destinationMarker: {
    width: 24,
    height: 24,
    backgroundColor: '#FF6B6B',
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#ffffff',
    borderBottomLeftRadius: 2,
  },
  poiMarker: {
    width: 16,
    height: 16,
    backgroundColor: '#4ECDC4',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  qrMarker: {
    width: 12,
    height: 12,
    backgroundColor: '#FFE66D',
    borderRadius: 2,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
  beaconMarker: {
    width: 12,
    height: 12,
    backgroundColor: '#A78BFA',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ffffff',
  },
});
