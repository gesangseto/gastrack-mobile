import Icon from '@react-native-vector-icons/lucide';
import {useCallback, useContext, useEffect, useState} from 'react';
import {SubscriptionContext} from '../../subscriptionAccess';
import {useSubscriptionTime} from '../../subscriptionTime';
import {
  ActivityIndicator,
  AppState,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import Header from '../../layouts/Header';
import color from '../../constant/color';
import Toast from 'react-native-toast-message';
import {
  createSubscriptionPayment,
  getSubscriptionPayments,
  getSubscriptionPlans,

} from '../../resource/Subscription';

const money = value =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const SubscriptionView = ({inline = false, showPlans = true}) => {
  const {status, refresh} = useContext(SubscriptionContext);
  const [plans, setPlans] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [nextPlans, nextPayments] = await Promise.all([
      getSubscriptionPlans(),
      getSubscriptionPayments(),
    ]);

    setPlans(nextPlans);
    setPayments(nextPayments);
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => {load();}, [load]));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') load();
    });
    return () => subscription.remove();
  }, [load]);

  const pay = async planId => {
    setPaying(true);
    const result = await createSubscriptionPayment(planId);
    setPaying(false);
    if (result.error) {
      Toast.show({
        type: 'error',
        text1: 'Pembayaran gagal',
        text2: result.error,
      });
      return;
    }
    if (result.payment?.midtrans_redirect_url) {
      Linking.openURL(result.payment.midtrans_redirect_url);
      refresh();
      load();
    } else {
      Toast.show({
        type: 'error',
        text1: 'Pembayaran gagal',
        text2: 'Link Midtrans tidak diterima',
      });
    }
  };

  const {remaining, expiring} = useSubscriptionTime(status);
  return (
    <View style={{flex: 1, backgroundColor: color.white}}>
      {!inline && <Header title="Subscription" />}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={color.primaryColor} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.body, inline && styles.bodyInline]}>
          <TouchableOpacity accessibilityRole="button" onPress={refresh}>
            <Text style={styles.statusTitle}>Perbarui status subscription</Text>
          </TouchableOpacity>
          <View
            style={[
              styles.statusCard,
              remaining ? styles.statusActive : styles.statusExpired,
            ]}>
            <Icon
              name={remaining ? 'badge-check' : 'circle-alert'}
              size={24}
              color={remaining ? '#166534' : '#991B1B'}
            />
            <View style={{flex: 1}}>
              <Text style={styles.statusTitle}>
                {remaining ? 'Subscription Aktif' : 'Subscription Tidak Aktif'}
              </Text>
              {remaining ? (
                <Text style={styles.statusText}>
                  Berakhir {status.end_date ? new Date(status.end_date).toLocaleDateString('id-ID') : '-'}
                  {' · '}{remaining} lagi
                </Text>
              ) : (
                <Text style={styles.statusText}>
                  Pilih paket dan lakukan pembayaran untuk mengaktifkan aplikasi.
                </Text>
              )}
            </View>
          </View>

          {expiring && (
            <View style={styles.warning}>
              <Icon name="clock-alert" size={18} color="#92400E" />
              <Text style={styles.warningText}>Segera perpanjang subscription.</Text>
            </View>
          )}

          {showPlans && <Text style={styles.sectionTitle}>Pilih Paket</Text>}
          {showPlans && plans.map(plan => (
            <View key={plan.id} style={styles.planCard}>
              <View style={{flex: 1}}>
                <Text style={styles.planName}>{plan.name}</Text>
                <Text style={styles.planDuration}>
                  {plan.duration_days || 30} hari
                </Text>
                <Text style={styles.planPrice}>{money(plan.price)}</Text>
              </View>
              <TouchableOpacity
                style={styles.payButton}
                disabled={paying}
                onPress={() => pay(plan.id)}>
                <Text style={styles.payText}>
                  {paying ? 'Memproses...' : 'Bayar'}
                </Text>
              </TouchableOpacity>
            </View>
          ))}

          <Text style={styles.sectionTitle}>Riwayat Pembayaran</Text>
          {payments.length === 0 ? (
            <Text style={styles.empty}>Belum ada riwayat pembayaran.</Text>
          ) : payments.map(payment => (
            <View key={payment.id} style={styles.historyRow}>
              <View style={{flex: 1}}>
                <Text style={styles.historyName}>
                  {payment.plan_name || `Paket #${payment.plan_id}`}
                </Text>
                <Text style={styles.historyMeta}>{payment.invoice_number}</Text>
              </View>
              <View style={{alignItems: 'flex-end'}}>
                <Text style={styles.historyAmount}>{money(payment.amount)}</Text>
                <Text style={styles.historyStatus}>{payment.status}</Text>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

export default SubscriptionView;

const styles = StyleSheet.create({
  loading: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  body: {padding: 16, paddingBottom: 100},
  bodyInline: {paddingTop: 12},
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  statusActive: {backgroundColor: '#DCFCE7', borderColor: '#BBF7D0'},
  statusExpired: {backgroundColor: '#FEE2E2', borderColor: '#FECACA'},
  statusTitle: {fontSize: 15, fontWeight: '700', color: '#1F1F1F'},
  statusText: {fontSize: 12, color: '#666', marginTop: 4},
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
  },
  warningText: {fontSize: 12, color: '#92400E', fontWeight: '600'},
  sectionTitle: {fontSize: 16, fontWeight: '700', color: '#1F1F1F', marginTop: 18, marginBottom: 10},
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECECEC',
    padding: 14,
    marginBottom: 10,
  },
  planName: {fontSize: 15, fontWeight: '700', color: '#333'},
  planDuration: {fontSize: 12, color: '#777', marginTop: 2},
  planPrice: {fontSize: 16, fontWeight: '700', color: color.primaryColor, marginTop: 6},
  payButton: {backgroundColor: color.primaryColor, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10},
  payText: {color: color.white, fontWeight: '700', fontSize: 12},
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    paddingVertical: 12,
  },
  historyName: {fontSize: 14, fontWeight: '600', color: '#333'},
  historyMeta: {fontSize: 11, color: '#888', marginTop: 2},
  historyAmount: {fontSize: 13, fontWeight: '700', color: '#333'},
  historyStatus: {fontSize: 11, color: '#777', marginTop: 2},
  empty: {fontSize: 12, color: '#888'},
});
