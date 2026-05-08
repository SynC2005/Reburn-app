import React, { useRef, useState, useEffect } from 'react';
import { StyleSheet, View, Text, StatusBar, PermissionsAndroid, Platform } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import RNBluetoothClassic from 'react-native-bluetooth-classic';
// 1. Import pembaca batas layar
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const NEXTJS_URL = 'https://absensi-incinerator.vercel.app'; 

export default function IndexScreen() {
  const webviewRef = useRef<WebView>(null);
  const [device, setDevice] = useState<any>(null);
  const [btStatus, setBtStatus] = useState<string>('Disconnected');
  
  // 2. Aktifkan pembaca batas layar
  const insets = useSafeAreaInsets();

  // --- MINTA IZIN KAMERA SAAT APLIKASI PERTAMA KALI DIBUKA ---
  useEffect(() => {
    const requestInitialPermissions = async () => {
      if (Platform.OS === 'android') {
        try {
          await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
        } catch (err) {
          console.warn(err);
        }
      }
    };
    requestInitialPermissions();
  }, []);

  // --- FUNGSI MEMINTA IZIN BLUETOOTH (KHUSUS ANDROID 12+) ---
  const requestBluetoothPermissions = async () => {
    if (Platform.OS === 'android' && Platform.Version >= 31) {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        ]);
        return (
          granted['android.permission.BLUETOOTH_CONNECT'] === PermissionsAndroid.RESULTS.GRANTED &&
          granted['android.permission.BLUETOOTH_SCAN'] === PermissionsAndroid.RESULTS.GRANTED
        );
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true; 
  };

  // --- FUNGSI KONEKSI BLUETOOTH SPP ---
  const connectToBluetooth = async () => {
    try {
      setBtStatus('Checking Perms...');
      
      const hasPermission = await requestBluetoothPermissions();
      if (!hasPermission) {
        setBtStatus('Perm Denied');
        alert("Aplikasi butuh izin Bluetooth untuk terhubung ke mesin.");
        return;
      }

      setBtStatus('Connecting...');
      
      const enabled = await RNBluetoothClassic.isBluetoothEnabled();
      if (!enabled) {
        setBtStatus('BT is Off');
        alert("Mohon nyalakan Bluetooth HP Anda terlebih dahulu.");
        return;
      }

      setBtStatus('Searching...');
      
      const pairedDevices = await RNBluetoothClassic.getBondedDevices();
      const targetDevice = pairedDevices.find(
        (device) => device.name === 'ESP32-Timbangan-SPP'
      );

      if (!targetDevice) {
        setBtStatus('Not Paired');
        alert("Mesin tidak ditemukan! Pastikan Anda sudah melakukan 'Pairing' (Penyandingan) dengan ESP32-Timbangan-SPP.");
        return;
      }

      const connectedDevice = await RNBluetoothClassic.connectToDevice(targetDevice.address);
      
      setDevice(connectedDevice);
      setBtStatus('Connected');
      
      webviewRef.current?.postMessage(JSON.stringify({ type: 'STATUS_UPDATE', value: 'Connected' }));

      connectedDevice.onDataReceived((data: any) => {
        const weightString = data.data.trim(); 
        webviewRef.current?.postMessage(JSON.stringify({ 
          type: 'WEIGHT_DATA', 
          value: parseFloat(weightString) 
        }));
      });

    } catch (error) {
      console.log("Koneksi gagal:", error);
      setBtStatus('Disconnected');
      webviewRef.current?.postMessage(JSON.stringify({ type: 'STATUS_UPDATE', value: 'Disconnected' }));
      alert("Gagal terhubung ke mesin. Pastikan mesin menyala dan berada di dekat Anda.");
    }
  };

  const disconnectBluetooth = async () => {
    if (device) {
      await device.disconnect();
      setDevice(null);
    }
    setBtStatus('Disconnected');
    webviewRef.current?.postMessage(JSON.stringify({ type: 'STATUS_UPDATE', value: 'Disconnected' }));
  };

  const handleMessageFromWeb = (event: WebViewMessageEvent) => {
    const data = JSON.parse(event.nativeEvent.data);
    if (data.action === 'CONNECT_BLUETOOTH') {
      connectToBluetooth();
    } else if (data.action === 'DISCONNECT_BLUETOOTH') {
      disconnectBluetooth();
    }
  };

  return (
    <View style={[
      styles.container, 
      // 3. FIX BOTTOM NAV: Dorong konten ke atas seukuran tombol navigasi HP
      { paddingBottom: insets.bottom > 0 ? insets.bottom : 24 } 
    ]}>
      <StatusBar barStyle="light-content" backgroundColor="#065f46" />
      
      {/* Header Aplikasi Native */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reburn Bridge System</Text>
        <Text style={styles.headerStatus}>BT: {btStatus}</Text>
      </View>

      {/* WebView */}
      <WebView
        ref={webviewRef}
        source={{ uri: NEXTJS_URL }}
        onMessage={handleMessageFromWeb}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        allowsInlineMediaPlayback={true}
        mediaPlaybackRequiresUserAction={false}
        userAgent="Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Mobile Safari/537.36"
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#065f46',
    // FIX HEADER: Otomatis mendorong konten ke bawah seukuran ikon baterai/jam
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0
  },
  header: { 
    padding: 10, 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center' 
  },
  headerTitle: { color: '#fff', fontWeight: 'bold' },
  headerStatus: { color: '#6ee7b7', fontSize: 12 },
  webview: { flex: 1, backgroundColor: '#F0F4F2' }
});