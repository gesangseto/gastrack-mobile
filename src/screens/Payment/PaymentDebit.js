import {useEffect, useState} from 'react';
import {ScrollView, StatusBar, StyleSheet, Text, View, ActivityIndicator} from 'react-native';
import Toast from 'react-native-toast-message';
import InputText from '../../components/InputText';
import InputTextArea from '../../components/InputTextArea';
import LoadingButton from '../../components/LoadingButton';
import useSubmitGuard from '../../hooks/useSubmitGuard';
import * as RootNavigation from '../../config/RootNavigation';
import color from '../../constant/color';
import Header from '../../layouts/Header';
import {createDebit, getPaymentSummary} from '../../resource/Payment';
import {getProfile} from '../../storage';

const DEBIT_TYPES = ['KOREKSI', 'TARIK_DEPOSIT'];

const formatCurrency = value => {
  if (value == null || value === '') return '-';
  const n = Math.round(Number(value));
  if (isNaN(n)) return '-';
  return 'Rp ' + n.toLocaleString('id-ID');
};

const PaymentDebit = ({route}) => {
  const {customer_id, session_id, payment_id} = route?.params || {};
  const [amount, setAmount] = useState('');
  const [type, setType] = useState('KOREKSI');
  const [notes, setNotes] = useState('');
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const {busy: saving, submit} = useSubmitGuard();

  useEffect(() => {
    const fetchSummary = async () => {
      setLoading(true);
      const s = await getPaymentSummary(customer_id, session_id, false);
      if (s) setSummary(s);
      setLoading(false);
    };
    fetchSummary();
  }, [customer_id, session_id]);

  const save = async () => {
    const value = Number(amount);
    if (!value || value <= 0) {
      Toast.show({type: 'error', text1: 'Error', text2: 'Nominal wajib diisi'});
      return;
    }
    if (!notes.trim()) {
      Toast.show({type: 'error', text1: 'Error', text2: 'Catatan wajib diisi'});
      return;
    }

    await submit(async () => {
      const ok = await createDebit({
        customer_id,
        session_id,
        payment_id,
        type,
        amount: value,
        notes: notes.trim(),
        created_by: getProfile()?.id || 0,
      });
      if (ok) {RootNavigation.goBack();}
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar backgroundColor={color.primaryColor} />
      <Header title="Debit / Koreksi" />
      <View style={styles.container}>
        <ScrollView showsVerticalScrollIndicator={false}>
          {loading ? (
            <ActivityIndicator size="small" color={color.primaryColor} style={styles.loading} />
          ) : summary ? (
            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Tagihan</Text>
                <Text style={styles.summaryValue}>{formatCurrency(summary.grand_total)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sudah Dibayar</Text>
                <Text style={styles.summaryPaid}>{formatCurrency(summary.total_paid)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sisa Tagihan</Text>
                <Text style={styles.summaryRemaining}>{formatCurrency(summary.remaining_amount)}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Saldo Deposit</Text>
                <Text style={styles.summaryDeposit}>{formatCurrency(summary.deposit_balance || 0)}</Text>
              </View>
            </View>
          ) : null}

          <Text style={styles.label}>Tipe Transaksi</Text>
          <View style={styles.typeWrap}>
            {DEBIT_TYPES.map(t => (
              <View key={t} style={[styles.typeChip, type === t && styles.typeChipActive]}>
                <Text style={type === t ? styles.typeTextActive : styles.typeText} onPress={() => setType(t)}>
                  {t.replace('_', ' ')}
                </Text>
              </View>
            ))}
          </View>
          <InputText label="Nominal" keyboardType="numeric" prefix="Rp" value={amount} onChangeText={setAmount} />
          <InputTextArea label="Catatan" value={notes} onChangeText={setNotes} placeholder="Wajib diisi..." />
          <LoadingButton onPress={save} busy={saving} label="Simpan" disabled={!notes.trim() || saving} style={styles.saveButton} />
        </ScrollView>
      </View>
    </View>
  );
};

export default PaymentDebit;

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: color.white},
  container: {flex: 1, backgroundColor: color.white, marginTop: -40, borderTopLeftRadius: 35, borderTopRightRadius: 35, padding: 30},
  loading: {marginBottom: 20},
  summaryBox: {backgroundColor: color.primaryLight, borderWidth: 1, borderColor: color.primaryLighter, borderRadius: 16, padding: 16, marginBottom: 20},
  summaryRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6},
  summaryLabel: {fontSize: 12, color: '#6A6A6A'},
  summaryValue: {fontSize: 14, fontWeight: '700', color: '#1F1F1F'},
  summaryPaid: {fontSize: 14, fontWeight: '700', color: color.success},
  summaryRemaining: {fontSize: 14, fontWeight: '700', color: color.danger},
  summaryDeposit: {fontSize: 14, fontWeight: '700', color: color.primaryColor},
  label: {fontSize: 12, color: '#9A9A9A', marginBottom: 8},
  typeWrap: {flexDirection: 'row', gap: 10, marginBottom: 20},
  typeChip: {padding: 12, borderRadius: 10, borderWidth: 1, borderColor: '#E5E5E5'},
  typeChipActive: {backgroundColor: color.primaryLight, borderColor: color.primaryColor},
  typeText: {fontSize: 13},
  typeTextActive: {fontSize: 13, color: color.primaryColor, fontWeight: '700'},
  saveButton: {marginTop: 20, borderRadius: 20, backgroundColor: color.primaryColor, height: 50}
});