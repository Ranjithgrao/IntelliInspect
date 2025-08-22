import { Component, OnInit } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  description: string;
  step: number;
}

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss']
})
export class SidebarComponent implements OnInit {
  navItems: NavItem[] = [
    {
      label: 'Dashboard',
      icon: 'dashboard',
      route: '/dashboard',
      description: 'Overview of project status',
      step: 0 // Dashboard is always accessible
    },
    {
      label: 'Upload Dataset',
      icon: 'cloud_upload',
      route: '/upload-dataset',
      description: 'Upload and analyze CSV dataset',
      step: 1
    },
    {
      label: 'Date Ranges',
      icon: 'date_range',
      route: '/date-ranges',
      description: 'Set training, testing, simulation periods',
      step: 2
    },
    {
      label: 'Model Training',
      icon: 'model_training',
      route: '/model-training',
      description: 'Train and evaluate ML model',
      step: 3
    },
    {
      label: 'Prediction Simulation',
      icon: 'insights',
      route: '/prediction-simulation',
      description: 'Real-time prediction simulation',
      step: 4
    }
  ];

  completedSteps: Set<number> = new Set();

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.loadWorkflowState();
    
    // Listen to route changes to update workflow state
    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => {
        this.loadWorkflowState();
      });
  }

  private loadWorkflowState(): void {
    // Load workflow state from localStorage
    const datasetInfo = localStorage.getItem('datasetInfo');
    const dateRanges = localStorage.getItem('dateRanges');
    const modelId = localStorage.getItem('modelId');
    const simulationCompleted = localStorage.getItem('simulationCompleted');

    // Clear and rebuild completed steps
    this.completedSteps.clear();
    
    if (datasetInfo) {
      this.completedSteps.add(1);
    }
    if (dateRanges) {
      this.completedSteps.add(2);
    }
    if (modelId) {
      this.completedSteps.add(3);
    }
    if (simulationCompleted) {
      this.completedSteps.add(4);
    }
  }

  isActive(route: string): boolean {
    return this.router.isActive(route, true);
  }

  isStepCompleted(step: number): boolean {
    return this.completedSteps.has(step);
  }

  canAccessStep(step: number): boolean {
    // Dashboard is always accessible
    if (step === 0) return true;
    
    // Step 1 (Upload) is always accessible
    if (step === 1) return true;
    
    // For other steps, check if previous step is completed
    return this.isStepCompleted(step - 1);
  }

  getStepTooltip(step: number): string {
    if (step === 0) return '';
    
    if (!this.canAccessStep(step)) {
      return `Complete Step ${step - 1} first`;
    }
    
    if (this.isStepCompleted(step)) {
      return 'Step completed';
    }
    
    return 'Click to proceed';
  }
}