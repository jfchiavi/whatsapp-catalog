import { RouterProvider } from 'react-router-dom';
import { createAppRouter } from './app/router.tsx';
import { AppProviders } from './app/provider';

const router = createAppRouter();

function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}

export default App;
