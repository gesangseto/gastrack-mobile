import Icon from '@react-native-vector-icons/lucide';
import {useFocusEffect} from '@react-navigation/native';
import {useCallback, useRef, useState} from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import * as RootNavigation from '../../config/RootNavigation';
import color from '../../constant/color';
import Header from '../../layouts/Header';
import Toast from 'react-native-toast-message';
import {
  getPaymentHistory,
  getPaymentItems,
  getPaymentSummary,
  invoiceInQueue,
  sendInvoice,
} from '../../resource/Payment';
import {downloadInvoicePdf} from '../../helper/downloadInvoice';
import ImageThumbnail from '../../components/ImageThumbnail';
import SegmentedTabs from '../../components/SegmentedTabs';

// Detail tagihan customer — dibuka dari tab Pending/Paid di menu Payment.
// Menampilkan ringkasan tagihan + daftar item yang dipesan customer pada
// session terpilih, dengan tombol "Bayar" → PaymentCreate (customer terpilih).
const formatCurrency = value => {
  if (value == null || value === '') return '-';
  const n = Math.round(Number(value));
  if (isNaN(n)) return '-';
  return n.toLocaleString('id-ID');
};

const STATUS_COLOR = {
  UNPAID: color.danger,
  PARTIAL: color.warning,
  PAID: color.success,
};

// Warna badge status item (mengikuti mst_epc_status)
const ITEM_STATUS_COLOR = {
  200: color.success, // GRN
  201: color.warning, // In Transit
  202: color.warning, // Arrived
  203: color.success, // GRN
  204: color.danger, // Disposal
  205: color.danger, // Lost
  206: color.danger, // Damaged
};

const PaymentCustomerDetail = ({route}) => {
  const {customer_id, session_id} = route.params || {};
  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('Item');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const generation = useRef(0);
  const loadData = async () => {
    const request = ++generation.current;
    setLoading(true);
    const [s, it, hist] = await Promise.all([
      getPaymentSummary(customer_id, session_id, false),
      getPaymentItems(customer_id, session_id, false),
      getPaymentHistory({customer_id, session_id}, false),
    ]);
    if (request !== generation.current) {
      return;
    }
    if (s) {
      setSummary(s);
    }
    if (it) {
      setItems(it);
    }
    if (hist) {
      setHistory(hist);
    }
    setLoading(false);
  };

  // Muat ulang setiap kali layar aktif (data berubah setelah PaymentCreate)
  useFocusEffect(
    useCallback(() => {
      loadData();
      return () => {generation.current++;};
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [customer_id, session_id]),
  );

  const status = summary?.payment_status || 'UNPAID';

  const queued = invoiceInQueue(summary?.invoice_status);
  useFocusEffect(
    useCallback(() => {
      if (loading || !queued) {return;}
      let active = true;
      let timer;
      const refresh = async () => {
        const latest = await getPaymentSummary(customer_id, session_id, false);
        if (!active) {return;}
        if (latest) {setSummary(latest);}
        if (!latest || invoiceInQueue(latest.invoice_status)) {
          timer = setTimeout(refresh, 15000);
        }
      };
      timer = setTimeout(refresh, 5000);
      return () => {
        active = false;
        clearTimeout(timer);
      };
    }, [loading, queued, customer_id, session_id]),
  );

  const sendDisabled = loading || sending || queued;
  const handleSendInvoice = async () => {
    if (sendDisabled) {return;}
    const request = generation.current;
    setSending(true);
    const result = await sendInvoice({customer_id, session_id}, false);
    setSending(false);
    if (request !== generation.current) {return;}
    if (invoiceInQueue(result.status)) {
      setSummary(prev => ({...prev, invoice_status: result.status}));
      Toast.show({
        type: 'info',
        text1: result.status === 'processing' ? 'Sedang dikirim' : 'Tagihan masuk antrean',
        text2: result.message,
      });
    } else {
      Toast.show({
        type: 'error',
        text1: result.status === 'skipped' ? 'Tagihan tidak diantrekan' : 'Gagal',
        text2: result.message || 'Gagal kirim tagihan via WhatsApp',
      });
    }
  };

  // Download invoice PDF (endpoint backend /payment/invoice).
  const handleDownloadInvoice = async () => {
    if (downloading) return;
    setDownloading(true);
    await downloadInvoicePdf(customer_id, session_id);
    setDownloading(false);
  };

  return (
    <View style={styles.screen}>
      <StatusBar
        barStyle={'light-content'}
        backgroundColor={color.primaryColor}
      />
      <Header title="Detail Tagihan" />
      <View style={styles.container}>
        {loading && !summary ? (
          <ActivityIndicator
            size="small"
            color={color.primaryColor}
            style={styles.loading}
          />
        ) : (
          <>
            {/* Identitas customer */}
            <View style={styles.customerBox}>
              <View style={styles.customerIcon}>
                <Icon name="user" size={22} color={color.primaryColor} />
              </View>
              <View style={styles.customerInfo}>
                <Text style={styles.customerName} numberOfLines={1}>
                  {summary?.customer_name || `Customer #${customer_id}`}
                </Text>
                <Text style={styles.customerPhone}>
                  {summary?.customer_phone || '—'}
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  {backgroundColor: STATUS_COLOR[status] || '#C4C4C4'},
                ]}>
                <Text style={styles.statusBadgeText}>{status}</Text>
              </View>
            </View>

            {/* Ringkasan tagihan */}
            <View style={styles.summaryBox}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total Tagihan</Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(summary?.grand_total)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sudah Dibayar</Text>
                <Text style={styles.summaryPaid}>
                  {formatCurrency(summary?.net_paid)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Sisa Tagihan</Text>
                <Text style={styles.summaryRemaining}>
                  {formatCurrency(summary?.remaining_amount)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Saldo Deposit</Text>
                <Text style={styles.summaryDeposit}>
                  {formatCurrency(summary?.deposit_balance || 0)}
                </Text>
              </View>
              <View style={[styles.summaryRow, {marginTop: 6, borderTopWidth: 1, borderTopColor: '#E5E5E5', paddingTop: 8}]}>
                <Text style={styles.summaryLabel}>Invoice Terakhir</Text>
                <Text
                  style={[
                    styles.summaryInvoice,
                    summary?.invoice_status === 'sent'
                      ? styles.summaryInvoiceSent
                      : summary?.invoice_status === 'failed'
                      ? styles.summaryInvoiceFailed
                      : null,
                  ]}>
                  {queued
                    ? 'Sedang dikirim'
                    : summary?.invoice_status === 'sent'
                    ? `Terkirim · ${moment(summary.invoice_sent_at).format('DD MMM YYYY, HH:mm')}`
                    : summary?.invoice_status === 'skipped'
                    ? 'Dilewati'
                    : summary?.invoice_status === 'failed'
                    ? `Gagal · ${moment(summary.invoice_attempt_at).format(
                        'DD MMM YYYY, HH:mm',
                      )}`
                    : 'Belum terkirim'}
                </Text>
              </View>
              {['failed', 'skipped'].includes(summary?.invoice_status) && summary?.invoice_error ? (
                <Text style={styles.invoiceErrorText} numberOfLines={4}>
                  {summary.invoice_error_stage
                    ? `[${summary.invoice_error_stage}] `
                    : ''}
                  {summary.invoice_error}
                </Text>
              ) : null}
            </View>

            {/* Tab Item Dipesan & Riwayat customer */}
            <SegmentedTabs
              items={[
                {
                  key: 'Item',
                  label: 'Item',
                  qtyText: `${items.length} record · ${summary?.total_quantity || 0} pcs`,
                },
                {
                  key: 'Riwayat',
                  label: 'Riwayat',
                  qty: history.length,
                  qtyLabel: 'trx',
                },
              ]}
              value={activeTab}
              onChange={setActiveTab}
              style={{marginTop: 0, marginBottom: 10}}
            />

            {activeTab === 'Item' ? (
              <>
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={styles.itemList}>
                  {items.length === 0 ? (
                    <Text style={styles.emptyText}>
                      Tidak ada item pada session ini
                    </Text>
                  ) : (
                    items.map(item => {
                      const total =
                        Number(item.quantity || 0) * Number(item.local_price || 0);
                      const itemColor =
                        ITEM_STATUS_COLOR[String(item.status)] || '#C4C4C4';
                      return (
                        <View key={item.id} style={styles.itemCard}>
                          <ImageThumbnail
                            filename={item.photo_thumbnail || item.photo_path}
                            size={56}
                            radius={12}
                          />
                          <View style={styles.itemInfo}>
                            <Text style={styles.itemName} numberOfLines={2}>
                              {item.item_name ||
                                item.product_name ||
                                `Item #${item.id}`}
                            </Text>
                            <Text style={styles.itemSub}>
                              {item.barcode || '-'}
                            </Text>
                            <View style={styles.itemPriceRow}>
                              <Text style={styles.itemQtyText}>
                                {Number(item.quantity || 0)} pcs ×{' '}
                                {formatCurrency(item.local_price)}/pcs
                              </Text>
                            </View>
                          </View>
                          <View style={styles.itemRight}>
                            <View
                              style={[
                                styles.itemBadge,
                                {backgroundColor: itemColor},
                              ]}>
                              <Text style={styles.itemBadgeText}>
                                {item.status_name || item.status}
                              </Text>
                            </View>
                            <Text style={styles.itemTotal} numberOfLines={1}>
                              {formatCurrency(total)}
                            </Text>
                          </View>
                        </View>
                      );
                    })
                  )}
                </ScrollView>

                {/* Total harga seluruh item tagihan + quantity (pcs) */}
                {items.length > 0 && (
                  <View style={styles.totalBar}>
                    <Text style={styles.totalBarLabel}>
                      Total Harga Item · {summary?.total_quantity || 0} pcs
                    </Text>
                    <Text style={styles.totalBarValue}>
                      {formatCurrency(summary?.grand_total)}
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                style={styles.itemList}>
                {history.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Belum ada riwayat transaksi pada session ini
                  </Text>
                ) : (
                  history.map(h => {
                    const isDebit = h.trans_type === 'DEBIT';
                    const methodLabel = (
                      h.payment_method ||
                      h.extra_info ||
                      '—'
                    ).replace('_', ' ');
                    const badgeColor = isDebit
                      ? color.danger
                      : h.status === 1
                      ? color.success
                      : h.status === 0
                      ? color.warning
                      : color.danger;
                    const badgeLabel = isDebit
                      ? 'DEBIT'
                      : h.status === 1
                      ? 'SUCCESS'
                      : h.status === 0
                      ? 'PENDING'
                      : 'CANCELLED';
                    return (
                      <View
                        key={`${h.trans_type || 'PAYMENT'}-${h.id}`}
                        style={styles.itemCard}>
                        <View
                          style={[
                            styles.historyIconBox,
                            isDebit && {backgroundColor: '#FEE2E2'},
                          ]}>
                          <Icon
                            name={isDebit ? 'arrow-up-right' : 'wallet'}
                            size={18}
                            color={isDebit ? color.danger : color.primaryColor}
                          />
                        </View>
                        <View style={styles.itemInfo}>
                          <Text style={styles.itemName} numberOfLines={1}>
                            {isDebit ? `DEBIT · ${methodLabel}` : methodLabel}
                          </Text>
                          {h.notes ? (
                            <Text style={styles.itemSub} numberOfLines={2}>
                              {h.notes}
                            </Text>
                          ) : null}
                          <Text style={styles.itemSub}>
                            {h.payment_date || h.created_date
                              ? moment(h.payment_date || h.created_date).format(
                                  'DD MMM YYYY, HH:mm',
                                )
                              : ''}
                          </Text>
                        </View>
                        <View style={styles.itemRight}>
                          <View
                            style={[
                              styles.itemBadge,
                              {backgroundColor: badgeColor},
                            ]}>
                            <Text style={styles.itemBadgeText}>{badgeLabel}</Text>
                          </View>
                          <Text
                            style={[
                              styles.itemTotal,
                              isDebit && {color: color.danger},
                            ]}
                            numberOfLines={1}>
                            {isDebit ? '- ' : ''}
                            {formatCurrency(h.amount)}
                          </Text>
                        </View>
                      </View>
                    );
                  })
                )}
              </ScrollView>
            )}
          </>
        )}
      </View>

      {/* Footer: Bayar Tagihan + Download Invoice + Kirim Tagihan */}
      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <TouchableOpacity
            onPress={() =>
              RootNavigation.navigate('PaymentDebit', {
                customer_id,
                session_id,
              })
            }
            style={styles.debitButtonInline}>
            <Icon name="sliders-horizontal" size={18} color={color.white} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() =>
              RootNavigation.navigate('PaymentCreate', {
                customer_id,
                session_id,
              })
            }
            style={styles.payButtonInline}>
            <Icon name="wallet" size={18} color={color.white} />
            <Text style={styles.payButtonText}>Bayar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleDownloadInvoice}
            disabled={downloading || loading}
            style={[
              styles.downloadButtonInline,
              (downloading || loading) && styles.saveButtonDisabled,
            ]}>
            {downloading ? (
              <ActivityIndicator size="small" color={color.white} />
            ) : (
              <Icon name="download" size={18} color={color.white} />
            )}
          </TouchableOpacity>
          {status !== 'PAID' && (
            <TouchableOpacity
              onPress={handleSendInvoice}
              disabled={sendDisabled}
              style={[
                styles.sendButtonInline,
                sendDisabled && styles.saveButtonDisabled,
              ]}>
              <Icon
                name="send"
                size={18}
                color={color.white}
                style={!sending ? undefined : styles.hiddenIcon}
              />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
};

export default PaymentCustomerDetail;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: color.white,
  },
  container: {
    flex: 1,
    backgroundColor: color.white,
    marginTop: -40,
    borderTopLeftRadius: 35,
    borderTopRightRadius: 35,
    padding: 20,
  },
  loading: {
    marginTop: 40,
  },
  customerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  customerIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: color.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  customerName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  customerPhone: {
    fontSize: 13,
    color: '#9A9A9A',
    marginTop: 2,
  },
  customerInfo: {
    flex: 1,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 8,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: color.white,
  },
  depositBox: {
    alignItems: 'flex-end',
    marginRight: 10,
  },
  depositLabel: {
    fontSize: 10,
    color: '#9A9A9A',
  },
  depositValue: {
    fontSize: 13,
    fontWeight: '700',
    color: color.primaryColor,
  },
  summaryBox: {
    backgroundColor: color.primaryLight,
    borderWidth: 1,
    borderColor: color.primaryLighter,
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#6A6A6A',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  summaryPaid: {
    fontSize: 14,
    fontWeight: '700',
    color: color.success,
  },
  summaryRemaining: {
    fontSize: 14,
    fontWeight: '700',
    color: color.danger,
  },
  summaryDeposit: {
    fontSize: 14,
    fontWeight: '700',
    color: color.primaryColor,
  },
  summaryInvoice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9A9A9A',
  },
  summaryInvoiceSent: {
    color: color.success,
  },
  summaryInvoiceFailed: {
    color: color.danger,
  },
  invoiceErrorText: {
    fontSize: 11,
    color: color.danger,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  countBadge: {
    backgroundColor: color.primaryLight,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: color.primaryColor,
  },
  itemList: {
    flex: 1,
  },
  emptyText: {
    fontSize: 13,
    color: '#9A9A9A',
    textAlign: 'center',
    paddingVertical: 16,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0F0F5',
    padding: 12,
    marginBottom: 10,
  },
  itemImage: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: color.primaryLight,
  },
  historyIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: color.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F1F1F',
  },
  itemBarcode: {
    fontSize: 10,
    color: '#B0B0B0',
    marginTop: 1,
  },
  itemSub: {
    fontSize: 11,
    color: '#9A9A9A',
    marginTop: 2,
  },
  itemPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 3,
  },
  itemTotal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F1F1F',
    marginTop: 4,
  },
  itemForeign: {
    fontSize: 11,
    fontWeight: '600',
    color: color.primaryColor,
  },
  itemQtyText: {
    fontSize: 11,
    color: '#9A9A9A',
    flexShrink: 1,
    marginRight: 8,
  },
  itemRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  itemBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  itemBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: color.white,
  },
  payButton: {
    borderRadius: 20,
    backgroundColor: color.primaryColor,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    width: '100%',
  },
  sendButton: {
    borderRadius: 20,
    backgroundColor: color.warning,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginBottom: 10,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
  },
  debitButtonInline: {
    width: 46,
    borderRadius: 16,
    backgroundColor: color.danger,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payButtonInline: {
    flex: 3,
    borderRadius: 16,
    backgroundColor: color.primaryColor,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  sendButtonInline: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: color.warning,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadButtonInline: {
    flex: 1,
    borderRadius: 16,
    backgroundColor: color.success,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  totalBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F5',
    paddingTop: 10,
    marginTop: 4,
  },
  totalBarLabel: {
    fontSize: 12,
    color: '#6A6A6A',
    fontWeight: '600',
  },
  totalBarValue: {
    fontSize: 15,
    fontWeight: '700',
    color: color.primaryColor,
  },
  hiddenIcon: {
    opacity: 0,
  },
  payButtonText: {
    color: color.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  footer: {
    backgroundColor: color.white,
    paddingHorizontal: 30,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F5',
  },
});
