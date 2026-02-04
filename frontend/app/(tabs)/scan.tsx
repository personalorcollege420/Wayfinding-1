import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';

import { LocationStatus } from '../../src/components/LocationStatus';
import { useAppStore } from '../../src/store/appStore';
import { qrCodeApi, buildingApi, floorApi } from '../../src/services/api';

export default function ScanScreen() {
  const {
    userLocation,
    locationMode,
    setUserLocation,
    setLocationMode,
    setSelectedBuilding,
    setSelectedFloor,
    clearLocation,
  } = useAppStore();

  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleBarCodeScanned = async (data: string) => {
    if (isProcessing || data === lastScanned) return;
    
    setIsProcessing(true);
    setLastScanned(data);

    try {
      // Try to validate the QR code
      const result = await qrCodeApi.validate(data);

      if (result.valid && result.building_id && result.floor_id) {
        // Set user location
        setUserLocation({
          building_id: result.building_id,
          floor_id: result.floor_id,
          x: result.x || 0,
          y: result.y || 0,
          source: 'qr',
          timestamp: new Date(),
        });
        setLocationMode('qr');

        // Also set the selected building and floor
        try {
          const building = await buildingApi.getById(result.building_id);
          const floor = await floorApi.getById(result.floor_id);
          setSelectedBuilding(building);
          setSelectedFloor(floor);
        } catch (error) {
          console.log('Could not load building/floor details');
        }

        Alert.alert(
          'Location Fixed!',
          `You are now at:\n${result.building_name || 'Unknown building'}\n${result.floor_name || 'Unknown floor'}\n${result.label || `Position (${result.x}, ${result.y})`}`,
          [{ text: 'OK', onPress: () => setScanning(false) }]
        );
      } else {
        Alert.alert(
          'Invalid QR Code',
          'This QR code is not registered in the system.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Error validating QR code:', error);
      Alert.alert('Error', 'Failed to validate QR code');
    } finally {
      setIsProcessing(false);
      // Reset lastScanned after a delay to allow rescanning
      setTimeout(() => setLastScanned(null), 2000);
    }
  };

  const startScanning = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert(
          'Camera Permission Required',
          'Please grant camera permission to scan QR codes.'
        );
        return;
      }
    }
    setScanning(true);
    setLastScanned(null);
  };

  const renderCameraView = () => {
    if (Platform.OS === 'web') {
      return (
        <View style={styles.webCameraPlaceholder}>
          <Ionicons name="qr-code-outline" size={64} color="#4A90FF" />
          <Text style={styles.webCameraText}>
            QR scanning is limited on web.
          </Text>
          <Text style={styles.webCameraSubtext}>
            Please use the mobile app for full QR scanning functionality.
          </Text>
          <TouchableOpacity
            style={styles.mockButton}
            onPress={() => {
              // For web demo, provide a mock scan
              handleBarCodeScanned('TEST1234');
            }}
          >
            <Text style={styles.mockButtonText}>Simulate QR Scan</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <CameraView
        style={styles.camera}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={({ data }) => handleBarCodeScanned(data)}
      >
        <View style={styles.cameraOverlay}>
          <View style={styles.scanFrame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />
          </View>
          <Text style={styles.scanHint}>Align QR code within frame</Text>
        </View>
      </CameraView>
    );
  };

  if (scanning) {
    return (
      <SafeAreaView style={styles.container} edges={['left', 'right']}>
        <View style={styles.scannerContainer}>
          {renderCameraView()}
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setScanning(false)}
          >
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <View style={styles.content}>
        {/* Current Location Status */}
        <LocationStatus
          userLocation={userLocation}
          locationMode={locationMode}
          onClear={clearLocation}
        />

        {/* QR Code Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconContainer}>
              <Ionicons name="qr-code-outline" size={24} color="#FFE66D" />
            </View>
            <Text style={styles.sectionTitle}>QR Code Location</Text>
          </View>
          <Text style={styles.sectionDescription}>
            Scan a QR code to instantly fix your position on the indoor map.
          </Text>
          <TouchableOpacity style={styles.scanButton} onPress={startScanning}>
            <Ionicons name="scan-outline" size={24} color="#fff" />
            <Text style={styles.scanButtonText}>Scan QR Code</Text>
          </TouchableOpacity>
        </View>

        {/* Beacon Section (Placeholder) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconContainer, { backgroundColor: 'rgba(167, 139, 250, 0.15)' }]}>
              <Ionicons name="bluetooth-outline" size={24} color="#A78BFA" />
            </View>
            <Text style={styles.sectionTitle}>Beacon Positioning</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Coming Soon</Text>
            </View>
          </View>
          <Text style={styles.sectionDescription}>
            Automatic positioning using iBeacon technology will be available in Phase 2.
          </Text>
          <View style={styles.beaconPlaceholder}>
            <View style={styles.beaconStatus}>
              <Ionicons name="bluetooth" size={20} color="#666" />
              <Text style={styles.beaconStatusText}>Bluetooth scanning not yet enabled</Text>
            </View>
          </View>
        </View>

        {/* Mock Location Section (for testing) */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconContainer, { backgroundColor: 'rgba(249, 115, 22, 0.15)' }]}>
              <Ionicons name="bug-outline" size={24} color="#F97316" />
            </View>
            <Text style={styles.sectionTitle}>Mock Location</Text>
            <View style={[styles.badge, { backgroundColor: 'rgba(249, 115, 22, 0.2)' }]}>
              <Text style={[styles.badgeText, { color: '#F97316' }]}>Testing</Text>
            </View>
          </View>
          <Text style={styles.sectionDescription}>
            Set a mock location for testing purposes.
          </Text>
          <TouchableOpacity
            style={styles.mockLocationButton}
            onPress={() => {
              Alert.alert(
                'Set Mock Location',
                'This would allow you to manually set a position on the map for testing.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Set Mock',
                    onPress: () => {
                      setLocationMode('mock');
                      setUserLocation({
                        building_id: 'mock',
                        floor_id: 'mock',
                        x: 500,
                        y: 400,
                        source: 'mock',
                        timestamp: new Date(),
                      });
                    },
                  },
                ]
              );
            }}
          >
            <Ionicons name="location-outline" size={20} color="#F97316" />
            <Text style={styles.mockLocationButtonText}>Set Mock Position</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f1a',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  section: {
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 230, 109, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 12,
    flex: 1,
  },
  badge: {
    backgroundColor: 'rgba(167, 139, 250, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    color: '#A78BFA',
    fontSize: 11,
    fontWeight: '600',
  },
  sectionDescription: {
    color: '#888',
    fontSize: 13,
    lineHeight: 18,
    marginLeft: 52,
    marginBottom: 16,
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A90FF',
    borderRadius: 8,
    padding: 14,
    gap: 8,
    marginLeft: 52,
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  beaconPlaceholder: {
    marginLeft: 52,
  },
  beaconStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#252542',
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  beaconStatusText: {
    color: '#666',
    fontSize: 13,
  },
  mockLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    borderRadius: 8,
    padding: 12,
    marginLeft: 52,
    gap: 8,
  },
  mockLocationButtonText: {
    color: '#F97316',
    fontSize: 14,
    fontWeight: '600',
  },
  scannerContainer: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  scanFrame: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#4A90FF',
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
  },
  scanHint: {
    color: '#fff',
    fontSize: 14,
    marginTop: 24,
    textAlign: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webCameraPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a2e',
    padding: 32,
  },
  webCameraText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
    textAlign: 'center',
  },
  webCameraSubtext: {
    color: '#888',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  mockButton: {
    marginTop: 24,
    backgroundColor: '#4A90FF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  mockButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
