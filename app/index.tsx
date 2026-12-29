import { useRouter } from 'expo-router';
import Home from '../src/home';

export default function Today() {
  const router = useRouter();
  return <Home
    onLibrary={() => router.navigate('/library')}
    onProfile={() => router.navigate('/profile')}
  />;
}
