import { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Linking,
  BackHandler,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const url = process.env.EXPO_PUBLIC_FOLIO_URL?.trim();
export default function App() {
  const view = useRef<WebView<unknown>>(null);
  const [failed, setFailed] = useState(false);
  const canGoBack = useRef(false);
  useEffect(() => {
    const handle = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack.current) return false;
      view.current?.goBack();
      return true;
    });
    return () => handle.remove();
  }, []);
  const origin = url?.match(/^https:\/\/[^/]+/i)?.[0];
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#f7f8f5" />
      <SafeAreaView style={styles.page} edges={['top', 'left', 'right', 'bottom']}>
        {!url || !origin || failed ? (
          <View style={styles.empty}>
            <Text style={styles.name}>Folio</Text>
            <Text style={styles.copy}>
              {failed
                ? 'Unable to reach the library. Check your connection and try again.'
                : 'Set EXPO_PUBLIC_FOLIO_URL to your HTTPS Folio site (e.g. your Vercel URL) and restart Expo.'}
            </Text>
            {failed && (
              <Pressable style={styles.button} onPress={() => setFailed(false)}>
                <Text style={styles.retry}>Try again</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <WebView<unknown>
            ref={view}
            source={{ uri: url }}
            originWhitelist={['https://*', 'about:blank']}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled={false}
            allowFileAccess={Platform.OS === 'android'}
            allowFileAccessFromFileURLs={false}
            allowUniversalAccessFromFileURLs={false}
            mixedContentMode="never"
            setSupportMultipleWindows={false}
            mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
            pullToRefreshEnabled
            overScrollMode="never"
            textZoom={100}
            allowsBackForwardNavigationGestures
            startInLoadingState
            renderLoading={() => (
              <View style={styles.loading}>
                <ActivityIndicator size="large" color="#17543f" />
                <Text style={styles.loadingText}>Opening Folio…</Text>
              </View>
            )}
            onError={() => setFailed(true)}
            onHttpError={(e) => {
              if (e.nativeEvent.statusCode >= 500) setFailed(true);
            }}
            onNavigationStateChange={(s) => {
              canGoBack.current = s.canGoBack;
            }}
            onShouldStartLoadWithRequest={(req) => {
              if (req.url === origin || req.url.startsWith(origin + '/') || req.url === 'about:blank')
                return true;
              if (/^(https:|upi:|tel:|mailto:)/i.test(req.url)) {
                void Linking.openURL(req.url).catch(() => {});
              }
              return false;
            }}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f7f8f5' },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f7f8f5',
    gap: 12,
  },
  loadingText: { color: '#45554c', fontSize: 14, fontWeight: '500' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, padding: 32 },
  name: { fontSize: 38, fontWeight: '700', color: '#17543f' },
  copy: { textAlign: 'center', color: '#45554c', lineHeight: 22 },
  button: {
    backgroundColor: '#17543f',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 8,
  },
  retry: { fontWeight: '700', color: '#fff' },
});
