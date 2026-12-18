import { RouterProvider } from 'react-router-dom';
import { router } from './app/router.tsx';
import { AppProviders } from './app/provider';

function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}

export default App;
