import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { DashboardComponent } from './components/dashboard/dashboard.component';
import { UploadDatasetComponent } from './components/upload-dataset/upload-dataset.component';
import { DateRangesComponent } from './components/date-ranges/date-ranges.component';
import { ModelTrainingComponent } from './components/model-training/model-training.component';
import { PredictionSimulationComponent } from './components/prediction-simulation/prediction-simulation.component';

const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  { path: 'dashboard', component: DashboardComponent },
  { path: 'upload-dataset', component: UploadDatasetComponent },
  { path: 'date-ranges', component: DateRangesComponent },
  { path: 'model-training', component: ModelTrainingComponent },
  { path: 'prediction-simulation', component: PredictionSimulationComponent },
  { path: '**', redirectTo: '/dashboard' } // Redirect to dashboard for any unknown routes
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }