import Icon from '@react-native-vector-icons/lucide';
import {useCallback, useEffect, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {
  Platform,
  AppState,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import color from '../constant/color';
import {syncContactsIfNeeded} from '../helper/contactSync';
import BatchTab from './Batchs/BatchTab';
import ChatTab from './Chat/ChatTab';
import Home from './Home/Home';
import ItemTab from './Items/ItemTab';
import PaymentTab from './Payment/PaymentTab';
import SettingsView from './Settings/SettingsView';
import {getProfile} from '../storage';
import {getSubscriptionStatus} from '../resource/Subscription';

// Urutan bottom navigation: Home • Chat • Batch • Item • Payment • Setting
const TAB_ITEMS = [
  {name: 'Home', icon: 'house', label: 'Home'},
  // {name: 'Chat', icon: 'message-circle', label: 'Chat'},
  {name: 'Batch', icon: 'layers', label: 'Batch'},
  {name: 'Item', icon: 'package', label: 'Item'},
  {name: 'Payment', icon: 'wallet', label: 'Payment'},
  {name: 'Setting', icon: 'settings', label: 'Setting'},
];

const TabView = () => {
  const profile = getProfile() || {};
  const isSuperAdmin =
    Number(profile.id) === 0 || profile.username === 'Super Admin';
  const [subscriptionExpired, setSubscriptionExpired] = useState(
    !isSuperAdmin && profile.subscription?.active === false,
  );
  const [activeTab, setActiveTab] = useState(
    !isSuperAdmin && profile.subscription?.active === false ? 'Setting' : 'Home',
  );

  // Saat aplikasi pertama dibuka (setelah login): minta permission kontak,
  // jika disetujui sinkronkan kontak ke mst_customer (hanya sekali).
  useEffect(() => {
    syncContactsIfNeeded();
  }, []);

  useEffect(() => {
    if (subscriptionExpired) setActiveTab('Setting');
  }, [subscriptionExpired, isSuperAdmin]);

  const refreshSubscription = useCallback(async () => {
    if (isSuperAdmin) return;
    const status = await getSubscriptionStatus();
    if (status) setSubscriptionExpired(status.active === false);
  }, [isSuperAdmin]);

  useFocusEffect(
    useCallback(() => {
      refreshSubscription();
    }, [refreshSubscription]),
  );
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refreshSubscription();
    });
    const timer = setInterval(refreshSubscription, 60 * 1000);
    return () => {
      listener.remove();
      clearInterval(timer);
    };
  }, [refreshSubscription]);

  const shownTab = subscriptionExpired ? 'Setting' : activeTab;
  const renderTabButton = item => {
    const active = shownTab === item.name;
    const disabled = subscriptionExpired && item.name !== 'Setting';
    return (
      <TouchableOpacity
        key={item.name}
        onPress={() => setActiveTab(item.name)}
        disabled={disabled}
        style={styles.tabButton}>
        <View style={[styles.tabInner, active && styles.activeTab]}>
          <Icon
            name={item.icon}
            size={22}
            color={disabled ? '#C9C9C9' : active ? color.primaryColor : '#9A9A9A'}
          />
          <Text
            style={[styles.tabLabel, active && styles.tabLabelActive, disabled && styles.tabLabelDisabled]}
            numberOfLines={1}>
            {item.label}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={{flex: 1, backgroundColor: color.white}}>
      <StatusBar barStyle={'dark-content'} backgroundColor={color.white} />
          {shownTab === 'Home' && <Home />}
          {shownTab === 'Chat' && <ChatTab />}
          {shownTab === 'Batch' && <BatchTab />}
          {shownTab === 'Item' && <ItemTab />}
          {shownTab === 'Payment' && <PaymentTab />}
          {shownTab === 'Setting' && <SettingsView inline subscriptionExpired={subscriptionExpired} />}

        <View style={{position: 'absolute', bottom: 0, left: 0, right: 0}}>
          <View style={styles.wrapper}>
            {TAB_ITEMS.map(renderTabButton)}
          </View>
        </View>
    </SafeAreaView>
  );
};

export default TabView;

const styles = StyleSheet.create({
  wrapper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexDirection: 'row',
    paddingTop: 4,
    height: Platform.OS === 'ios' ? 80 : 70,
    backgroundColor: '#fff',
    paddingBottom: Platform.OS === 'ios' ? 17 : 5,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    elevation: 1,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 16,
    width: '100%',
  },
  activeTab: {
    backgroundColor: color.primaryLight,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#9A9A9A',
    marginTop: 2,
  },
  tabLabelActive: {
    color: color.primaryColor,
  },
  tabLabelDisabled: {
    color: '#C9C9C9',
  },
});
