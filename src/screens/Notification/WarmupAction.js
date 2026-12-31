import React, {useState} from 'react';
import {Modal, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import Icon from '@react-native-vector-icons/lucide';
import LoadingButton from '../../components/LoadingButton';
import color from '../../constant/color';
import useSubmitGuard from '../../hooks/useSubmitGuard';
import {setWarmupSkipped} from '../../resource/Whatsapp';

export default function WarmupAction({status, refresh}) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const {busy, submit} = useSubmitGuard();
  const phone = String(status?.phone_number || '')
    .split(/[:@]/)[0]
    .replace(/\D/g, '');
  const skip = !status?.warmup_skipped;
  if (
    !status?.connected ||
    !phone ||
    !status.warmup_started_on ||
    typeof status.warmup_skipped !== 'boolean' ||
    (skip && status.warmup_complete)
  ) {
    return null;
  }
  const title = skip ? 'Lewati Pemanasan' : 'Aktifkan Kembali Pemanasan';
  const close = () => {
    if (!busy) {
      setOpen(false);
    }
  };
  const save = () =>
    submit(async () => {
      if (skip && !checked) {
        return;
      }
      const ok = await setWarmupSkipped(phone, skip);
      setOpen(false);
      await refresh();
      if (!ok) {
        setChecked(false);
      }
    });
  return (
    <View style={styles.action}>
      <TouchableOpacity
        accessibilityRole="button"
        disabled={busy}
        onPress={() => {
          setChecked(false);
          setOpen(true);
        }}>
        <Text style={styles.link}>{title}</Text>
      </TouchableOpacity>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={close}>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.title}>{title}?</Text>
            <Text>
              Nomor +{phone.slice(0, 3)}••••{phone.slice(-4)}
            </Text>
            <Text style={styles.body}>
              {skip
                ? `Batas naik menjadi ${status.warmup_ceiling} pesan/hari. Lewati hanya untuk nomor yang rutin digunakan. Pengiriman massal tetap berisiko membuat akun dibatasi.`
                : 'Kuota mengikuti tanggal mulai semula. Jika pemakaian sudah mencapai batas, pengiriman ditunda.'}{' '}
              Jumlah pesan terpakai dan jeda kirim tetap berlaku.
            </Text>
            {skip && (
              <TouchableOpacity
                accessibilityRole="checkbox"
                accessibilityState={{checked}}
                disabled={busy}
                style={styles.check}
                onPress={() => setChecked(!checked)}>
                <Icon
                  name={checked ? 'square-check' : 'square'}
                  size={21}
                  color={color.primaryColor}
                />
                <Text>Saya memahami risikonya.</Text>
              </TouchableOpacity>
            )}
            <LoadingButton
              label={skip ? 'Ya, Lewati Pemanasan' : 'Ya, Aktifkan Kembali'}
              busy={busy}
              disabled={skip && !checked}
              onPress={save}
            />
            <TouchableOpacity
              accessibilityRole="button"
              disabled={busy}
              onPress={close}>
              <Text style={styles.link}>Batal</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  action: {marginBottom: 12},
  link: {
    color: color.primaryColor,
    fontWeight: '700',
    textAlign: 'center',
    padding: 12,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: color.white,
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 20,
  },
  title: {fontSize: 18, fontWeight: '700', marginBottom: 8},
  body: {lineHeight: 21, marginVertical: 12},
  check: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    paddingVertical: 14,
  },
});
