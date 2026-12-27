import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SpaceScreen } from './src/ui/SpaceScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <SpaceScreen />
    </SafeAreaProvider>
  );
}
