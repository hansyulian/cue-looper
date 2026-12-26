import { AppLayout } from './modules/AppLayout';
import { AppProviders } from './modules/AppProviders';
import { CueLooperPage } from './pages/CueLooperPage/CueLooperPage';

function App() {
  return (
    <AppProviders>
      <AppLayout>
        <CueLooperPage />
      </AppLayout>
    </AppProviders>
  );
}

export default App;
