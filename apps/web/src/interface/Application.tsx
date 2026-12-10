import { RouterProvider, createBrowserRouter } from 'react-router';
import { FournisseurServices, type Services } from './services.tsx';
import { routes } from './routes.tsx';
import './styles/global.css';

/** Racine de l'interface : services, état d'écran et navigation. */
export function Application({ services }: { services: Services }) {
  const routeur = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL });
  return (
    <FournisseurServices services={services}>
      <RouterProvider router={routeur} />
    </FournisseurServices>
  );
}
