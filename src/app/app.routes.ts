import { Routes } from '@angular/router';

import { login } from './login/login';
import { registrazione } from './registrazione/registrazione';
import { Dashboard } from './dashboard/dashboard';
import { Pagamento } from './pagamento/pagamento';
import { DashboardAmministratore } from './dashboard-amministratore/dashboard-amministratore';

export const routes: Routes = [
    { path: 'login', component: login },
    { path: 'registrazione', component: registrazione },
    { path: '', redirectTo: '/login', pathMatch: 'full' },
    { path: 'dashboard', component: Dashboard },
    { path: 'pagamento', component: Pagamento },
    { path: 'dashboard-amministratore', component: DashboardAmministratore }
];
