import {createNativeStackNavigator} from '@react-navigation/native-stack';
import React, {useEffect, useState} from 'react';
import {fetchSysConfig} from '../resource/Configuration';
import {getProfile, setSysConfig} from '../storage';
import {SubscriptionContext, useSubscriptionAccess} from '../subscriptionAccess';
const Stack = createNativeStackNavigator();

import Details from '../screens/Details/Details';
import TabView from '../screens/TabView';
import Form from '../screens/Form/Form';
import LoginView from '../screens/LoginView';
import ItemCreate from '../screens/Items/ItemCreate';
import ItemList from '../screens/Items/ItemList';
import ItemView from '../screens/Items/ItemView';
import BatchCreate from '../screens/Batchs/BatchCreate';
import BatchList from '../screens/Batchs/BatchList';
import BatchView from '../screens/Batchs/BatchView';
import BatchItemPicker from '../screens/Batchs/BatchItemPicker';
import SettingsView, {LogoutButton} from '../screens/Settings/SettingsView';
import ProfileView from '../screens/Settings/ProfileView';
import LocalSettingView from '../screens/Settings/LocalSettingView';
import AppSettingView from '../screens/Settings/AppSettingView';
import AboutView from '../screens/Settings/AboutView';
import CalculatorView from '../screens/Settings/CalculatorView';
import CustomerList from '../screens/Customer/CustomerList';
import CustomerEdit from '../screens/Customer/CustomerEdit';
import PriceCodeList from '../screens/PriceCode/PriceCodeList';
import PriceCodeEdit from '../screens/PriceCode/PriceCodeEdit';
import ProductList from '../screens/Product/ProductList';
import ProductEdit from '../screens/Product/ProductEdit';
import CountryList from '../screens/Country/CountryList';
import CountryEdit from '../screens/Country/CountryEdit';
import SessionView from '../screens/Session/SessionView';
import PaymentCreate from '../screens/Payment/PaymentCreate';
import PaymentCustomerDetail from '../screens/Payment/PaymentCustomerDetail';
import PaymentDebit from '../screens/Payment/PaymentDebit';
import MessageTemplateList from '../screens/MessageTemplate/MessageTemplateList';
import MessageTemplateEdit from '../screens/MessageTemplate/MessageTemplateEdit';
import NotificationView from '../screens/Notification/NotificationView';
import NotificationChannelEdit from '../screens/Notification/NotificationChannelEdit';
import NotificationReportView from '../screens/Notification/NotificationReportView';
import NotificationQueueView from '../screens/Notification/NotificationQueueView';
import SubscriptionView from '../screens/Settings/SubscriptionView';

function PaymentOnly() {
  return (
    <>
      <LogoutButton />
      <SubscriptionView inline />
    </>
  );
}

const Router = () => {
  const access = useSubscriptionAccess();
  if (!access.profile) {
    return (
      <Stack.Navigator key="login" screenOptions={{headerShown: false}}>
        <Stack.Screen name="LoginView" component={LoginView} />
      </Stack.Navigator>
    );
  }
  return (
    <SubscriptionContext.Provider value={access}>
      {access.locked ? (
        <Stack.Navigator key="locked" screenOptions={{headerShown: false}}>
          <Stack.Screen name="SubscriptionView" component={PaymentOnly} />
        </Stack.Navigator>
      ) : <MainStack key={access.profile.token} token={access.profile.token} />}
    </SubscriptionContext.Provider>
  );
};

const MainStack = ({token}) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    fetchSysConfig().then(config => {
      if (!mounted || getProfile()?.token !== token) return;
      setSysConfig(config || {});
      setReady(true);
    });
    return () => {mounted = false;};
  }, [token]);
  if (!ready) return null;
  return (
    <Stack.Navigator
      screenOptions={{headerShown: false, animation: 'slide_from_right'}}
      initialRouteName="TabView">
      <Stack.Screen name="TabView" component={TabView} />
      <Stack.Screen name="ItemCreate" component={ItemCreate} />
      <Stack.Screen name="ItemList" component={ItemList} />
      <Stack.Screen name="ItemView" component={ItemView} />
      <Stack.Screen name="BatchCreate" component={BatchCreate} />
      <Stack.Screen name="BatchList" component={BatchList} />
      <Stack.Screen name="BatchView" component={BatchView} />
      <Stack.Screen name="BatchItemPicker" component={BatchItemPicker} />
      <Stack.Screen name="SettingsView" component={SettingsView} />
      <Stack.Screen name="ProfileView" component={ProfileView} />
      <Stack.Screen name="LocalSettingView" component={LocalSettingView} />
      <Stack.Screen name="AppSettingView" component={AppSettingView} />
      <Stack.Screen name="AboutView" component={AboutView} />
      <Stack.Screen name="CalculatorView" component={CalculatorView} />
      <Stack.Screen name="CustomerList" component={CustomerList} />
      <Stack.Screen name="CustomerEdit" component={CustomerEdit} />
      <Stack.Screen name="PriceCodeList" component={PriceCodeList} />
      <Stack.Screen name="PriceCodeEdit" component={PriceCodeEdit} />
      <Stack.Screen name="ProductList" component={ProductList} />
      <Stack.Screen name="ProductEdit" component={ProductEdit} />
      <Stack.Screen name="CountryList" component={CountryList} />
      <Stack.Screen name="CountryEdit" component={CountryEdit} />
      <Stack.Screen name="SessionView" component={SessionView} />
      <Stack.Screen name="PaymentCreate" component={PaymentCreate} />
      <Stack.Screen
        name="PaymentCustomerDetail"
        component={PaymentCustomerDetail}
      />
      <Stack.Screen name="PaymentDebit" component={PaymentDebit} />
      <Stack.Screen name="Form" component={Form} />
      <Stack.Screen name="MessageTemplateList" component={MessageTemplateList} />
      <Stack.Screen name="MessageTemplateEdit" component={MessageTemplateEdit} />
      <Stack.Screen name="NotificationView" component={NotificationView} />
      <Stack.Screen
        name="NotificationChannelEdit"
        component={NotificationChannelEdit}
      />
      <Stack.Screen
        name="NotificationReportView"
        component={NotificationReportView}
      />
      <Stack.Screen
        name="NotificationQueueView"
        component={NotificationQueueView}
      />
      <Stack.Screen name="SubscriptionView" component={SubscriptionView} />
    </Stack.Navigator>
  );
};
export default Router;
