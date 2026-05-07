import React, { useRef, useState } from 'react';
import { StyleSheet, View, Text, SafeAreaView, StatusBar } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import RNBluetoothClassic from 'react-native-bluetooth-classic';

// GANTI DENGAN ALAMAT IP LAPTOP ANDA (misal: http://192.168.1.5:3000)
const NEXTJS_URL = 'https://absensi-incinerator.vercel.app/'; 

// GANTI DENGAN MAC ADDRESS ESP32 ANDA
const ESP32_MAC_ADDRESS = '80:F3:DA:55:62:1A'; 

export default function IndexScreen() {
  // Tipe WebView ditambahkan di sini agar postMessage tidak merah
  const webviewRef = useRef<WebView>(null);
  const [device, setDevice] = useState<any>(null);
  const [btStatus, setBtStatus] = useState<string>('Disconnected');

  // --- FUNGSI KONEKSI BLUETOOTH SPP ---
  const connectToBluetooth = async () => {
    try {
      setBtStatus('Connecting...');
      
      const enabled = await RNBluetoothClassic.isBluetoothEnabled();
      if (!enabled) {
        setBtStatus('BT is Off');
        return;
      }

      const connectedDevice = await RNBluetoothClassic.connectToDevice(ESP32_MAC_ADDRESS);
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

  // --- MENDENGARKAN PERINTAH DARI WEBVIEW NEXT.JS ---
  const handleMessageFromWeb = (event: WebViewMessageEvent) => {
    const data = JSON.parse(event.nativeEvent.data);
    
    if (data.action === 'CONNECT_BLUETOOTH') {
      connectToBluetooth();
    } else if (data.action === 'DISCONNECT_BLUETOOTH') {
      disconnectBluetooth();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#065f46" />
      
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reburn Bridge System</Text>
        <Text style={styles.headerStatus}>BT: {btStatus}</Text>
      </View>

      <WebView
        ref={webviewRef}
        source={{ uri: NEXTJS_URL }}
        onMessage={handleMessageFromWeb}
        javaScriptEnabled={true}
        
        // --- TAMBAHKAN BARIS INI UNTUK MENGATASI ERROR LOGIN GOOGLE ---
        userAgent="Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/114.0.0.0 Mobile Safari/537.36"
        
        style={styles.webview}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#065f46' },
  header: { padding: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { color: '#fff', fontWeight: 'bold' },
  headerStatus: { color: '#6ee7b7', fontSize: 12 },
  webview: { flex: 1, backgroundColor: '#F0F4F2' }
});