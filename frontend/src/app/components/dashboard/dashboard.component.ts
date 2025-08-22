import { Component, OnInit } from '@angular/core';
import { SessionService } from '../../services/session.service';
import { MatSnackBar } from '@angular/material/snack-bar';

interface DatasetSummary {
  totalRecords: number;
  totalColumns: number;
  passRate: number;
  dateRange: string;
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  currentStep = 1;
  completedSteps: Set<number> = new Set();
  datasetSummary: DatasetSummary | null = null;

  constructor(
    private sessionService: SessionService,
    private snackBar: MatSnackBar
  ) {}
  
  ngOnInit(): void {
    // Load current session state
    this.loadSessionState();
  }

  resetWorkflow(): void {
    this.sessionService.resetSession().subscribe({
      next: () => {
        this.snackBar.open('Workflow reset successfully!', 'Close', { duration: 3000 });
        this.loadSessionState();
      },
      error: (error) => {
        console.error('Error resetting workflow:', error);
        this.snackBar.open('Error resetting workflow', 'Close', { duration: 3000 });
      }
    });
  }

  private loadSessionState(): void {
    const sessionId = this.sessionService.getCurrentSessionId();
    if (sessionId) {
      this.sessionService.loadSessionInfo(sessionId).subscribe({
        next: (sessionInfo) => {
          this.currentStep = sessionInfo.currentStep;
          this.completedSteps.clear();
          
          if (sessionInfo.hasDataset) this.completedSteps.add(1);
          if (sessionInfo.hasDateRanges) this.completedSteps.add(2);
          if (sessionInfo.hasTrainingResults) this.completedSteps.add(3);
          if (sessionInfo.simulationState === 'completed') this.completedSteps.add(4);
        },
        error: (error) => {
          console.error('Error loading session state:', error);
          // Create new session if current one is invalid
          this.sessionService.createSession().subscribe();
        }
      });
    } else {
      // Create new session if none exists
      this.sessionService.createSession().subscribe();
    }
  }

  isStepCompleted(step: number): boolean {
    return this.completedSteps.has(step);
  }

  getNextStepTitle(): string {
    if (!this.isStepCompleted(1)) {
      return 'Step 1: Upload Dataset';
    } else if (!this.isStepCompleted(2)) {
      return 'Step 2: Configure Date Ranges';
    } else if (!this.isStepCompleted(3)) {
      return 'Step 3: Train Model';
    } else if (!this.isStepCompleted(4)) {
      return 'Step 4: Run Simulation';
    } else {
      return 'Workflow Complete';
    }
  }

  getNextStepDescription(): string {
    if (!this.isStepCompleted(1)) {
      return 'Upload your Kaggle CSV dataset to begin the analysis process. The system will augment it with synthetic timestamps and extract metadata.';
    } else if (!this.isStepCompleted(2)) {
      return 'Define time-based splits for training, testing, and simulation periods using the uploaded dataset\'s timestamp range.';
    } else if (!this.isStepCompleted(3)) {
      return 'Train a machine learning model using the configured date ranges and evaluate its performance.';
    } else if (!this.isStepCompleted(4)) {
      return 'Run real-time simulation of model predictions on historical test data.';
    } else {
      return 'All steps completed! You can restart the simulation or upload a new dataset.';
    }
  }

  getNextStepRoute(): string {
    if (!this.isStepCompleted(1)) {
      return '/upload-dataset';
    } else if (!this.isStepCompleted(2)) {
      return '/date-ranges';
    } else if (!this.isStepCompleted(3)) {
      return '/model-training';
    } else if (!this.isStepCompleted(4)) {
      return '/prediction-simulation';
    } else {
      return '/upload-dataset';
    }
  }

  getNextStepButtonText(): string {
    if (!this.isStepCompleted(1)) {
      return 'Start: Upload Dataset';
    } else if (!this.isStepCompleted(2)) {
      return 'Continue: Configure Date Ranges';
    } else if (!this.isStepCompleted(3)) {
      return 'Continue: Train Model';
    } else if (!this.isStepCompleted(4)) {
      return 'Continue: Run Simulation';
    } else {
      return 'Start New Workflow';
    }
  }

  canProceedToNextStep(): boolean {
    if (!this.isStepCompleted(1)) {
      return true; // Can always start with upload
    } else if (!this.isStepCompleted(2)) {
      return this.isStepCompleted(1);
    } else if (!this.isStepCompleted(3)) {
      return this.isStepCompleted(2);
    } else if (!this.isStepCompleted(4)) {
      return this.isStepCompleted(3);
    } else {
      return true; // Can restart workflow
    }
  }
}