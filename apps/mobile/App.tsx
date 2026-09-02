import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, Text, View } from 'react-native';

import { milestoneZeroScreenCopy } from './src/screen-copy';

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.eyebrow}>{milestoneZeroScreenCopy.appName}</Text>
            <Text style={styles.title}>{milestoneZeroScreenCopy.title}</Text>
          </View>

          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <View style={styles.statusDot} />
              <Text style={styles.statusLabel}>{milestoneZeroScreenCopy.statusLabel}</Text>
            </View>
            <Text style={styles.status}>{milestoneZeroScreenCopy.status}</Text>
            <Text style={styles.scope}>{milestoneZeroScreenCopy.scope}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.disclaimerBlock}>
            <Text style={styles.disclaimerLabel}>CURRENT SCOPE</Text>
            <Text style={styles.disclaimer}>{milestoneZeroScreenCopy.disclaimer}</Text>
          </View>
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F7F8',
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  header: {
    gap: 10,
  },
  eyebrow: {
    color: '#0C6B70',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  title: {
    color: '#122B30',
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  statusCard: {
    gap: 16,
    marginVertical: 36,
    padding: 22,
    borderColor: '#D6E2E4',
    borderRadius: 20,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
    shadowColor: '#122B30',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
  },
  statusHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1C9A75',
  },
  statusLabel: {
    color: '#0C6B70',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  status: {
    color: '#122B30',
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 29,
  },
  scope: {
    color: '#587177',
    fontSize: 15,
    lineHeight: 22,
  },
  divider: {
    height: 1,
    backgroundColor: '#D6E2E4',
  },
  disclaimerBlock: {
    gap: 10,
    paddingTop: 24,
  },
  disclaimerLabel: {
    color: '#587177',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  disclaimer: {
    color: '#3E565C',
    fontSize: 15,
    lineHeight: 23,
  },
});
