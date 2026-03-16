import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ThemeProvider } from './src/theme/ThemeContext';
import SignatureVerificationScreen from './src/screens/SignatureVerificationScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import SignupScreen from './src/screens/SignupScreen';
import OTPScreen from './src/screens/OTPScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import HomeScreen from './src/screens/HomeScreen';
import AnalyticsScreen from './src/screens/AnalyticsScreen';
import NewTransactionScreen from './src/screens/NewTransactionScreen';
import AIAnalyzingScreen from './src/screens/AIAnalyzingScreen';
import TransactionResultScreen from './src/screens/TransactionResultScreen';
import ChequeAnalysisScreen from './src/screens/ChequeAnalysisScreen';
import ChequeAnalyzingScreen from './src/screens/ChequeAnalyzingScreen';
import ChequeResultScreen from './src/screens/ChequeResultScreen';
import IdentityVerificationScreen from './src/screens/IdentityVerificationScreen';
import IncidentHistoryScreen from './src/screens/IncidentHistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AlertsSentScreen from './src/screens/AlertsSentScreen';
import ChatbotScreen from './src/screens/ChatbotScreen';

const Stack = createNativeStackNavigator();

function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Welcome"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#000' },
      }}
    >
      {/* Auth */}
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="OTP" component={OTPScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

      {/* Main */}
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="Analytics" component={AnalyticsScreen} />
      <Stack.Screen name="Profile" component={ProfileScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Chatbot" component={ChatbotScreen} />

      {/* Transaction */}
      <Stack.Screen name="NewTransaction" component={NewTransactionScreen} />
      <Stack.Screen name="AIAnalyzing" component={AIAnalyzingScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="TransactionResult" component={TransactionResultScreen} options={{ animation: 'fade' }} />

      {/* Cheque */}
      <Stack.Screen name="ChequeAnalysis" component={ChequeAnalysisScreen} />
      <Stack.Screen name="ChequeAnalyzing" component={ChequeAnalyzingScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="ChequeResult" component={ChequeResultScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="SignatureVerification" component={SignatureVerificationScreen} />
      {/* Other */}
      <Stack.Screen name="IdentityVerification" component={IdentityVerificationScreen} />
      <Stack.Screen name="IncidentHistory" component={IncidentHistoryScreen} />
      <Stack.Screen name="AlertsSent" component={AlertsSentScreen} options={{ animation: 'fade' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </ThemeProvider>
  );
}